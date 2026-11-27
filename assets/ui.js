// ============================================================
// ui.js — Shared UI Components (Toast, Modal, Nav, Cards, etc.)
// ============================================================

const UI = {
  // ════════════════════════════════════════
  // Toast Notification
  // ════════════════════════════════════════
  showToast(message, type = 'info', duration = 3000) {
    const colors = { success: '#10B981', error: '#EF4444', warning: '#F59E0B', info: '#3B82F6' };
    const icons = { success: 'check-circle', error: 'x-circle', warning: 'alert-triangle', info: 'info' };

    // ลบ toast เดิม
    document.querySelectorAll('.stc-toast').forEach(t => t.remove());

    const toast = document.createElement('div');
    toast.className = 'stc-toast';
    toast.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;padding:12px 20px;background:${colors[type]};color:#fff;
        border-radius:12px;font-size:14px;font-weight:500;box-shadow:0 8px 32px rgba(0,0,0,0.15);
        max-width:90vw;margin:0 auto;animation:slideUp .3s ease">
        <i data-lucide="${icons[type]}" style="width:20px;height:20px;flex-shrink:0"></i>
        <span>${message}</span>
      </div>`;
    toast.style.cssText = 'position:fixed;bottom:80px;left:0;right:0;z-index:9999;text-align:center;padding:0 16px';
    document.body.appendChild(toast);
    lucide.createIcons({ nodes: [toast] });
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity .3s'; setTimeout(() => toast.remove(), 300); }, duration);
  },

  // ════════════════════════════════════════
  // Confirmation Modal
  // ════════════════════════════════════════
  showModal(title, message, onConfirm, confirmText = 'ยืนยัน', cancelText = 'ยกเลิก') {
    document.querySelectorAll('.stc-modal-overlay').forEach(m => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'stc-modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px;animation:fadeIn .2s ease';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:24px;max-width:360px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,0.2)">
        <h3 style="margin:0 0 8px;font-size:18px;font-weight:700;color:#1F2937">${title}</h3>
        <p style="margin:0 0 20px;font-size:14px;color:#6B7280;line-height:1.5">${message}</p>
        <div style="display:flex;gap:10px;justify-content:flex-end">
          <button class="stc-modal-cancel" style="padding:10px 20px;border-radius:10px;border:1px solid #E5E7EB;background:#fff;font-size:14px;font-weight:500;cursor:pointer;color:#6B7280">${cancelText}</button>
          <button class="stc-modal-confirm" style="padding:10px 20px;border-radius:10px;border:none;background:#EF4444;color:#fff;font-size:14px;font-weight:600;cursor:pointer">${confirmText}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.stc-modal-cancel').onclick = () => overlay.remove();
    overlay.querySelector('.stc-modal-confirm').onclick = () => { overlay.remove(); if (onConfirm) onConfirm(); };
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  },

  // ════════════════════════════════════════
  // Skeleton Loader
  // ════════════════════════════════════════
  showSkeleton(container, count = 3) {
    let html = '';
    for (let i = 0; i < count; i++) {
      html += `<div class="skeleton-card"><div class="skeleton-line w-40"></div><div class="skeleton-line w-70"></div><div class="skeleton-line w-55"></div></div>`;
    }
    container.innerHTML = html;
  },

  hideSkeleton(container) {
    container.querySelectorAll('.skeleton-card').forEach(el => el.remove());
  },

  // ════════════════════════════════════════
  // Page Header
  // ════════════════════════════════════════
  renderHeader(title, showBack = true) {
    const user = Auth.getUser();
    return `
    <header class="page-header">
      <div class="header-left">
        ${showBack ? `<button onclick="history.back()" class="btn-icon"><i data-lucide="arrow-left"></i></button>` : ''}
        <h1 class="header-title">${title}</h1>
      </div>
      <div class="header-right">
        ${user ? `<span class="header-user">${user.full_name}</span>
        <button onclick="Auth.logout()" class="btn-icon" title="ออกจากระบบ"><i data-lucide="log-out"></i></button>` : ''}
      </div>
    </header>`;
  },

  // ════════════════════════════════════════
  // Bottom Navigation
  // ════════════════════════════════════════
  renderBottomNav(activePage = '') {
    const items = CONFIG.NAV_ITEMS;
    let html = '<nav class="bottom-nav">';
    items.forEach(item => {
      const isActive = activePage === item.id;
      if (item.fab) {
        html += `<a href="${item.href}" class="nav-item nav-fab" title="${item.label}">
          <div class="fab-circle"><i data-lucide="${item.icon}"></i></div>
          <span>${item.label}</span></a>`;
      } else {
        html += `<a href="${item.href}" class="nav-item ${isActive ? 'active' : ''}" title="${item.label}">
          <i data-lucide="${item.icon}"></i><span>${item.label}</span></a>`;
      }
    });
    html += '</nav>';
    return html;
  },

  // ════════════════════════════════════════
  // Status Badge
  // ════════════════════════════════════════
  renderBadge(status) {
    const label = CONFIG.STATUS_LABELS[status] || status;
    const color = CONFIG.STATUS_COLORS[status] || '#6B7280';
    return `<span class="badge" style="background:${color}15;color:${color};border:1px solid ${color}30">${label}</span>`;
  },

  // ════════════════════════════════════════
  // Action Badge
  // ════════════════════════════════════════
  renderActionBadge(action) {
    const label = CONFIG.ACTION_LABELS[action] || action;
    const color = CONFIG.ACTION_COLORS[action] || '#6B7280';
    return `<span class="badge" style="background:${color}15;color:${color};border:1px solid ${color}30">${label}</span>`;
  },

  // ════════════════════════════════════════
  // Item Card (ใช้ในหน้า items.html)
  // ════════════════════════════════════════
  renderItemCard(item) {
    const catLabel = CONFIG.CATEGORY_LABELS[item.category] || item.category;
    const catColor = CONFIG.CATEGORY_COLORS[item.category] || '#6B7280';
    const statusHtml = item.status ? UI.renderBadge(item.status) : '';
    const qtyText = item.qty !== undefined ? `จำนวน: ${item.qty} ${item.unit || ''}` : '';

    return `
    <a href="item-detail.html?code=${encodeURIComponent(item.item_code)}" class="item-card md:hidden">
      <div class="item-card-img">
        ${item.photo_url ? `<img src="${item.photo_url}" alt="${item.name}" loading="lazy">` : `<i data-lucide="${CONFIG.CATEGORY_ICONS[item.category] || 'package'}"></i>`}
      </div>
      <div class="item-card-body">
        <div class="item-card-top">
          <span class="item-code">${item.item_code}</span>
          <span class="cat-badge" style="background:${catColor}15;color:${catColor}">${catLabel}</span>
        </div>
        <h3 class="item-name">${item.name}</h3>
        <div class="item-card-bottom">
          <span class="item-qty">${qtyText}</span>
          ${statusHtml}
        </div>
      </div>
    </a>`;
  },

  // ════════════════════════════════════════
  // Item Table Row (ใช้ในจอใหญ่)
  // ════════════════════════════════════════
  renderItemsTable(itemsList) {
    return `
    <div class="hidden md:block overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-sm">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-500 uppercase tracking-wider">
            <th class="px-5 py-3.5">รหัส</th>
            <th class="px-5 py-3.5">รายการสินค้า</th>
            <th class="px-5 py-3.5">หมวดหมู่</th>
            <th class="px-5 py-3.5">คงเหลือ</th>
            <th class="px-5 py-3.5">สถานะ</th>
            <th class="px-5 py-3.5 text-right">จัดการ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 text-sm text-slate-700">
          ${itemsList.map(item => {
            const catLabel = CONFIG.CATEGORY_LABELS[item.category] || item.category;
            const catColor = CONFIG.CATEGORY_COLORS[item.category] || '#6B7280';
            const statusHtml = item.status ? UI.renderBadge(item.status) : '<span class="text-slate-300">-</span>';
            const isLow = ['consumable', 'gas'].includes(item.category) && Number(item.qty) <= (Number(item.reorder_point) || 5);
            const qtyHtml = item.qty !== undefined
              ? `<span class="font-bold ${isLow ? 'text-red-600' : 'text-slate-800'}">${UI.formatNumber(item.qty)}</span> <span class="text-xs text-slate-400">${item.unit || ''}</span>`
              : '-';

            return `
            <tr class="hover:bg-orange-50/40 transition-colors">
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500">${item.item_code}</td>
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                    ${item.photo_url ? `<img src="${item.photo_url}" class="w-full h-full object-cover" loading="lazy">` : `<i data-lucide="${CONFIG.CATEGORY_ICONS[item.category] || 'package'}" class="w-4 h-4 text-slate-400"></i>`}
                  </div>
                  <span class="font-semibold text-slate-900">${item.name}</span>
                </div>
              </td>
              <td class="px-5 py-3.5">
                <span class="cat-badge" style="background:${catColor}15;color:${catColor}">${catLabel}</span>
              </td>
              <td class="px-5 py-3.5">${qtyHtml}</td>
              <td class="px-5 py-3.5">${statusHtml}</td>
              <td class="px-5 py-3.5 text-right">
                <a href="item-detail.html?code=${encodeURIComponent(item.item_code)}" class="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg transition-colors">รายละเอียด →</a>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  },

  // ════════════════════════════════════════
  // Export CSV (เปิดใน Excel รองรับภาษาไทย)
  // ════════════════════════════════════════
  exportCSV(filename, headers, rows) {
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // ════════════════════════════════════════
  // Empty State
  // ════════════════════════════════════════
  renderEmptyState(message = 'ไม่พบข้อมูล', ctaText = '', ctaHref = '') {
    return `
    <div class="empty-state">
      <i data-lucide="inbox" style="width:64px;height:64px;color:#D1D5DB"></i>
      <p>${message}</p>
      ${ctaText ? `<a href="${ctaHref}" class="btn btn-primary">${ctaText}</a>` : ''}
    </div>`;
  },

  // ════════════════════════════════════════
  // Format Helpers
  // ════════════════════════════════════════
  formatDate(dateStr) {
    if (!dateStr) return '-';
    return dayjs(dateStr).locale('th').format('D MMM BB');  // ใช้ plugin buddhistEra
  },

  formatDateTime(dateStr) {
    if (!dateStr) return '-';
    return dayjs(dateStr).locale('th').format('D MMM BB HH:mm');
  },

  formatNumber(n) {
    if (n === null || n === undefined) return '-';
    return Number(n).toLocaleString('th-TH');
  },

  formatCurrency(n) {
    if (n === null || n === undefined) return '-';
    return Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ฿';
  },

  // ════════════════════════════════════════
  // Loading Button State
  // ════════════════════════════════════════
  setBtnLoading(btn, loading = true) {
    if (loading) {
      btn.dataset.origText = btn.innerHTML;
      btn.innerHTML = '<span class="spinner"></span> กำลังดำเนินการ...';
      btn.disabled = true;
    } else {
      btn.innerHTML = btn.dataset.origText || btn.innerHTML;
      btn.disabled = false;
    }
  },

  // ════════════════════════════════════════
  // Desktop Sidebar (Dark Slate Pro)
  // ════════════════════════════════════════
  renderDesktopSidebar(activePage = '') {
    const user = Auth.getUser();
    const role = user?.role || 'Worker';
    const links = [
      { id: 'home',     icon: 'layout-dashboard', label: 'หน้าหลัก',       href: 'dashboard.html',    roles: ['Admin','Store','Worker'] },
      { id: 'items',    icon: 'package',          label: 'รายการของทั้งหมด', href: 'items.html',       roles: ['Admin','Store','Worker'] },
      { id: 'scan',     icon: 'scan-line',        label: 'สแกน QR / บาร์โค้ด', href: 'scan.html',      roles: ['Admin','Store','Worker'] },
      { id: 'withdraw', icon: 'package-minus',    label: 'เบิกของ / จ่ายของ', href: 'withdraw.html',   roles: ['Admin','Store'] },
      { id: 'return',   icon: 'package-plus',     label: 'รับคืนของ',      href: 'return.html',       roles: ['Admin','Store'] },
      { id: 'history',  icon: 'history',          label: 'ประวัติเคลื่อนไหว', href: 'transactions.html', roles: ['Admin','Store','Worker'] },
      { id: 'alerts',   icon: 'bell-ring',        label: 'การแจ้งเตือน',   href: 'alerts.html',       roles: ['Admin','Store'] },
      { id: 'reports',  icon: 'file-bar-chart',   label: 'รายงานสรุป',     href: 'reports.html',      roles: ['Admin','Store'] },
      { id: 'users',    icon: 'users',            label: 'จัดการผู้ใช้',    href: 'users.html',        roles: ['Admin'] },
      { id: 'profile',  icon: 'settings',         label: 'ตั้งค่าระบบ',     href: 'settings.html',     roles: ['Admin'] },
    ].filter(l => l.roles.includes(role));

    const initials = (user?.full_name || user?.username || 'U').trim().slice(0, 2).toUpperCase();

    let html = `
    <aside class="desktop-sidebar">
      <div style="display:flex;align-items:center;gap:11px;margin-bottom:24px;padding:4px 8px">
        <div style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#FF6B35,#EA580C);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(234,88,12,0.35);flex-shrink:0">
          <i data-lucide="hard-hat" style="width:20px;height:20px;color:#fff"></i>
        </div>
        <div style="min-width:0">
          <h2 style="font-size:14px;font-weight:800;color:#F8FAFC;line-height:1.2;letter-spacing:0.3px">STORE TUNNEL CK</h2>
          <span style="font-size:11px;color:#94A3B8">MRT Purple Line Store</span>
        </div>
      </div>
      <div style="flex:1;overflow-y:auto;padding-right:2px">`;

    links.forEach(item => {
      const isActive = activePage === item.id;
      html += `
        <a href="${item.href}" class="sidebar-link ${isActive ? 'active' : ''}" title="${item.label}">
          <i data-lucide="${item.icon}"></i>
          <span>${item.label}</span>
        </a>`;
    });

    html += `
      </div>
      <div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:14px;margin-top:12px">
        <div style="display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;background:rgba(255,255,255,0.04)">
          <div style="width:34px;height:34px;border-radius:10px;background:#1E293B;color:#FF8F66;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">${initials}</div>
          <div style="min-width:0;flex:1">
            <p style="font-size:12.5px;font-weight:600;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${user ? user.full_name : ''}</p>
            <p style="font-size:10.5px;color:#94A3B8">${user ? user.role : ''}</p>
          </div>
          <button onclick="Auth.logout()" title="ออกจากระบบ" style="width:30px;height:30px;border-radius:8px;border:none;background:rgba(239,68,68,0.12);color:#F87171;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0">
            <i data-lucide="log-out" style="width:15px;height:15px"></i>
          </button>
        </div>
      </div>
    </aside>`;
    return html;
  },

  // ════════════════════════════════════════
  // Init Page — เรียกทุกหน้า
  // ════════════════════════════════════════
  initPage(activePage) {
    // ใส่ Bottom Nav (สำหรับจอมือถือ)
    const navContainer = document.getElementById('bottom-nav');
    if (navContainer) {
      navContainer.innerHTML = this.renderBottomNav(activePage);
    }

    // ใส่ Desktop Sidebar (สำหรับจอคอม)
    let sidebarContainer = document.getElementById('desktop-sidebar-container');
    if (!sidebarContainer) {
      sidebarContainer = document.createElement('div');
      sidebarContainer.id = 'desktop-sidebar-container';
      document.body.prepend(sidebarContainer);
    }
    sidebarContainer.innerHTML = this.renderDesktopSidebar(activePage);

    // Init Lucide Icons
    if (window.lucide) lucide.createIcons();

    // Register PWA Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  },

  // ════════════════════════════════════════
  // POS Beep Sound (Web Audio API)
  // ════════════════════════════════════════
  playBeep(ok = true) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'sawtooth';
      osc.frequency.value = ok ? 1050 : 280;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, ok ? 90 : 180);
    } catch (e) {}
  },
};
