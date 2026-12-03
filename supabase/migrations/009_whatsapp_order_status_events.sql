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
        'order_packed',
        'order_takeaway_ready',
        'order_out_for_delivery',
        'order_delivered',
        'order_cancelled'
      )
    );
