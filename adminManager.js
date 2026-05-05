// ============================================================
// adminManager.js — Ms_ThoXie Admin Panel
// Real-time admin dashboard powered by Supabase.
// Handles: Orders, Pending, Users, Notifications, Settings, Dashboard
// ============================================================
// Usage in admin.html:
//   <script type="module" src="adminManager.js"></script>
// ============================================================

import { supabase } from './supabaseClient.js';

// ── Constants ────────────────────────────────────────────────
const OWNER_EMAIL = 'moremimantema@gmail.com';

// ── State ────────────────────────────────────────────────────
let currentUser  = null;
let isOwner      = false;
let isAdmin      = false;
let allOrders    = [];
let allUsers     = [];

const _subs = {};

// ============================================================
// BOOT
// ============================================================

async function boot() {
  await checkAccess();
}

// ============================================================
// ACCESS GUARD
// ============================================================

async function checkAccess() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { window.location.replace('login.html'); return; }

  currentUser = session.user;
  const email = currentUser.email || '';
  isOwner     = email === OWNER_EMAIL;

  if (isOwner) {
    isAdmin = true;
  } else {
    const meta = currentUser.user_metadata || {};
    if (meta.role === 'admin' || meta.role === 'owner') {
      isAdmin = true;
    } else {
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', currentUser.id)
          .maybeSingle();
        if (profile && ['admin', 'owner'].includes(profile.role)) {
          isAdmin = true;
          if (profile.role === 'owner') isOwner = true;
        }
      } catch (_) {}
    }
  }

  if (!isAdmin) {
    document.getElementById('accessGuard').style.display = 'flex';
    return;
  }

  document.getElementById('accessGuard').style.display = 'none';
  initAdmin();
}

// ============================================================
// INIT
// ============================================================

function initAdmin() {
  document.querySelectorAll('.sidebar-link[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sidebar-link').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
      const tab = btn.dataset.tab;
      if (tab === 'dashboard')     renderDashboard();
      if (tab === 'orders')        renderOrdersTab();
      if (tab === 'pending')       renderPendingTab();
      if (tab === 'users')         renderUsersTab();
      if (tab === 'notifications') renderNotificationsTab();
      if (tab === 'settings')      initSettingsTab();
    });
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await supabase.auth.signOut();
    window.location.replace('login.html');
  });

  document.getElementById('notifBtn').addEventListener('click', () => {
    document.querySelectorAll('.sidebar-link').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelector('[data-tab="notifications"]').classList.add('active');
    document.getElementById('tab-notifications').classList.add('active');
    renderNotificationsTab();
  });

  document.getElementById('orderSearch')?.addEventListener('input', filterOrders);
  document.getElementById('orderStatusFilter')?.addEventListener('change', filterOrders);
  document.getElementById('userSearch')?.addEventListener('input', filterUsers);

  fetchAllData().then(() => {
    renderDashboard();
    checkUnreadDot();
  });

  startRealtime();
  initSettingsTab();
}

// ============================================================
// DATA FETCHING
// ============================================================

async function fetchAllData() {
  await Promise.all([fetchOrders(), fetchUsers()]);
}

async function fetchOrders() {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });
  if (!error) allOrders = data || [];
}

async function fetchUsers() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (!error) allUsers = data || [];
}

// ============================================================
// REAL-TIME SUBSCRIPTIONS
// ============================================================

