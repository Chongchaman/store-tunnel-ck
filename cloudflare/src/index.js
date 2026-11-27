// ============================================================
// Cloudflare Worker + D1 API for STORE TUNNEL CK
// 1:1 compatible with frontend API_URL (/api)
// ============================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
  });
}

function ok(data)  { return jsonRes({ ok: true, data }); }
function fail(msg) { return jsonRes({ ok: false, error: msg }); }
function uid()     { return 'TX-' + Date.now() + Math.floor(Math.random() * 1000); }
function nowISO()  { return new Date().toISOString(); }

async function hashPw(pw) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(pw)));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function validateToken(db, token) {
  if (!token) return null;
  const user = await db.prepare(
    "SELECT id, username, full_name, role, active, token_expiry FROM users WHERE token = ? AND (active = 'TRUE' OR active = 'true' OR active = '1')"
  ).bind(token).first();
  if (!user) return null;
  if (user.token_expiry && new Date(user.token_expiry) < new Date()) return null;
  return { id: user.id, username: user.username, full_name: user.full_name, role: user.role };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return new Response('STORE TUNNEL CK API (Cloudflare Workers + D1) is running. ✅', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CORS_HEADERS },
      });
    }

    if (request.method !== 'POST') {
      return fail('Method not allowed');
    }

    let body;
    try {
      const text = await request.text();
      body = text ? JSON.parse(text) : {};
    } catch {
      return fail('Invalid JSON body');
    }

    const action  = body?.action;
    const payload = body?.payload || {};
    if (!action) return fail('No action provided');
    if (action === 'ping') return ok({ pong: true });

    const db = env.DB;
    try {
      let currentUser = null;
      if (action !== 'login') {
        currentUser = await validateToken(db, body.token);
        if (!currentUser) return fail('Unauthorized or token expired');
      }

      switch (action) {
        case 'login':                 return ok(await doLogin(db, payload));
        case 'verify_token':          return ok({ valid: !!currentUser });
        case 'get_dashboard_summary': return ok(await getDashboard(db));
        case 'get_alerts':            return ok((await getDashboard(db)).alerts);
        case 'list_items':            return ok(await listItems(db, payload));
        case 'get_item':              return ok(await getItem(db, payload.item_code));
        case 'lookup_barcode':        return ok(await lookupBarcode(db, payload.barcode_value));
        case 'add_item':              return ok(await addItem(db, payload));
        case 'update_item':           return ok(await updateItem(db, payload));
        case 'delete_item':           return ok(await deleteItemFn(db, payload.item_code));
        case 'withdraw':              return ok(await processWithdraw(db, payload, currentUser));
        case 'withdraw_batch':        return ok(await processWithdrawBatch(db, payload, currentUser));
        case 'return_rental':         return ok(await processReturn(db, payload, currentUser));
        case 'restock':               return ok(await processRestock(db, payload, currentUser));
        case 'assign_asset':          return ok(await processAssignAsset(db, payload, currentUser));
        case 'list_transactions':     return ok(await listTransactions(db, payload.filters || {}));
        case 'list_users':            return ok(await listUsers(db));
        case 'add_user':              return ok(await addUser(db, payload));
        case 'update_user':           return ok(await updateUser(db, payload));
        case 'delete_user':           return ok(await deleteUserFn(db, payload, currentUser));
        case 'get_settings':          return ok(await getSettings(db));
        case 'update_settings':       return ok(await updateSettings(db, payload));
        case 'list_workers':          return ok(await listWorkers(db));
        case 'get_worker_holdings':   return ok(await getWorkerHoldings(db));
        case 'get_report':            return ok(await generateReport(db, payload));
        case 'reset_password':        return ok(await resetPassword(db, payload, currentUser));
        default: return fail('Unknown action: ' + action);
      }
    } catch (err) {
      return fail(err.message || 'Internal error');
    }
  },
};

// ══════════════════════════════════════════════════════════════
// HANDLERS
// ══════════════════════════════════════════════════════════════

async function doLogin(db, { username, password }) {
  const user = await db.prepare(
    "SELECT * FROM users WHERE username = ? AND (active = 'TRUE' OR active = 'true' OR active = '1')"
  ).bind(username).first();
  if (!user) throw new Error('ไม่พบผู้ใช้งานหรือถูกระงับ');
  if (user.password_hash !== await hashPw(password)) throw new Error('รหัสผ่านไม่ถูกต้อง');

  const token  = crypto.randomUUID();
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + 7);

  await db.prepare('UPDATE users SET token = ?, token_expiry = ? WHERE id = ?')
    .bind(token, expiry.toISOString(), user.id).run();

  return { token, user: { id: user.id, username: user.username, full_name: user.full_name, role: user.role } };
}

