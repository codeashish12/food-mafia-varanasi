import { NextResponse } from "next/server";
import { getRazorpayTestConfig } from "@/lib/payments/razorpay";

export async function GET() {
  const cfg = getRazorpayTestConfig();
  return NextResponse.json({
    configured: cfg.configured,
    testModeLocked: cfg.testModeLocked,
    paymentMode: "test",
    keyId: cfg.configured ? cfg.keyId : null,
    blockedReason: cfg.blockedReason ?? null,
  });
}
