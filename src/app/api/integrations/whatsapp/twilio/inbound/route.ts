import { NextRequest, NextResponse } from "next/server";
import twilio from "twilio";
import {
  clearWhatsAppOptOut,
  recordWhatsAppInboundSession,
  recordWhatsAppOptOut,
} from "@/lib/data-store";
import { normalizeIndianWhatsAppPhone } from "@/lib/integrations/whatsapp-phone";
import {
  getTwilioWhatsAppConfig,
  validateTwilioWebhookSignature,
} from "@/lib/integrations/twilio-whatsapp";
import { processPendingWhatsAppNotifications } from "@/lib/integrations/whatsapp";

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
      "inbound",
      signature,
      params,
      signatureSettings
    )
  ) {
    const configuredBase =
      process.env.WHATSAPP_PUBLIC_BASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_SITE_URL?.trim();
    let configuredHost: string | null = null;
    try {
      configuredHost = new URL(configuredBase ?? "").host.toLowerCase();
    } catch {
      configuredHost = null;
    }
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    const requestHost = request.headers
      .get("host")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    const usesSharedKey = signatureSettings !== null;
    const algorithm = usesSharedKey
      ? twilio.getSignatureAlgorithm(signatureSettings)
      : twilio.HMAC_SHA1;
    const signatureAlgorithm =
      algorithm === twilio.HMAC_SHA256 || algorithm === twilio.HMAC_SHA1
        ? algorithm
        : "unsupported";
    console.warn("Twilio WhatsApp inbound signature rejected", {
      stage: "twilio_inbound_signature",
      signaturePresent: Boolean(signature),
      signatureMode: usesSharedKey ? "shared_key" : "auth_token",
      signatureAlgorithm,
      sharedKeyConfigured:
        !usesSharedKey ||
        Boolean(process.env.TWILIO_WEBHOOK_SHARED_KEY?.trim()),
      configuredHostPresent: Boolean(configuredHost),
      requestHostMatchesConfigured: Boolean(
        configuredHost && requestHost === configuredHost
      ),
      forwardedHostMatchesConfigured: Boolean(
        configuredHost && forwardedHost === configuredHost
      ),
      forwardedProtoIsHttps: forwardedProto === "https",
      parameterCount: Object.keys(params).length,
      duplicateParameterCount: Object.values(params).filter(Array.isArray)
        .length,
    });
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 403 });
  }

  try {
    const config = getTwilioWhatsAppConfig();
    const accountSid = params.AccountSid;
    const fromParameter = params.From;
    const bodyParameter = params.Body;
    if (
      typeof accountSid !== "string" ||
      typeof fromParameter !== "string" ||
      (bodyParameter !== undefined && typeof bodyParameter !== "string")
    ) {
      return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
    }
    if (accountSid !== config.accountSid) {
      return NextResponse.json({ error: "Invalid webhook account." }, { status: 403 });
    }
    const from = fromParameter.startsWith("whatsapp:")
      ? normalizeIndianWhatsAppPhone(fromParameter.slice("whatsapp:".length))
      : null;
    if (!from || from !== config.testRecipient) {
      return new NextResponse("<Response/>", {
        status: 200,
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      });
    }

    const body = (bodyParameter ?? "").trim().toUpperCase();
    if (["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"].includes(body)) {
      await recordWhatsAppOptOut(from);
    } else {
      if (body === "START" || body === "UNSTOP") {
        await clearWhatsAppOptOut(from);
      }
      await recordWhatsAppInboundSession(from);
      try {
        await processPendingWhatsAppNotifications({
          recipientPhone: from,
          trigger: "inbound_session",
        });
      } catch (drainError) {
        console.error("Pending WhatsApp drain on inbound session failed", {
          stage: "twilio_inbound_drain",
          errorType:
            drainError instanceof Error ? drainError.name : typeof drainError,
        });
      }
    }

    return new NextResponse("<Response/>", {
      status: 200,
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  } catch (error) {
    console.error("Twilio WhatsApp inbound webhook failed", {
      stage: "twilio_inbound_webhook",
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return NextResponse.json(
      { error: "Unable to process WhatsApp webhook." },
      { status: 500 }
    );
  }
}
