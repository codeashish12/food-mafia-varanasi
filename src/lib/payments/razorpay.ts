import crypto from "crypto";
import Razorpay from "razorpay";

export interface RazorpayConfigStatus {
  configured: boolean;
  testModeLocked: boolean;
  keyId: string | null;
  blockedReason?: string;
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
        "Razorpay Test Mode keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in .env.local.",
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
