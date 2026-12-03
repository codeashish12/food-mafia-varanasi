import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { retryWhatsAppNotification } from "@/lib/integrations/whatsapp";

const retrySchema = z.object({
  messageId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = checkRateLimit(`whatsapp-retry:${getClientIp(request.headers)}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many WhatsApp retry requests. Please wait and try again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid retry request." }, { status: 400 });
  }
  const parsed = retrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid retry request." }, { status: 400 });
  }

  try {
    const result = await retryWhatsAppNotification(parsed.data.messageId);
    if (!result.ok) {
      const status =
        result.reason === "not_found" || result.reason === "order_not_found"
          ? 404
          : 409;
      const error =
        result.reason === "session_closed"
          ? "Customer 24-hour Twilio session window is closed. Notification stays queued and will auto-send when the customer messages the sandbox."
          : result.reason === "settings_disabled"
            ? "WhatsApp notifications are currently disabled in Admin Settings."
            : `WhatsApp message cannot be retried (${result.reason}).`;
      return NextResponse.json({ error }, { status });
    }
    return NextResponse.json({
      queued: true,
      orderCode: result.orderCode,
      message: "Retry attempt completed. Check the delivery log for its latest status.",
    });
  } catch (error) {
    console.error("POST /api/admin/whatsapp/retry failed", {
      stage: "admin_whatsapp_retry",
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return NextResponse.json(
      { error: "Unable to retry the WhatsApp notification." },
      { status: 500 }
    );
  }
}
