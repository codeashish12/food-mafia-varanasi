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
}

export interface RazorpayRuntimeDiagnostics {
  deploymentEnvironment: string;
  deploymentUrl: string | null;
  deploymentCommit: string | null;
  paymentModeConfigured: boolean;
  paymentModeIsTest: boolean;
  keyIdConfigured: boolean;
  keyIdIsTest: boolean;
  keyIdFingerprint: string | null;
  keySecretConfigured: boolean;
  webhookSecretConfigured: boolean;
  adminSessionSecretConfigured: boolean;
}

interface RazorpayTestConfiguration {
  status: RazorpayConfigStatus;
  keySecret: string;
}

function isVercelProductionDeployment(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    (Boolean(process.env.VERCEL) &&
      !process.env.VERCEL_ENV &&
      process.env.NODE_ENV === "production")
  );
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
      /((?:razorpay_key_(?:id|secret)|razorpay_webhook_secret|admin_session_secret|key[_ -]?secret|authorization|access[_ -]?token|password)\s*[:=]\s*)[^\s,;]+/gi,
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

  return {
    statusCode,
    code,
    description,
    reason,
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
  const rawMode = process.env.PAYMENT_MODE;
  const mode = (rawMode ?? "test").trim().toLowerCase();
  if (isVercelProductionDeployment()) return false;
  if ((process.env.VERCEL || process.env.VERCEL_ENV) && !rawMode?.trim()) {
    return false;
  }
  return process.env.NODE_ENV !== "production" || mode === "test";
}

function readRazorpayTestConfiguration(): RazorpayTestConfiguration {
  const rawMode = process.env.PAYMENT_MODE;
  const mode = (rawMode ?? "test").trim().toLowerCase();
  const keyId = (process.env.RAZORPAY_KEY_ID ?? "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();

  if (isVercelProductionDeployment()) {
    return {
      status: {
        configured: false,
        testModeLocked: false,
        keyId: null,
        blockedReason:
          "Razorpay Test Mode is disabled on Vercel Production deployments.",
      },
      keySecret: "",
    };
  }

  if (
    (process.env.VERCEL || process.env.VERCEL_ENV) &&
    (!rawMode?.trim() || mode !== "test")
  ) {
    return {
      status: {
        configured: false,
        testModeLocked: false,
        keyId: null,
        blockedReason:
          "PAYMENT_MODE must be explicitly set to 'test' for Vercel Preview payments.",
      },
      keySecret: "",
    };
  }

  if (mode !== "test") {
    return {
      status: {
        configured: false,
        testModeLocked: false,
        keyId: null,
        blockedReason:
          "PAYMENT_MODE must remain 'test'. Live payments are explicitly disabled.",
      },
      keySecret: "",
    };
  }

  if (!keyId || !keySecret) {
    return {
      status: {
        configured: false,
        testModeLocked: true,
        keyId: null,
        blockedReason:
          "Razorpay Test Mode keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured for this deployment.",
      },
      keySecret: "",
    };
  }

  if (!keyId.startsWith("rzp_test_")) {
    return {
      status: {
        configured: false,
        testModeLocked: false,
        keyId: null,
        blockedReason:
          "Only rzp_test_ keys are permitted. Live Razorpay keys (rzp_live_) are blocked.",
      },
      keySecret: "",
    };
  }

  return {
    status: {
      configured: true,
      testModeLocked: true,
      keyId,
    },
    keySecret,
  };
}

export function getRazorpayTestConfig(): RazorpayConfigStatus {
  return readRazorpayTestConfiguration().status;
}

export function getRazorpayRuntimeDiagnostics(): RazorpayRuntimeDiagnostics {
  const keyId = (process.env.RAZORPAY_KEY_ID ?? "").trim();
  const paymentMode = (process.env.PAYMENT_MODE ?? "").trim().toLowerCase();
  const adminSessionSecret = (process.env.ADMIN_SESSION_SECRET ?? "").trim();
  const deploymentEnvironment =
    process.env.VERCEL_ENV ??
    (process.env.NODE_ENV === "production" ? "production" : "development");

  return {
    deploymentEnvironment,
    deploymentUrl: process.env.VERCEL_URL?.slice(0, 160) ?? null,
    deploymentCommit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? null,
    paymentModeConfigured: Boolean(paymentMode),
    paymentModeIsTest: paymentMode === "test",
    keyIdConfigured: Boolean(keyId),
    keyIdIsTest: keyId.startsWith("rzp_test_"),
    keyIdFingerprint: keyId
      ? crypto.createHash("sha256").update(keyId).digest("hex").slice(0, 12)
      : null,
    keySecretConfigured: Boolean(
      (process.env.RAZORPAY_KEY_SECRET ?? "").trim()
    ),
    webhookSecretConfigured: Boolean(
      (process.env.RAZORPAY_WEBHOOK_SECRET ?? "").trim()
    ),
    adminSessionSecretConfigured: adminSessionSecret.length >= 16,
  };
}

export function getRazorpayTestClient(): {
  client: Razorpay;
  keyId: string;
} {
  const { status, keySecret } = readRazorpayTestConfiguration();
  if (!status.configured || !status.testModeLocked || !status.keyId) {
    throw new Error(
      status.blockedReason ?? "Razorpay Test Mode is not configured."
    );
  }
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
