import { NextRequest, NextResponse } from "next/server";
import { updateWhatsAppMessageByProviderId } from "@/lib/data-store";
import {
  getTwilioWhatsAppConfig,
  normalizeTwilioMessageStatus,
  validateTwilioWebhookSignature,
} from "@/lib/integrations/twilio-whatsapp";
import { notifyTwilioDeliveryStatusUpdated } from "@/lib/integrations/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 100_000) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  if (!request.headers.get("content-type")?.includes("application/x-www-form-urlencoded")) {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > 100_000) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }
  const params: Record<string, string | string[]> = {};
  new URLSearchParams(rawBody).forEach((value, key) => {
    const existing = params[key];
    if (existing === undefined) {
      params[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      params[key] = [existing, value];
    }
  });
  const signature = request.headers.get("x-twilio-signature") ?? "";
  const signatureSettings = request.headers.get(
    "x-twilio-webhooks-signature-settings"
  );
  if (
    !validateTwilioWebhookSignature(
      "status",
      signature,
      params,
      signatureSettings
    )
  ) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 403 });
  }
  try {
    if (params.AccountSid !== getTwilioWhatsAppConfig().accountSid) {
      return NextResponse.json({ error: "Invalid webhook account." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Webhook configuration unavailable." }, { status: 503 });
  }

  const messageSidValue = params.MessageSid ?? params.SmsSid;
  const statusValue = params.MessageStatus ?? params.SmsStatus;
  const messageSid =
    typeof messageSidValue === "string" ? messageSidValue : "";
  const rawStatus = typeof statusValue === "string" ? statusValue : "";
  if (!messageSid || !rawStatus) {
    return NextResponse.json({ error: "Missing message status fields." }, { status: 400 });
  }

  const status = normalizeTwilioMessageStatus(rawStatus);
  const errorCode =
    typeof params.ErrorCode === "string"
      ? params.ErrorCode.replace(/[^\d]/g, "").slice(0, 12)
      : "";
  const nonRetryableTwilioCodes = new Set(["21211", "21610", "21614", "63007"]);
  const failureReason =
    status === "failed"
      ? errorCode === "63016"
        ? "TWILIO_24_HOUR_SESSION_WINDOW_CLOSED"
        : errorCode
          ? `TWILIO_DELIVERY_FAILED_${errorCode}`
          : "TWILIO_DELIVERY_FAILED"
      : undefined;
  const retryable =
    status === "failed" && !nonRetryableTwilioCodes.has(errorCode);
  try {
    const updatedLog = await updateWhatsAppMessageByProviderId(messageSid, {
      status,
      retryable,
      ...(failureReason ? { failureReason } : {}),
    });
    notifyTwilioDeliveryStatusUpdated(updatedLog);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Twilio WhatsApp status callback could not be saved", {
      stage: "twilio_status_callback",
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return NextResponse.json(
      { error: "Unable to update message status." },
      { status: 500 }
    );
  }
}
