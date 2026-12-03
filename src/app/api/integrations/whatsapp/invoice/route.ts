import { NextRequest, NextResponse } from "next/server";
import { getOrderByCode, getRestaurantSettings } from "@/lib/data-store";
import { generateOrderInvoicePdf } from "@/lib/invoice/generate-pdf";
import { normalizeIndianWhatsAppPhone } from "@/lib/integrations/whatsapp-phone";
import {
  getTwilioWhatsAppConfig,
  verifySignedInvoiceUrl,
} from "@/lib/integrations/twilio-whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function serveInvoice(request: NextRequest, headOnly: boolean) {
  const orderCode = request.nextUrl.searchParams.get("order") ?? "";
  const expires = request.nextUrl.searchParams.get("expires") ?? "";
  const signature = request.nextUrl.searchParams.get("signature") ?? "";
  if (
    !orderCode ||
    orderCode.length > 80 ||
    !verifySignedInvoiceUrl(orderCode, expires, signature)
  ) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const config = getTwilioWhatsAppConfig();
    const order = await getOrderByCode(orderCode);
    if (
      !order ||
      order.paymentStatus !== "paid" ||
      !order.razorpaySignatureVerified ||
      !(order.isTestOrder || order.paymentMode === "test") ||
      !order.whatsappOptIn ||
      normalizeIndianWhatsAppPhone(order.customerPhone) !== config.testRecipient
    ) {
      return new NextResponse(null, { status: 404 });
    }

    const settings = await getRestaurantSettings();
    const invoice = await generateOrderInvoicePdf(order, settings);
    if (invoice.bytes.byteLength > 500 * 1024) {
      return NextResponse.json(
        { error: "Invoice exceeds the supported WhatsApp document size." },
        { status: 413 }
      );
    }
    const headers = new Headers({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoice.filename}"`,
      "Content-Length": String(invoice.bytes.byteLength),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    return new NextResponse(headOnly ? null : new Uint8Array(invoice.bytes), {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error("WhatsApp invoice media request failed", {
      stage: "signed_invoice_media",
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return NextResponse.json(
      { error: "Invoice media is temporarily unavailable." },
      { status: 503 }
    );
  }
}

export async function GET(request: NextRequest) {
  return serveInvoice(request, false);
}

export async function HEAD(request: NextRequest) {
  return serveInvoice(request, true);
}
