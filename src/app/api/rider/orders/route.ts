import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRider } from "@/lib/auth";
import {
  getOrderByCode,
  getRestaurantSettings,
  getRiderAssignedOrders,
  updateOrderAdmin,
} from "@/lib/data-store";
import { sendOrderStatusNotification } from "@/lib/integrations/whatsapp";
import { validateOrderTransition } from "@/lib/order-workflow";

const riderUpdateSchema = z.object({
  orderId: z.string().min(1),
  orderCode: z.string().min(1),
  action: z.enum(["pickup", "deliver"]),
  otp: z.string().trim().optional(),
  paymentCollectedCash: z.boolean().optional(),
});

export async function GET() {
  const rider = await getAuthenticatedRider();
  if (!rider) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [orders, settings] = await Promise.all([
    getRiderAssignedOrders(rider.id),
    getRestaurantSettings(),
  ]);

  return NextResponse.json({
    rider,
    requireDeliveryOtp: settings.requireDeliveryOtp,
    orders,
  });
}

export async function PATCH(req: NextRequest) {
  const rider = await getAuthenticatedRider();
  if (!rider) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = riderUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid rider update payload." },
        { status: 400 }
      );
    }

    const order = await getOrderByCode(parsed.data.orderCode);
    if (!order || order.assignedRiderId !== rider.id) {
      return NextResponse.json(
        { error: "Order not assigned to you." },
        { status: 403 }
      );
    }

    const settings = await getRestaurantSettings();

    if (parsed.data.action === "pickup") {
      const pickupTransition = validateOrderTransition({
        order,
        nextStatus: "out_for_delivery",
        actor: "rider",
      });
      if (!pickupTransition.valid) {
        return NextResponse.json(
          { error: pickupTransition.reason },
          { status: pickupTransition.statusCode }
        );
      }

      const updated = await updateOrderAdmin(order.id, {
        status: "out_for_delivery",
        note: `Picked up by rider ${rider.name}`,
      });
      if (updated && order.status !== updated.status) {
        try {
          await sendOrderStatusNotification(updated, settings, updated.status);
        } catch (notificationError) {
          console.error("WhatsApp status notification could not be dispatched", {
            orderCode: updated.orderCode,
            stage: "rider_pickup_notification",
            errorType:
              notificationError instanceof Error
                ? notificationError.name
                : typeof notificationError,
          });
        }
      }
      return NextResponse.json({ order: updated });
    }

    const deliverTransition = validateOrderTransition({
      order,
      nextStatus: "delivered",
      actor: "rider",
    });
    if (!deliverTransition.valid) {
      return NextResponse.json(
        { error: deliverTransition.reason },
        { status: deliverTransition.statusCode }
      );
    }

    if (settings.requireDeliveryOtp && order.deliveryOtp) {
      if ((parsed.data.otp ?? "").trim() !== order.deliveryOtp) {
        return NextResponse.json(
          { error: "Incorrect 4-digit Delivery OTP. Ask customer for OTP." },
          { status: 400 }
        );
      }
    }

    const updated = await updateOrderAdmin(order.id, {
      status: "delivered",
      ...(parsed.data.paymentCollectedCash && order.paymentMethod === "cod"
        ? { paymentStatus: "paid", paymentReference: `COD-RIDER-${rider.name}` }
        : {}),
      note: `Delivered by rider ${rider.name}`,
    });

    if (updated && order.status !== updated.status) {
      try {
        await sendOrderStatusNotification(updated, settings, updated.status);
      } catch (notificationError) {
        console.error("WhatsApp status notification could not be dispatched", {
          orderCode: updated.orderCode,
          stage: "rider_delivered_notification",
          errorType:
            notificationError instanceof Error
              ? notificationError.name
              : typeof notificationError,
        });
      }
    }
    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/rider/orders failed:", err);
    return NextResponse.json(
      { error: "Unable to update delivery status." },
      { status: 500 }
    );
  }
}
