import { NextRequest, NextResponse } from "next/server";
import { getOrderByCode, getOrdersByPhone } from "@/lib/data-store";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const phone = req.nextUrl.searchParams.get("phone");

  if (code) {
    const order = await getOrderByCode(code);
    if (!order) {
      return NextResponse.json(
        { error: "No order found with that Order ID." },
        { status: 404 }
      );
    }
    return NextResponse.json({ order });
  }

  if (phone) {
    const orders = await getOrdersByPhone(phone);
    return NextResponse.json({ orders });
  }

  return NextResponse.json(
    { error: "Provide an order code (?code=...) or phone (?phone=...)." },
    { status: 400 }
  );
}
