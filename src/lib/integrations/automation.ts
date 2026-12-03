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

/** This compatibility hook records events; WhatsApp sends are triggered by verified workflows. */
export async function dispatchFutureAutomations(
  event: EventLogRecord
): Promise<AutomationHookResult[]> {
  return [
    {
      dispatched: false,
      channel: "event_bus",
      note: `Event ${event.eventType} recorded; notification delivery is handled by payment and status workflows.`,
    },
  ];
}
