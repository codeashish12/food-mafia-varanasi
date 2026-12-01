import { NextRequest, NextResponse } from "next/server";
import {
  createOrderRecord,
  getPublicBootstrapData,
} from "@/lib/data-store";
import { orderRequestSchema } from "@/lib/validation";
import { generateShortCode } from "@/lib/utils";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = orderRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid order request.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { settings, menuItems } = await getPublicBootstrapData();
    const itemMap = new Map(menuItems.map((m) => [m.id, m]));

    // Recompute prices server-side from authoritative menu data
    let subtotalInr = 0;
    const verifiedItems = parsed.data.items.map((reqItem) => {
      const dbItem = itemMap.get(reqItem.menuItemId);
      const basePrice = dbItem ? dbItem.priceInr : reqItem.unitPriceInr;
      const optionMap = new Map(
        (dbItem?.customizationOptions ?? []).map((o) => [o.id, o])
      );
      const safeOptions = reqItem.selectedOptions.map((opt) => {
        const matched = optionMap.get(opt.id);
        return matched ?? opt;
      });
      const optionDelta = safeOptions.reduce(
        (sum, opt) => sum + opt.priceDeltaInr,
        0
      );
      const unitTotal = basePrice + optionDelta;
      subtotalInr += unitTotal * reqItem.quantity;

      return {
        menuItemId: reqItem.menuItemId,
        name: dbItem ? dbItem.name : reqItem.name,
        unitPriceInr: unitTotal,
        quantity: reqItem.quantity,
        selectedOptions: safeOptions,
        specialInstructions: reqItem.specialInstructions,
        isDemo: dbItem ? dbItem.isDemo : reqItem.isDemo,
      };
    });

    const taxInr =
      settings.taxesVerified && settings.taxRatePercent > 0
        ? Math.round((subtotalInr * settings.taxRatePercent) / 100)
        : 0;
    const deliveryFeeInr =
      parsed.data.orderType === "delivery" && settings.deliveryFeeVerified
        ? settings.deliveryFeeInr
        : 0;
    const totalInr = subtotalInr + taxInr + deliveryFeeInr;

    const order = await createOrderRecord({
      orderCode: generateShortCode("FM"),
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      orderType: parsed.data.orderType,
      deliveryAddress:
        parsed.data.orderType === "delivery"
          ? parsed.data.deliveryAddress
          : "",
      specialInstructions: parsed.data.specialInstructions,
      items: verifiedItems,
      subtotalInr,
      taxInr,
      deliveryFeeInr,
      totalInr,
      status: "pending_confirmation",
      channel: parsed.data.channel,
    });

    return NextResponse.json(
      {
        order,
        message:
          "Order request submitted. Your order is NOT confirmed until Food Mafia accepts it.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/orders failed:", error);
    return NextResponse.json(
      { error: "Unable to submit order request right now." },
      { status: 500 }
    );
  }
}
