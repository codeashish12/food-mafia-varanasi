# Food Mafia — A Unit Of Pihu Foods (Setup & Deployment Guide)

## 1. Local Development Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### First-Run Admin, Kitchen & Rider Access (Local Preview Mode)
When Supabase environment variables are left blank, the application uses a local `.data/store.json` store (or `os.tmpdir()` + memory fallback on serverless hosts like Vercel) seeded with clearly labelled **Sample / Demo Menu Items** and Food Mafia's verified business facts.

1. **Admin Dashboard (`/admin/login` → `/admin`)**: Create your owner email & password on first visit (or configure `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in `.env.local`).
2. **Kitchen Display System (`/kitchen`)**: Shares staff authentication (`owner`, `manager`, or `kitchen` role) and isolates kitchen staff from financial/customer billing data.
3. **Delivery Rider Panel (`/rider`)**: Add riders with a 10-digit mobile number and 4+ digit access PIN under **Admin → Delivery & Riders**, then log in at `/rider`.
4. **QR Table Ordering (`/table/[tableNumber]?token=...`)**: Generate and print scannable table QR codes under **Admin → QR & Coupons**.

---

## 2. Production Supabase Setup (PostgreSQL, Auth & Storage)

1. Create a project on [Supabase](https://supabase.com).
2. Run all SQL migrations in order inside the **SQL Editor**:
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   - [`supabase/migrations/002_full_platform_upgrade.sql`](supabase/migrations/002_full_platform_upgrade.sql)
   - [`supabase/migrations/003_media_assets_and_places.sql`](supabase/migrations/003_media_assets_and_places.sql)
   - [`supabase/migrations/004_security_and_draft_gating.sql`](supabase/migrations/004_security_and_draft_gating.sql)
   - [`supabase/migrations/005_razorpay_test_mode.sql`](supabase/migrations/005_razorpay_test_mode.sql)
3. Create your admin/kitchen user(s) in **Authentication → Users**, then insert their UUID into `public.admin_profiles` with role `'owner'`, `'manager'`, or `'kitchen'`:
   ```sql
   insert into public.admin_profiles (id, email, full_name, role)
   values ('<AUTH_USER_UUID>', 'owner@yourdomain.com', 'Food Mafia Owner', 'owner');
   ```
4. Configure environment variables in `.env.local` (or Vercel Project Settings):
   ```env
   NEXT_PUBLIC_SITE_URL=https://your-domain.com
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_SESSION_SECRET=generate-a-strong-32-char-random-secret
   ```

---

## 3. Razorpay Test Checkout & Future Integrations

- **Razorpay:** Official Checkout is enabled in **Test Mode only** on Vercel Preview deployments. Set `RAZORPAY_KEY_ID`, its matching `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `PAYMENT_MODE=test` in the Vercel **Preview** environment, then redeploy. Vercel Production blocks Razorpay Test Mode; live payments are not enabled.
- Vercel environment variables are deployment-scoped. `.env.local` is only for local development and does not override Vercel Preview or Production variables. After changing Preview variables, redeploy and check `/api/payments/razorpay/config` on that exact Preview URL; it returns deployment and presence flags only, never secrets.
- Set `ADMIN_SESSION_SECRET` separately in Vercel environments, with at least 16 non-whitespace characters. Use a stable value across deployments of the same environment so signed order-access cookies remain verifiable. The create-order route checks this before making a Razorpay order.
- Payment verification requires a valid checkout signature and a server-side Razorpay payment fetch that matches the stored order, INR amount, and `captured` status. Never mark an order paid from a browser response alone.
- **WhatsApp Business Cloud API & Automated Hooks:** Event bus (`src/lib/integrations/automation.ts`) logs structured events (`order.placed`, `order.status_changed`, `catering.enquiry_received`, etc.) ready for future Meta WhatsApp Cloud API, PDF invoice dispatch, and live rider GPS integration without requiring paid credentials today.

---

## 4. Production Verification & Deployment

```bash
npm run typecheck
npm run lint
npm run build
```
