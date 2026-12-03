import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getRestaurantSettings } from "@/lib/data-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  resendWhatsAppInvoice,
  sendWhatsAppTestInvoice,
  sendWhatsAppTestMessage,
  WhatsAppIntegrationError,
} from "@/lib/integrations/whatsapp";
import { TwilioWhatsAppError } from "@/lib/integrations/twilio-whatsapp";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("test_message"),
    requestId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("test_invoice"),
    orderCode: z.string().trim().min(1).max(80),
    requestId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("resend_invoice"),
    orderCode: z.string().trim().min(1).max(80),
    requestId: z.string().uuid(),
  }),
]);

export async function POST(request: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = checkRateLimit(
    `whatsapp-admin-action:${getClientIp(request.headers)}`,
    8,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many WhatsApp requests. Please wait and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid WhatsApp request." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid WhatsApp request." }, { status: 400 });
  }

  try {
    const settings = await getRestaurantSettings();
    switch (parsed.data.action) {
      case "test_message":
        await sendWhatsAppTestMessage(settings, parsed.data.requestId);
        break;
      case "test_invoice":
        await sendWhatsAppTestInvoice(
          parsed.data.orderCode,
          settings,
          parsed.data.requestId
        );
        break;
      case "resend_invoice":
        await resendWhatsAppInvoice(
          parsed.data.orderCode,
          settings,
          parsed.data.requestId
        );
        break;
    }

    return NextResponse.json({
      attempted: true,
      message: "Request processed. Check notification history for provider status.",
    });
  } catch (error) {
    const diagnostic =
      error instanceof WhatsAppIntegrationError ||
      error instanceof TwilioWhatsAppError
        ? error.diagnostic
        : "WHATSAPP_ADMIN_ACTION_FAILED";
    console.error("POST /api/admin/whatsapp/actions failed", {
      stage: "admin_whatsapp_action",
      diagnostic,
      errorType: error instanceof Error ? error.name : typeof error,
    });
    const status =
      error instanceof WhatsAppIntegrationError ||
      error instanceof TwilioWhatsAppError
        ? 409
        : 500;
    return NextResponse.json(
      { error: diagnostic },
      { status }
    );
  }
}
