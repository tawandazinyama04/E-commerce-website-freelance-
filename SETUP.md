# Ms_ThoXie Website — Setup Guide

## What Was Fixed
1. **Duplicate footer removed** — The injected contact footer appearing after `</body>` on all pages has been removed.
2. **Footer links fixed** — Footer no longer duplicates header nav (About/Shop/Cart/Contact). Now shows: Privacy Policy | Terms of Service | Contact Us.
3. **Cart starts at 0** — Cart count resets properly on new sessions.
4. **Auth guard on all pages** — Every protected page redirects to login if not signed in.
5. **No default login** — No hardcoded credentials; users must register and sign in.
6. **Admin panel created** — `/admin.html` with full order management, user management, notifications.
7. **Orders stored in Supabase** — Order data saved with correct column names matching admin panel.
8. **Notifications system** — When an order is placed, both the customer and business owner receive a notification stored in Supabase.
9. **Mobile responsive** — Admin panel and all pages are fully responsive.
10. **Role-based access** — Three levels: `user`, `admin`, `owner`. Only owner can assign admin roles.

---

## Supabase Database Setup (REQUIRED)

1. Go to [supabase.com](https://supabase.com) → Your Project → SQL Editor
2. Open the file `supabase_setup.sql` from this folder
3. Paste the entire contents and click **Run**
4. After the owner account is created via the website, run this one-time SQL:
   ```sql
   UPDATE public.profiles SET role = 'owner' WHERE email = 'moremimantema@gmail.com';
   ```

---

## Hosting

These are static HTML files. Host on:
- **Netlify** (recommended — drag-and-drop deploy)
- **Vercel**
- **GitHub Pages**

> All files in the `MsThoXie/` folder must be in the **same directory** when deployed.

---

## Admin Access

Navigate to `/admin.html`. Access is only granted to:
- The owner (`moremimantema@gmail.com`)
- Users with `role = 'admin'` in the profiles table

Everyone else sees an "Access Denied" screen.

---

## Order Flow

1. Customer shops → adds to cart → proceeds to checkout
2. Fills in delivery details → gets order number (e.g. `THX-1001`)
3. Makes EFT payment using order number as reference
4. Order saved to Supabase `orders` table with status `pending`
5. Owner gets notification in Admin Panel → Notifications tab
6. Owner confirms EFT → updates status to `confirmed`
7. Customer's order status updates

---

## Email Notifications

For real email delivery (beyond in-app notifications), set up a **Supabase Edge Function** with a service like Resend, SendGrid, or Mailgun. The notification records are already being created in the `notifications` table — an edge function can watch for inserts and dispatch emails automatically.

Contact: +27 73 319 7792 | moremimantema@gmail.com
