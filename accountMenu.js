// ── accountMenu.js ──
// Handles the Account dropdown menu across all pages.
// Replaces the Login nav link with Account button + dropdown when logged in.
// Load on every page: <script type="module" src="accountMenu.js"></script>

import { supabase } from './supabaseClient.js';

// ── Inject styles ──
const style = document.createElement('style');
style.textContent = `
  .account-nav-item { position: relative; }

  .account-btn {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 8px 16px;
    background: rgba(76,175,26,0.1);
    border: 1px solid rgba(76,175,26,0.3);
    border-radius: 6px;
    color: #f5f5f5;
    font-family: 'Outfit', sans-serif;
    font-size: 0.9rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    cursor: pointer;
    transition: background 0.2s, border-color 0.2s;
    white-space: nowrap;
  }

  .account-btn:hover,
  .account-nav-item:hover .account-btn {
    background: rgba(76,175,26,0.18);
    border-color: rgba(76,175,26,0.55);
    color: #fff;
  }

  .acct-avatar {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: linear-gradient(135deg, #4caf1a, #2d6e0f);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.65rem;
    font-weight: 800;
    color: #fff;
    flex-shrink: 0;
    letter-spacing: 0;
    font-family: 'Outfit', sans-serif;
  }

  .acct-chevron {
    font-size: 0.6rem;
    opacity: 0.7;
    transition: transform 0.25s;
    margin-left: 2px;
  }

  .account-nav-item:hover .acct-chevron { transform: rotate(180deg); }

  /* Dropdown */
  .account-dropdown {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    width: 260px;
    background: #161616;
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 14px;
    padding: 8px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.7), 0 0 0 1px rgba(76,175,26,0.08);
    opacity: 0;
    visibility: hidden;
    transform: translateY(-8px);
    transition: opacity 0.2s, transform 0.2s, visibility 0.2s;
    z-index: 500;
  }

  .account-nav-item:hover .account-dropdown {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  .acct-dd-header {
    padding: 12px 14px 14px;
    border-bottom: 1px solid rgba(255,255,255,0.07);
    margin-bottom: 6px;
  }

  .acct-dd-name {
    font-family: 'Playfair Display', serif;
    font-size: 0.95rem;
    font-weight: 700;
    color: #f5f5f5;
    margin-bottom: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .acct-dd-email {
    font-size: 0.75rem;
    color: #888;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .acct-dd-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 11px 14px;
    border-radius: 9px;
    color: #aaa;
    font-family: 'Outfit', sans-serif;
    font-size: 0.88rem;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
    background: none;
    border: none;
    width: 100%;
    text-align: left;
    letter-spacing: 0.01em;
  }

  .acct-dd-item:hover { background: rgba(255,255,255,0.06); color: #f5f5f5; }
  .acct-dd-item.danger:hover { background: rgba(255,80,80,0.08); color: #ff8080; }

  .acct-dd-icon {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: rgba(255,255,255,0.05);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.95rem;
    flex-shrink: 0;
    transition: background 0.15s;
  }

  .acct-dd-item:hover .acct-dd-icon { background: rgba(76,175,26,0.12); }
  .acct-dd-item.danger:hover .acct-dd-icon { background: rgba(255,80,80,0.1); }

  .acct-dd-divider {
    height: 1px;
    background: rgba(255,255,255,0.07);
    margin: 6px 8px;
  }

  /* Modals */
  .acct-modal-overlay {
    display: none;
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.75);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    z-index: 900;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .acct-modal-overlay.open { display: flex; }

  .acct-modal {
    background: #161616;
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 20px;
    width: 100%;
    max-width: 520px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: 0 32px 80px rgba(0,0,0,0.8);
    animation: acctModalIn 0.3s cubic-bezier(0.34,1.56,0.64,1);
  }

  @keyframes acctModalIn {
    from { transform: scale(0.92) translateY(20px); opacity: 0; }
    to   { transform: scale(1) translateY(0); opacity: 1; }
  }

  .acct-modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24px 28px 20px;
    border-bottom: 1px solid rgba(255,255,255,0.07);
  }

  .acct-modal-head h2 {
    font-family: 'Playfair Display', serif;
    font-size: 1.2rem;
    font-weight: 700;
    color: #f5f5f5;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .acct-modal-close {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: rgba(255,255,255,0.06);
    border: none;
    color: #aaa;
    font-size: 1rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s, color 0.2s;
    flex-shrink: 0;
  }

  .acct-modal-close:hover { background: rgba(255,80,80,0.1); color: #ff8080; }

  .acct-modal-body { padding: 24px 28px 28px; }

  .acct-profile-avatar {
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background: linear-gradient(135deg, #4caf1a, #2d6e0f);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.8rem;
    font-weight: 800;
    color: #fff;
    border: 3px solid rgba(76,175,26,0.3);
    margin: 0 auto 20px;
    font-family: 'Playfair Display', serif;
  }

  .acct-info-section { margin-bottom: 22px; }

  .acct-info-section-label {
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #4caf1a;
    margin-bottom: 10px;
  }

  .acct-info-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid rgba(255,255,255,0.05);
  }

  .acct-info-row:last-child { border-bottom: none; }

  .acct-info-label { font-size: 0.82rem; color: #888; font-weight: 500; }

  .acct-info-value {
    font-size: 0.88rem;
    color: #f5f5f5;
    font-weight: 500;
    text-align: right;
    max-width: 60%;
    word-break: break-word;
  }

  .acct-edit-input {
    background: #111;
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 8px;
    padding: 8px 12px;
    color: #f5f5f5;
    font-family: 'Outfit', sans-serif;
    font-size: 0.88rem;
    outline: none;
    width: 190px;
    transition: border-color 0.2s;
  }

  .acct-edit-input:focus { border-color: rgba(76,175,26,0.5); }

  .acct-save-btn {
    margin-top: 16px;
    width: 100%;
    background: #4caf1a;
    color: #fff;
    border: none;
    border-radius: 10px;
    padding: 12px;
    font-family: 'Outfit', sans-serif;
    font-size: 0.9rem;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, transform 0.1s;
    letter-spacing: 0.02em;
  }

  .acct-save-btn:hover { background: #5fd420; transform: translateY(-1px); }
  .acct-save-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }

  .acct-save-msg {
    font-size: 0.82rem;
    text-align: center;
    margin-top: 10px;
    min-height: 18px;
  }

  /* Settings toggles */
  .acct-toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 0;
    border-bottom: 1px solid rgba(255,255,255,0.05);
  }

  .acct-toggle-row:last-child { border-bottom: none; }

  .acct-toggle-info h4 { font-size: 0.88rem; font-weight: 600; color: #f5f5f5; margin-bottom: 2px; }
  .acct-toggle-info p { font-size: 0.78rem; color: #666; line-height: 1.4; }

  .acct-toggle { position: relative; width: 42px; height: 24px; flex-shrink: 0; }
  .acct-toggle input { opacity: 0; width: 0; height: 0; }

  .acct-toggle-slider {
    position: absolute;
    inset: 0;
    background: rgba(255,255,255,0.1);
    border-radius: 100px;
    cursor: pointer;
    transition: background 0.25s;
  }

  .acct-toggle-slider::before {
    content: '';
    position: absolute;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #666;
    top: 3px;
    left: 3px;
    transition: transform 0.25s, background 0.25s;
  }

  .acct-toggle input:checked + .acct-toggle-slider { background: rgba(76,175,26,0.25); }
  .acct-toggle input:checked + .acct-toggle-slider::before { transform: translateX(18px); background: #4caf1a; }

  /* Mobile account section */
  .mobile-acct-section {
    border-top: 1px solid rgba(255,255,255,0.07);
    margin-top: 8px;
    padding-top: 8px;
  }

  .mobile-acct-label {
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #4caf1a;
    padding: 4px 16px 8px;
    display: block;
  }

  .mobile-acct-btn {
    display: block;
    width: 100%;
    padding: 12px 16px;
    color: #aaa;
    font-size: 0.95rem;
    font-weight: 500;
    border-radius: 8px;
    transition: color 0.2s, background 0.2s;
    background: none;
    border: none;
    font-family: 'Outfit', sans-serif;
    cursor: pointer;
    text-align: left;
    letter-spacing: 0.01em;
  }

  .mobile-acct-btn:hover { color: #f5f5f5; background: rgba(255,255,255,0.07); }
  .mobile-acct-btn.danger:hover { color: #ff8080; background: rgba(255,80,80,0.07); }
`;
document.head.appendChild(style);

