import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  recordWhatsAppOptOut,
  updateWhatsAppMessageByProviderId,
} from "@/lib/data-store";
import { normalizeIndianWhatsAppPhone } from "@/lib/integrations/whatsapp-phone";

export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

function isValidMetaSignature(rawBody: string, signature: string): boolean {
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appSecret || !signature.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex")}`;
  return safeEqual(expected, signature);
}

function webhookValues(payload: unknown): JsonRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.entry)) return [];
  const values: JsonRecord[] = [];
  for (const entry of payload.entry) {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (isRecord(change) && isRecord(change.value)) {
        values.push(change.value);
      }
    }
  }
  return values;
}

function statusTimestamp(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return undefined;
  const milliseconds = Number(value) * 1000;
  if (!Number.isFinite(milliseconds) || milliseconds > 8.64e15) return undefined;
  return new Date(milliseconds).toISOString();
}

export async function GET(request: NextRequest) {
  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim();
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token") ?? "";
  const challenge = params.get("hub.challenge");

  if (
    !verifyToken ||
    mode !== "subscribe" ||
    !challenge ||
    !safeEqual(token, verifyToken)
  ) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return new NextResponse(challenge, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 1_000_000) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > 1_000_000) {
    return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  }
  if (!isValidMetaSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  try {
    for (const value of webhookValues(payload)) {
      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const statusRecord of statuses) {
        if (!isRecord(statusRecord)) continue;
        const providerMessageId =
          typeof statusRecord.id === "string" ? statusRecord.id : "";
        const status = statusRecord.status;
        if (
          !providerMessageId ||
          (status !== "sent" &&
            status !== "delivered" &&
            status !== "read" &&
            status !== "failed")
        ) {
          continue;
        }

        const timestamp = statusTimestamp(statusRecord.timestamp);
        const firstError =
          Array.isArray(statusRecord.errors) && isRecord(statusRecord.errors[0])
            ? statusRecord.errors[0]
            : null;
        const errorCode =
          firstError && (typeof firstError.code === "number" ||
            typeof firstError.code === "string")
            ? String(firstError.code).replace(/[^\d]/g, "").slice(0, 12)
            : "";
        await updateWhatsAppMessageByProviderId(providerMessageId, {
          status,
          retryable: status === "failed",
          ...(status === "delivered" && timestamp
            ? { deliveredAt: timestamp }
            : {}),
          ...(status === "read" && timestamp ? { readAt: timestamp } : {}),
          ...(status === "failed"
            ? {
                failureReason: errorCode
                  ? `META_DELIVERY_FAILED_${errorCode}`
                  : "META_DELIVERY_FAILED",
              }
            : {}),
        });
      }

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const message of messages) {
        if (!isRecord(message) || !isRecord(message.text)) continue;
        const text =
          typeof message.text.body === "string"
            ? message.text.body.trim()
            : "";
        const from = typeof message.from === "string" ? message.from : "";
        const phone = normalizeIndianWhatsAppPhone(from);
        if (
          phone &&
          /^(stop|unsubscribe)$/i.test(text)
        ) {
          await recordWhatsAppOptOut(phone);
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("WhatsApp webhook processing failed", {
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return NextResponse.json(
      { error: "Unable to process WhatsApp webhook." },
      { status: 500 }
    );
  }
}
