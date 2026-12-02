import { EventLogRecord } from "@/types/restaurant";

export type RestaurantEventType =
  | "order.placed"
  | "order.status_changed"
  | "order.delivered"
  | "invoice.generated"
  | "catering.enquiry_received"
  | "catering.quotation_sent"
  | "reservation.requested"
  | "feedback.submitted";

export interface AutomationHookResult {
  dispatched: boolean;
  channel: string;
  note: string;
}

/**
 * Future Automation & Notification Service Architecture
 * Clean interfaces ready for WhatsApp Business Cloud API, PDF invoice delivery,
 * automated sales reports, rider GPS streams, and consent-based campaigns.
 * Requires no paid API credentials to operate.
 */
export async function dispatchFutureAutomations(
  event: EventLogRecord,
  flags: { whatsappCloudApiEnabled: boolean }
): Promise<AutomationHookResult[]> {
  const results: AutomationHookResult[] = [];

  if (flags.whatsappCloudApiEnabled) {
    results.push({
      dispatched: false,
      channel: "whatsapp_cloud_api",
      note: `WhatsApp Cloud API webhook queued for ${event.eventType} (awaiting Meta token configuration).`,
    });
  } else {
    results.push({
      dispatched: false,
      channel: "event_bus",
      note: `Event ${event.eventType} recorded for future automation hooks.`,
    });
  }

  return results;
}