// ── Inject modal HTML ──
document.body.insertAdjacentHTML('beforeend', `
  <div class="acct-modal-overlay" id="profileModal">
    <div class="acct-modal">
      <div class="acct-modal-head">
        <h2>👤 My Profile</h2>
        <button class="acct-modal-close" id="profileModalClose">✕</button>
      </div>
      <div class="acct-modal-body" id="profileModalBody">
        <div style="text-align:center;color:#666;padding:20px;">Loading…</div>
      </div>
    </div>
  </div>

  <div class="acct-modal-overlay" id="settingsModal">
    <div class="acct-modal">
      <div class="acct-modal-head">
        <h2>⚙️ Settings</h2>
        <button class="acct-modal-close" id="settingsModalClose">✕</button>
      </div>
      <div class="acct-modal-body">
        <div class="acct-info-section">
          <div class="acct-info-section-label">Notifications</div>
          <div class="acct-toggle-row">
            <div class="acct-toggle-info"><h4>Email Notifications</h4><p>Receive order updates and new drop alerts</p></div>
            <label class="acct-toggle"><input type="checkbox" id="settingEmail" checked><span class="acct-toggle-slider"></span></label>
          </div>
          <div class="acct-toggle-row">
            <div class="acct-toggle-info"><h4>Promotional Emails</h4><p>Sales, discounts and exclusive offers</p></div>
            <label class="acct-toggle"><input type="checkbox" id="settingPromo"><span class="acct-toggle-slider"></span></label>
          </div>
        </div>
        <div class="acct-info-section">
          <div class="acct-info-section-label">Privacy</div>
          <div class="acct-toggle-row">
            <div class="acct-toggle-info"><h4>Personalised Experience</h4><p>Allow Ms_ThoXie to personalise based on your activity</p></div>
            <label class="acct-toggle"><input type="checkbox" id="settingHistory" checked><span class="acct-toggle-slider"></span></label>
          </div>
        </div>
        <div class="acct-info-section">
          <div class="acct-info-section-label">Appearance</div>
          <div class="acct-toggle-row">
            <div class="acct-toggle-info"><h4>Light Mode</h4><p>Switch between dark and light theme</p></div>
            <label class="acct-toggle"><input type="checkbox" id="settingLightMode"><span class="acct-toggle-slider"></span></label>
          </div>
          <div class="acct-toggle-row">
            <div class="acct-toggle-info"><h4>Reduced Motion</h4><p>Minimise animations across the site</p></div>
            <label class="acct-toggle"><input type="checkbox" id="settingMotion"><span class="acct-toggle-slider"></span></label>
          </div>
        </div>
        <button class="acct-save-btn" id="saveSettingsBtn">Save Settings ✦</button>
        <div class="acct-save-msg" id="settingsSaveMsg"></div>
      </div>
    </div>
  </div>
`);

