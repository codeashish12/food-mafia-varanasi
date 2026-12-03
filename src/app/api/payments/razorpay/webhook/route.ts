import { NextRequest, NextResponse } from "next/server";
import {
  getCateringByRazorpayOrderId,
  getCateringByRazorpayPaymentId,
  getOrderByRazorpayOrderId,
  getOrderByRazorpayPaymentId,
  getRestaurantSettings,
  hasProcessedWebhookEvent,
  recordPaymentTransaction,
  updateCateringEnquiry,
  updateOrderAdmin,
} from "@/lib/data-store";
import { sendVerifiedOrderConfirmation } from "@/lib/integrations/whatsapp";
import {
  getRazorpayTestConfig,
  inrToPaise,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/razorpay";

interface WebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        error_description?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount_paid?: number;
        currency?: string;
        status?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };
  };
}

async function dispatchOrderConfirmation(
  order: Parameters<typeof sendVerifiedOrderConfirmation>[0]
): Promise<void> {
  try {
    const settings = await getRestaurantSettings();
    await sendVerifiedOrderConfirmation(order, settings);
  } catch (notificationError) {
    console.error("WhatsApp order confirmation could not be dispatched", {
      orderCode: order.orderCode,
      stage: "razorpay_webhook_payment_captured",
      errorType:
        notificationError instanceof Error
          ? notificationError.name
          : typeof notificationError,
    });
  }
}

