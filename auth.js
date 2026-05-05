// ── auth.js ──
// Only load on login.html

import { supabase } from './supabaseClient.js';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function showMsg(el, type, text) {
  el.className = 'form-msg ' + type;
  el.textContent = text;
  el.style.display = 'block';
}

function clearMsg(el) {
  el.className = 'form-msg';
  el.textContent = '';
  el.style.display = 'none';
}

function setLoading(btn, loading, label) {
  btn.disabled = loading;
  btn.style.opacity = loading ? '0.7' : '1';
  btn.style.cursor = loading ? 'not-allowed' : 'pointer';
  btn.textContent = label;
}

// ─────────────────────────────────────────────
// Safe one-shot redirect
// ─────────────────────────────────────────────

let _redirecting = false;
function safeRedirect(url) {
  if (_redirecting) return;
  _redirecting = true;
  window.location.replace(url);
}

// ─────────────────────────────────────────────
// Post-login destination
// Returns the stored return URL (e.g. "cart.html") or falls back to "shop.html".
// Clears the value after reading so it is only used once.
// ─────────────────────────────────────────────

function getPostLoginUrl() {
  const stored = sessionStorage.getItem('thoxie_redirect_after_login');
  if (stored) {
    sessionStorage.removeItem('thoxie_redirect_after_login');
    // Basic allow-list — only allow relative paths on this origin
    if (/^[a-zA-Z0-9_\-]+\.html$/.test(stored)) return stored;
  }
  return 'shop.html';
}

// ─────────────────────────────────────────────
// CRITICAL FIX:
// Only redirect to shop if already logged in when on login.html.
// This block previously ran on every page that loaded auth.js,
// which caused the redirect loop back to shop.html.
// ─────────────────────────────────────────────

if (window.location.pathname.endsWith('login.html') || window.location.pathname === '/') {
  (async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) safeRedirect(getPostLoginUrl());
    } catch (e) {
      console.warn('Session check error:', e.message);
    }
  })();
}

// ─────────────────────────────────────────────
// SIGN IN
// ─────────────────────────────────────────────

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    e.stopPropagation();

    const email = document.getElementById('loginEmail').value.trim();
    const pw    = document.getElementById('loginPw').value;
    const msg   = document.getElementById('loginMsg');
    const btn   = this.querySelector('.btn-submit');

    clearMsg(msg);

    if (!email || !pw)                              { showMsg(msg, 'error', 'Please fill in all fields.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showMsg(msg, 'error', 'Please enter a valid email address.'); return; }

    setLoading(btn, true, 'Signing in…');

    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pw });

    setLoading(btn, false, 'Sign In ✦');

    if (error) {
      showMsg(msg, 'error', error.message || 'Sign in failed. Please try again.');
      return;
    }

    if (!data?.session) {
      showMsg(msg, 'error', 'Sign in failed — no session returned. Please try again.');
      return;
    }

    showMsg(msg, 'success', '✓ Welcome back! Redirecting…');
    setTimeout(() => safeRedirect(getPostLoginUrl()), 1000);
  });
}

// ─────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    e.stopPropagation();

    const first     = document.getElementById('regFirst').value.trim();
    const last      = document.getElementById('regLast').value.trim();
    const email     = document.getElementById('regEmail').value.trim();
    const pw        = document.getElementById('regPw').value;
    const pwConfirm = document.getElementById('regPwConfirm').value;
    const terms     = document.getElementById('terms').checked;
    const msg       = document.getElementById('registerMsg');
    const btn       = this.querySelector('.btn-submit');

    clearMsg(msg);

    if (!first || !last || !email || !pw || !pwConfirm) { showMsg(msg, 'error', 'Please fill in all fields.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))      { showMsg(msg, 'error', 'Please enter a valid email address.'); return; }
    if (pw.length < 8)                                   { showMsg(msg, 'error', 'Password must be at least 8 characters.'); return; }
    if (pw !== pwConfirm)                                { showMsg(msg, 'error', 'Passwords do not match.'); return; }
    if (!terms)                                          { showMsg(msg, 'error', 'Please accept the Terms of Service.'); return; }

    setLoading(btn, true, 'Creating account…');

    const { data, error } = await supabase.auth.signUp({
      email, password: pw,
      options: { data: { first_name: first, last_name: last, full_name: `${first} ${last}` } }
    });

    setLoading(btn, false, 'Create Account ✦');

    if (error) { showMsg(msg, 'error', error.message || 'Registration failed. Please try again.'); return; }

    if (data?.session) {
      showMsg(msg, 'success', '✓ Account created! Welcome to Ms_ThoXie ✦');
      setTimeout(() => safeRedirect(getPostLoginUrl()), 1200);
    } else {
      showMsg(msg, 'success', '✓ Almost there! Check your inbox to confirm your email.');
    }
  });
}

// ─────────────────────────────────────────────
// FORGOT PASSWORD
// ─────────────────────────────────────────────

const forgotForm = document.getElementById('forgotForm');
if (forgotForm) {
  forgotForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    e.stopPropagation();

    const email = document.getElementById('forgotEmail').value.trim();
    const msg   = document.getElementById('forgotMsg');
    const btn   = this.querySelector('.btn-submit');

    clearMsg(msg);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMsg(msg, 'error', 'Please enter a valid email address.');
      return;
    }

    setLoading(btn, true, 'Sending…');

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password.html`
    });

    setLoading(btn, false, 'Send Reset Link');

    if (error) { showMsg(msg, 'error', error.message || 'Could not send reset email. Try again.'); return; }

    showMsg(msg, 'success', '✓ Reset link sent! Check your inbox.');
    document.getElementById('forgotEmail').value = '';
  });
}

// ─────────────────────────────────────────────
// OAUTH
// ─────────────────────────────────────────────

const googleBtn = document.getElementById('googleBtn');
if (googleBtn) {
  googleBtn.addEventListener('click', async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/${getPostLoginUrl()}` }
    });
    if (error) alert('Google sign-in failed: ' + error.message);
  });
}

const facebookBtn = document.getElementById('facebookBtn');
if (facebookBtn) {
  facebookBtn.addEventListener('click', async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'facebook',
      options: { redirectTo: `${window.location.origin}/${getPostLoginUrl()}` }
    });
    if (error) alert('Facebook sign-in failed: ' + error.message);
  });
}