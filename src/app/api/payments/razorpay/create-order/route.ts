import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createOrderRecord,
  findOrderByIdempotencyKey,
  getCateringEnquiryByCode,
  recordPaymentTransaction,
  updateCateringEnquiry,
  upsertCustomerAccount,
} from "@/lib/data-store";
import {
  getAuthenticatedAdmin,
  hasConfiguredAdminSessionSecret,
  grantBrowserOrderAccessCookie,
} from "@/lib/auth";
import {
  getRazorpayErrorDetails,
  getRazorpayRuntimeDiagnostics,
  getRazorpayTestClient,
  inrToPaise,
  isTestStageMode,
} from "@/lib/payments/razorpay";
import { computeServerOrderPricing } from "@/lib/pricing";
import { orderRequestSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateDeliveryOtp, generateShortCode } from "@/lib/utils";
import { normalizePhone10 } from "@/lib/order-privacy";
import { recordExplicitWhatsAppConsent } from "@/lib/integrations/whatsapp";

const cateringAdvanceOrderSchema = z.object({
  purpose: z.literal("catering_advance"),
  enquiryCode: z.string().trim().min(4),
  customerPhone: z.string().trim().optional().default(""),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`rzp-create:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Wait ${limit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let rzpClient;
  try {
    rzpClient = getRazorpayTestClient();
  } catch (cfgErr) {
    console.error("POST /api/payments/razorpay/create-order configuration failed", {
      stage: "razorpay_configuration",
      requestId: req.headers.get("x-vercel-id"),
      ...getRazorpayRuntimeDiagnostics(),
      errorType: cfgErr instanceof Error ? cfgErr.name : typeof cfgErr,
    });
    return NextResponse.json(
      {
        error:
          cfgErr instanceof Error
            ? cfgErr.message
            : "Razorpay Test Mode unavailable.",
      },
      { status: 403 }
    );
  }

  let failureStage = "request_validation";
  try {
    const body = await req.json();

    // Branch 1: Catering Advance Test Payment
    if (body?.purpose === "catering_advance") {
      const parsedCat = cateringAdvanceOrderSchema.safeParse(body);
      if (!parsedCat.success) {
        return NextResponse.json(
          { error: "Invalid catering payment request." },
          { status: 400 }
        );
      }

      const [enquiry, admin] = await Promise.all([
        getCateringEnquiryByCode(parsedCat.data.enquiryCode),
        getAuthenticatedAdmin(),
      ]);
      if (!enquiry) {
        return NextResponse.json(
          { error: "Catering enquiry not found." },
          { status: 404 }
        );
      }

      const authorized =
        Boolean(admin && admin.role !== "kitchen") ||
        (normalizePhone10(parsedCat.data.customerPhone).length === 10 &&
          normalizePhone10(parsedCat.data.customerPhone) ===
            normalizePhone10(enquiry.customerPhone));

      if (!authorized) {
        return NextResponse.json(
          { error: "Enter the matching customer mobile number to pay advance." },
          { status: 403 }
        );
      }

      if (enquiry.advanceRequiredInr < 1) {
        return NextResponse.json(
          { error: "Booking advance amount has not been set on this quotation." },
          { status: 400 }
        );
      }

      if (
        enquiry.advancePaymentStatus === "paid" ||
        enquiry.advancePaymentStatus === "recorded_offline"
      ) {
        return NextResponse.json(
          { error: "Catering booking advance is already marked paid." },
          { status: 400 }
        );
      }

      const amountPaise = inrToPaise(enquiry.advanceRequiredInr);
      failureStage = "razorpay_order_create";
      const rzpOrder = await rzpClient.client.orders.create({
        amount: amountPaise,
        currency: "INR",
        receipt: enquiry.enquiryCode,
        notes: {
          purpose: "catering_advance",
          enquiryCode: enquiry.enquiryCode,
          mode: "test",
        },
      });

      failureStage = "catering_enquiry_persist";
      await updateCateringEnquiry(enquiry.id, {
        advancePaymentStatus: "pending",
        advanceRazorpayOrderId: rzpOrder.id,
        advancePaymentMode: "test",
        isTestCateringPayment: true,
      });

      failureStage = "payment_transaction_persist";
      await recordPaymentTransaction({
        purpose: "catering_advance",
        referenceCode: enquiry.enquiryCode,
        razorpayOrderId: rzpOrder.id,
        eventType: "order.created",
        amountPaise,
        currency: "INR",
        status: "created",
        paymentMode: "test",
        signatureVerified: false,
      });

      return NextResponse.json({
        purpose: "catering_advance",
        testMode: true,
        keyId: rzpClient.keyId,
        razorpayOrderId: rzpOrder.id,
        amountPaise,
        currency: "INR",
        referenceCode: enquiry.enquiryCode,
        customerName: enquiry.customerName,
        customerPhone: enquiry.customerPhone,
        customerEmail: enquiry.customerEmail ?? "",
      });
    }

    // Branch 2: Food Order Checkout
    const parsed = orderRequestSchema.safeParse({
      ...body,
      paymentMethod: "razorpay_test",
      channel: "razorpay_test",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout details." },
        { status: 400 }
      );
    }

    if (
      process.env.NODE_ENV === "production" &&
      !hasConfiguredAdminSessionSecret()
    ) {
      failureStage = "browser_order_access_preflight";
      console.error(
        "POST /api/payments/razorpay/create-order configuration failed",
        {
          stage: failureStage,
          requestId: req.headers.get("x-vercel-id"),
          ...getRazorpayRuntimeDiagnostics(),
          errorType: "MissingAdminSessionSecret",
        }
      );
      return NextResponse.json(
        {
          error:
            "Order access is not configured on this deployment. Set ADMIN_SESSION_SECRET to at least 16 non-whitespace characters.",
        },
        { status: 503 }
      );
    }

    if (parsed.data.idempotencyKey) {
      const existing = await findOrderByIdempotencyKey(
        parsed.data.idempotencyKey
      );
      if (existing) {
        if (existing.paymentStatus === "paid") {
          return NextResponse.json({
            alreadyPaid: true,
            order: existing,
            message: "Payment for this order was already completed.",
          });
        }
        if (existing.razorpayOrderId && existing.paymentStatus === "pending") {
          return NextResponse.json({
            purpose: "food_order",
            testMode: true,
            reusedExisting: true,
            keyId: rzpClient.keyId,
            razorpayOrderId: existing.razorpayOrderId,
            amountPaise: inrToPaise(existing.totalInr),
            currency: "INR",
            referenceCode: existing.orderCode,
            order: existing,
            customerName: existing.customerName,
            customerPhone: existing.customerPhone,
          });
        }
      }
    }

    failureStage = "server_pricing";
    const pricing = await computeServerOrderPricing({
      orderType: parsed.data.orderType,
      deliveryZoneId: parsed.data.deliveryZoneId,
      couponCode: parsed.data.couponCode,
      tableNumber: parsed.data.tableNumber,
      tableToken: parsed.data.tableToken,
      allowDraftItems: isTestStageMode(),
      items: parsed.data.items,
    });

    if (pricing.totalInr < 1) {
      return NextResponse.json(
        { error: "Minimum payable amount for online checkout is ₹1." },
        { status: 400 }
      );
    }

    const orderCode = generateShortCode("FM");
    const amountPaise = inrToPaise(pricing.totalInr);

    failureStage = "razorpay_order_create";
    const rzpOrder = await rzpClient.client.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: orderCode,
      notes: {
        purpose: "food_order",
        orderCode,
        mode: "test",
      },
    });

    failureStage = "customer_account_persist";
    const customer = await upsertCustomerAccount({
      name: parsed.data.customerName,
      phone: parsed.data.customerPhone,
      address:
        parsed.data.orderType === "delivery"
          ? parsed.data.deliveryAddress
          : undefined,
    });

    failureStage = "food_order_persist";
    const order = await createOrderRecord({
      orderCode,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerId: customer.id,
      orderType: parsed.data.orderType,
      deliveryAddress:
        parsed.data.orderType === "delivery" ? parsed.data.deliveryAddress : "",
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
      paymentStatus: "pending",
      paymentMethod: "razorpay_test",
      whatsappOptIn: parsed.data.whatsappOptIn,
      whatsappOptInAt: parsed.data.whatsappOptIn
        ? new Date().toISOString()
        : undefined,
      razorpayOrderId: rzpOrder.id,
      razorpaySignatureVerified: false,
      paymentMode: "test",
      channel: "razorpay_test",
      deliveryOtp:
        parsed.data.orderType === "delivery" &&
        pricing.settings.requireDeliveryOtp
          ? generateDeliveryOtp()
          : undefined,
      tableNumber: pricing.verifiedTableNumber || undefined,
      isTestOrder: true,
      idempotencyKey: parsed.data.idempotencyKey || undefined,
    });

    if (order.whatsappOptIn) {
      await recordExplicitWhatsAppConsent(order.customerPhone);
    }

    failureStage = "browser_order_access";
    await grantBrowserOrderAccessCookie(order.orderCode);

    failureStage = "payment_transaction_persist";
    await recordPaymentTransaction({
      purpose: "food_order",
      referenceCode: order.orderCode,
      razorpayOrderId: rzpOrder.id,
      eventType: "order.created",
      amountPaise,
      currency: "INR",
      status: "created",
      paymentMode: "test",
      signatureVerified: false,
    });

    return NextResponse.json(
      {
        purpose: "food_order",
        testMode: true,
        keyId: rzpClient.keyId,
        razorpayOrderId: rzpOrder.id,
        amountPaise,
        currency: "INR",
        referenceCode: order.orderCode,
        order,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
      },
      { status: 201 }
    );
  } catch (error) {
    const details = getRazorpayErrorDetails(error);
    console.error("POST /api/payments/razorpay/create-order failed", {
      stage: failureStage,
      requestId: req.headers.get("x-vercel-id"),
      ...getRazorpayRuntimeDiagnostics(),
      errorType: error instanceof Error ? error.name : typeof error,
      providerStatusCode: details.statusCode ?? null,
      providerCode: details.code ?? null,
      providerDescription: details.description ?? null,
      providerReason: details.reason ?? null,
    });

    const authenticationFailed =
      details.code === "AUTHENTICATION_ERROR" ||
      details.description?.toLowerCase().includes("authentication failed");
    const providerMessage = authenticationFailed
      ? "Razorpay Test Mode authentication failed. Confirm RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are the matching test-key pair from the same Razorpay account."
      : details.code
        ? `Razorpay rejected the test order (${details.code})${
            details.description ? `: ${details.description}` : "."
          }`
        : null;
    return NextResponse.json(
      {
        error: providerMessage ??
          (error instanceof Error
            ? error.message
            : "Unable to create Razorpay test order. Check sanitized server diagnostics."),
      },
      { status: details.statusCode ? 502 : 400 }
    );
  }
}
