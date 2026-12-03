import { NextRequest, NextResponse } from "next/server";
import {
  createOrderRecord,
  findOrderByIdempotencyKey,
  upsertCustomerAccount,
} from "@/lib/data-store";
import { grantBrowserOrderAccessCookie } from "@/lib/auth";
import { orderRequestSchema } from "@/lib/validation";
import { computeServerOrderPricing } from "@/lib/pricing";
import { generateDeliveryOtp, generateShortCode } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resolveInitialPaymentState } from "@/lib/payments/provider";
import { recordExplicitWhatsAppConsent } from "@/lib/integrations/whatsapp";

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

    if (
      parsed.data.paymentMethod === "razorpay_future" ||
      parsed.data.paymentMethod === "razorpay_test"
    ) {
      return NextResponse.json(
        {
          error:
            "Use /api/payments/razorpay/create-order to initialize Razorpay Test Mode checkout.",
        },
        { status: 400 }
      );
    }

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

    const isTestOrder =
      parsed.data.paymentMethod === "dev_test" ||
      process.env.NODE_ENV !== "production";

    const pricing = await computeServerOrderPricing({
      orderType: parsed.data.orderType,
      deliveryZoneId: parsed.data.deliveryZoneId,
      couponCode: parsed.data.couponCode,
      tableNumber: parsed.data.tableNumber,
      tableToken: parsed.data.tableToken,
      allowDraftItems: isTestOrder,
      items: parsed.data.items,
    });

    const { paymentMethod, paymentStatus } = resolveInitialPaymentState({
      method: parsed.data.paymentMethod,
      codEnabled: pricing.settings.codEnabled,
    });

    const effectivePaymentStatus =
      isTestOrder && paymentStatus === "unpaid" ? "test_unpaid" : paymentStatus;

    const customer = await upsertCustomerAccount({
      name: parsed.data.customerName,
      phone: parsed.data.customerPhone,
      address:
        parsed.data.orderType === "delivery"
          ? parsed.data.deliveryAddress
          : undefined,
    });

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
      deliveryZoneId: pricing.deliveryZoneId,
      deliveryZoneName: pricing.deliveryZoneName,
      estimatedDeliveryMinutes: pricing.estimatedDeliveryMinutes,
      specialInstructions: parsed.data.specialInstructions,
      items: pricing.verifiedItems,
      subtotalInr: pricing.subtotalInr,
      discountInr: pricing.discountInr,
      couponCode: pricing.appliedCouponCode,
      taxInr: pricing.taxInr,
      deliveryFeeInr: pricing.deliveryFeeInr,
      totalInr: pricing.totalInr,
      status: "placed",
      paymentStatus: effectivePaymentStatus,
      paymentMethod,
      whatsappOptIn: parsed.data.whatsappOptIn,
      whatsappOptInAt: parsed.data.whatsappOptIn
        ? new Date().toISOString()
        : undefined,
      paymentMode: isTestOrder ? "test" : "offline",
      channel: isTestOrder
        ? "dev_test"
        : parsed.data.orderType === "dine_in"
        ? "qr_table"
        : parsed.data.channel,
      deliveryOtp:
        parsed.data.orderType === "delivery" &&
        pricing.settings.requireDeliveryOtp
          ? generateDeliveryOtp()
          : undefined,
      tableNumber: pricing.verifiedTableNumber || undefined,
      isTestOrder,
      idempotencyKey: parsed.data.idempotencyKey || undefined,
    });

    if (order.whatsappOptIn) {
      await recordExplicitWhatsAppConsent(order.customerPhone);
    }
    await grantBrowserOrderAccessCookie(order.orderCode);

    return NextResponse.json(
      {
        order,
        message:
          "Order placed! Your order status is 'Order Placed' and payment remains pending until confirmed.",
      },
      { status: 201 }
    );
  } catch (error) {
    const status =
      error instanceof Error &&
      "statusCode" in error &&
      typeof (error as Error & { statusCode?: number }).statusCode === "number"
        ? (error as Error & { statusCode: number }).statusCode
        : 400;
    console.error("POST /api/orders failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to submit order request right now.",
      },
      { status }
    );
  }
}