// ── Helpers ──
function getInitials(name) {
  if (!name) return '✦';
  const parts = name.trim().split(' ').filter(Boolean);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : parts[0][0].toUpperCase();
}

function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Close on overlay click
['profileModal', 'settingsModal'].forEach(id => {
  document.getElementById(id).addEventListener('click', function(e) {
    if (e.target === this) closeModal(id);
  });
});

document.getElementById('profileModalClose').addEventListener('click', () => closeModal('profileModal'));
document.getElementById('settingsModalClose').addEventListener('click', () => closeModal('settingsModal'));

// Settings persistence
function applyTheme(lightMode) {
  if (lightMode) {
    document.documentElement.setAttribute('data-theme', 'light');
    document.body.style.setProperty('--black', '#f8f8f6');
    document.body.style.setProperty('--dark', '#f0f0ee');
    document.body.style.setProperty('--card-bg', '#ffffff');
    document.body.style.setProperty('--white', '#1a1a1a');
    document.body.style.setProperty('--muted', '#555555');
    document.body.style.setProperty('--border', 'rgba(0,0,0,0.10)');
  } else {
    document.documentElement.removeAttribute('data-theme');
    document.body.style.setProperty('--black', '#0a0a0a');
    document.body.style.setProperty('--dark', '#111111');
    document.body.style.setProperty('--card-bg', '#161616');
    document.body.style.setProperty('--white', '#f5f5f5');
    document.body.style.setProperty('--muted', '#aaaaaa');
    document.body.style.setProperty('--border', 'rgba(255,255,255,0.08)');
  }
}

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('thoxie_settings') || '{}');
    if (s.email     !== undefined) document.getElementById('settingEmail').checked     = s.email;
    if (s.promo     !== undefined) document.getElementById('settingPromo').checked     = s.promo;
    if (s.history   !== undefined) document.getElementById('settingHistory').checked   = s.history;
    if (s.motion    !== undefined) document.getElementById('settingMotion').checked    = s.motion;
    if (s.lightMode !== undefined) {
      document.getElementById('settingLightMode').checked = s.lightMode;
      applyTheme(s.lightMode);
    }
  } catch(_) {}
}
loadSettings();

