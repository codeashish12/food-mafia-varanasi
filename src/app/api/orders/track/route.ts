import { NextRequest, NextResponse } from "next/server";
import { getOrderByCode, getOrdersByPhone } from "@/lib/data-store";
import {
  getAuthenticatedAdmin,
  getAuthenticatedCustomer,
  getAuthenticatedRider,
  hasBrowserOrderAccess,
} from "@/lib/auth";
import {
  isAuthorizedForOrder,
  normalizePhone10,
  sanitizeOrderForPublicTrack,
} from "@/lib/order-privacy";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`track:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many tracking requests. Please try again shortly." },
      { status: 429 }
    );
  }

  const code = req.nextUrl.searchParams.get("code");
  const phone = req.nextUrl.searchParams.get("phone");

  const [admin, rider, customer] = await Promise.all([
    getAuthenticatedAdmin(),
    getAuthenticatedRider(),
    getAuthenticatedCustomer(),
  ]);

  if (code) {
    const order = await getOrderByCode(code);
    if (!order) {
      return NextResponse.json(
        { error: "No order found with that Order ID." },
        { status: 404 }
      );
    }

    const browserHasAccess = await hasBrowserOrderAccess(order.orderCode);
    const authorized = isAuthorizedForOrder(order, {
      admin,
      rider,
      customer,
      phoneParam: phone,
      browserHasAccess,
    });

    if (phone && !authorized) {
      return NextResponse.json(
        {
          error:
            "That mobile number does not match the phone used on this order.",
        },
        { status: 403 }
      );
    }

    const sanitized = sanitizeOrderForPublicTrack(order, authorized);
    return NextResponse.json(sanitized);
  }

  if (phone) {
    const isAdminOrCustomer =
      Boolean(admin && admin.role !== "kitchen") ||
      Boolean(
        customer && normalizePhone10(customer.phone) === normalizePhone10(phone)
      );

    if (!isAdminOrCustomer) {
      return NextResponse.json(
        {
          error:
            "For customer privacy, sign in at Customer Account or track using both your Order ID and 10-digit Mobile Number.",
        },
        { status: 401 }
      );
    }

    const orders = await getOrdersByPhone(phone);
    return NextResponse.json({ orders });
  }

  return NextResponse.json(
    { error: "Provide an order code (?code=...) or signed-in phone (?phone=...)." },
    { status: 400 }
  );
}
