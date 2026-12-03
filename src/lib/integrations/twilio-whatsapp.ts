import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import twilio from "twilio";
import { normalizeIndianWhatsAppPhone } from "@/lib/integrations/whatsapp-phone";
import { isSupabaseAdminConfigured } from "@/lib/supabase/admin";

export type TwilioWhatsAppStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export class TwilioWhatsAppError extends Error {
  constructor(
    readonly diagnostic: string,
    readonly retryable: boolean
  ) {
    super(diagnostic);
    this.name = "TwilioWhatsAppError";
  }
}

type TwilioWhatsAppConfig = {
  accountSid: string;
  authToken: string;
  from: string;
  testRecipient: string;
  publicBaseUrl: URL;
  mediaSigningSecret: string;
};

function getPublicBaseUrl(): URL {
  const vercelHost =
    process.env.VERCEL_BRANCH_URL?.trim() || process.env.VERCEL_URL?.trim();
  const rawUrl =
    process.env.WHATSAPP_PUBLIC_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (vercelHost ? `https://${vercelHost}` : "");
  if (!rawUrl) throw new TwilioWhatsAppError("WHATSAPP_PUBLIC_BASE_URL_MISSING", true);

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new TwilioWhatsAppError("WHATSAPP_PUBLIC_BASE_URL_INVALID", true);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.hostname === "localhost" ||
    url.hostname.endsWith(".localhost") ||
    url.hostname.endsWith(".local") ||
    url.hostname.startsWith("[") ||
    url.hostname.includes("_") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname)
  ) {
    throw new TwilioWhatsAppError("WHATSAPP_PUBLIC_BASE_URL_MUST_BE_PUBLIC_HTTPS", true);
  }
  return new URL("/", url);
}

