import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCateringEnquiryByCode,
  getOrderByCode,
  recordPaymentTransaction,
  updateCateringEnquiry,
  updateOrderAdmin,
} from "@/lib/data-store";
import {
  getAuthenticatedAdmin,
  hasBrowserOrderAccess,
} from "@/lib/auth";
import { normalizePhone10 } from "@/lib/order-privacy";
import { inrToPaise } from "@/lib/payments/razorpay";

const statusSchema = z.object({
  purpose: z.enum(["food_order", "catering_advance"]),
  referenceCode: z.string().trim().min(4),
  outcome: z.enum(["failed", "cancelled"]),
  reason: z.string().trim().max(300).optional().default(""),
  customerPhone: z.string().trim().optional().default(""),
  razorpayPaymentId: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment status payload." },
        { status: 400 }
      );
    }

    const { purpose, referenceCode, outcome, reason, customerPhone, razorpayPaymentId } =
      parsed.data;

    if (purpose === "catering_advance") {
      const [enquiry, admin] = await Promise.all([
        getCateringEnquiryByCode(referenceCode),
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
        (normalizePhone10(customerPhone).length === 10 &&
          normalizePhone10(customerPhone) ===
            normalizePhone10(enquiry.customerPhone));
      if (!authorized) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      if (enquiry.advancePaymentStatus === "paid") {
        return NextResponse.json({ enquiry, preservedPaid: true });
      }

      const updated = await updateCateringEnquiry(enquiry.id, {
        advancePaymentStatus: outcome,
      });
      if (enquiry.advanceRazorpayOrderId) {
        await recordPaymentTransaction({
          purpose: "catering_advance",
          referenceCode: enquiry.enquiryCode,
          razorpayOrderId: enquiry.advanceRazorpayOrderId,
          razorpayPaymentId,
          eventType: `payment.${outcome}`,
          amountPaise: inrToPaise(enquiry.advanceRequiredInr),
          currency: "INR",
          status: outcome,
          paymentMode: "test",
          signatureVerified: false,
          failureReason: reason || `Checkout ${outcome}`,
        });
      }
      return NextResponse.json({ enquiry: updated });
    }

    const order = await getOrderByCode(referenceCode);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const hasCookie = await hasBrowserOrderAccess(order.orderCode);
    const matchesPhone =
      normalizePhone10(customerPhone).length === 10 &&
      normalizePhone10(customerPhone) === normalizePhone10(order.customerPhone);
    if (!hasCookie && !matchesPhone) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (order.paymentStatus === "paid") {
      return NextResponse.json({ order, preservedPaid: true });
    }

    const updated = await updateOrderAdmin(order.id, {
      paymentStatus: outcome,
      razorpayPaymentId: razorpayPaymentId || order.razorpayPaymentId,
      paymentFailureReason:
        reason ||
        (outcome === "cancelled"
          ? "Checkout dismissed by user before payment completion."
          : "Test payment failed during checkout."),
    });

    if (order.razorpayOrderId) {
      await recordPaymentTransaction({
        purpose: "food_order",
        referenceCode: order.orderCode,
        razorpayOrderId: order.razorpayOrderId,
        razorpayPaymentId,
        eventType: `payment.${outcome}`,
        amountPaise: inrToPaise(order.totalInr),
        currency: "INR",
        status: outcome,
        paymentMode: "test",
        signatureVerified: false,
        failureReason: reason || `Checkout ${outcome}`,
      });
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("POST /api/payments/razorpay/status failed:", err);
    return NextResponse.json(
      { error: "Unable to record payment outcome." },
      { status: 500 }
    );
  }
}