function startRealtime() {
  _subs.orders = supabase
    .channel('rt-orders')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, async (payload) => {
      await fetchOrders();
      renderDashboard();
      if (isTabActive('orders'))  renderOrdersTab();
      if (isTabActive('pending')) renderPendingTab();

      if (payload.eventType === 'INSERT') {
        const o = payload.new;
        await supabase.from('notifications').insert({
          type:    'new_order',
          title:   `New Order — ${o.order_number || o.id}`,
          message: `${o.customer_name || 'A customer'} placed an order for R${(o.total_amount || o.total_price || 0).toFixed(0)}`,
          is_read: false,
          created_at: new Date().toISOString(),
        });
        showToast('success', 'New Order', `${o.customer_name || 'Customer'} — R${(o.total_amount || 0).toFixed(0)}`);
        checkUnreadDot();
      }

      if (payload.eventType === 'UPDATE' && isTabActive('orders')) {
        renderOrdersTab();
      }
    })
    .subscribe();

  _subs.profiles = supabase
    .channel('rt-profiles')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'profiles' }, async () => {
      await fetchUsers();
      renderDashboard();
      if (isTabActive('users')) renderUsersTab();
    })
    .subscribe();

  _subs.cart = supabase
    .channel('rt-cart')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cart_items' }, () => {
      renderDashboard();
      if (isTabActive('pending')) renderPendingTab();
    })
    .subscribe();

  _subs.notifs = supabase
    .channel('rt-notifs')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
      checkUnreadDot();
      if (isTabActive('notifications')) renderNotificationsTab();
    })
    .subscribe();

  _subs.settings = supabase
    .channel('rt-settings')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => {
      broadcastSettingsUpdate();
    })
    .subscribe();
}

function isTabActive(tab) {
  return document.getElementById('tab-' + tab)?.classList.contains('active');
}

// ============================================================
// DASHBOARD
// ============================================================

async function renderDashboard() {
  document.getElementById('lastRefresh').textContent =
    'Refreshed: ' + new Date().toLocaleTimeString('en-ZA');

  const totalOrders  = allOrders.length;
  const revenue      = allOrders
    .filter(o => ['confirmed', 'shipped', 'delivered'].includes(o.status))
    .reduce((s, o) => s + (o.total_amount || o.total_price || 0), 0);
  const pendingCount = allOrders.filter(o => o.status === 'pending').length;
  const userCount    = allUsers.length;

  document.getElementById('statOrders').textContent  = totalOrders;
  document.getElementById('statRevenue').textContent = 'R' + revenue.toFixed(0);
  document.getElementById('statUsers').textContent   = userCount;
  document.getElementById('statPending').textContent = pendingCount;

  const recent = [...allOrders].slice(0, 10);
  renderOrderRows('recentOrdersBody', recent, false);
}

// ============================================================
// ORDERS TAB
// ============================================================

function renderOrdersTab() {
  renderOrderRows('ordersBody', allOrders, true);
}

function filterOrders() {
  const q  = (document.getElementById('orderSearch')?.value || '').toLowerCase();
  const st = document.getElementById('orderStatusFilter')?.value || '';
  const filtered = allOrders.filter(o => {
    const matchQ = !q ||
      (o.customer_name  || '').toLowerCase().includes(q) ||
      (o.order_number   || '').toLowerCase().includes(q) ||
      (o.customer_email || '').toLowerCase().includes(q);
    const matchS = !st || o.status === st;
    return matchQ && matchS;
  });
  renderOrderRows('ordersBody', filtered, true);
}