export function getTwilioWhatsAppConfig(): TwilioWhatsAppConfig {
  if (
    process.env.WHATSAPP_ENVIRONMENT?.trim().toLowerCase() !== "test" ||
    process.env.VERCEL_ENV?.trim().toLowerCase() === "production" ||
    (!process.env.VERCEL_ENV && process.env.NODE_ENV === "production")
  ) {
    throw new TwilioWhatsAppError("TWILIO_SANDBOX_TEST_ENVIRONMENT_ONLY", false);
  }
  if (process.env.VERCEL && !isSupabaseAdminConfigured()) {
    throw new TwilioWhatsAppError("WHATSAPP_DURABLE_STORAGE_REQUIRED", true);
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const from = process.env.TWILIO_WHATSAPP_FROM?.trim() ?? "";
  const testRecipient = normalizeIndianWhatsAppPhone(
    process.env.WHATSAPP_TEST_RECIPIENT?.trim() ?? ""
  );
  const mediaSigningSecret =
    process.env.WHATSAPP_MEDIA_SIGNING_SECRET?.trim() ?? "";

  if (!/^AC[a-f\d]{32}$/i.test(accountSid) || !authToken) {
    throw new TwilioWhatsAppError("TWILIO_CREDENTIALS_MISSING_OR_INVALID", true);
  }
  if (!/^whatsapp:\+\d{7,15}$/.test(from)) {
    throw new TwilioWhatsAppError("TWILIO_WHATSAPP_FROM_INVALID", true);
  }
  if (!testRecipient) {
    throw new TwilioWhatsAppError("WHATSAPP_TEST_RECIPIENT_INVALID", true);
  }
  if (mediaSigningSecret.length < 32) {
    throw new TwilioWhatsAppError("WHATSAPP_MEDIA_SIGNING_SECRET_INVALID", true);
  }

  return {
    accountSid,
    authToken,
    from,
    testRecipient,
    publicBaseUrl: getPublicBaseUrl(),
    mediaSigningSecret,
  };
}

export function twilioWebhookUrl(kind: "status" | "inbound"): string {
  const baseUrl = getPublicBaseUrl();
  return new URL(
    `/api/integrations/whatsapp/twilio/${kind}`,
    baseUrl
  ).toString();
}

export function validateTwilioWebhookSignature(
  kind: "status" | "inbound",
  signature: string,
  params: Record<string, string | string[]>,
  signatureSettings?: string | null
): boolean {
  if (!signature) return false;
  try {
    const config = getTwilioWhatsAppConfig();
    const usesSharedKey = signatureSettings !== undefined && signatureSettings !== null;
    const signingKey = usesSharedKey
      ? process.env.TWILIO_WEBHOOK_SHARED_KEY?.trim()
      : config.authToken;
    if (!signingKey) return false;

    const algorithm = usesSharedKey
      ? twilio.getSignatureAlgorithm(signatureSettings)
      : undefined;
    return twilio.validateRequest(
      signingKey,
      signature,
      twilioWebhookUrl(kind),
      params,
      algorithm
    );
  } catch {
    return false;
  }
}

export function buildSignedInvoiceUrl(orderCode: string): string {
  const config = getTwilioWhatsAppConfig();
  const expires = Math.floor(Date.now() / 1000) + 20 * 60;
  const value = `v1\n${config.publicBaseUrl.origin}\n${orderCode}\n${expires}`;
  const signature = createHmac("sha256", config.mediaSigningSecret)
    .update(value)
    .digest("hex");
  const url = new URL("/api/integrations/whatsapp/invoice", config.publicBaseUrl);
  url.searchParams.set("order", orderCode);
  url.searchParams.set("expires", String(expires));
  url.searchParams.set("signature", signature);
  return url.toString();
}

export function verifySignedInvoiceUrl(
  orderCode: string,
  expiresValue: string,
  signature: string
): boolean {
  let config: TwilioWhatsAppConfig;
  try {
    config = getTwilioWhatsAppConfig();
  } catch {
    return false;
  }
  if (!/^\d{10}$/.test(expiresValue) || !/^[a-f\d]{64}$/i.test(signature)) {
    return false;
  }
  const expires = Number(expiresValue);
  const now = Math.floor(Date.now() / 1000);
  if (expires <= now || expires > now + 60 * 60) return false;

  const expected = createHmac("sha256", config.mediaSigningSecret)
    .update(`v1\n${config.publicBaseUrl.origin}\n${orderCode}\n${expires}`)
    .digest();
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function normalizeTwilioMessageStatus(status: string): TwilioWhatsAppStatus {
  switch (status.toLowerCase()) {
    case "sent":
      return "sent";
    case "delivered":
      return "delivered";
    case "read":
      return "read";
    case "failed":
    case "undelivered":
    case "canceled":
      return "failed";
    default:
      return "queued";
  }
}

export async function sendTwilioWhatsAppMessage(input: {
  to: string;
  body: string;
  mediaUrl?: string;
}): Promise<{ sid: string; status: TwilioWhatsAppStatus }> {
  const config = getTwilioWhatsAppConfig();
  const normalizedTo = normalizeIndianWhatsAppPhone(input.to);
  if (!normalizedTo || normalizedTo !== config.testRecipient) {
    throw new TwilioWhatsAppError("TWILIO_RECIPIENT_NOT_ALLOWLISTED", false);
  }

  try {
    const message = await twilio(config.accountSid, config.authToken).messages.create({
      from: config.from,
      to: `whatsapp:+${normalizedTo}`,
      body: input.body,
      ...(input.mediaUrl ? { mediaUrl: [input.mediaUrl] } : {}),
      statusCallback: twilioWebhookUrl("status"),
    });
    return {
      sid: message.sid,
      status: normalizeTwilioMessageStatus(message.status),
    };
  } catch (error) {
    const twilioError = error as { code?: unknown; status?: unknown };
    const code =
      typeof twilioError.code === "number" || typeof twilioError.code === "string"
        ? String(twilioError.code).replace(/[^\dA-Z_]/gi, "").slice(0, 24)
        : "";
    const httpStatus =
      typeof twilioError.status === "number" ? twilioError.status : undefined;
    if (!httpStatus) {
      const preflightNetworkFailure =
        code === "ENOTFOUND" ||
        code === "EAI_AGAIN" ||
        code === "ECONNREFUSED";
      throw new TwilioWhatsAppError(
        code ? `TWILIO_REQUEST_OUTCOME_UNKNOWN_${code}` : "TWILIO_REQUEST_OUTCOME_UNKNOWN",
        preflightNetworkFailure
      );
    }
    const isTransientStatus =
      httpStatus >= 500 || httpStatus === 429 || httpStatus === 408;
    throw new TwilioWhatsAppError(
      code
        ? `TWILIO_API_REJECTED_${httpStatus}_${code}`
        : `TWILIO_API_REJECTED_${httpStatus}`,
      isTransientStatus
    );
  }
}
