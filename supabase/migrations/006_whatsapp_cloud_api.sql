alter table public.orders
  add column if not exists whatsapp_opt_in boolean not null default false,
  add column if not exists whatsapp_opt_in_at timestamptz;

create table if not exists public.whatsapp_message_logs (
  id uuid primary key default gen_random_uuid(),
  order_code text not null,
  event_type text not null check (
    event_type in (
      'order_confirmation',
      'order_accepted',
      'order_preparing',
      'order_out_for_delivery',
      'order_delivered'
    )
  ),
  environment text not null check (environment in ('test', 'production')),
  dedupe_key text not null,
  recipient_phone text,
  template_name text,
  provider_message_id text unique,
  status text not null check (
    status in ('queued', 'sent', 'delivered', 'read', 'failed', 'skipped')
  ),
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delivered_at timestamptz,
  read_at timestamptz,
  unique (environment, dedupe_key)
);

create index if not exists whatsapp_message_logs_created_at_idx
  on public.whatsapp_message_logs (created_at desc);
create index if not exists whatsapp_message_logs_order_code_idx
  on public.whatsapp_message_logs (order_code);

alter table public.whatsapp_message_logs enable row level security;
drop policy if exists "Admins can view WhatsApp message logs"
  on public.whatsapp_message_logs;
create policy "Admins can view WhatsApp message logs"
  on public.whatsapp_message_logs
  for select
  using (
    exists (
      select 1
      from public.admin_profiles profile
      where profile.id = auth.uid()
        and profile.role in ('owner', 'manager')
    )
  );

create table if not exists public.whatsapp_opt_outs (
  phone text primary key check (phone ~ '^91[6-9][0-9]{9}$'),
  created_at timestamptz not null default now()
);

alter table public.whatsapp_opt_outs enable row level security;
