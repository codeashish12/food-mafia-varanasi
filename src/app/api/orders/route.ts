import { NextRequest, NextResponse } from "next/server";
import {
  createOrderRecord,
  findOrderByIdempotencyKey,
  getPublicBootstrapData,
  upsertCustomerAccount,
  validateCoupon,
  verifyTableToken,
} from "@/lib/data-store";
import { orderRequestSchema } from "@/lib/validation";
import { generateDeliveryOtp, generateShortCode } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  razorpayFutureProvider,
  resolveInitialPaymentState,
} from "@/lib/payments/provider";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`orders:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Please wait ${limit.retryAfterSeconds}s and try again.`,
      },
      { status: 429 }
    );
  }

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

    if (parsed.data.paymentMethod === "razorpay_future") {
      const stub = await razorpayFutureProvider.createPaymentIntent({
        orderCode: "PENDING",
        amountInr: 0,
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        purpose: "food_order",
      });
      return NextResponse.json({ error: stub.message }, { status: 400 });
    }

    // Duplicate order protection
    if (parsed.data.idempotencyKey) {
      const existing = await findOrderByIdempotencyKey(
        parsed.data.idempotencyKey
      );
      if (existing) {
        return NextResponse.json({
          order: existing,
          message: "Order already received.",
          duplicatePrevented: true,
        });
      }
    }

    const { settings, menuItems } = await getPublicBootstrapData();
    const itemMap = new Map(menuItems.map((m) => [m.id, m]));

    // Validate QR Table token for dine-in orders
    let verifiedTableNumber = "";
    if (parsed.data.orderType === "dine_in") {
      const table = await verifyTableToken(
        parsed.data.tableNumber,
        parsed.data.tableToken
      );
      if (!table) {
        return NextResponse.json(
          {
            error:
              "Invalid or inactive Table QR token. Please scan the QR code placed at your table.",
          },
          { status: 403 }
        );
      }
      verifiedTableNumber = table.tableNumber;
    }

    // Recompute prices server-side
    let subtotalInr = 0;
    const verifiedItems = parsed.data.items.map((reqItem) => {
      const dbItem = itemMap.get(reqItem.menuItemId);
      if (dbItem && !dbItem.isAvailable) {
        throw new Error(`${dbItem.name} is currently unavailable.`);
      }
      const basePrice = dbItem ? dbItem.priceInr : reqItem.unitPriceInr;
      const optionMap = new Map(
        (dbItem?.customizationOptions ?? []).map((o) => [o.id, o])
      );
      const safeOptions = reqItem.selectedOptions.map((opt) => {
        return optionMap.get(opt.id) ?? opt;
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

    // Delivery zone & minimum order validation
    let deliveryFeeInr = 0;
    let deliveryZoneId: string | undefined;
    let deliveryZoneName: string | undefined;
    let estimatedDeliveryMinutes: number | undefined;

    if (parsed.data.orderType === "delivery") {
      if (settings.minOrderInr > 0 && subtotalInr < settings.minOrderInr) {
        return NextResponse.json(
          {
            error: `Minimum order value for delivery is ₹${settings.minOrderInr}.`,
          },
          { status: 400 }
        );
      }

      const activeZones = settings.deliveryZones.filter((z) => z.isActive);
      const matchedZone = activeZones.find(
        (z) => z.id === parsed.data.deliveryZoneId
      );
      if (activeZones.length > 0 && !matchedZone) {
        return NextResponse.json(
          { error: "Please select an active delivery zone in Varanasi." },
          { status: 400 }
        );
      }

      if (matchedZone) {
        deliveryZoneId = matchedZone.id;
        deliveryZoneName = matchedZone.name;
        estimatedDeliveryMinutes = matchedZone.estimatedMinutes;
        deliveryFeeInr = matchedZone.feeInr;
      } else if (settings.deliveryFeeVerified) {
        deliveryFeeInr = settings.deliveryFeeInr;
      }
    }

    // Coupon validation
    let discountInr = 0;
    let appliedCouponCode: string | undefined;
    if (parsed.data.couponCode) {
      const couponCheck = await validateCoupon(
        parsed.data.couponCode,
        subtotalInr
      );
      if (!couponCheck.valid) {
        return NextResponse.json(
          { error: couponCheck.reason || "Invalid coupon code." },
          { status: 400 }
        );
      }
      discountInr = couponCheck.discountInr;
      appliedCouponCode = couponCheck.coupon?.code;
    }

    const taxableBase = Math.max(0, subtotalInr - discountInr);
    const taxInr =
      settings.taxesVerified && settings.taxRatePercent > 0
        ? Math.round((taxableBase * settings.taxRatePercent) / 100)
        : 0;
    const totalInr = taxableBase + taxInr + deliveryFeeInr;

    const { paymentMethod, paymentStatus } = resolveInitialPaymentState({
      method: parsed.data.paymentMethod,
      codEnabled: settings.codEnabled,
    });

    // Link / upsert customer profile for order history
    const customer = await upsertCustomerAccount({
      name: parsed.data.customerName,
      phone: parsed.data.customerPhone,
      address:
        parsed.data.orderType === "delivery"
          ? parsed.data.deliveryAddress
          : undefined,
    });

    const isTestOrder =
      paymentMethod === "dev_test" && process.env.NODE_ENV !== "production";

    const order = await createOrderRecord({
      orderCode: generateShortCode("FM"),
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerId: customer.id,
      orderType: parsed.data.orderType,
      deliveryAddress:
        parsed.data.orderType === "delivery"
          ? parsed.data.deliveryAddress
          : "",
      deliveryZoneId,
      deliveryZoneName,
      estimatedDeliveryMinutes,
      specialInstructions: parsed.data.specialInstructions,
      items: verifiedItems,
      subtotalInr,
      discountInr,
      couponCode: appliedCouponCode,
      taxInr,
      deliveryFeeInr,
      totalInr,
      status: "placed",
      paymentStatus,
      paymentMethod,
      channel: isTestOrder
        ? "dev_test"
        : parsed.data.orderType === "dine_in"
        ? "qr_table"
        : parsed.data.channel,
      deliveryOtp:
        parsed.data.orderType === "delivery" && settings.requireDeliveryOtp
          ? generateDeliveryOtp()
          : undefined,
      tableNumber: verifiedTableNumber || undefined,
      isTestOrder,
      idempotencyKey: parsed.data.idempotencyKey || undefined,
    });

    return NextResponse.json(
      {
        order,
        message:
          "Order placed! Your order status is 'Order Placed' and payment remains pending until confirmed.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/orders failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to submit order request right now.",
      },
      { status: 400 }
    );
  }
}
