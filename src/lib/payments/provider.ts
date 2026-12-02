import { PaymentMethod, PaymentStatus } from "@/types/restaurant";

export interface PaymentIntentInput {
  orderCode: string;
  amountInr: number;
  customerName: string;
  customerPhone: string;
  purpose: "food_order" | "catering_advance";
}

export interface PaymentIntentResult {
  ready: boolean;
  provider: "razorpay_stub" | "offline";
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
 * Future Razorpay Adapter Stub
 * Online payment collection is intentionally disabled at this stage.
 * Never returns fake payment success responses.
 */
export const razorpayFutureProvider: PaymentProviderInterface = {
  id: "razorpay_future",
  isConfigured() {
    return false;
  },
  async createPaymentIntent(input) {
    return {
      ready: false,
      provider: "razorpay_stub",
      orderCode: input.orderCode,
      message:
        "Online payment (Razorpay) is currently disabled until merchant activation. Please use Cash on Delivery (if enabled) or confirm payment offline with Food Mafia.",
    };
  },
  async verifyWebhookOrSignature() {
    return {
      verified: false,
      paymentStatus: "unpaid",
    };
  },
};

export function resolveInitialPaymentState(params: {
  method: PaymentMethod;
  codEnabled: boolean;
}): { paymentMethod: PaymentMethod; paymentStatus: PaymentStatus } {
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
