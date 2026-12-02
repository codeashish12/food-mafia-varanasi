import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  getKitchenOrders,
  getRestaurantSettings,
  updateOrderAdmin,
} from "@/lib/data-store";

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

    const orders = await getKitchenOrders();
    const target = orders.find((o) => o.id === parsed.data.id);
    if (!target) {
      return NextResponse.json(
        { error: "Active kitchen order not found." },
        { status: 404 }
      );
    }

    const updated = await updateOrderAdmin(parsed.data.id, {
      status: parsed.data.status,
      note: `Updated in Kitchen Display (${staff.role})`,
    });
    if (!updated) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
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
