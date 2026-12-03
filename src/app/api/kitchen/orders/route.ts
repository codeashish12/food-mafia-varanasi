import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  getKitchenOrders,
  getOrderById,
  getRestaurantSettings,
  updateOrderAdmin,
} from "@/lib/data-store";
import { sendOrderStatusNotification } from "@/lib/integrations/whatsapp";
import { validateOrderTransition } from "@/lib/order-workflow";

const kitchenPatchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["accepted", "preparing", "packed_ready"]),
});

export async function GET() {
  const staff = await getAuthenticatedAdmin();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [orders, settings] = await Promise.all([
    getKitchenOrders(),
    getRestaurantSettings(),
  ]);

  return NextResponse.json({
    orders,
    kitchenSoundEnabled: settings.kitchenSoundEnabled,
    role: staff.role,
  });
}

export async function PATCH(req: NextRequest) {
  const staff = await getAuthenticatedAdmin();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = kitchenPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid kitchen status transition." },
        { status: 400 }
      );
    }

    const target = await getOrderById(parsed.data.id);
    if (!target || target.status === "cancelled") {
      return NextResponse.json(
        { error: "Active kitchen order not found." },
        { status: 404 }
      );
    }

    const transition = validateOrderTransition({
      order: target,
      nextStatus: parsed.data.status,
      actor: staff.role === "kitchen" ? "kitchen" : "admin",
      staffRole: staff.role,
    });
    if (!transition.valid) {
      return NextResponse.json(
        { error: transition.reason },
        { status: transition.statusCode }
      );
    }

    const updated = await updateOrderAdmin(parsed.data.id, {
      status: parsed.data.status,
      note: `Updated in Kitchen Display (${staff.role})`,
    });
    if (!updated) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (target.status !== updated.status) {
      try {
        const settings = await getRestaurantSettings();
        await sendOrderStatusNotification(updated, settings, updated.status);
      } catch (notificationError) {
        console.error("WhatsApp status notification could not be dispatched", {
          orderCode: updated.orderCode,
          stage: "kitchen_status_notification",
          errorType:
            notificationError instanceof Error
              ? notificationError.name
              : typeof notificationError,
        });
      }
    }
    return NextResponse.json({ ok: true, status: updated.status });
  } catch (err) {
    console.error("PATCH /api/kitchen/orders failed:", err);
    return NextResponse.json(
      { error: "Unable to update kitchen order status." },
      { status: 500 }
    );
  }
}
