import type {
  OrderRecord,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  RestaurantSettings,
} from "@/types/restaurant";

export const INVOICE_THEME = {
  paper: "#FFFFFF",
  surfaceTint: "#FAFAFA",
  ink: "#111111",
  inkSecondary: "#4A4A4A",
  inkMuted: "#6B6B6B",
  border: "#E5E5E5",
  borderStrong: "#111111",
  brandRed: "#D71932",
  brandGold: "#B8862D",
  paidText: "#065F46",
  paidBg: "#ECFDF5",
  paidBorder: "#A7F3D0",
  pendingText: "#92400E",
  pendingBg: "#FFFBEB",
  pendingBorder: "#FDE68A",
  failedText: "#991B1B",
  failedBg: "#FEF2F2",
  failedBorder: "#FECACA",
} as const;

export interface InvoiceItemRow {
  name: string;
  optionLabels: string[];
  specialInstructions?: string;
  isDemo: boolean;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface InvoiceViewModel {
  restaurantName: string;
  subtitle: string;
  address: string;
  phone: string;
  invoiceNumber: string;
  orderCode: string;
  issuedAtFormatted: string;
  orderType: OrderType;
  orderTypeLabel: string;
  isTestInvoice: boolean;
  testBannerText: string;
  paymentStatusLabel: string;
  paymentStatusTone: "paid" | "pending" | "failed" | "neutral";
  isPaid: boolean;
  paymentMethodLabel: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentReference?: string;
  signatureVerified: boolean;
  customerName: string;
  customerPhone: string;
  fulfillmentAddressLabel: string;
  deliveryAddress?: string;
  deliveryZoneName?: string;
  specialInstructions?: string;
  items: InvoiceItemRow[];
  subtotalInr: number;
  discountInr: number;
  couponCode?: string;
  packagingChargesInr: number;
  packagingLabel: string;
  deliveryFeeInr: number;
  showDeliveryLine: boolean;
  taxInr: number;
  taxLabel: string;
  totalPayableInr: number;
  amountPaidInr: number;
  balanceDueInr: number;
  thankYouHeadline: string;
  thankYouSubtext: string;
}

export function formatInrSymbol(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString("en-IN")}`;
}

export function formatInvoiceDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatOrderTypeLabel(order: OrderRecord): string {
  if (order.orderType === "takeaway") return "Takeaway (Counter Pickup)";
  if (order.orderType === "dine_in") {
    return order.tableNumber
      ? `Dine-In (Table ${order.tableNumber})`
      : "Dine-In";
  }
  return "Delivery";
}

function formatPaymentMethodLabel(
  method: PaymentMethod,
  isTest: boolean
): string {
  switch (method) {
    case "razorpay_test":
      return "Razorpay Online Checkout (Test Mode)";
    case "razorpay_future":
      return "Razorpay Online";
    case "cod":
      return "Cash on Delivery";
    case "pay_at_counter":
      return "Pay at Restaurant Counter";
    case "dev_test":
      return "Developer Test Checkout";
    case "whatsapp_request":
    default:
      return isTest ? "WhatsApp Desk Order (Test)" : "WhatsApp Desk / Pay on Confirmation";
  }
}

function resolvePaymentBadge(
  status: PaymentStatus,
  isTest: boolean
): {
  label: string;
  tone: InvoiceViewModel["paymentStatusTone"];
  isPaid: boolean;
} {
  if (status === "paid") {
    return {
      label: isTest ? "PAID (TEST MODE)" : "PAID",
      tone: "paid",
      isPaid: true,
    };
  }
  if (status === "refunded") {
    return { label: "REFUNDED", tone: "neutral", isPaid: false };
  }
  if (status === "failed") {
    return { label: "PAYMENT FAILED", tone: "failed", isPaid: false };
  }
  if (status === "cancelled") {
    return { label: "CANCELLED", tone: "failed", isPaid: false };
  }
  if (status === "cod_pending") {
    return { label: "CASH ON DELIVERY (DUE)", tone: "pending", isPaid: false };
  }
  if (status === "test_unpaid") {
    return { label: "TEST ORDER (UNPAID)", tone: "pending", isPaid: false };
  }
  return { label: "PAYMENT PENDING", tone: "pending", isPaid: false };
}

export function buildInvoiceViewModel(
  order: OrderRecord,
  settings: RestaurantSettings
): InvoiceViewModel {
  const isTestInvoice = Boolean(
    order.isTestOrder ||
      order.paymentMethod === "razorpay_test" ||
      order.paymentMethod === "dev_test" ||
      order.paymentMode === "test"
  );
  const badge = resolvePaymentBadge(order.paymentStatus, isTestInvoice);

  const items: InvoiceItemRow[] = order.items.map((item) => ({
    name: item.name,
    optionLabels: (item.selectedOptions ?? []).map((opt) =>
      opt.priceDeltaInr > 0
        ? `${opt.label} (+₹${Math.round(opt.priceDeltaInr)})`
        : opt.label
    ),
    specialInstructions: item.specialInstructions?.trim() || undefined,
    isDemo: Boolean(item.isDemo),
    quantity: item.quantity,
    unitPriceInr: item.unitPriceInr,
    lineTotalInr: item.unitPriceInr * item.quantity,
  }));

  let fulfillmentAddressLabel = "Sigra Outlet Counter Pickup";
  if (order.orderType === "delivery") {
    fulfillmentAddressLabel = order.deliveryAddress || "Delivery address pending";
  } else if (order.orderType === "dine_in") {
    fulfillmentAddressLabel = order.tableNumber
      ? `Dine-In Service — Table ${order.tableNumber}`
      : "Dine-In Service — Sigra Restaurant";
  }

  return {
    restaurantName: settings.restaurantName || "Food Mafia",
    subtitle: settings.parentBrand || "A Unit Of Pihu Foods",
    address: settings.address,
    phone: settings.phone,
    invoiceNumber: order.invoiceNumber,
    orderCode: order.orderCode,
    issuedAtFormatted: formatInvoiceDateTime(order.createdAt),
    orderType: order.orderType,
    orderTypeLabel: formatOrderTypeLabel(order),
    isTestInvoice,
    testBannerText: "TEST INVOICE — NO REAL MONEY COLLECTED",
    paymentStatusLabel: badge.label,
    paymentStatusTone: badge.tone,
    isPaid: badge.isPaid,
    paymentMethodLabel: formatPaymentMethodLabel(order.paymentMethod, isTestInvoice),
    razorpayOrderId: order.razorpayOrderId || undefined,
    razorpayPaymentId: order.razorpayPaymentId || undefined,
    paymentReference: order.paymentReference || undefined,
    signatureVerified: Boolean(order.razorpaySignatureVerified),
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    fulfillmentAddressLabel,
    deliveryAddress:
      order.orderType === "delivery" ? order.deliveryAddress || undefined : undefined,
    deliveryZoneName:
      order.orderType === "delivery" ? order.deliveryZoneName || undefined : undefined,
    specialInstructions: order.specialInstructions?.trim() || undefined,
    items,
    subtotalInr: order.subtotalInr,
    discountInr: order.discountInr,
    couponCode: order.couponCode || undefined,
    packagingChargesInr: 0,
    packagingLabel: "Packaging Charges",
    deliveryFeeInr: order.deliveryFeeInr,
    showDeliveryLine: order.orderType === "delivery" || order.deliveryFeeInr > 0,
    taxInr: order.taxInr,
    taxLabel:
      settings.taxesVerified && settings.taxRatePercent > 0
        ? `Taxes (${settings.taxRatePercent}%)`
        : "Taxes",
    totalPayableInr: order.totalInr,
    amountPaidInr: badge.isPaid ? order.totalInr : 0,
    balanceDueInr: badge.isPaid ? 0 : order.totalInr,
    thankYouHeadline: badge.isPaid
      ? "Thank you for ordering with Food Mafia!"
      : "Thank you for your order — please complete payment upon handoff.",
    thankYouSubtext: `${settings.restaurantName || "Food Mafia"} • ${
      settings.parentBrand || "A Unit Of Pihu Foods"
    } • ${settings.phone}`,
  };
}
