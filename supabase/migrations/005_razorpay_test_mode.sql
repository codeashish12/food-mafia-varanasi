-- Food Mafia — Migration 005: Razorpay Standard Web Checkout (TEST MODE ONLY)
-- Extends orders, catering_enquiries, and creates payment_transactions audit/idempotency log.

alter table public.orders
  drop constraint if exists orders_payment_status_check;
alter table public.orders
  add constraint orders_payment_status_check
    check (payment_status in ('unpaid', 'pending', 'cod_pending', 'test_unpaid', 'paid', 'failed', 'cancelled', 'refunded'));

alter table public.orders
  drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
    check (payment_method in ('whatsapp_request', 'cod', 'pay_at_counter', 'dev_test', 'razorpay_future', 'razorpay_test'));

alter table public.orders
  drop constraint if exists orders_channel_check;
alter table public.orders
  add constraint orders_channel_check
    check (channel in ('web_request', 'whatsapp_handoff', 'qr_table', 'dev_test', 'razorpay_test'));

alter table public.orders
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text,
  add column if not exists razorpay_signature_verified boolean not null default false,
  add column if not exists payment_mode text not null default 'offline'
    check (payment_mode in ('offline', 'test')),
  add column if not exists payment_failure_reason text;

create index if not exists idx_orders_razorpay_order_id on public.orders (razorpay_order_id);

alter table public.catering_enquiries
  drop constraint if exists catering_enquiries_advance_payment_status_check;
alter table public.catering_enquiries
  add column if not exists advance_razorpay_order_id text,
  add column if not exists advance_razorpay_payment_id text,
  add column if not exists advance_payment_mode text not null default 'offline',
  add column if not exists is_test_catering_payment boolean not null default false;

create index if not exists idx_catering_razorpay_order_id on public.catering_enquiries (advance_razorpay_order_id);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('food_order', 'catering_advance')),
  reference_code text not null,
  razorpay_order_id text not null,
  razorpay_payment_id text,
  webhook_event_id text unique,
  event_type text not null,
  amount_paise integer not null check (amount_paise >= 0),
  currency text not null default 'INR',
  status text not null check (status in ('created', 'pending', 'captured', 'failed', 'cancelled', 'refunded')),
  payment_mode text not null default 'test' check (payment_mode in ('test')),
  signature_verified boolean not null default false,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payment_tx_order_id on public.payment_transactions (razorpay_order_id);
create index if not exists idx_payment_tx_ref_code on public.payment_transactions (reference_code);

alter table public.payment_transactions enable row level security;
create policy "Admins view payment transactions" on public.payment_transactions for select to authenticated
  using (public.is_restaurant_admin());
