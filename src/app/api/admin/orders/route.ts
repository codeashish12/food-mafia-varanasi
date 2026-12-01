import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getAdminSnapshot, updateOrderStatus } from "@/lib/data-store";

const patchOrderSchema = z.object({
  id: z.string().min(1),
  status: z.enum([
    "pending_confirmation",
    "accepted",
    "preparing",
    "completed",
    "cancelled",
  ]),
});

function csvEscape(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = req.nextUrl.searchParams.get("format");
  const snapshot = await getAdminSnapshot();

  if (format === "csv") {
    const header = [
      "Order Code",
      "Created At",
      "Customer Name",
      "Phone",
      "Order Type",
      "Delivery Address",
      "Items",
      "Subtotal (INR)",
      "Tax (INR)",
      "Delivery Fee (INR)",
      "Total (INR)",
      "Status",
      "Channel",
      "Special Instructions",
    ];
    const rows = snapshot.orders.map((order) => [
      csvEscape(order.orderCode),
      csvEscape(order.createdAt),
      csvEscape(order.customerName),
      csvEscape(order.customerPhone),
      csvEscape(order.orderType),
      csvEscape(order.deliveryAddress),
      csvEscape(
        order.items.map((i) => `${i.name} x${i.quantity}`).join("; ")
      ),
      csvEscape(order.subtotalInr),
      csvEscape(order.taxInr),
      csvEscape(order.deliveryFeeInr),
      csvEscape(order.totalInr),
      csvEscape(order.status),
      csvEscape(order.channel),
      csvEscape(order.specialInstructions),
    ]);

    const csvContent = [header.join(","), ...rows.map((r) => r.join(","))].join(
      "\n"
    );

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="food-mafia-orders-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({ orders: snapshot.orders });
}

export async function PATCH(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order status payload." },
        { status: 400 }
      );
    }
    await updateOrderStatus(parsed.data.id, parsed.data.status);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/orders failed:", error);
    return NextResponse.json(
      { error: "Unable to update order status." },
      { status: 500 }
    );
  }
}
