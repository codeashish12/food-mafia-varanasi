import crypto from "crypto";
import Razorpay from "razorpay";

export interface RazorpayConfigStatus {
  configured: boolean;
  testModeLocked: boolean;
  keyId: string | null;
  blockedReason?: string;
}

export interface RazorpayErrorDetails {
  statusCode?: number;
  code?: string;
  description?: string;
  reason?: string;
  message?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function sanitizeDiagnostic(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\b(?:Basic|Bearer)\s+\S+/gi, "[REDACTED_AUTH]")
    .replace(/\brzp_(?:test|live)_[A-Za-z0-9]+\b/gi, "[REDACTED_KEY_ID]")
    .replace(
      /((?:key[_ -]?secret|authorization|access[_ -]?token|password)\s*[:=]\s*)[^\s,;]+/gi,
      "$1[REDACTED]"
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export function getRazorpayErrorDetails(
  error: unknown
): RazorpayErrorDetails {
  if (!isRecord(error)) return {};

  const providerError = isRecord(error.error) ? error.error : error;
  const statusCode =
    typeof error.statusCode === "number" &&
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 100 &&
    error.statusCode <= 599
      ? error.statusCode
      : undefined;
  const code = sanitizeDiagnostic(providerError.code);
  const description = sanitizeDiagnostic(providerError.description);
  const reason = sanitizeDiagnostic(providerError.reason);
  const message =
    error instanceof Error ? sanitizeDiagnostic(error.message) : undefined;

  return {
    statusCode,
    code,
    description,
    reason,
    message,
  };
}

export function inrToPaise(amountInr: number): number {
  if (!Number.isFinite(amountInr) || amountInr < 0) {
    throw new Error("Invalid INR amount for Razorpay.");
  }
  const amountPaise = Math.round(amountInr * 100);
  if (!Number.isSafeInteger(amountPaise)) {
    throw new Error("INR amount exceeds Razorpay's supported range.");
  }
  return amountPaise;
}

export function isTestStageMode(): boolean {
  const mode = (process.env.PAYMENT_MODE ?? "test").trim().toLowerCase();
  return process.env.NODE_ENV !== "production" || mode === "test";
}

export function getRazorpayTestConfig(): RazorpayConfigStatus {
  const mode = (process.env.PAYMENT_MODE ?? "test").trim().toLowerCase();
  if (mode !== "test") {
    return {
      configured: false,
      testModeLocked: false,
      keyId: null,
      blockedReason:
        "PAYMENT_MODE must remain 'test'. Live payments are explicitly disabled.",
    };
  }

  const keyId = (process.env.RAZORPAY_KEY_ID ?? "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();

  if (!keyId || !keySecret) {
    return {
      configured: false,
      testModeLocked: true,
      keyId: null,
      blockedReason:
        "Razorpay Test Mode keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured for this deployment.",
    };
  }

  if (!keyId.startsWith("rzp_test_")) {
    return {
      configured: false,
      testModeLocked: false,
      keyId: null,
      blockedReason:
        "Only rzp_test_ keys are permitted. Live Razorpay keys (rzp_live_) are blocked.",
    };
  }

  return {
    configured: true,
    testModeLocked: true,
    keyId,
  };
}

export function getRazorpayTestClient(): {
  client: Razorpay;
  keyId: string;
} {
  const status = getRazorpayTestConfig();
  if (!status.configured || !status.testModeLocked || !status.keyId) {
    throw new Error(
      status.blockedReason ?? "Razorpay Test Mode is not configured."
    );
  }
  const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  const client = new Razorpay({
    key_id: status.keyId,
    key_secret: keySecret,
  });
  return { client, keyId: status.keyId };
}

export function verifyRazorpayCheckoutSignature(params: {
  storedRazorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const secret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  if (
    !secret ||
    !params.storedRazorpayOrderId ||
    !params.razorpayPaymentId ||
    !params.razorpaySignature
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.storedRazorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");

  const sigBuf = Buffer.from(params.razorpaySignature.trim(), "utf-8");
  const expBuf = Buffer.from(expected, "utf-8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string;
}): boolean {
  const secret = (process.env.RAZORPAY_WEBHOOK_SECRET ?? "").trim();
  if (!secret || !params.rawBody || !params.signatureHeader) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(params.rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(params.signatureHeader.trim(), "utf-8");
  const expBuf = Buffer.from(expected, "utf-8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
