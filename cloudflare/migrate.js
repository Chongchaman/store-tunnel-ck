// Export all 4 Google Sheets tabs into cloudflare/seed.sql for D1 import
const fs = require('fs');
const path = require('path');

process.env.SPREADSHEET_ID = '1C5nxqCshPFE-f22DE4yb1USeU7LmzV__jwNLc2whaPM';
process.env.GOOGLE_CREDENTIALS_JSON = Buffer.from(
  fs.readFileSync('C:\\Users\\sitth\\sa-key.json', 'utf8').trim()
).toString('base64');

const { TABS, getSheetData } = require('../server/services/sheets');

function sqlVal(v, isNum = false) {
  if (isNum) {
    const n = Number(v);
    return (v === '' || v === null || v === undefined || isNaN(n)) ? '0' : String(n);
  }
  if (v === null || v === undefined) return "''";
  return "'" + String(v).replace(/'/g, "''") + "'";
}

(async () => {
  const lines = [];

  const users = await getSheetData(TABS.USERS);
  const userCols = ['id','username','password_hash','full_name','role','phone','active','token','token_expiry','created_at'];
  for (const u of users) {
    if (!u.username) continue;
    lines.push(`INSERT OR REPLACE INTO users (${userCols.join(',')}) VALUES (${userCols.map(c => sqlVal(u[c])).join(',')});`);
  }

  const items = await getSheetData(TABS.ITEMS);
  const itemCols = ['item_code','category','name','unit','photo_url','barcode_value','qty','status','supplier_company','supplier_contact','rent_date','due_date','rate_per_day','asset_code','cost','price_per_unit','reorder_point','tank_code','gas_type','size','level','owner_company','notes','created_at','updated_at'];
  const numItemCols = new Set(['qty','rate_per_day','cost','price_per_unit','reorder_point']);
  for (const it of items) {
    if (!it.item_code) continue;
    lines.push(`INSERT OR REPLACE INTO items (${itemCols.join(',')}) VALUES (${itemCols.map(c => sqlVal(it[c], numItemCols.has(c))).join(',')});`);
  }

  const txs = await getSheetData(TABS.TRANSACTIONS);
  const txCols = ['tx_id','datetime','item_code','item_category','action','qty_before','qty_change','qty_after','by_user','for_whom','job_ref','notes'];
  const numTxCols = new Set(['qty_before','qty_change','qty_after']);
  for (const tx of txs) {
    if (!tx.tx_id) continue;
    lines.push(`INSERT OR REPLACE INTO transactions (${txCols.join(',')}) VALUES (${txCols.map(c => sqlVal(tx[c], numTxCols.has(c))).join(',')});`);
  }

  const settings = await getSheetData(TABS.SETTINGS);
  for (const s of settings) {
    if (!s.key) continue;
    lines.push(`INSERT OR REPLACE INTO settings (key,value) VALUES (${sqlVal(s.key)},${sqlVal(s.value)});`);
  }

  const outPath = path.join(__dirname, 'seed.sql');
  fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
  console.log(`Generated ${outPath}: ${users.length} users, ${items.length} items, ${txs.length} transactions, ${settings.length} settings.`);
})();