// Apply saved theme immediately on page load (before modal opens)
try {
  const s = JSON.parse(localStorage.getItem('thoxie_settings') || '{}');
  if (s.lightMode) applyTheme(true);
} catch(_) {}

document.getElementById('saveSettingsBtn').addEventListener('click', () => {
  const msg = document.getElementById('settingsSaveMsg');
  const lightMode = document.getElementById('settingLightMode').checked;
  localStorage.setItem('thoxie_settings', JSON.stringify({
    email:     document.getElementById('settingEmail').checked,
    promo:     document.getElementById('settingPromo').checked,
    history:   document.getElementById('settingHistory').checked,
    motion:    document.getElementById('settingMotion').checked,
    lightMode,
  }));
  applyTheme(lightMode);
  msg.style.color = '#4caf1a';
  msg.textContent = '✓ Settings saved!';
  setTimeout(() => { msg.textContent = ''; }, 2500);
});

// Live preview when toggling light mode checkbox
document.getElementById('settingLightMode').addEventListener('change', function() {
  applyTheme(this.checked);
});

// ── Build Profile Modal ──
function buildProfileModal(user) {
  const meta      = user.user_metadata || {};
  const fullName  = meta.full_name || [meta.first_name, meta.last_name].filter(Boolean).join(' ') || '';
  const firstName = meta.first_name || fullName.split(' ')[0] || '';
  const lastName  = meta.last_name  || fullName.split(' ').slice(1).join(' ') || '';
  const initials  = getInitials(fullName || user.email);

  document.getElementById('profileModalBody').innerHTML = `
    <div class="acct-profile-avatar">${initials}</div>

    <div class="acct-info-section">
      <div class="acct-info-section-label">Account Details</div>
      <div class="acct-info-row">
        <span class="acct-info-label">First Name</span>
        <input class="acct-edit-input" id="editFirst" value="${firstName}" placeholder="First name" />
      </div>
      <div class="acct-info-row">
        <span class="acct-info-label">Last Name</span>
        <input class="acct-edit-input" id="editLast" value="${lastName}" placeholder="Last name" />
      </div>
      <div class="acct-info-row">
        <span class="acct-info-label">Email</span>
        <span class="acct-info-value">${user.email}</span>
      </div>
      <div class="acct-info-row">
        <span class="acct-info-label">Member Since</span>
        <span class="acct-info-value">${new Date(user.created_at).toLocaleDateString('en-ZA', { year:'numeric', month:'long' })}</span>
      </div>
    </div>

    <div class="acct-info-section">
      <div class="acct-info-section-label">Contact Details</div>
      <div class="acct-info-row">
        <span class="acct-info-label">Phone</span>
        <input class="acct-edit-input" id="editPhone" value="${meta.phone || ''}" placeholder="e.g. 071 000 0000" />
      </div>
    </div>

    <div class="acct-info-section">
      <div class="acct-info-section-label">Delivery Address</div>
      <div class="acct-info-row">
        <span class="acct-info-label">Street Address</span>
        <input class="acct-edit-input" id="editAddress" value="${meta.address || ''}" placeholder="Street address" />
      </div>
      <div class="acct-info-row">
        <span class="acct-info-label">City</span>
        <input class="acct-edit-input" id="editCity" value="${meta.city || ''}" placeholder="City" />
      </div>
      <div class="acct-info-row">
        <span class="acct-info-label">Province</span>
        <input class="acct-edit-input" id="editProvince" value="${meta.province || ''}" placeholder="Province" />
      </div>
      <div class="acct-info-row">
        <span class="acct-info-label">Postal Code</span>
        <input class="acct-edit-input" id="editPostal" value="${meta.postal_code || ''}" placeholder="0000" />
      </div>
    </div>

    <button class="acct-save-btn" id="saveProfileBtn">Save Changes ✦</button>
    <div class="acct-save-msg" id="profileSaveMsg"></div>
  `;

  document.getElementById('saveProfileBtn').addEventListener('click', async () => {
    const btn = document.getElementById('saveProfileBtn');
    const msg = document.getElementById('profileSaveMsg');
    const first = document.getElementById('editFirst').value.trim();
    const last  = document.getElementById('editLast').value.trim();

    btn.textContent = 'Saving…';
    btn.disabled = true;

    const { error } = await supabase.auth.updateUser({
      data: {
        first_name:  first,
        last_name:   last,
        full_name:   `${first} ${last}`.trim(),
        phone:       document.getElementById('editPhone').value.trim(),
        address:     document.getElementById('editAddress').value.trim(),
        city:        document.getElementById('editCity').value.trim(),
        province:    document.getElementById('editProvince').value.trim(),
        postal_code: document.getElementById('editPostal').value.trim(),
      }
    });

    btn.textContent = 'Save Changes ✦';
    btn.disabled = false;

    if (error) {
      msg.style.color = '#ff8080';
      msg.textContent = 'Error: ' + error.message;
    } else {
      msg.style.color = '#4caf1a';
      msg.textContent = '✓ Profile updated!';
      // Refresh initials on all avatar elements
      const newName = `${first} ${last}`.trim();
      document.querySelectorAll('.acct-avatar').forEach(el => el.textContent = getInitials(newName));
      document.querySelectorAll('.acct-dd-name').forEach(el => el.textContent = newName);
      setTimeout(() => { msg.textContent = ''; }, 2500);
    }
  });
}

