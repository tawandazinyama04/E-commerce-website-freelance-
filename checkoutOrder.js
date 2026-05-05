// ============================================================
// checkoutOrder.js — Ms_ThoXie
// Call createOrderOnEFT() when the user reaches Step 3
// (the EFT payment page). This writes the order to Supabase
// which triggers the real-time admin dashboard update.
// ============================================================

import { supabase } from './supabaseClient.js';
import { getCartItems, clearCart } from './cartManager.js';

/**
 * Creates an order record in Supabase at the moment the
 * customer is redirected to the EFT payment page (Step 3).
 *
 * @param {Object} customerDetails  - Collected at Step 1
 * @param {string} customerDetails.full_name
 * @param {string} customerDetails.email
 * @param {string} customerDetails.phone
 * @param {string} customerDetails.address
 * @param {string} customerDetails.city
 * @param {string} customerDetails.province
 * @param {string} customerDetails.postal
 *
 * @returns {{ order: Object|null, error: string|null }}
 */
export async function createOrderOnEFT(customerDetails) {
  try {
    // 1. Get current session (optional — works for guests too)
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id || null;

    // 2. Get cart items
    const cartItems = await getCartItems();
    if (!cartItems.length) {
      return { order: null, error: 'Cart is empty.' };
    }

    // 3. Calculate total
    const totalAmount = cartItems.reduce((sum, item) => {
      const price = item.price_num || item.priceNum || 0;
      const qty   = item.quantity  || 1;
      return sum + price * qty;
    }, 0);

    // 4. Build order payload
    const orderPayload = {
      user_id:           userId,
      customer_name:     customerDetails.full_name  || '',
      customer_email:    customerDetails.email       || '',
      customer_phone:    customerDetails.phone       || '',
      delivery_address:  customerDetails.address     || '',
      delivery_city:     customerDetails.city        || '',
      delivery_province: customerDetails.province    || '',
      delivery_postal:   customerDetails.postal      || '',
      items:             cartItems,
      total_amount:      totalAmount,
      total_price:       totalAmount,
      status:            'pending',
      created_at:        new Date().toISOString(),
      updated_at:        new Date().toISOString(),
    };

    // 5. Insert into Supabase — triggers real-time admin update automatically
    const { data: order, error } = await supabase
      .from('orders')
      .insert(orderPayload)
      .select()
      .single();

    if (error) {
      console.error('Order creation failed:', error.message);
      return { order: null, error: error.message };
    }

    // 6. Store order number in sessionStorage so EFT page can display it
    sessionStorage.setItem('thoxie_current_order', JSON.stringify({
      id:           order.id,
      order_number: order.order_number,
      total:        totalAmount,
      customer:     customerDetails.full_name,
    }));

    // 7. Clear the cart after successful order creation
    await clearCart();

    return { order, error: null };

  } catch (err) {
    console.error('createOrderOnEFT error:', err);
    return { order: null, error: err.message };
  }
}

/**
 * Reads the current order from sessionStorage.
 * Use this on your EFT page to show the reference number.
 *
 * @returns {{ id, order_number, total, customer } | null}
 */
export function getCurrentOrder() {
  try {
    const raw = sessionStorage.getItem('thoxie_current_order');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Clears the stored order from sessionStorage.
 * Call this after the user confirms payment or cancels.
 */
export function clearCurrentOrder() {
  sessionStorage.removeItem('thoxie_current_order');
}