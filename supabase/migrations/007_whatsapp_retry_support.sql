alter table public.whatsapp_message_logs
  add column if not exists retryable boolean not null default false,
  add column if not exists retry_count integer not null default 0
    check (retry_count between 0 and 3);
