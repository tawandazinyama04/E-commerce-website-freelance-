// ── cartAuth.js ──
// Guards cart.html — redirects unauthenticated users to login.html.
// Stores the intended destination so login.html can redirect back after sign-in.

import { supabase } from './supabaseClient.js';

(async () => {
  try {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      // Save the page the user wanted so login can bounce them back.
      // We store the full relative path (e.g. "cart.html") in sessionStorage
      // so it survives the redirect but is cleared once used.
      sessionStorage.setItem('thoxie_redirect_after_login', 'cart.html');
      window.location.replace('login.html');
    }
    // If session exists, we do nothing — the cart page loads normally.
  } catch (e) {
    console.warn('cartAuth error:', e.message);
    sessionStorage.setItem('thoxie_redirect_after_login', 'cart.html');
    window.location.replace('login.html');
  }
})();