function renderOrderRows(tbodyId, orders, showEmail) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  if (!orders.length) {
    tbody.innerHTML = `<tr><td colspan="${showEmail ? 8 : 7}" style="text-align:center;padding:40px;color:var(--muted);">No orders found.</td></tr>`;
    return;
  }
  tbody.innerHTML = orders.map(o => {
    const items       = Array.isArray(o.items) ? o.items : [];
    const itemSummary = items.slice(0, 2).map(i => i.name || i.product_name || 'Item').join(', ')
      + (items.length > 2 ? ` +${items.length - 2}` : '');
    const total = (o.total_amount || o.total_price || 0);
    return `<tr>
      <td style="font-family:'Playfair Display',serif;font-size:0.8rem;color:var(--green);">${o.order_number || '—'}</td>
      <td>${o.customer_name || '—'}</td>
      ${showEmail ? `<td style="color:var(--muted);font-size:0.78rem;">${o.customer_email || '—'}</td>` : ''}
      <td style="color:var(--muted);font-size:0.78rem;">${itemSummary || '—'}</td>
      <td style="color:var(--gold);font-weight:700;">R${total.toFixed(0)}</td>
      <td>${statusBadge(o.status || 'pending')}</td>
      <td style="color:var(--muted);font-size:0.78rem;">${fmt(o.created_at)}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="action-btn" onclick="window._admin.viewOrder('${o.id}')">View</button>
          <button class="action-btn green" onclick="window._admin.updateOrderStatus('${o.id}','confirmed')">✓ Confirm</button>
          <button class="action-btn blue"  onclick="window._admin.updateOrderStatus('${o.id}','shipped')">Ship</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ============================================================
// PENDING TAB
// ============================================================

async function renderPendingTab() {
  const tbody = document.getElementById('pendingBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="7" class="loading-row"><span class="spinner"></span>Loading…</td></tr>';

  const pendingOrders = allOrders.filter(o => o.status === 'pending');

  const { data: cartItems } = await supabase
    .from('cart_items')
    .select('*, profiles(email, full_name)')
    .order('created_at', { ascending: false })
    .limit(50);

  const rows = [];

  pendingOrders.forEach(o => {
    rows.push(`<tr>
      <td style="font-family:'Playfair Display',serif;color:var(--green);">${o.order_number || '—'}</td>
      <td>${o.customer_name || '—'}</td>
      <td style="color:var(--muted);">${o.customer_phone || '—'}</td>
      <td style="color:var(--gold);font-weight:700;">R${(o.total_amount || o.total_price || 0).toFixed(0)}</td>
      <td style="font-family:monospace;color:var(--blue);">${o.order_number || '—'}</td>
      <td style="color:var(--muted);font-size:0.78rem;">${fmtTime(o.created_at)}</td>
      <td>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="action-btn green" onclick="window._admin.updateOrderStatus('${o.id}','confirmed')">✓ Confirm EFT</button>
          <button class="action-btn red"   onclick="window._admin.updateOrderStatus('${o.id}','cancelled')">Cancel</button>
          <button class="action-btn"       onclick="window._admin.openNotifyModal('${o.customer_email}','${o.customer_name}','${o.order_number}')">Notify</button>
        </div>
      </td>
    </tr>`);
  });

  (cartItems || []).forEach(c => {
    const userName  = c.profiles?.full_name || '—';
    const userEmail = c.profiles?.email || '—';
    rows.push(`<tr style="opacity:0.7;">
      <td style="color:var(--muted);font-size:0.75rem;font-style:italic;">Cart item</td>
      <td>${userName}</td>
      <td style="color:var(--muted);font-size:0.78rem;">${userEmail}</td>
      <td style="color:var(--gold);">${c.name || '—'} ×${c.quantity || 1}</td>
      <td style="color:var(--muted);">—</td>
      <td style="color:var(--muted);font-size:0.78rem;">${fmtTime(c.created_at)}</td>
      <td><span style="color:#555;font-size:0.75rem;">In cart</span></td>
    </tr>`);
  });

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--muted);">No pending orders 🎉</td></tr>';
    return;
  }
  tbody.innerHTML = rows.join('');
}

// ============================================================
// UPDATE ORDER STATUS
// ============================================================

async function updateOrderStatus(orderId, status) {
  const { error } = await supabase
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId);

  if (error) { showToast('error', 'Update Failed', error.message); return; }
  showToast('success', 'Order Updated', `Status set to "${status}"`);

  const idx = allOrders.findIndex(o => o.id === orderId);
  if (idx >= 0) { allOrders[idx].status = status; allOrders[idx].updated_at = new Date().toISOString(); }

  renderDashboard();
  if (isTabActive('orders'))  renderOrdersTab();
  if (isTabActive('pending')) renderPendingTab();
}

// ============================================================
// VIEW ORDER DETAIL MODAL
// ============================================================

async function viewOrder(orderId) {
  const o = allOrders.find(x => x.id === orderId);
  if (!o) return;
  const items = Array.isArray(o.items) ? o.items : [];

  document.getElementById('orderModalTitle').textContent = `Order ${o.order_number || orderId}`;
  document.getElementById('orderModalBody').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px;">
      <div>
        <div style="font-size:0.7rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--muted);margin-bottom:10px;">Customer</div>
        ${detailRow('Name',    o.customer_name  || '—')}
        ${detailRow('Email',   o.customer_email || '—')}
        ${detailRow('Phone',   o.customer_phone || '—')}
      </div>
      <div>
        <div style="font-size:0.7rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--muted);margin-bottom:10px;">Delivery</div>
        ${detailRow('Address',  o.delivery_address  || '—')}
        ${detailRow('City',     o.delivery_city     || '—')}
        ${detailRow('Province', o.delivery_province || '—')}
        ${detailRow('Postal',   o.delivery_postal   || '—')}
      </div>
    </div>
    <div style="font-size:0.7rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--muted);margin-bottom:10px;">Items Ordered</div>
    <div style="background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:10px;overflow:hidden;margin-bottom:16px;">
      ${items.map(i => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.04);font-size:0.84rem;">
          <span>${i.name || i.product_name || 'Item'}</span>
          <span style="color:var(--muted);">×${i.quantity || 1}</span>
          <span style="color:var(--gold);font-weight:600;">R${((i.price_num || i.priceNum || i.price || 0) * (i.quantity || 1)).toFixed(0)}</span>
        </div>
      `).join('')}
      <div style="padding:10px 14px;display:flex;justify-content:space-between;font-weight:700;font-size:0.9rem;">
        <span style="color:var(--muted);">Total</span>
        <span style="color:var(--gold);">R${(o.total_amount || o.total_price || 0).toFixed(0)}</span>
      </div>
    </div>
    <div style="font-size:0.7rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--muted);margin-bottom:10px;">Update Status</div>
    <select class="modal-select" id="modalStatusSelect">
      ${['pending','confirmed','shipped','delivered','cancelled'].map(s =>
        `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`
      ).join('')}
    </select>
  `;

  document.getElementById('orderModalAction').onclick = async () => {
    const newStatus = document.getElementById('modalStatusSelect').value;
    await updateOrderStatus(orderId, newStatus);
    closeModal('orderModal');
  };
  document.getElementById('orderModal').classList.add('open');
}

function detailRow(label, value) {
  return `<div class="order-detail-row">
    <span class="order-detail-label">${label}</span>
    <span class="order-detail-value">${value}</span>
  </div>`;
}

// ============================================================
// USERS TAB
// ============================================================

function renderUsersTab() {
  _renderUsers(allUsers);
}

function filterUsers() {
  const q = (document.getElementById('userSearch')?.value || '').toLowerCase();
  _renderUsers(allUsers.filter(u =>
    (u.email     || '').toLowerCase().includes(q) ||
    (u.full_name || '').toLowerCase().includes(q)
  ));
}

function _renderUsers(users) {
  const tbody = document.getElementById('usersBody');
  if (!tbody) return;
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--muted);">No users found.</td></tr>';
    return;
  }
  tbody.innerHTML = users.map(u => {
    const role        = u.email === OWNER_EMAIL ? 'owner' : (u.role || 'user');
    const canEditRole = isOwner && u.email !== OWNER_EMAIL;
    return `<tr>
      <td style="font-size:0.82rem;">${u.email || '—'}</td>
      <td>${u.full_name || '—'}</td>
      <td><span class="badge ${role}">${role}</span></td>
      <td style="color:var(--muted);font-size:0.78rem;">${fmt(u.created_at)}</td>
      <td style="color:var(--muted);">${u.order_count || 0}</td>
      <td>
        ${canEditRole ? `
          <select class="filter-select" style="padding:5px 8px;font-size:0.76rem;"
            onchange="window._admin.setUserRole('${u.id}', this.value)">
            <option value="user"  ${role === 'user'  ? 'selected' : ''}>User</option>
            <option value="admin" ${role === 'admin' ? 'selected' : ''}>Admin</option>
          </select>
        ` : `<span style="color:var(--muted);font-size:0.78rem;">${role === 'owner' ? 'Owner (protected)' : '—'}</span>`}
      </td>
    </tr>`;
  }).join('');
}

async function setUserRole(userId, role) {
  if (!isOwner) { showToast('error', 'Access Denied', 'Only the owner can change roles.'); return; }
  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
  if (error) { showToast('error', 'Failed', error.message); return; }
  showToast('success', 'Role Updated', `User role set to "${role}"`);
  const idx = allUsers.findIndex(u => u.id === userId);
  if (idx >= 0) allUsers[idx].role = role;
  renderUsersTab();
}

// ============================================================
// NOTIFICATIONS TAB
// ============================================================

async function renderNotificationsTab() {
  const list = document.getElementById('notifList');
  if (!list) return;
  list.innerHTML = '<div class="loading-row"><span class="spinner"></span>Loading…</div>';

  const { data } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  const notifs = data || [];
  if (!notifs.length) {
    list.innerHTML = '<div style="text-align:center;padding:40px;color:var(--muted);">No notifications yet.</div>';
    return;
  }

  list.innerHTML = notifs.map(n => `
    <div style="background:var(--card-bg);border:1px solid ${n.is_read ? 'var(--border)' : 'rgba(76,175,26,0.3)'};border-radius:12px;padding:16px 18px;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
      <div>
        <div style="font-weight:600;font-size:0.88rem;color:var(--white);margin-bottom:4px;">${n.title || 'Notification'}</div>
        <div style="font-size:0.8rem;color:var(--muted);line-height:1.5;">${n.message || ''}</div>
        <div style="font-size:0.72rem;color:#555;margin-top:6px;">${fmtTime(n.created_at)}</div>
      </div>
      ${!n.is_read
        ? `<button class="action-btn green" style="flex-shrink:0;" onclick="window._admin.markRead('${n.id}')">Mark read</button>`
        : '<span style="color:#555;font-size:0.75rem;flex-shrink:0;">Read</span>'
      }
    </div>
  `).join('');

  checkUnreadDot();
}

async function markRead(id) {
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  renderNotificationsTab();
}

async function markAllRead() {
  await supabase.from('notifications').update({ is_read: true }).eq('is_read', false);
  renderNotificationsTab();
}

async function checkUnreadDot() {
  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);
  document.getElementById('notifDot')?.classList.toggle('show', (count || 0) > 0);
}

// ============================================================
// NOTIFY MODAL
// ============================================================

function openNotifyModal(email, name, orderNum) {
  document.getElementById('notifyEmail').value   = email   || '';
  document.getElementById('notifySubject').value = orderNum ? `Your order ${orderNum} — Ms_ThoXie` : 'Message from Ms_ThoXie';
  document.getElementById('notifyMessage').value = name ? `Dear ${name},\n\n` : '';
  document.getElementById('notifyModal').classList.add('open');
}

async function sendNotification() {
  const email   = document.getElementById('notifyEmail').value;
  const subject = document.getElementById('notifySubject').value;
  const message = document.getElementById('notifyMessage').value;
  if (!message.trim()) { showToast('error', 'Empty Message', 'Please write a message first.'); return; }

  const { error } = await supabase.from('notifications').insert({
    type:            'admin_message',
    title:           subject,
    message:         `To: ${email} — ${message}`,
    is_read:         false,
    recipient_email: email,
    created_at:      new Date().toISOString(),
  });

  if (error) { showToast('error', 'Failed', error.message); return; }
  showToast('success', 'Notification Sent', `Message queued for ${email}`);
  closeModal('notifyModal');
  renderNotificationsTab();
}

// ============================================================
// SETTINGS TAB
// ============================================================

const SETTINGS_DEFAULTS = {
  biz_name:     'Ms_ThoXie Lifestyle Brand',
  biz_email:    'moremimantema@gmail.com',
  biz_phone:    '+27 73 319 7792',
  bank_name:    'FNB',
  bank_holder:  'Ms Moremi Mantema',
  bank_account: '62941234567',
  bank_branch:  '250655',
  owner_email:  'moremimantema@gmail.com',
};

async function initSettingsTab() {
  let settings = { ...SETTINGS_DEFAULTS };
  try {
    const { data } = await supabase.from('settings').select('key, value');
    if (data && data.length) {
      data.forEach(row => { settings[row.key] = row.value; });
    }
  } catch (_) {}

  const map = {
    bizName:     'biz_name',
    bizEmail:    'biz_email',
    bizPhone:    'biz_phone',
    bankName:    'bank_name',
    bankHolder:  'bank_holder',
    bankAccount: 'bank_account',
    bankBranch:  'bank_branch',
    ownerEmail:  'owner_email',
  };
  Object.entries(map).forEach(([elId, key]) => {
    const el = document.getElementById(elId);
    if (el && settings[key] !== undefined) el.value = settings[key];
  });
}

async function saveSettings() {
  const map = {
    bizName:     'biz_name',
    bizEmail:    'biz_email',
    bizPhone:    'biz_phone',
    bankName:    'bank_name',
    bankHolder:  'bank_holder',
    bankAccount: 'bank_account',
    bankBranch:  'bank_branch',
    ownerEmail:  'owner_email',
  };

  const rows = Object.entries(map).map(([elId, key]) => ({
    key,
    value: document.getElementById(elId)?.value || '',
  }));

  const { error } = await supabase
    .from('settings')
    .upsert(rows, { onConflict: 'key' });

  const msgEl = document.getElementById('settingsSaveMsg');
  if (error) {
    if (msgEl) { msgEl.style.color = 'var(--red)'; msgEl.textContent = '✗ ' + error.message; }
    showToast('error', 'Save Failed', error.message);
  } else {
    if (msgEl) { msgEl.style.color = 'var(--green)'; msgEl.textContent = '✓ Settings saved!'; }
    showToast('success', 'Settings Saved', 'Changes will reflect site-wide.');
  }
  if (msgEl) setTimeout(() => { msgEl.textContent = ''; }, 3500);
}

async function broadcastSettingsUpdate() {
  try {
    const { data } = await supabase.from('settings').select('key, value');
    if (!data) return;
    const s = {};
    data.forEach(row => { s[row.key] = row.value; });
    document.querySelectorAll('[data-setting]').forEach(el => {
      const key = el.dataset.setting;
      if (s[key] !== undefined) el.textContent = s[key];
    });
    window.dispatchEvent(new CustomEvent('thoxie:settings', { detail: s }));
  } catch (_) {}
}

// ============================================================
// HELPERS
// ============================================================

function statusBadge(s) {
  return `<span class="badge ${s}">${s}</span>`;
}

function fmt(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtTime(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function showToast(type, title, msg) {
  const c = document.getElementById('toastContainer');
  if (!c) return;
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = `<span class="toast-icon">${type === 'success' ? '✅' : '❌'}</span>
    <div class="toast-text"><h4>${title}</h4><p>${msg}</p></div>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

