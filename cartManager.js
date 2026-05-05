// ── cartManager.js ──
// Cart logic for Ms_ThoXie.
// GUEST MODE (default): items stored in localStorage — always works, no Supabase needed.
// LOGGED-IN MODE: items stored in Supabase cart_items table (requires table to exist).
// Falls back to localStorage silently if Supabase is unavailable.

const LS_KEY = 'thoxie_cart_v2';

// ─── localStorage helpers ───────────────────────────────────────
function lsGet() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }
  catch { return []; }
}
function lsSet(items) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(items)); } catch {}
}

// ─── Supabase session (optional — never throws) ─────────────────
async function tryGetSession() {
  try {
    const mod = await import('./supabaseClient.js');
    const { data } = await mod.supabase.auth.getSession();
    return data.session || null;
  } catch { return null; }
}

async function trySupabase() {
  try {
    const mod = await import('./supabaseClient.js');
    return mod.supabase;
  } catch { return null; }
}

// ─── Badge update (direct DOM + event) ──────────────────────────
function updateBadges(count) {
  document.querySelectorAll('#cartCount').forEach(el => {
    el.textContent = count;
  });
  window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { count } }));
}

// ─── Public API ─────────────────────────────────────────────────

/** Get all cart items. Always returns an array, never throws. */
export async function getCartItems() {
  const local = lsGet();

  // When logged in, Supabase is authoritative — even empty means empty
  const session = await tryGetSession();
  if (session) {
    const sb = await trySupabase();
    if (sb) {
      try {
        const { data, error } = await sb
          .from('cart_items')
          .select('*')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: true });
        // If no error, return Supabase data (even if [])
        if (!error && Array.isArray(data)) return data;
      } catch {}
    }
  }

  // Not logged in or Supabase unavailable — use localStorage
  return local;
}

/** Add item to cart. Updates both localStorage AND Supabase (if available). */
export async function addToCart(product) {
  // Always write to localStorage immediately — instant feedback
  const cart = lsGet();
  const idx  = cart.findIndex(i => i.name === product.name);
  if (idx >= 0) {
    cart[idx].quantity = (cart[idx].quantity || 1) + 1;
  } else {
    cart.push({
      id:       Date.now().toString() + Math.random().toString(36).slice(2),
      name:     product.name,
      price:    product.price,
      price_num: product.priceNum || 0,
      category: product.category || '',
      img:      product.img || '',
      emoji:    product.emoji || '✦',
      quantity: 1,
    });
  }
  lsSet(cart);

  // Also write to Supabase in background (non-blocking)
  const session = await tryGetSession();
  if (session) {
    const sb = await trySupabase();
    if (sb) {
      try {
        const { data: existing } = await sb
          .from('cart_items')
          .select('id, quantity')
          .eq('user_id', session.user.id)
          .eq('name', product.name)
          .maybeSingle();
        if (existing) {
          await sb.from('cart_items')
            .update({ quantity: existing.quantity + 1 })
            .eq('id', existing.id);
        } else {
          await sb.from('cart_items').insert({
            user_id:   session.user.id,
            name:      product.name,
            price:     product.price,
            price_num: product.priceNum || 0,
            category:  product.category || '',
            img:       product.img || '',
            emoji:     product.emoji || '✦',
            quantity:  1,
          });
        }
      } catch {} // Supabase table may not exist — silently ignore
    }
  }

  await refreshCartCount();
}

/** Update quantity for an item. qty <= 0 removes it. */
export async function updateQuantity(itemId, qty) {
  // localStorage
  const cart = lsGet();
  const idx  = cart.findIndex(i => i.id === itemId || i.id === String(itemId));
  if (idx >= 0) {
    if (qty <= 0) cart.splice(idx, 1);
    else cart[idx].quantity = qty;
  }
  lsSet(cart);

  // Supabase (background)
  const session = await tryGetSession();
  if (session) {
    const sb = await trySupabase();
    if (sb) {
      try {
        if (qty <= 0) {
          await sb.from('cart_items').delete().eq('id', itemId).eq('user_id', session.user.id);
        } else {
          await sb.from('cart_items').update({ quantity: qty }).eq('id', itemId).eq('user_id', session.user.id);
        }
      } catch {}
    }
  }

  await refreshCartCount();
}

/** Remove an item by id. */
export async function removeFromCart(itemId) {
  return updateQuantity(itemId, 0);
}

/** Clear entire cart. */
export async function clearCart() {
  lsSet([]);

  const session = await tryGetSession();
  if (session) {
    const sb = await trySupabase();
    if (sb) {
      try {
        await sb.from('cart_items').delete().eq('user_id', session.user.id);
      } catch {}
    }
  }

  updateBadges(0);
}

/** Total quantity count. */
export async function getCartCount() {
  const items = await getCartItems();
  return items.reduce((s, i) => s + (i.quantity || 1), 0);
}

/** Refresh count + update all badges. */
export async function refreshCartCount() {
  const count = await getCartCount();
  updateBadges(count);
  return count;
}

// ─── Auto-init: sync badge on every page load ────────────────────
(async () => {
  await refreshCartCount();
})();

// Cross-tab sync when localStorage changes
window.addEventListener('storage', async (e) => {
  if (e.key === LS_KEY) await refreshCartCount();
});