// ── Sign out ──
async function signOut() {
  await supabase.auth.signOut();
  window.location.replace('login.html');
}

// ── Main: init account menu ──
async function initAccountMenu() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return; // not logged in — keep Login links as-is

    const user      = session.user;
    const meta      = user.user_metadata || {};
    const fullName  = meta.full_name || [meta.first_name, meta.last_name].filter(Boolean).join(' ') || '';
    const initials  = getInitials(fullName || user.email);
    const OWNER_EMAIL = 'moremimantema@gmail.com';

    // ── RBAC Role Resolution (3-layer, most reliable first) ──────
    // Layer 1: owner email is always owner (no DB needed)
    // Layer 2: user_metadata.role set by admin via Supabase dashboard
    // Layer 3: profiles table (authoritative but requires DB + RLS)
    let userRole = 'user'; // default

    if (user.email === OWNER_EMAIL) {
      userRole = 'owner';
    } else if (meta.role === 'owner' || meta.role === 'admin') {
      userRole = meta.role;
    } else {
      // Try profiles table — wrapped so RLS failure never breaks the menu
      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle(); // maybeSingle() returns null (not error) when no row found
        if (!error && profile && (profile.role === 'admin' || profile.role === 'owner')) {
          userRole = profile.role;
        }
      } catch(_) {}
    }

    const isAdminOrOwner = (userRole === 'admin' || userRole === 'owner');

    // Expose role globally so other scripts can check it
    window._thoxieRole  = userRole;
    window._thoxieUser  = { id: user.id, email: user.email, name: fullName, role: userRole };

    // Role badge label shown in account dropdown
    const roleBadge = userRole === 'owner'
      ? '<span style="font-size:0.65rem;background:rgba(201,168,76,0.18);border:1px solid rgba(201,168,76,0.35);color:#c9a84c;border-radius:100px;padding:2px 8px;margin-left:6px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">Owner</span>'
      : userRole === 'admin'
      ? '<span style="font-size:0.65rem;background:rgba(255,87,87,0.12);border:1px solid rgba(255,87,87,0.3);color:#ff8a8a;border-radius:100px;padding:2px 8px;margin-left:6px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">Admin</span>'
      : '';

    // ── Desktop navbar ──
    document.querySelectorAll('.navbar a[href="login.html"]').forEach(link => {
      const li = link.parentElement;
      li.classList.add('account-nav-item');
      li.innerHTML = `
        <button class="account-btn">
          <span class="acct-avatar">${initials}</span>
          Account
          <span class="acct-chevron">▼</span>
        </button>
        <div class="account-dropdown">
          <div class="acct-dd-header">
            <div class="acct-dd-name">${fullName || 'My Account'}${roleBadge}</div>
            <div class="acct-dd-email">${user.email}</div>
          </div>
          <button class="acct-dd-item" data-action="profile">
            <span class="acct-dd-icon">👤</span> My Profile
          </button>
          <button class="acct-dd-item" data-action="orders">
            <span class="acct-dd-icon">📦</span> My Orders
          </button>
          <button class="acct-dd-item" data-action="settings">
            <span class="acct-dd-icon">⚙️</span> Settings
          </button>
          ${isAdminOrOwner ? '<button class="acct-dd-item" data-action="admin" style="color:var(--gold,#c9a84c)"><span class="acct-dd-icon">🛡️</span> Admin Panel</button>' : ''}
          <div class="acct-dd-divider"></div>
          <button class="acct-dd-item danger" data-action="logout">
            <span class="acct-dd-icon">🚪</span> Sign Out
          </button>
        </div>
      `;

      li.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const action = btn.dataset.action;
          if (action === 'profile')  { buildProfileModal(user); openModal('profileModal'); }
          if (action === 'settings') { openModal('settingsModal'); }
          if (action === 'logout')   { signOut(); }
          if (action === 'admin')    { window.location.href = 'admin.html'; }
          if (action === 'orders')   { window.location.href = 'cart.html'; }
        });
      });
    });

    // ── Mobile nav ──
    document.querySelectorAll('.mobile-nav a[href="login.html"]').forEach(link => {
      const li = link.parentElement;
      const section = document.createElement('li');
      section.innerHTML = `
        <div class="mobile-acct-section">
          <span class="mobile-acct-label">✦ ${fullName || 'My Account'}${roleBadge}</span>
          <button class="mobile-acct-btn" data-action="profile">👤 My Profile</button>
          <button class="mobile-acct-btn" data-action="orders">📦 My Orders</button>
          <button class="mobile-acct-btn" data-action="settings">⚙️ Settings</button>
          ${isAdminOrOwner ? '<button class="mobile-acct-btn" data-action="admin" style="color:#c9a84c;">🛡️ Admin Panel</button>' : ''}
          <button class="mobile-acct-btn danger" data-action="logout">🚪 Sign Out</button>
        </div>
      `;
      section.querySelectorAll('[data-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          const action = btn.dataset.action;
          document.getElementById('mobileNav')?.classList.remove('open');
          if (action === 'profile')  { buildProfileModal(user); openModal('profileModal'); }
          if (action === 'settings') { openModal('settingsModal'); }
          if (action === 'logout')   { signOut(); }
          if (action === 'admin')    { window.location.href = 'admin.html'; }
          if (action === 'orders')   { window.location.href = 'cart.html'; }
        });
      });
      li.replaceWith(section);
    });

    // ── shop.html has separate logout buttons ──
    document.getElementById('logoutBtn')?.addEventListener('click', signOut);
    document.getElementById('logoutBtnMobile')?.addEventListener('click', signOut);

  } catch(e) {
    console.warn('accountMenu error:', e.message);
  }
}

initAccountMenu();