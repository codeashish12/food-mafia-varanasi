import { PaymentMethod, PaymentStatus } from "@/types/restaurant";
import {
  getRazorpayTestConfig,
  verifyRazorpayCheckoutSignature,
} from "@/lib/payments/razorpay";

export interface PaymentIntentInput {
  orderCode: string;
  amountInr: number;
  customerName: string;
  customerPhone: string;
  purpose: "food_order" | "catering_advance";
}

export interface PaymentIntentResult {
  ready: boolean;
  provider: "razorpay_test" | "razorpay_stub" | "offline";
  orderCode: string;
  message: string;
}

export interface PaymentVerificationInput {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

export interface PaymentProviderInterface {
  readonly id: string;
  isConfigured(): boolean;
  createPaymentIntent(input: PaymentIntentInput): Promise<PaymentIntentResult>;
  verifyWebhookOrSignature(
    input: PaymentVerificationInput
  ): Promise<{ verified: boolean; paymentStatus: PaymentStatus }>;
}

/**
 * Razorpay Test-Mode Payment Provider Adapter
 * Live payments remain blocked unless PAYMENT_MODE=test + rzp_test_ keys are configured.
 */
export const razorpayFutureProvider: PaymentProviderInterface = {
  id: "razorpay_test",
  isConfigured() {
    return getRazorpayTestConfig().configured;
  },
  async createPaymentIntent(input) {
    const cfg = getRazorpayTestConfig();
    if (!cfg.configured) {
      return {
        ready: false,
        provider: "razorpay_stub",
        orderCode: input.orderCode,
        message:
          cfg.blockedReason ??
          "Razorpay Test Mode keys are not configured yet.",
      };
    }
    return {
      ready: true,
      provider: "razorpay_test",
      orderCode: input.orderCode,
      message: "Razorpay Test Mode ready.",
    };
  },
  async verifyWebhookOrSignature(input) {
    const verified = verifyRazorpayCheckoutSignature({
      storedRazorpayOrderId: input.providerOrderId,
      razorpayPaymentId: input.providerPaymentId,
      razorpaySignature: input.signature,
    });
    return {
      verified,
      paymentStatus: verified ? "paid" : "failed",
    };
  },
};

export function resolveInitialPaymentState(params: {
  method: PaymentMethod;
  codEnabled: boolean;
}): { paymentMethod: PaymentMethod; paymentStatus: PaymentStatus } {
  if (params.method === "razorpay_test") {
    return { paymentMethod: "razorpay_test", paymentStatus: "pending" };
  }
  if (params.method === "cod" && params.codEnabled) {
    return { paymentMethod: "cod", paymentStatus: "cod_pending" };
  }
  if (params.method === "dev_test" && process.env.NODE_ENV !== "production") {
    return { paymentMethod: "dev_test", paymentStatus: "test_unpaid" };
  }
  if (params.method === "pay_at_counter") {
    return { paymentMethod: "pay_at_counter", paymentStatus: "unpaid" };
  }
  return { paymentMethod: "whatsapp_request", paymentStatus: "unpaid" };
}
