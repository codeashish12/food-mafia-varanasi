-- Food Mafia — Migration 003: Media Asset Registry, Swiggy Review Queue & Google Place ID

alter table public.restaurant_settings
  add column if not exists google_place_id text not null default '',
  add column if not exists hero_image_url text not null default '/images/hero-burger.jpg',
  add column if not exists exterior_image_url text not null default '/images/restaurant-interior.jpg';

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  alt_text text not null default '',
  original_source_url text not null default '',
  restaurant_outlet text not null default 'Food Mafia — Sigra, Varanasi (rest1046425)',
  image_category text not null check (
    image_category in ('Hero', 'Our Food', 'Our Space', 'Dining Experience', 'Behind the Scenes', 'Catering Events', 'Exterior')
  ),
  permission_status text not null default 'illustrative_pending_owner_upload' check (
    permission_status in ('authorized_owner', 'google_places_api', 'illustrative_pending_owner_upload')
  ),
  approval_status text not null default 'pending_approval' check (
    approval_status in ('pending_approval', 'approved', 'rejected')
  ),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.media_assets enable row level security;
create policy "Public can read approved media assets" on public.media_assets for select
  to anon, authenticated using (approval_status = 'approved' or public.is_restaurant_admin());
create policy "Admins manage media assets" on public.media_assets for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());

create table if not exists public.menu_import_queue (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_name text not null,
  category_slug text not null,
  suggested_description text not null default '',
  suggested_price_inr numeric(10,2),
  is_veg boolean not null default true,
  source_listing_url text not null default 'https://www.swiggy.com/city/varanasi/food-mafia-units-of-pihu-foods-sigra-rest1046425',
  status text not null default 'awaiting_owner_approval' check (
    status in ('awaiting_owner_approval', 'approved', 'dismissed')
  ),
  created_at timestamptz not null default now()
);

alter table public.menu_import_queue enable row level security;
create policy "Admins manage import queue" on public.menu_import_queue for all to authenticated
  using (public.is_restaurant_admin()) with check (public.is_restaurant_admin());
