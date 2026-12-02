import { OrderRecord } from "@/types/restaurant";
import { AdminIdentity, CustomerIdentity, RiderIdentity } from "@/lib/auth";

export function normalizePhone10(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function isAuthorizedForOrder(
  order: OrderRecord,
  context: {
    admin: AdminIdentity | null;
    rider: RiderIdentity | null;
    customer: CustomerIdentity | null;
    phoneParam?: string | null;
    browserHasAccess?: boolean;
  }
): boolean {
  if (context.admin) return true;
  if (context.rider && order.assignedRiderId === context.rider.id) return true;

  const orderPhone10 = normalizePhone10(order.customerPhone);
  if (
    context.customer &&
    normalizePhone10(context.customer.phone) === orderPhone10 &&
    orderPhone10.length === 10
  ) {
    return true;
  }

  if (context.browserHasAccess) return true;

  const checkPhone10 = normalizePhone10(context.phoneParam);
  if (checkPhone10.length === 10 && checkPhone10 === orderPhone10) {
    return true;
  }

  return false;
}

export interface SanitizedOrderResult {
  order: OrderRecord;
  piiRestricted: boolean;
}

export function sanitizeOrderForPublicTrack(
  order: OrderRecord,
  authorized: boolean
): SanitizedOrderResult {
  if (authorized) {
    return { order, piiRestricted: false };
  }

  return {
    piiRestricted: true,
    order: {
      ...order,
      customerName: "Verified Customer",
      customerPhone: "Hidden — enter your 10-digit order mobile to unlock",
      deliveryAddress: "",
      deliveryOtp: undefined,
      assignedRiderPhone: undefined,
      specialInstructions: "",
    },
  };
}
