import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  CartItem,
  OrderStatus,
  OrderType,
  RestaurantSettings,
} from "@/types/restaurant";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return hhmm;
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function generateShortCode(prefix: string): string {
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  const timePart = Date.now().toString(36).slice(-3).toUpperCase();
  return `${prefix}-${timePart}${randomPart}`;
}

export function generateDeliveryOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export const ORDER_STAGE_LABELS: Record<OrderStatus, string> = {
  placed: "Order Placed",
  accepted: "Order Accepted",
  preparing: "Preparing Your Food",
  packed_ready: "Packed & Ready",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function buildWhatsAppOrderMessage(params: {
  items: CartItem[];
  subtotalInr: number;
  discountInr?: number;
  couponCode?: string;
  taxInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  orderType: OrderType;
  tableNumber?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryZoneName?: string;
  specialInstructions?: string;
  settings: RestaurantSettings;
  orderCode?: string;
}): string {
  const {
    items,
    subtotalInr,
    discountInr = 0,
    couponCode,
    taxInr,
    deliveryFeeInr,
    totalInr,
    orderType,
    tableNumber,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryZoneName,
    specialInstructions,
    settings,
    orderCode,
  } = params;

  const itemLines = items.map((item, idx) => {
    const optionsLabel =
      item.selectedOptions.length > 0
        ? ` (${item.selectedOptions.map((o) => o.label).join(", ")})`
        : "";
    const unitTotal =
      item.priceInr +
      item.selectedOptions.reduce((sum, opt) => sum + opt.priceDeltaInr, 0);
    const demoNote = item.isDemo ? " [Sample Price]" : "";
    const noteLine = item.specialInstructions
      ? `\n   Note: ${item.specialInstructions}`
      : "";
    return `${idx + 1}. ${item.name}${optionsLabel} × ${item.quantity} — ${formatInr(
      unitTotal * item.quantity
    )}${demoNote}${noteLine}`;
  });

  const chargesLines: string[] = [`Subtotal: ${formatInr(subtotalInr)}`];
  if (discountInr > 0) {
    chargesLines.push(
      `Coupon Discount${couponCode ? ` (${couponCode})` : ""}: -${formatInr(discountInr)}`
    );
  }
  if (settings.taxesVerified && taxInr > 0) {
    chargesLines.push(`Taxes (${settings.taxRatePercent}%): ${formatInr(taxInr)}`);
  }
  if (orderType === "delivery" && deliveryFeeInr > 0) {
    chargesLines.push(`Delivery Charge: ${formatInr(deliveryFeeInr)}`);
  }
  chargesLines.push(`Estimated Payable: ${formatInr(totalInr)}`);

  const orderTypeLabel =
    orderType === "delivery"
      ? `No-contact Delivery${deliveryZoneName ? ` (${deliveryZoneName})` : ""}`
      : orderType === "dine_in"
      ? `Dine-in (Table ${tableNumber || "QR"})`
      : "Takeaway / Drive-through";

  return [
    "Hello Food Mafia!",
    "",
    orderCode
      ? `Order Reference: ${orderCode}`
      : "I would like to place an order request.",
    "",
    "Order Details:",
    ...itemLines,
    "",
    ...chargesLines,
    `Order Type: ${orderTypeLabel}`,
    `Customer Name: ${customerName}`,
    `Contact Number: ${customerPhone}`,
    orderType === "delivery"
      ? `Delivery Address: ${deliveryAddress || "Not provided"}`
      : null,
    specialInstructions
      ? `Special Instructions: ${specialInstructions}`
      : null,
    "",
    "Please confirm availability and the final amount.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
