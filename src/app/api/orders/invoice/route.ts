import { NextRequest, NextResponse } from "next/server";
import { getOrderByCode, getRestaurantSettings } from "@/lib/data-store";
import {
  getAuthenticatedAdmin,
  getAuthenticatedCustomer,
  getAuthenticatedRider,
  hasBrowserOrderAccess,
} from "@/lib/auth";
import { isAuthorizedForOrder } from "@/lib/order-privacy";
import { generateOrderInvoicePdf } from "@/lib/invoice/generate-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim() ?? "";
  const phone = req.nextUrl.searchParams.get("phone")?.trim() ?? "";
  const inline = req.nextUrl.searchParams.get("disposition") === "inline";

  if (!code || code.length > 80) {
    return NextResponse.json({ error: "Order code is required." }, { status: 400 });
  }

  const [order, settings] = await Promise.all([
    getOrderByCode(code),
    getRestaurantSettings(),
  ]);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const [admin, rider, customer, browserHasAccess] = await Promise.all([
    getAuthenticatedAdmin(),
    getAuthenticatedRider(),
    getAuthenticatedCustomer(),
    hasBrowserOrderAccess(order.orderCode),
  ]);

  const authorized = isAuthorizedForOrder(order, {
    admin,
    rider,
    customer,
    phoneParam: phone,
    browserHasAccess,
  });

  if (!authorized) {
    return NextResponse.json(
      { error: "Verify your mobile number or sign in to download this invoice." },
      { status: 403 }
    );
  }

  try {
    const pdf = await generateOrderInvoicePdf(order, settings);
    return new NextResponse(new Uint8Array(pdf.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${
          pdf.filename
        }"`,
        "Content-Length": String(pdf.bytes.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/orders/invoice failed:", error);
    return NextResponse.json(
      { error: "Unable to generate invoice PDF." },
      { status: 500 }
    );
  }
}
