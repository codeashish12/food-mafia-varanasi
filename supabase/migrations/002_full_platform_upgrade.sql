-- Food Mafia — Full Platform Upgrade Migration (002)
-- Adds Catering, Delivery Zones, Riders, QR Tables, Coupons, Customer Loyalty,
-- Kitchen RBAC, and Event Hooks while preserving all 001 tables.

-- 1. Extend admin_profiles role to include kitchen staff
alter table public.admin_profiles
  drop constraint if exists admin_profiles_role_check;
alter table public.admin_profiles
  add constraint admin_profiles_role_check check (role in ('owner', 'manager', 'kitchen'));

-- 2. Extend restaurant_settings
alter table public.restaurant_settings
  add column if not exists facebook_url text not null default '',
  add column if not exists facebook_verified boolean not null default false,
  add column if not exists ga_measurement_id text not null default '',
  add column if not exists meta_pixel_id text not null default '',
  add column if not exists delivery_radius_km numeric(5,2) not null default 6,
  add column if not exists min_order_inr numeric(8,2) not null default 150,
  add column if not exists base_delivery_charge_inr numeric(8,2) not null default 0,
  add column if not exists per_km_charge_inr numeric(8,2) not null default 0,
  add column if not exists delivery_zones jsonb not null default '[]'::jsonb,
  add column if not exists cod_enabled boolean not null default false,
  add column if not exists require_delivery_otp boolean not null default true,
  add column if not exists online_payment_enabled boolean not null default false,
  add column if not exists combo_discount_percent numeric(5,2) not null default 0,
  add column if not exists loyalty_enabled boolean not null default false,
  add column if not exists points_per_100_inr integer not null default 5,
  add column if not exists point_value_inr numeric(6,2) not null default 1,
  add column if not exists catering_enabled boolean not null default true,
  add column if not exists approved_catering_types text[] not null default array[
    'Wedding Catering', 'Birthday Parties', 'Corporate Events',
    'Family Functions', 'Anniversary Celebrations', 'Private Events', 'Bulk Food Orders'
  ],
  add column if not exists whatsapp_cloud_api_enabled boolean not null default false,
  add column if not exists kitchen_sound_enabled boolean not null default true;

-- 3. Extend menu_items for Mood Selector, Smart Discovery, Meal Builder & Combo Builder
alter table public.menu_items
  add column if not exists mood_tags text[] not null default array[]::text[],
  add column if not exists spice_level text not null default 'Medium',
  add column if not exists ingredients text[] not null default array[]::text[],
  add column if not exists allergens text[] not null default array[]::text[],
  add column if not exists allergens_confirmed boolean not null default false,
  add column if not exists builder_eligible boolean not null default false,
  add column if not exists builder_groups jsonb not null default '[]'::jsonb,
  add column if not exists combo_role text;

-- 4. Extend orders for 6-stage tracking, independent payment status, delivery/rider/OTP, QR tables & invoices
alter table public.orders
  drop constraint if exists orders_order_type_check;
alter table public.orders
  add constraint orders_order_type_check check (order_type in ('takeaway', 'delivery', 'dine_in'));

alter table public.orders
  drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check check (
    status in ('placed', 'accepted', 'preparing', 'packed_ready', 'out_for_delivery', 'delivered', 'cancelled')
  );

alter table public.orders
  drop constraint if exists orders_channel_check;
alter table public.orders
  add constraint orders_channel_check check (
    channel in ('web_request', 'whatsapp_handoff', 'qr_table', 'dev_test')
  );

alter table public.orders
  add column if not exists invoice_number text,
  add column if not exists customer_id uuid,
  add column if not exists delivery_zone_id text,
  add column if not exists delivery_zone_name text,
  add column if not exists estimated_delivery_minutes integer,
  add column if not exists discount_inr numeric(10,2) not null default 0,
  add column if not exists coupon_code text,
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'cod_pending', 'test_unpaid', 'paid', 'refunded')),
  add column if not exists payment_method text not null default 'whatsapp_request'
    check (payment_method in ('whatsapp_request', 'cod', 'pay_at_counter', 'dev_test', 'razorpay_future')),
  add column if not exists payment_reference text,
  add column if not exists assigned_rider_id uuid,
  add column if not exists assigned_rider_name text,
  add column if not exists assigned_rider_phone text,
  add column if not exists delivery_otp text,
  add column if not exists picked_up_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists table_number text,
  add column if not exists is_test_order boolean not null default false,
  add column if not exists idempotency_key text unique,
  add column if not exists status_history jsonb not null default '[]'::jsonb;

-- 5. Coupons
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  discount_type text not null check (discount_type in ('percent', 'flat')),
  discount_value numeric(10,2) not null check (discount_value >= 0),
  min_order_inr numeric(10,2) not null default 0,
  max_discount_inr numeric(10,2) not null default 0,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.coupons enable row level security;
create policy "Admins manage coupons" on public.coupons for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());

-- 6. Delivery Riders
create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  vehicle text not null default 'Two-Wheeler',
  is_available boolean not null default true,
  access_pin_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.riders enable row level security;
create policy "Admins manage riders" on public.riders for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());

-- 7. QR Tables
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  table_number text not null unique,
  label text not null,
  seats integer not null default 4,
  token text not null,
  is_active boolean not null default true
);
alter table public.restaurant_tables enable row level security;
create policy "Public can read active tables" on public.restaurant_tables for select
  to anon, authenticated using (is_active = true);
create policy "Admins manage tables" on public.restaurant_tables for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());

-- 8. Luxury Catering Enquiries & Quotations
create table if not exists public.catering_enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  customer_email text default '',
  event_type text not null,
  event_date date not null,
  event_location text not null,
  guest_count integer not null check (guest_count >= 10),
  preferred_cuisine text not null,
  food_preferences text not null default '',
  estimated_budget text not null default '',
  service_requirements text not null default '',
  additional_instructions text not null default '',
  status text not null default 'enquiry_received'
    check (status in ('enquiry_received', 'under_review', 'quotation_sent', 'customer_approved', 'booking_confirmed', 'event_completed', 'cancelled')),
  quotation_number text,
  quotation_items jsonb not null default '[]'::jsonb,
  quotation_total_inr numeric(12,2) not null default 0,
  advance_required_inr numeric(12,2) not null default 0,
  advance_paid_inr numeric(12,2) not null default 0,
  advance_payment_status text not null default 'unpaid',
  staff_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.catering_enquiries enable row level security;
create policy "Anyone can submit catering enquiry" on public.catering_enquiries for insert
  to anon, authenticated with check (status = 'enquiry_received');
create policy "Admins manage catering" on public.catering_enquiries for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());

-- 9. Customers & Mafia Club Loyalty
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  email text default '',
  address text default '',
  birthday date,
  referral_code text not null unique,
  referred_by text,
  points_balance integer not null default 0,
  tier text not null default 'Bronze' check (tier in ('Bronze', 'Silver', 'Gold', 'Mafia VIP')),
  created_at timestamptz not null default now()
);
alter table public.customers enable row level security;
create policy "Admins manage customers" on public.customers for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());

-- 10. Event Logs for Future Automation Hooks
create table if not exists public.event_logs (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.event_logs enable row level security;
create policy "Admins read event logs" on public.event_logs for select to authenticated
  using (public.is_restaurant_admin());