// ============================================================
// EXPOSE globals for inline onclick attributes in admin.html
// ============================================================

window._admin = {
  updateOrderStatus,
  viewOrder,
  setUserRole,
  markRead,
  markAllRead,
  openNotifyModal,
  sendNotification,
  saveSettings,
  loadDashboard:       renderDashboard,
  loadOrders:          renderOrdersTab,
  loadPending:         renderPendingTab,
  loadUsers:           renderUsersTab,
  loadNotifications:   renderNotificationsTab,
  closeModal,
  filterOrders,
  filterUsers,
};

// Legacy individual globals
window.updateOrderStatus  = updateOrderStatus;
window.viewOrder          = viewOrder;
window.setUserRole        = setUserRole;
window.markRead           = markRead;
window.markAllRead        = markAllRead;
window.openNotifyModal    = openNotifyModal;
window.sendNotification   = sendNotification;
window.saveSettings       = saveSettings;
window.loadDashboard      = renderDashboard;
window.loadOrders         = renderOrdersTab;
window.loadPending        = renderPendingTab;
window.loadUsers          = renderUsersTab;
window.loadNotifications  = renderNotificationsTab;
window.closeModal         = closeModal;
window.filterOrders       = filterOrders;
window.filterUsers        = filterUsers;

// ============================================================
// BOOT
// ============================================================

boot();