import { NextResponse } from "next/server";
import { hasConfiguredAdminSessionSecret } from "@/lib/auth";
import {
  getRazorpayRuntimeDiagnostics,
  getRazorpayTestConfig,
} from "@/lib/payments/razorpay";

export async function GET() {
  const cfg = getRazorpayTestConfig();
  const diagnostics = getRazorpayRuntimeDiagnostics();
  return NextResponse.json({
    configured: cfg.configured,
    testModeLocked: cfg.testModeLocked,
    paymentModeConfigured: diagnostics.paymentModeConfigured,
    paymentModeIsTest: diagnostics.paymentModeIsTest,
    deploymentEnvironment: diagnostics.deploymentEnvironment,
    deploymentUrl: diagnostics.deploymentUrl,
    deploymentCommit: diagnostics.deploymentCommit,
    keyIdIsTest: diagnostics.keyIdIsTest,
    keySecretConfigured: diagnostics.keySecretConfigured,
    webhookSecretConfigured: diagnostics.webhookSecretConfigured,
    adminSessionSecretConfigured: hasConfiguredAdminSessionSecret(),
    blockedReason: cfg.blockedReason ?? null,
  });
}
