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
2. Run all three SQL migrations in order inside the **SQL Editor**:
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   - [`supabase/migrations/002_full_platform_upgrade.sql`](supabase/migrations/002_full_platform_upgrade.sql)
   - [`supabase/migrations/003_media_assets_and_places.sql`](supabase/migrations/003_media_assets_and_places.sql)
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

## 3. Payment Gateway & Future Integrations Status

- **Online Payment (Razorpay):** Intentionally **disabled** at this stage. `src/lib/payments/provider.ts` provides the `PaymentProviderInterface` and `razorpayFutureProvider` stub; `orders.payment_status` is stored independently (`unpaid`, `cod_pending`, `test_unpaid`, `paid`, `refunded`). Unpaid orders are never marked paid.
- **WhatsApp Business Cloud API & Automated Hooks:** Event bus (`src/lib/integrations/automation.ts`) logs structured events (`order.placed`, `order.status_changed`, `catering.enquiry_received`, etc.) ready for future Meta WhatsApp Cloud API, PDF invoice dispatch, and live rider GPS integration without requiring paid credentials today.

---

## 4. Production Verification & Deployment

```bash
npm run typecheck
npm run lint
npm run build
```