export async function POST(req: NextRequest) {
  const cfg = getRazorpayTestConfig();
  if (!cfg.testModeLocked) {
    return NextResponse.json(
      { error: "Live mode webhooks are disabled." },
      { status: 403 }
    );
  }

  const rawBody = await req.text();
  const signatureHeader = req.headers.get("x-razorpay-signature") ?? "";
  const eventId = req.headers.get("x-razorpay-event-id") ?? "";

  if (!verifyRazorpayWebhookSignature({ rawBody, signatureHeader })) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature." },
      { status: 401 }
    );
  }

  if (eventId && (await hasProcessedWebhookEvent(eventId))) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  let parsed: WebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as WebhookPayload;
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const eventType = parsed.event ?? "unknown";
  const paymentEntity = parsed.payload?.payment?.entity;
  const orderEntity = parsed.payload?.order?.entity;
  const refundEntity = parsed.payload?.refund?.entity;

  const razorpayOrderId = paymentEntity?.order_id ?? orderEntity?.id ?? "";
  const razorpayPaymentId =
    paymentEntity?.id ?? refundEntity?.payment_id ?? "";
  const refundId = refundEntity?.id ?? "";
  const currency =
    refundEntity?.currency ??
    paymentEntity?.currency ??
    orderEntity?.currency ??
    "INR";
  const amountPaise = Number(
    refundEntity?.amount ??
      paymentEntity?.amount ??
      orderEntity?.amount_paid ??
      0
  );

  if (!razorpayOrderId && !razorpayPaymentId) {
    return NextResponse.json({
      ok: true,
      ignored: "missing_order_and_payment_id",
    });
  }

  const fallbackEventKey = `wh-${eventType}-${razorpayOrderId || "noord"}-${
    refundId || razorpayPaymentId || "nopay"
  }`;
  const dedupEventId = eventId || fallbackEventKey;

  if (await hasProcessedWebhookEvent(dedupEventId)) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  let foodOrder = razorpayOrderId
    ? await getOrderByRazorpayOrderId(razorpayOrderId)
    : null;
  if (!foodOrder && razorpayPaymentId) {
    foodOrder = await getOrderByRazorpayPaymentId(razorpayPaymentId);
  }

  if (foodOrder) {
    const resolvedOrderId =
      razorpayOrderId || foodOrder.razorpayOrderId || "unknown_order";
    const expectedPaise = inrToPaise(foodOrder.totalInr);

    if (
      (eventType === "payment.captured" || eventType === "order.paid") &&
      currency === "INR" &&
      amountPaise === expectedPaise
    ) {
      let confirmedOrder = foodOrder;
      if (foodOrder.paymentStatus !== "paid") {
        confirmedOrder = await updateOrderAdmin(foodOrder.id, {
          paymentStatus: "paid",
          paymentReference: razorpayPaymentId || foodOrder.paymentReference,
          razorpayPaymentId: razorpayPaymentId || foodOrder.razorpayPaymentId,
          razorpaySignatureVerified: true,
          paymentFailureReason: "",
          note: `Confirmed via Razorpay Webhook (${eventType})`,
        }) ?? foodOrder;
      }
      await recordPaymentTransaction({
        purpose: "food_order",
        referenceCode: foodOrder.orderCode,
        razorpayOrderId: resolvedOrderId,
        razorpayPaymentId: razorpayPaymentId || undefined,
        webhookEventId: dedupEventId,
        eventType,
        amountPaise,
        currency,
        status: "captured",
        paymentMode: "test",
        signatureVerified: true,
      });
      if (
        confirmedOrder.paymentStatus === "paid" &&
        confirmedOrder.razorpaySignatureVerified
      ) {
        await dispatchOrderConfirmation(confirmedOrder);
      }
    } else if (eventType === "payment.failed") {
      if (foodOrder.paymentStatus !== "paid") {
        await updateOrderAdmin(foodOrder.id, {
          paymentStatus: "failed",
          razorpayPaymentId: razorpayPaymentId || foodOrder.razorpayPaymentId,
          paymentFailureReason:
            paymentEntity?.error_description ?? "Payment failed via webhook.",
        });
      }
      await recordPaymentTransaction({
        purpose: "food_order",
        referenceCode: foodOrder.orderCode,
        razorpayOrderId: resolvedOrderId,
        razorpayPaymentId: razorpayPaymentId || undefined,
        webhookEventId: dedupEventId,
        eventType,
        amountPaise,
        currency,
        status: "failed",
        paymentMode: "test",
        signatureVerified: true,
        failureReason: paymentEntity?.error_description,
      });
    } else if (eventType === "refund.processed" && currency === "INR") {
      if (foodOrder.paymentStatus === "paid") {
        await updateOrderAdmin(foodOrder.id, {
          paymentStatus: "refunded",
          paymentReference: refundId || foodOrder.paymentReference,
          note: `Test refund processed (${refundId || "Razorpay webhook"})`,
        });
      }
      await recordPaymentTransaction({
        purpose: "food_order",
        referenceCode: foodOrder.orderCode,
        razorpayOrderId: resolvedOrderId,
        razorpayPaymentId: razorpayPaymentId || undefined,
        webhookEventId: dedupEventId,
        eventType,
        amountPaise,
        currency,
        status: "refunded",
        paymentMode: "test",
        signatureVerified: true,
      });
    }

    return NextResponse.json({
      ok: true,
      event: eventType,
      target: "food_order",
    });
  }

  let cateringEnquiry = razorpayOrderId
    ? await getCateringByRazorpayOrderId(razorpayOrderId)
    : null;
  if (!cateringEnquiry && razorpayPaymentId) {
    cateringEnquiry = await getCateringByRazorpayPaymentId(razorpayPaymentId);
  }

  if (cateringEnquiry) {
    const resolvedOrderId =
      razorpayOrderId ||
      cateringEnquiry.advanceRazorpayOrderId ||
      "unknown_order";
    const expectedPaise = inrToPaise(cateringEnquiry.advanceRequiredInr);

    if (
      (eventType === "payment.captured" || eventType === "order.paid") &&
      currency === "INR" &&
      amountPaise === expectedPaise
    ) {
      if (cateringEnquiry.advancePaymentStatus !== "paid") {
        await updateCateringEnquiry(cateringEnquiry.id, {
          advancePaymentStatus: "paid",
          advancePaidInr: cateringEnquiry.advanceRequiredInr,
          advanceRazorpayPaymentId:
            razorpayPaymentId || cateringEnquiry.advanceRazorpayPaymentId,
          advancePaymentMode: "test",
          isTestCateringPayment: true,
        });
      }
      await recordPaymentTransaction({
        purpose: "catering_advance",
        referenceCode: cateringEnquiry.enquiryCode,
        razorpayOrderId: resolvedOrderId,
        razorpayPaymentId: razorpayPaymentId || undefined,
        webhookEventId: dedupEventId,
        eventType,
        amountPaise,
        currency,
        status: "captured",
        paymentMode: "test",
        signatureVerified: true,
      });
    } else if (eventType === "payment.failed") {
      if (cateringEnquiry.advancePaymentStatus !== "paid") {
        await updateCateringEnquiry(cateringEnquiry.id, {
          advancePaymentStatus: "failed",
          advanceRazorpayPaymentId:
            razorpayPaymentId || cateringEnquiry.advanceRazorpayPaymentId,
        });
      }
      await recordPaymentTransaction({
        purpose: "catering_advance",
        referenceCode: cateringEnquiry.enquiryCode,
        razorpayOrderId: resolvedOrderId,
        razorpayPaymentId: razorpayPaymentId || undefined,
        webhookEventId: dedupEventId,
        eventType,
        amountPaise,
        currency,
        status: "failed",
        paymentMode: "test",
        signatureVerified: true,
        failureReason: paymentEntity?.error_description,
      });
    } else if (eventType === "refund.processed" && currency === "INR") {
      if (cateringEnquiry.advancePaymentStatus === "paid") {
        await updateCateringEnquiry(cateringEnquiry.id, {
          advancePaymentStatus: "refunded",
          advancePaidInr: 0,
        });
      }
      await recordPaymentTransaction({
        purpose: "catering_advance",
        referenceCode: cateringEnquiry.enquiryCode,
        razorpayOrderId: resolvedOrderId,
        razorpayPaymentId: razorpayPaymentId || undefined,
        webhookEventId: dedupEventId,
        eventType,
        amountPaise,
        currency,
        status: "refunded",
        paymentMode: "test",
        signatureVerified: true,
      });
    }

    return NextResponse.json({
      ok: true,
      event: eventType,
      target: "catering_advance",
    });
  }

  return NextResponse.json({ ok: true, ignored: "order_not_found" });
}