async function getDashboard(db) {
  const { results: items } = await db.prepare('SELECT * FROM items').all();
  const summary = {
    rental_total:     items.filter(i => i.category === 'rental').length,
    rental_in_stock:  items.filter(i => i.category === 'rental' && i.status === 'in_stock').length,
    asset_total:      items.filter(i => i.category === 'asset').length,
    consumable_types: items.filter(i => i.category === 'consumable').length,
    gas_total:        items.filter(i => i.category === 'gas').length,
  };
  const alerts = [];
  const now    = new Date();
  items.forEach(i => {
    if (['consumable', 'gas'].includes(i.category)) {
      let threshold = Number(i.reorder_point);
      if (isNaN(threshold) || i.reorder_point === '' || i.reorder_point === null) {
        threshold = i.category === 'consumable' ? 5 : 0;
      }
      if (Number(i.qty) <= threshold) {
        alerts.push({ type: 'danger', message: `ของใกล้หมด: ${i.name} (เหลือ ${i.qty} ${i.unit || ''})`, item_code: i.item_code });
      }
    }
    if (i.category === 'rental' && i.due_date && i.status === 'in_stock' && new Date(i.due_date) < now) {
      alerts.push({ type: 'danger', message: `เลยกำหนดคืน: ${i.name}`, item_code: i.item_code });
    }
  });
  return { summary, alerts };
}

async function listItems(db, { category, search } = {}) {
  let sql = 'SELECT * FROM items WHERE 1=1';
  const binds = [];
  if (category) {
    sql += ' AND category = ?';
    binds.push(category);
  }
  if (search) {
    sql += ' AND (LOWER(name) LIKE ? OR LOWER(item_code) LIKE ?)';
    const like = `%${search.toLowerCase()}%`;
    binds.push(like, like);
  }
  const { results } = await db.prepare(sql).bind(...binds).all();
  return results;
}

async function getItem(db, itemCode) {
  const item = await db.prepare('SELECT * FROM items WHERE item_code = ?').bind(String(itemCode)).first();
  if (!item) throw new Error('Item not found');
  return item;
}

async function lookupBarcode(db, barcode) {
  const val = String(barcode);
  const item = await db.prepare('SELECT * FROM items WHERE barcode_value = ? OR item_code = ?').bind(val, val).first();
  if (!item) throw new Error('ไม่พบข้อมูลบาร์โค้ดนี้ในระบบ');
  return item;
}

const ITEM_COLS = [
  'item_code', 'category', 'name', 'unit', 'photo_url', 'barcode_value', 'qty', 'status',
  'supplier_company', 'supplier_contact', 'rent_date', 'due_date', 'rate_per_day',
  'asset_code', 'cost', 'price_per_unit', 'reorder_point', 'tank_code', 'gas_type',
  'size', 'level', 'owner_company', 'notes', 'created_at', 'updated_at',
];

async function addItem(db, data) {
  const now = nowISO();
  const vals = ITEM_COLS.map(col => {
    if (col === 'created_at' || col === 'updated_at') return now;
    return data[col] !== undefined ? data[col] : '';
  });
  const placeholders = ITEM_COLS.map(() => '?').join(',');
  await db.prepare(`INSERT INTO items (${ITEM_COLS.join(',')}) VALUES (${placeholders})`).bind(...vals).run();
  return { success: true };
}

async function updateItem(db, data) {
  await getItem(db, data.item_code);
  const sets = [];
  const binds = [];
  for (const key of ITEM_COLS) {
    if (key === 'item_code' || key === 'created_at') continue;
    if (key === 'updated_at') {
      sets.push('updated_at = ?');
      binds.push(nowISO());
    } else if (data[key] !== undefined) {
      sets.push(`${key} = ?`);
      binds.push(data[key]);
    }
  }
  binds.push(String(data.item_code));
  await db.prepare(`UPDATE items SET ${sets.join(', ')} WHERE item_code = ?`).bind(...binds).run();
  return { success: true };
}

async function deleteItemFn(db, itemCode) {
  await getItem(db, itemCode);
  await db.prepare('DELETE FROM items WHERE item_code = ?').bind(String(itemCode)).run();
  return { success: true };
}

