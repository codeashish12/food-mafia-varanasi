import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  getAdminSnapshot,
  getOrderById,
  getRestaurantSettings,
  getRidersPublic,
  updateOrderAdmin,
} from "@/lib/data-store";
import { sendOrderStatusNotification } from "@/lib/integrations/whatsapp";
import { validateOrderTransition } from "@/lib/order-workflow";

const patchOrderSchema = z.object({
  id: z.string().min(1),
  status: z
    .enum([
      "placed",
      "accepted",
      "preparing",
      "packed_ready",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ])
    .optional(),
  paymentStatus: z
    .enum(["unpaid", "cod_pending", "test_unpaid", "paid", "refunded"])
    .optional(),
  paymentReference: z.string().max(120).optional(),
  assignedRiderId: z.string().optional(),
  note: z.string().max(200).optional(),
});

function csvEscape(value: string | number | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = req.nextUrl.searchParams.get("format");
  const snapshot = await getAdminSnapshot();

  if (format === "csv") {
    const header = [
      "Order Code",
      "Invoice Number",
      "Created At",
      "Customer Name",
      "Phone",
      "Order Type",
      "Table",
      "Delivery Zone",
      "Delivery Address",
      "Items",
      "Subtotal (INR)",
      "Discount (INR)",
      "Tax (INR)",
      "Delivery Fee (INR)",
      "Total (INR)",
      "Order Status",
      "Payment Status",
      "Payment Method",
      "Assigned Rider",
      "Channel",
      "Special Instructions",
    ];
    const rows = snapshot.orders.map((order) => [
      csvEscape(order.orderCode),
      csvEscape(order.invoiceNumber),
      csvEscape(order.createdAt),
      csvEscape(order.customerName),
      csvEscape(order.customerPhone),
      csvEscape(order.orderType),
      csvEscape(order.tableNumber ?? ""),
      csvEscape(order.deliveryZoneName ?? ""),
      csvEscape(order.deliveryAddress),
      csvEscape(
        order.items.map((i) => `${i.name} x${i.quantity}`).join("; ")
      ),
      csvEscape(order.subtotalInr),
      csvEscape(order.discountInr),
      csvEscape(order.taxInr),
      csvEscape(order.deliveryFeeInr),
      csvEscape(order.totalInr),
      csvEscape(order.status),
      csvEscape(order.paymentStatus),
      csvEscape(order.paymentMethod),
      csvEscape(order.assignedRiderName ?? ""),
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
  if (!admin || admin.role === "kitchen") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order update payload." },
        { status: 400 }
      );
    }

    const previous = await getOrderById(parsed.data.id);
    if (!previous) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (parsed.data.assignedRiderId) {
      const riders = await getRidersPublic();
      if (!riders.some((r) => r.id === parsed.data.assignedRiderId)) {
        return NextResponse.json(
          { error: "Selected delivery rider was not found." },
          { status: 400 }
        );
      }
    }

    const transition = validateOrderTransition({
      order: previous,
      nextStatus: parsed.data.status,
      assignedRiderId: parsed.data.assignedRiderId,
      actor: "admin",
      staffRole: admin.role,
    });
    if (!transition.valid) {
      return NextResponse.json(
        { error: transition.reason },
        { status: transition.statusCode }
      );
    }

    const updated = await updateOrderAdmin(parsed.data.id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (parsed.data.status && previous.status !== updated.status) {
      try {
        await sendOrderStatusNotification(
          updated,
          await getRestaurantSettings(),
          updated.status
        );
      } catch (notificationError) {
        console.error("WhatsApp status notification could not be dispatched", {
          orderCode: updated.orderCode,
          stage: "admin_status_notification",
          errorType:
            notificationError instanceof Error
              ? notificationError.name
              : typeof notificationError,
        });
      }
    }
    return NextResponse.json({ ok: true, order: updated });
  } catch (error) {
    console.error("PATCH /api/admin/orders failed:", error);
    return NextResponse.json(
      { error: "Unable to update order." },
      { status: 500 }
    );
  }
}
