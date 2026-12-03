alter table public.restaurant_settings
  add column if not exists whatsapp_provider text
    check (whatsapp_provider in ('meta', 'twilio'));

alter table public.whatsapp_message_logs
  add column if not exists provider text not null default 'meta'
    check (provider in ('meta', 'twilio'));

alter table public.whatsapp_message_logs
  drop constraint if exists whatsapp_message_logs_event_type_check;

alter table public.whatsapp_message_logs
  add constraint whatsapp_message_logs_event_type_check
    check (
      event_type in (
        'order_confirmation',
        'test_message',
        'order_accepted',
        'order_preparing',
        'order_out_for_delivery',
        'order_delivered'
      )
    );

create table if not exists public.whatsapp_customer_sessions (
  phone text primary key check (phone ~ '^91[6-9][0-9]{9}$'),
  last_inbound_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.whatsapp_customer_sessions enable row level security;