function buildTxInsert(db, tx, datetimeStr) {
  return db.prepare(
    `INSERT INTO transactions (tx_id, datetime, item_code, item_category, action, qty_before, qty_change, qty_after, by_user, for_whom, job_ref, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    uid(),
    datetimeStr || nowISO(),
    String(tx.item_code || ''),
    String(tx.item_category || ''),
    String(tx.action || ''),
    Number(tx.qty_before || 0),
    Number(tx.qty_change || 0),
    Number(tx.qty_after || 0),
    String(tx.by_user || ''),
    String(tx.for_whom || ''),
    String(tx.job_ref || ''),
    String(tx.notes || '')
  );
}

async function processWithdraw(db, payload, currentUser) {
  const item = await getItem(db, payload.item_code);
  if (item.category === 'asset') {
    if (item.status === 'assigned' || item.status === 'out') throw new Error('ทรัพย์สินนี้ถูกเบิก/ใช้งานอยู่');
    await db.batch([
      db.prepare("UPDATE items SET status = 'assigned', updated_at = ? WHERE item_code = ?").bind(nowISO(), item.item_code),
      buildTxInsert(db, { ...payload, action: 'assign', qty_before: 1, qty_change: 0, qty_after: 1, by_user: currentUser.full_name, item_category: item.category }),
    ]);
  } else {
    const newQty = (Number(item.qty) || 0) - Number(payload.qty);
    if (newQty < 0) throw new Error('จำนวนไม่พอเบิก');
    const newStatus = (item.category !== 'consumable' && newQty === 0) ? 'out' : item.status;
    await db.batch([
      db.prepare('UPDATE items SET qty = ?, status = ?, updated_at = ? WHERE item_code = ?').bind(newQty, newStatus, nowISO(), item.item_code),
      buildTxInsert(db, { ...payload, action: 'withdraw', qty_before: item.qty, qty_change: -Number(payload.qty), qty_after: newQty, by_user: currentUser.full_name, item_category: item.category }),
    ]);
  }
  return { success: true };
}

async function processWithdrawBatch(db, payload, currentUser) {
  const nowStr = nowISO();
  const stmts = [];
  for (const req of payload.items) {
    const item = await db.prepare('SELECT * FROM items WHERE item_code = ?').bind(String(req.item_code)).first();
    if (!item) throw new Error(`ไม่พบรายการ ${req.item_code}`);
    if (item.category === 'asset') {
      if (item.status === 'assigned' || item.status === 'out') throw new Error(`ทรัพย์สิน ${item.name} ถูกเบิกไปแล้ว`);
      stmts.push(db.prepare("UPDATE items SET status = 'assigned', updated_at = ? WHERE item_code = ?").bind(nowStr, item.item_code));
      stmts.push(buildTxInsert(db, {
        item_code: item.item_code, action: 'assign', qty_before: 1, qty_change: 0, qty_after: 1,
        by_user: currentUser.full_name, for_whom: payload.for_whom, job_ref: payload.job_ref, notes: payload.notes, item_category: item.category,
      }, nowStr));
    } else {
      const newQty = (Number(item.qty) || 0) - Number(req.qty);
      if (newQty < 0) throw new Error(`ยอดคงเหลือไม่พอสำหรับ ${item.name}`);
      const newStatus = (item.category !== 'consumable' && newQty === 0) ? 'out' : item.status;
      stmts.push(db.prepare('UPDATE items SET qty = ?, status = ?, updated_at = ? WHERE item_code = ?').bind(newQty, newStatus, nowStr, item.item_code));
      stmts.push(buildTxInsert(db, {
        item_code: item.item_code, action: 'withdraw', qty_before: item.qty, qty_change: -Number(req.qty), qty_after: newQty,
        by_user: currentUser.full_name, for_whom: payload.for_whom, job_ref: payload.job_ref, notes: payload.notes, item_category: item.category,
      }, nowStr));
    }
  }
  await db.batch(stmts);
  return { success: true };
}

async function processReturn(db, payload, currentUser) {
  const item = await getItem(db, payload.item_code);
  if (item.category === 'asset') {
    await db.batch([
      db.prepare("UPDATE items SET status = 'available', updated_at = ? WHERE item_code = ?").bind(nowISO(), item.item_code),
      buildTxInsert(db, { ...payload, action: 'return', qty_before: 1, qty_change: 0, qty_after: 1, by_user: currentUser.full_name, item_category: item.category }),
    ]);
  } else {
    const newQty = (Number(item.qty) || 0) + Number(payload.qty);
    await db.batch([
      db.prepare("UPDATE items SET qty = ?, status = 'in_stock', updated_at = ? WHERE item_code = ?").bind(newQty, nowISO(), item.item_code),
      buildTxInsert(db, { ...payload, action: 'return', qty_before: item.qty, qty_change: Number(payload.qty), qty_after: newQty, by_user: currentUser.full_name, item_category: item.category }),
    ]);
  }
  return { success: true };
}

async function processRestock(db, payload, currentUser) {
  const item = await getItem(db, payload.item_code);
  const newQty = (Number(item.qty) || 0) + Number(payload.qty);
  await db.batch([
    db.prepare("UPDATE items SET qty = ?, status = 'in_stock', updated_at = ? WHERE item_code = ?").bind(newQty, nowISO(), item.item_code),
    buildTxInsert(db, { ...payload, action: 'restock', qty_before: item.qty, qty_change: Number(payload.qty), qty_after: newQty, by_user: currentUser.full_name, item_category: item.category }),
  ]);
  return { success: true };
}

async function processAssignAsset(db, payload, currentUser) {
  const item = await getItem(db, payload.asset_code);
  await db.batch([
    db.prepare("UPDATE items SET status = 'assigned', updated_at = ? WHERE item_code = ?").bind(nowISO(), item.item_code),
    buildTxInsert(db, { item_code: payload.asset_code, action: 'assign', qty_before: 1, qty_change: 0, qty_after: 1, by_user: currentUser.full_name, for_whom: payload.emp_name, item_category: item.category }),
  ]);
  return { success: true };
}

async function listTransactions(db, filters = {}) {
  let sql = 'SELECT t.*, COALESCE(i.name, \'\') AS item_name FROM transactions t LEFT JOIN items i ON t.item_code = i.item_code WHERE 1=1';
  const binds = [];
  if (filters.action)    { sql += ' AND t.action = ?'; binds.push(filters.action); }
  if (filters.item_code) { sql += ' AND t.item_code = ?'; binds.push(String(filters.item_code)); }
  if (filters.from_date) { sql += ' AND t.datetime >= ?'; binds.push(filters.from_date); }
  if (filters.to_date)   { sql += ' AND substr(t.datetime, 1, 10) <= ?'; binds.push(filters.to_date); }
  if (filters.category)  { sql += ' AND t.item_category = ?'; binds.push(filters.category); }
  if (filters.by_user)   { sql += ' AND t.by_user = ?'; binds.push(filters.by_user); }
  const limit = filters.limit ? Number(filters.limit) : 50;
  sql += ' ORDER BY t.datetime DESC LIMIT ?';
  binds.push(limit);
  const { results } = await db.prepare(sql).bind(...binds).all();
  return results;
}

async function getWorkerHoldings(db) {
  const { results: items } = await db.prepare(
    "SELECT * FROM items WHERE (category = 'asset' AND status = 'assigned') OR (category = 'rental' AND status = 'out')"
  ).all();
  const { results: txs } = await db.prepare(
    "SELECT item_code, for_whom FROM transactions WHERE action IN ('assign', 'withdraw') ORDER BY datetime DESC"
  ).all();

  const lastWorkerMap = {};
  for (const t of txs) {
    if (!lastWorkerMap[t.item_code]) lastWorkerMap[t.item_code] = t.for_whom || 'ไม่ระบุชื่อ';
  }

  const result = {};
  for (const item of items) {
    const worker = lastWorkerMap[item.item_code] || 'ไม่ระบุชื่อ';
    if (!result[worker]) result[worker] = [];
    result[worker].push(item);
  }
  return Object.keys(result).sort().map(w => ({ worker_name: w, items: result[w] }));
}

async function listUsers(db) {
  const { results } = await db.prepare('SELECT id, username, full_name, role, phone, active FROM users').all();
  return results.map(u => ({
    ...u,
    active: u.active === true || u.active === 'TRUE' || u.active === 'true' || u.active === '1',
  }));
}

async function addUser(db, data) {
  const id = crypto.randomUUID();
  const hash = await hashPw(data.password);
  await db.prepare(
    "INSERT INTO users (id, username, password_hash, full_name, role, phone, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 'TRUE', ?)"
  ).bind(id, data.username, hash, data.full_name || '', data.role || 'Worker', data.phone || '', nowISO()).run();
  return { success: true };
}

async function updateUser(db, data) {
  const user = await db.prepare('SELECT * FROM users WHERE id = ? OR username = ?')
    .bind(data.user_id || '', data.username || '').first();
  if (!user) throw new Error('User not found');

  const allowed = ['username', 'full_name', 'role', 'phone', 'active'];
  const sets = [];
  const binds = [];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      sets.push(`${key} = ?`);
      if (key === 'active') {
        const isTrue = data[key] === true || data[key] === 'TRUE' || data[key] === 'true' || data[key] === '1';
        binds.push(isTrue ? 'TRUE' : 'FALSE');
      } else {
        binds.push(data[key]);
      }
    }
  }
  if (!sets.length) return { success: true };
  binds.push(user.id);
  await db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  return { success: true };
}

async function deleteUserFn(db, { user_id, admin_password }, currentUser) {
  if (currentUser.role !== 'Admin') throw new Error('Permission denied');
  if (String(currentUser.id) === String(user_id)) throw new Error('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้');
  if (!admin_password) throw new Error('กรุณากรอกรหัสผ่านยืนยัน');
  const admin = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(currentUser.id).first();
  if (!admin || admin.password_hash !== await hashPw(admin_password)) {
    throw new Error('รหัสผ่านยืนยันไม่ถูกต้อง');
  }
  await db.prepare('DELETE FROM users WHERE id = ?').bind(String(user_id)).run();
  return { success: true };
}

async function resetPassword(db, { user_id, new_password }, currentUser) {
  if (currentUser.role !== 'Admin') throw new Error('Permission denied');
  const user = await db.prepare('SELECT id FROM users WHERE id = ?').bind(user_id).first();
  if (!user) throw new Error('User not found');
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPw(new_password), user_id).run();
  return { success: true };
}

async function getSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  const config = {};
  results.forEach(r => { config[r.key] = r.value; });
  return config;
}

async function updateSettings(db, settings) {
  const stmts = Object.entries(settings).map(([k, v]) =>
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, String(v))
  );
  if (stmts.length) await db.batch(stmts);
  return { success: true };
}

async function listWorkers(db) {
  const { results } = await db.prepare('SELECT full_name FROM users').all();
  return results;
}

async function generateReport(db, payload) {
  const type = payload.report_type;
  const { results: items } = await db.prepare('SELECT * FROM items').all();
  const { results: txs }   = await db.prepare('SELECT * FROM transactions ORDER BY datetime DESC').all();
  const catMap = { asset: 'ทรัพย์สิน', consumable: 'สิ้นเปลือง', gas: 'ลม/แก๊ส', rental: 'ของเช่า' };

  if (type === 'asset_by_person') {
    const result = {};
    items.forEach(item => {
      if ((item.category === 'asset' && item.status === 'assigned') || (item.category === 'rental' && item.status === 'out')) {
        const lastTx = txs.find(t => String(t.item_code) === String(item.item_code) && (t.action === 'assign' || t.action === 'withdraw'));
        const worker = (lastTx && lastTx.for_whom) ? lastTx.for_whom : 'ไม่ระบุชื่อ';
        if (!result[worker]) result[worker] = [];
        result[worker].push(item);
      }
    });
    const rows = [];
    Object.keys(result).sort().forEach(w => result[w].forEach(i => rows.push([w, i.item_code, i.name, catMap[i.category] || i.category])));
    return { headers: ['ผู้รับผิดชอบ / ช่าง', 'รหัสสินค้า', 'ชื่อรายการ', 'ประเภท'], rows };
  }
  if (type === 'stock_all') {
    return { headers: ['รหัส', 'ชื่อ', 'หมวดหมู่', 'คงเหลือ', 'หน่วย'], rows: items.map(i => [i.item_code, i.name, catMap[i.category] || i.category, i.qty || 0, i.unit || '']) };
  }
  if (type === 'low_stock') {
    const rows = items.filter(i => ['consumable', 'gas'].includes(i.category) && (Number(i.qty) || 0) <= (Number(i.reorder_point) || 0)).map(i => [i.item_code, i.name, i.qty || 0, i.reorder_point || 0]);
    return { headers: ['รหัส', 'ชื่อ', 'คงเหลือ', 'จุดสั่งซื้อ'], rows };
  }
  if (type === 'monthly_summary') {
    const month = payload.month || new Date().toISOString().slice(0, 7);
    const rows = txs.filter(t => t.datetime && t.datetime.startsWith(month)).map(t => [t.datetime.split('T')[0], t.action, t.item_code, t.qty_change, t.by_user, t.for_whom || '']);
    return { headers: ['วันที่', 'ประเภทรายการ', 'รหัส', 'จำนวน', 'ผู้ทำรายการ', 'ช่าง'], rows };
  }
  if (type === 'overdue_rental') {
    const today = new Date().toISOString().split('T')[0];
    const rows  = items.filter(i => i.category === 'rental' && i.status === 'out' && i.due_date && i.due_date < today).map(i => [i.item_code, i.name, i.qty || 0, i.rent_date || '', i.due_date || '']);
    return { headers: ['รหัส', 'ชื่อ', 'จำนวน', 'วันเช่า', 'ครบกำหนด'], rows };
  }
  return { headers: ['รหัส', 'ชื่อ', 'คงเหลือ'], rows: items.map(i => [i.item_code, i.name, i.qty]) };
}
