import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCateringEnquiryByCode,
  getOrderByCode,
  getRestaurantSettings,
  recordPaymentTransaction,
  updateCateringEnquiry,
  updateOrderAdmin,
} from "@/lib/data-store";
import {
  grantBrowserOrderAccessCookie,
  hasConfiguredAdminSessionSecret,
} from "@/lib/auth";
import {
  getRazorpayErrorDetails,
  getRazorpayRuntimeDiagnostics,
  getRazorpayTestClient,
  inrToPaise,
  verifyRazorpayCheckoutSignature,
} from "@/lib/payments/razorpay";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendVerifiedOrderConfirmation } from "@/lib/integrations/whatsapp";

const verifySchema = z.object({
  purpose: z.enum(["food_order", "catering_advance"]),
  referenceCode: z.string().trim().min(4),
  razorpay_order_id: z.string().trim().optional(),
  razorpay_payment_id: z.string().trim().min(5),
  razorpay_signature: z.string().trim().min(10),
});

async function dispatchOrderConfirmation(
  order: Parameters<typeof sendVerifiedOrderConfirmation>[0],
  stage: string
): Promise<void> {
  try {
    const settings = await getRestaurantSettings();
    await sendVerifiedOrderConfirmation(order, settings);
  } catch (notificationError) {
    console.error("WhatsApp order confirmation could not be dispatched", {
      orderCode: order.orderCode,
      stage,
      errorType:
        notificationError instanceof Error
          ? notificationError.name
          : typeof notificationError,
    });
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`rzp-verify:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many verification requests." },
      { status: 429 }
    );
  }

  let rzpClient;
  try {
    rzpClient = getRazorpayTestClient();
  } catch (cfgErr) {
    console.error("POST /api/payments/razorpay/verify configuration failed", {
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

  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment verification payload." },
        { status: 400 }
      );
    }

    const {
      purpose,
      referenceCode,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = parsed.data;

    if (
      purpose === "food_order" &&
      process.env.NODE_ENV === "production" &&
      !hasConfiguredAdminSessionSecret()
    ) {
      console.error("POST /api/payments/razorpay/verify configuration failed", {
        stage: "browser_order_access_preflight",
        requestId: req.headers.get("x-vercel-id"),
        ...getRazorpayRuntimeDiagnostics(),
        errorType: "MissingAdminSessionSecret",
      });
      return NextResponse.json(
        {
          error:
            "Order access is not configured on this deployment. Set ADMIN_SESSION_SECRET to at least 16 non-whitespace characters.",
        },
        { status: 503 }
      );
    }

    if (purpose === "catering_advance") {
      const enquiry = await getCateringEnquiryByCode(referenceCode);
      if (!enquiry) {
        return NextResponse.json(
          { error: "Catering enquiry not found." },
          { status: 404 }
        );
      }

      if (
        enquiry.advancePaymentStatus === "paid" &&
        enquiry.advanceRazorpayPaymentId === razorpay_payment_id
      ) {
        return NextResponse.json({
          verified: true,
          alreadyVerified: true,
          enquiry,
        });
      }
      if (enquiry.advancePaymentStatus === "paid") {
        return NextResponse.json(
          {
            error:
              "Catering advance is already paid with a different payment. Contact the restaurant for assistance.",
          },
          { status: 409 }
        );
      }

      const storedOrderId = enquiry.advanceRazorpayOrderId;
      if (!storedOrderId) {
        return NextResponse.json(
          { error: "No stored Razorpay order found for this enquiry." },
          { status: 400 }
        );
      }
      if (razorpay_order_id && razorpay_order_id !== storedOrderId) {
        return NextResponse.json(
          { error: "Razorpay order ID mismatch." },
          { status: 400 }
        );
      }

      const sigValid = verifyRazorpayCheckoutSignature({
        storedRazorpayOrderId: storedOrderId,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      });

      if (!sigValid) {
        await updateCateringEnquiry(enquiry.id, {
          advancePaymentStatus: "failed",
        });
        await recordPaymentTransaction({
          purpose: "catering_advance",
          referenceCode: enquiry.enquiryCode,
          razorpayOrderId: storedOrderId,
          razorpayPaymentId: razorpay_payment_id,
          eventType: "payment.verify_failed",
          amountPaise: inrToPaise(enquiry.advanceRequiredInr),
          currency: "INR",
          status: "failed",
          paymentMode: "test",
          signatureVerified: false,
          failureReason: "HMAC-SHA256 signature verification failed",
        });
        return NextResponse.json(
          { error: "Payment signature verification failed." },
          { status: 400 }
        );
      }

      const payment = await rzpClient.client.payments.fetch(razorpay_payment_id);
      const expectedPaise = inrToPaise(enquiry.advanceRequiredInr);
      if (
        payment.order_id !== storedOrderId ||
        payment.currency !== "INR" ||
        Number(payment.amount) !== expectedPaise ||
        payment.status !== "captured"
      ) {
        const mappedStatus =
          payment.status === "failed" ? "failed" : "pending";
        await updateCateringEnquiry(enquiry.id, {
          advancePaymentStatus: mappedStatus,
          advanceRazorpayPaymentId: razorpay_payment_id,
        });
        return NextResponse.json(
          {
            error: `Payment not captured cleanly (status: ${payment.status}, amount: ${payment.amount}, currency: ${payment.currency}).`,
          },
          { status: 400 }
        );
      }

      const updatedEnquiry = await updateCateringEnquiry(enquiry.id, {
        advancePaymentStatus: "paid",
        advancePaidInr: enquiry.advanceRequiredInr,
        advanceRazorpayPaymentId: razorpay_payment_id,
        advancePaymentMode: "test",
        isTestCateringPayment: true,
        status:
          enquiry.status === "quotation_sent"
            ? "customer_approved"
            : enquiry.status,
      });

      await recordPaymentTransaction({
        purpose: "catering_advance",
        referenceCode: enquiry.enquiryCode,
        razorpayOrderId: storedOrderId,
        razorpayPaymentId: razorpay_payment_id,
        eventType: "payment.captured",
        amountPaise: expectedPaise,
        currency: "INR",
        status: "captured",
        paymentMode: "test",
        signatureVerified: true,
      });

      return NextResponse.json({
        verified: true,
        enquiry: updatedEnquiry,
      });
    }

    // Food Order verification
    const order = await getOrderByCode(referenceCode);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.paymentStatus === "paid") {
      if (order.razorpayPaymentId !== razorpay_payment_id) {
        return NextResponse.json(
          {
            error:
              "Order is already paid with a different payment. Contact the restaurant for assistance.",
          },
          { status: 409 }
        );
      }
      if (order.razorpaySignatureVerified) {
        await dispatchOrderConfirmation(order, "already_verified_payment");
      }
      await grantBrowserOrderAccessCookie(order.orderCode);
      return NextResponse.json({
        verified: true,
        alreadyVerified: true,
        order,
      });
    }

    const storedOrderId = order.razorpayOrderId;
    if (!storedOrderId) {
      return NextResponse.json(
        { error: "No stored Razorpay order ID found for this order." },
        { status: 400 }
      );
    }

    if (razorpay_order_id && razorpay_order_id !== storedOrderId) {
      return NextResponse.json(
        { error: "Razorpay order ID mismatch against stored order." },
        { status: 400 }
      );
    }

    const sigValid = verifyRazorpayCheckoutSignature({
      storedRazorpayOrderId: storedOrderId,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    const expectedPaise = inrToPaise(order.totalInr);

    if (!sigValid) {
      await updateOrderAdmin(order.id, {
        paymentStatus: "failed",
        paymentFailureReason: "HMAC-SHA256 signature verification failed.",
      });
      await recordPaymentTransaction({
        purpose: "food_order",
        referenceCode: order.orderCode,
        razorpayOrderId: storedOrderId,
        razorpayPaymentId: razorpay_payment_id,
        eventType: "payment.verify_failed",
        amountPaise: expectedPaise,
        currency: "INR",
        status: "failed",
        paymentMode: "test",
        signatureVerified: false,
        failureReason: "HMAC-SHA256 signature verification failed",
      });
      return NextResponse.json(
        { error: "Invalid payment signature. Order not confirmed." },
        { status: 400 }
      );
    }

    const payment = await rzpClient.client.payments.fetch(razorpay_payment_id);
    if (
      payment.order_id !== storedOrderId ||
      payment.currency !== "INR" ||
      Number(payment.amount) !== expectedPaise ||
      payment.status !== "captured"
    ) {
      const nextPayStatus = payment.status === "failed" ? "failed" : "pending";
      const reason = `Razorpay payment check failed (status=${payment.status}, amount=${payment.amount}, currency=${payment.currency})`;
      await updateOrderAdmin(order.id, {
        paymentStatus: nextPayStatus,
        razorpayPaymentId: razorpay_payment_id,
        paymentFailureReason: reason,
      });
      await recordPaymentTransaction({
        purpose: "food_order",
        referenceCode: order.orderCode,
        razorpayOrderId: storedOrderId,
        razorpayPaymentId: razorpay_payment_id,
        eventType: `payment.${payment.status}`,
        amountPaise: Number(payment.amount ?? expectedPaise),
        currency: String(payment.currency ?? "INR"),
        status: payment.status === "failed" ? "failed" : "pending",
        paymentMode: "test",
        signatureVerified: true,
        failureReason: reason,
      });
      return NextResponse.json({ error: reason }, { status: 400 });
    }

    const updatedOrder = await updateOrderAdmin(order.id, {
      paymentStatus: "paid",
      paymentReference: razorpay_payment_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignatureVerified: true,
      paymentFailureReason: "",
      note: "Verified Razorpay Test Payment Captured",
    });
    if (!updatedOrder) {
      throw new Error("Verified payment could not be attached to its order.");
    }

    await recordPaymentTransaction({
      purpose: "food_order",
      referenceCode: order.orderCode,
      razorpayOrderId: storedOrderId,
      razorpayPaymentId: razorpay_payment_id,
      eventType: "payment.captured",
      amountPaise: expectedPaise,
      currency: "INR",
      status: "captured",
      paymentMode: "test",
      signatureVerified: true,
    });

    await dispatchOrderConfirmation(updatedOrder, "verified_payment_notification");

    await grantBrowserOrderAccessCookie(order.orderCode);

    return NextResponse.json({
      verified: true,
      order: updatedOrder,
    });
  } catch (err) {
    const details = getRazorpayErrorDetails(err);
    console.error("POST /api/payments/razorpay/verify failed", {
      requestId: req.headers.get("x-vercel-id"),
      ...getRazorpayRuntimeDiagnostics(),
      errorType: err instanceof Error ? err.name : typeof err,
      providerStatusCode: details.statusCode ?? null,
      providerCode: details.code ?? null,
      providerDescription: details.description ?? null,
      providerReason: details.reason ?? null,
    });
    return NextResponse.json(
      {
        error: details.code
          ? `Razorpay payment verification failed (${details.code})${
              details.description ? `: ${details.description}` : "."
            }`
          : err instanceof Error
            ? err.message
            : "Payment verification error.",
      },
      { status: details.statusCode ? 502 : 500 }
    );
  }
}
