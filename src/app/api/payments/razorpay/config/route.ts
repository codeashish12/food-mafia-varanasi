import { NextResponse } from "next/server";
import { getRazorpayTestConfig } from "@/lib/payments/razorpay";

export async function GET() {
  const cfg = getRazorpayTestConfig();
  const paymentMode = (process.env.PAYMENT_MODE ?? "test").trim().toLowerCase();
  return NextResponse.json({
    configured: cfg.configured,
    testModeLocked: cfg.testModeLocked,
    paymentMode,
    keyIdIsTest: cfg.keyId?.startsWith("rzp_test_") ?? false,
    keySecretConfigured: Boolean(process.env.RAZORPAY_KEY_SECRET?.trim()),
    webhookSecretConfigured: Boolean(
      process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
    ),
    blockedReason: cfg.blockedReason ?? null,
  });
}
