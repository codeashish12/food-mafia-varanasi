import {
  getAllMenuItems,
  getRestaurantSettings,
  validateCoupon,
  verifyTableToken,
} from "@/lib/data-store";
import { OrderItemPayload, OrderType, RestaurantSettings } from "@/types/restaurant";

export interface ServerOrderCalculationInput {
  orderType: OrderType;
  deliveryZoneId?: string;
  couponCode?: string;
  tableNumber?: string;
  tableToken?: string;
  allowDraftItems?: boolean;
  items: {
    menuItemId: string;
    name: string;
    quantity: number;
    selectedOptions: { id: string; label: string; priceDeltaInr: number }[];
    specialInstructions?: string;
  }[];
}

export interface ServerOrderCalculationResult {
  settings: RestaurantSettings;
  verifiedItems: OrderItemPayload[];
  subtotalInr: number;
  discountInr: number;
  appliedCouponCode?: string;
  taxInr: number;
  deliveryFeeInr: number;
  deliveryZoneId?: string;
  deliveryZoneName?: string;
  estimatedDeliveryMinutes?: number;
  verifiedTableNumber: string;
  totalInr: number;
}

export async function computeServerOrderPricing(
  input: ServerOrderCalculationInput
): Promise<ServerOrderCalculationResult> {
  const [settings, allMenuItems] = await Promise.all([
    getRestaurantSettings(),
    getAllMenuItems(),
  ]);
  const itemMap = new Map(allMenuItems.map((m) => [m.id, m]));

  let verifiedTableNumber = "";
  if (input.orderType === "dine_in") {
    const table = await verifyTableToken(
      input.tableNumber ?? "",
      input.tableToken ?? ""
    );
    if (!table) {
      const err = new Error(
        "Invalid or inactive Table QR token. Please scan the QR code placed at your table."
      );
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }
    verifiedTableNumber = table.tableNumber;
  }

  let subtotalInr = 0;
  const verifiedItems: OrderItemPayload[] = input.items.map((reqItem) => {
    const dbItem = itemMap.get(reqItem.menuItemId);
    if (!dbItem) {
      throw new Error(
        `Menu item "${reqItem.name}" is no longer available on the menu.`
      );
    }
    if (!dbItem.isAvailable) {
      throw new Error(`${dbItem.name} is currently unavailable.`);
    }
    if ((dbItem.isDemo || !dbItem.isVerified) && !input.allowDraftItems) {
      throw new Error(
        `${dbItem.name} is pending final price confirmation and cannot be ordered live yet.`
      );
    }

    const validOptionMap = new Map<
      string,
      { id: string; label: string; priceDeltaInr: number }
    >();
    for (const opt of dbItem.customizationOptions ?? []) {
      validOptionMap.set(opt.id, opt);
    }
    for (const grp of dbItem.builderGroups ?? []) {
      for (const opt of grp.options ?? []) {
        if (opt.isAvailable) {
          validOptionMap.set(opt.id, {
            id: opt.id,
            label: opt.label,
            priceDeltaInr: opt.priceDeltaInr,
          });
        }
      }
    }

    const safeOptions = reqItem.selectedOptions.map((opt) => {
      const verifiedOpt = validOptionMap.get(opt.id);
      if (!verifiedOpt) {
        throw new Error(
          `Customization option "${opt.label}" is no longer valid for ${dbItem.name}.`
        );
      }
      return verifiedOpt;
    });
    const optionDelta = safeOptions.reduce(
      (sum, opt) => sum + opt.priceDeltaInr,
      0
    );
    const unitTotal = dbItem.priceInr + optionDelta;
    subtotalInr += unitTotal * reqItem.quantity;

    return {
      menuItemId: dbItem.id,
      name: dbItem.name,
      unitPriceInr: unitTotal,
      quantity: reqItem.quantity,
      selectedOptions: safeOptions,
      specialInstructions: reqItem.specialInstructions,
      isDemo: dbItem.isDemo,
    };
  });

  let deliveryFeeInr = 0;
  let deliveryZoneId: string | undefined;
  let deliveryZoneName: string | undefined;
  let estimatedDeliveryMinutes: number | undefined;

  if (input.orderType === "delivery") {
    if (settings.minOrderInr > 0 && subtotalInr < settings.minOrderInr) {
      throw new Error(
        `Minimum order value for delivery is ₹${settings.minOrderInr}.`
      );
    }

    const activeZones = settings.deliveryZones.filter((z) => z.isActive);
    const matchedZone = activeZones.find((z) => z.id === input.deliveryZoneId);
    if (activeZones.length > 0 && !matchedZone) {
      throw new Error("Please select an active delivery zone in Varanasi.");
    }

    if (matchedZone) {
      deliveryZoneId = matchedZone.id;
      deliveryZoneName = matchedZone.name;
      estimatedDeliveryMinutes = matchedZone.estimatedMinutes;
      deliveryFeeInr = matchedZone.feeInr;
    } else if (settings.deliveryFeeVerified) {
      deliveryFeeInr = settings.deliveryFeeInr;
    }
  }

  let discountInr = 0;
  let appliedCouponCode: string | undefined;
  if (input.couponCode) {
    const couponCheck = await validateCoupon(input.couponCode, subtotalInr);
    if (!couponCheck.valid) {
      throw new Error(couponCheck.reason || "Invalid coupon code.");
    }
    discountInr = couponCheck.discountInr;
    appliedCouponCode = couponCheck.coupon?.code;
  }

  const taxableBase = Math.max(0, subtotalInr - discountInr);
  const taxInr =
    settings.taxesVerified && settings.taxRatePercent > 0
      ? Math.round((taxableBase * settings.taxRatePercent) / 100)
      : 0;
  const totalInr = taxableBase + taxInr + deliveryFeeInr;

  return {
    settings,
    verifiedItems,
    subtotalInr,
    discountInr,
    appliedCouponCode,
    taxInr,
    deliveryFeeInr,
    deliveryZoneId,
    deliveryZoneName,
    estimatedDeliveryMinutes,
    verifiedTableNumber,
    totalInr,
  };
}
