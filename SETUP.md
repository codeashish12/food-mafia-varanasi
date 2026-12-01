# Food Mafia — A Unit Of Pihu Foods (Setup & Deployment Guide)

## 1. Local Development Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### First-Run Admin Portal (Local Preview Mode)
When Supabase environment variables are left blank, the application runs with a local `.data/store.json` datastore seeded with clearly labelled **Sample / Demo Menu Items** and Food Mafia's verified business facts.
1. Visit `http://localhost:3000/admin/login`.
2. Create your owner email & password on the first-run setup screen (or configure `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in `.env.local`).
3. Confirm verified menu items, prices, opening hours, WhatsApp availability (`+91 6387318802`), Instagram, and Swiggy links from the **Settings** tab before going live.

---

## 2. Production Supabase Setup (PostgreSQL, Auth & Storage)

1. Create a new project on [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
   This creates:
   - `admin_profiles` (Owner/Manager RBAC)
   - `restaurant_settings`
   - `menu_categories` & `menu_items`
   - `orders`, `reservations`, `reviews`, `gallery_items`
   - Row-Level Security (RLS) policies on all tables
   - Public storage bucket `food-mafia-media` with admin-only upload/delete policies.
3. Create your admin user in **Authentication → Users**, then insert their UUID into `public.admin_profiles`:
   ```sql
   insert into public.admin_profiles (id, email, full_name, role)
   values ('<AUTH_USER_UUID>', 'owner@yourdomain.com', 'Food Mafia Owner', 'owner');
   ```
4. Add environment variables to `.env.local` (or Vercel/hosting dashboard):
   ```env
   NEXT_PUBLIC_SITE_URL=https://your-domain.com
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_SESSION_SECRET=generate-a-strong-32-char-random-secret
   ```

---

## 3. Production Build & Deployment (Vercel)

```bash
npm run typecheck
npm run lint
npm run build
```

Deploy directly to Vercel and configure the environment variables from `.env.example`.
Before launch:
- Confirm all dishes & exact ₹ prices in **Admin → Menu**.
- Switch **Demo Menu Preview** off (`Switch to Verified-Only Live Mode`) so only confirmed items & prices appear on the live storefront.
- Upload authentic food & interior photography via **Admin → Menu**.
- Verify operating hours, WhatsApp confirmation (`+91 6387318802`), Instagram, Swiggy, and Google Review links in **Admin → Settings**.
