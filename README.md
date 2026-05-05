# Ms_ThoXie Website — Setup Guide

## Files in this folder

| File | Description |
|---|---|
| `home.html` | Homepage |
| `about.html` | About page |
| `shop.html` | Shop (updated — uses cartManager.js) |
| `cart.html` | **NEW** Cart & Checkout page |
| `contact.html` | Contact page |
| `creator.html` | Creator Tools page |
| `login.html` | Login / Register page |
| `cartManager.js` | **NEW** Shared cart logic (Supabase + localStorage fallback) |
| `accountMenu.js` | Account dropdown (unchanged) |
| `auth.js` | Login/register logic (unchanged) |
| `shopAuth.js` | Shop auth guard (unchanged) |
| `supabaseClient.js` | Supabase client (unchanged) |

---

## Supabase: Required Tables

Run the following SQL in your Supabase SQL editor (Dashboard → SQL Editor):

```sql
-- Cart items table (persists cart per user)
create table if not exists cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade,
  name        text not null,
  price       text,
  price_num   integer default 0,
  category    text,
  img         text,
  emoji       text,
  quantity    integer default 1,
  created_at  timestamptz default now()
);

-- Enable Row Level Security
alter table cart_items enable row level security;

-- Users can only see and edit their own cart items
create policy "cart: user owns rows" on cart_items
  for all using (auth.uid() = user_id);

-- Orders table (saved when checkout is completed)
create table if not exists orders (
  id               uuid primary key default gen_random_uuid(),
  order_ref        text unique not null,
  user_id          uuid references auth.users(id) on delete set null,
  customer_name    text,
  customer_email   text,
  customer_phone   text,
  address          text,
  city             text,
  province         text,
  postal_code      text,
  pay_method       text,
  total_zar        integer,
  items            jsonb,
  status           text default 'pending',
  created_at       timestamptz default now()
);

alter table orders enable row level security;

-- Users can see their own orders; admins can see all
create policy "orders: user owns rows" on orders
  for all using (auth.uid() = user_id or user_id is null);
```

---

## How the Cart Works

1. **Logged-in users** — cart is saved to Supabase `cart_items` table, persists across devices and sessions.
2. **Guest users** — cart is saved to `localStorage`, tied to the browser.
3. **After login** — `cartManager.migrateGuestCart()` can be called to merge guest cart into Supabase (optional).

## Cart Navigation
- A **Cart** link has been added to every page's navigation bar (desktop and mobile) between Contact and Login.
- The 🛒 Cart button in the header on every page now links directly to `cart.html`.
- The cart count badge syncs in real time across all pages via the `cartUpdated` custom event.

## Payment
The checkout page supports three payment methods:
- **Card** — form fields for card number, expiry, CVV (front-end validated)
- **EFT** — bank transfer details with auto-generated order reference
- **COD** — cash on delivery (SA metros only)

> **Note:** This is a front-end payment flow. To process real card payments, integrate a payment gateway such as **PayFast**, **Peach Payments**, or **Ozow** on a backend server. Never process card details client-side in production.

## Images
Place your product images in the `imagesforThoxie/` folder alongside these HTML files (same structure as before).
