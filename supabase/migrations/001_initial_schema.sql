-- Food Mafia — A Unit Of Pihu Foods
-- Production Supabase PostgreSQL Schema, RLS Policies, and Storage Setup

create extension if not exists "pgcrypto";

-- 1. Admin Profiles (Role-Based Access Control)
create table if not exists public.admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'manager' check (role in ('owner', 'manager')),
  created_at timestamptz not null default now()
);

alter table public.admin_profiles enable row level security;

create or replace function public.is_restaurant_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where id = auth.uid()
      and role in ('owner', 'manager')
  );
$$;

create policy "Admins can read own profile"
  on public.admin_profiles for select
  to authenticated
  using (auth.uid() = id or public.is_restaurant_admin());

-- 2. Restaurant Settings (Singleton Row)
create table if not exists public.restaurant_settings (
  id text primary key default 'default',
  restaurant_name text not null default 'Food Mafia',
  parent_brand text not null default 'A Unit Of Pihu Foods',
  business_type text not null default 'Family Restaurant',
  address text not null default 'Vidyapeeth Rd, Chhittupura, Sigra, Varanasi, Uttar Pradesh 221002, India',
  phone text not null default '+91 6387318802',
  whatsapp_number text not null default '916387318802',
  whatsapp_confirmed boolean not null default false,
  price_range text not null default '₹200–₹400 per person',
  google_rating numeric(2,1) not null default 3.8,
  google_review_count integer not null default 36,
  rating_updated_label text not null default 'Based on supplied listing data',
  google_review_url text not null default '',
  google_review_url_verified boolean not null default false,
  opening_time text not null default '',
  closing_time text not null default '20:00',
  hours_verified boolean not null default false,
  hours_note text not null default 'Closes at 8:00 PM (subject to verification)',
  services text[] not null default array['Dine-in', 'Drive-through', 'No-contact Delivery'],
  maps_plus_code text not null default '8XCQ+H4, Varanasi',
  instagram_url text not null default '',
  instagram_verified boolean not null default false,
  swiggy_url text not null default '',
  swiggy_verified boolean not null default false,
  tax_rate_percent numeric(5,2) not null default 0,
  taxes_verified boolean not null default false,
  delivery_fee_inr numeric(8,2) not null default 0,
  delivery_fee_verified boolean not null default false,
  show_demo_menu boolean not null default true,
  promo_banner_enabled boolean not null default false,
  promo_banner_text text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.restaurant_settings enable row level security;

create policy "Public can read restaurant settings"
  on public.restaurant_settings for select
  to anon, authenticated
  using (true);

create policy "Admins can update restaurant settings"
  on public.restaurant_settings for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 3. Menu Categories
create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.menu_categories enable row level security;

create policy "Public can read active categories"
  on public.menu_categories for select
  to anon, authenticated
  using (is_active = true or public.is_restaurant_admin());

create policy "Admins can manage categories"
  on public.menu_categories for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 4. Menu Items
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.menu_categories(id) on delete set null,
  category_slug text not null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price_inr numeric(10,2) not null check (price_inr >= 0),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  is_known_dish boolean not null default false,
  is_verified boolean not null default false,
  is_demo boolean not null default true,
  image_url text not null default '/images/hero-burger.jpg',
  customization_options jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.menu_items enable row level security;

create policy "Public can read menu items"
  on public.menu_items for select
  to anon, authenticated
  using (true);

create policy "Admins can manage menu items"
  on public.menu_items for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 5. Orders (Order Requests — never auto-confirmed)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  order_type text not null check (order_type in ('takeaway', 'delivery')),
  delivery_address text default '',
  special_instructions text default '',
  items jsonb not null,
  subtotal_inr numeric(10,2) not null default 0,
  tax_inr numeric(10,2) not null default 0,
  delivery_fee_inr numeric(10,2) not null default 0,
  total_inr numeric(10,2) not null default 0,
  status text not null default 'pending_confirmation'
    check (status in ('pending_confirmation', 'accepted', 'preparing', 'completed', 'cancelled')),
  channel text not null default 'web_request'
    check (channel in ('web_request', 'whatsapp_handoff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "Anyone can submit an order request"
  on public.orders for insert
  to anon, authenticated
  with check (status = 'pending_confirmation');

create policy "Admins can view and manage orders"
  on public.orders for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 6. Table Reservations (Requests pending staff review)
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  reservation_date date not null,
  reservation_time text not null,
  guest_count integer not null check (guest_count >= 1 and guest_count <= 20),
  special_requests text default '',
  status text not null default 'pending_review'
    check (status in ('pending_review', 'confirmed', 'rejected', 'cancelled')),
  staff_notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reservations enable row level security;

create policy "Anyone can submit a reservation request"
  on public.reservations for insert
  to anon, authenticated
  with check (status = 'pending_review');

create policy "Admins can view and manage reservations"
  on public.reservations for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 7. Customer Reviews & Management Responses
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null,
  visit_type text default 'Dine-in',
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  management_response text default '',
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

create policy "Public can read approved reviews"
  on public.reviews for select
  to anon, authenticated
  using (status = 'approved' or public.is_restaurant_admin());

create policy "Anyone can submit a review for moderation"
  on public.reviews for insert
  to anon, authenticated
  with check (status = 'pending');

create policy "Admins can manage reviews"
  on public.reviews for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 8. Gallery Items
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('Food Close-Up', 'Ambience', 'Seating', 'Dining Experience')),
  image_url text not null,
  alt_text text not null,
  is_placeholder boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.gallery_items enable row level security;

create policy "Public can read gallery items"
  on public.gallery_items for select
  to anon, authenticated
  using (true);

create policy "Admins can manage gallery items"
  on public.gallery_items for all
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- 9. Seed default settings row
insert into public.restaurant_settings (id)
values ('default')
on conflict (id) do nothing;

-- 10. Storage Bucket for Food & Ambience Images
insert into storage.buckets (id, name, public)
values ('food-mafia-media', 'food-mafia-media', true)
on conflict (id) do nothing;

create policy "Public can view food mafia media"
  on storage.objects for select
  to public
  using (bucket_id = 'food-mafia-media');

create policy "Admins can upload food mafia media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'food-mafia-media' and public.is_restaurant_admin());

create policy "Admins can delete food mafia media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'food-mafia-media' and public.is_restaurant_admin());
