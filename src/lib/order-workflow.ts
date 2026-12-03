import { OrderRecord, OrderStatus, OrderType } from "@/types/restaurant";

export type WorkflowActor = "admin" | "kitchen" | "rider";

export type TransitionCheckResult =
  | { valid: true }
  | { valid: false; reason: string; statusCode: 400 | 403 | 409 };

const DELIVERY_NEXT_MAP: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["packed_ready", "cancelled"],
  packed_ready: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

const COUNTER_NEXT_MAP: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["packed_ready", "cancelled"],
  packed_ready: ["delivered", "cancelled"],
  out_for_delivery: [],
  delivered: [],
  cancelled: [],
};

export function getAllowedNextStatuses(
  orderType: OrderType,
  currentStatus: OrderStatus,
  actor: WorkflowActor
): OrderStatus[] {
  const map = orderType === "delivery" ? DELIVERY_NEXT_MAP : COUNTER_NEXT_MAP;
  const candidates = [...(map[currentStatus] ?? [])];

  if (actor === "kitchen") {
    return candidates.filter(
      (next) => next === "preparing" || next === "packed_ready"
    );
  }
  if (actor === "rider") {
    return candidates.filter(
      (next) => next === "out_for_delivery" || next === "delivered"
    );
  }
  return candidates;
}

export function validateOrderTransition(params: {
  order: Pick<
    OrderRecord,
    "orderType" | "status" | "assignedRiderId" | "paymentMethod" | "paymentStatus"
  >;
  nextStatus?: OrderStatus;
  assignedRiderId?: string;
  actor: WorkflowActor;
  staffRole?: "owner" | "manager" | "kitchen";
}): TransitionCheckResult {
  const { order, nextStatus, assignedRiderId, actor, staffRole } = params;

  if (assignedRiderId !== undefined && assignedRiderId.trim() !== "") {
    if (actor !== "admin") {
      return {
        valid: false,
        reason: "Only restaurant admin can assign delivery riders.",
        statusCode: 403,
      };
    }
    if (order.orderType !== "delivery") {
      return {
        valid: false,
        reason: "Delivery riders can only be assigned to delivery orders.",
        statusCode: 400,
      };
    }
  }

  if (!nextStatus || nextStatus === order.status) {
    return { valid: true };
  }

  if (order.orderType !== "delivery" && nextStatus === "out_for_delivery") {
    return {
      valid: false,
      reason: `${order.orderType.replace("_", " ")} orders cannot enter out-for-delivery status.`,
      statusCode: 400,
    };
  }

  if (
    order.paymentMethod === "razorpay_test" &&
    order.paymentStatus !== "paid" &&
    nextStatus !== "cancelled"
  ) {
    return {
      valid: false,
      reason: "Online payment must be verified before processing this order.",
      statusCode: 409,
    };
  }

  if (actor === "kitchen") {
    if (nextStatus === "accepted") {
      return {
        valid: false,
        reason: "Incoming orders must be accepted by Admin before kitchen preparation.",
        statusCode: 403,
      };
    }
    if (nextStatus !== "preparing" && nextStatus !== "packed_ready") {
      return {
        valid: false,
        reason: "Kitchen staff can only update preparing and packed/ready stages.",
        statusCode: 403,
      };
    }
  }

  if (actor === "rider") {
    if (order.orderType !== "delivery") {
      return {
        valid: false,
        reason: "Only delivery orders can be updated from the Rider Panel.",
        statusCode: 400,
      };
    }
    if (nextStatus !== "out_for_delivery" && nextStatus !== "delivered") {
      return {
        valid: false,
        reason: "Riders can only update pickup (out for delivery) and delivered stages.",
        statusCode: 403,
      };
    }
  }

  if (actor === "admin" && staffRole === "kitchen") {
    return {
      valid: false,
      reason: "Kitchen role cannot access Admin order controls.",
      statusCode: 403,
    };
  }

  const allowed = getAllowedNextStatuses(order.orderType, order.status, actor);
  if (!allowed.includes(nextStatus)) {
    const allowedText =
      allowed.length > 0 ? allowed.join(", ") : "none (terminal state)";
    return {
      valid: false,
      reason: `Invalid status transition from "${order.status}" to "${nextStatus}" for ${order.orderType} order. Allowed next: ${allowedText}.`,
      statusCode: 409,
    };
  }

  const effectiveRiderId = assignedRiderId?.trim() || order.assignedRiderId;
  if (nextStatus === "out_for_delivery" && !effectiveRiderId) {
    return {
      valid: false,
      reason: "Assign a delivery rider before marking an order out for delivery.",
      statusCode: 409,
    };
  }

  return { valid: true };
}

export function getStageLabelForOrder(
  status: OrderStatus,
  orderType: OrderType
): string {
  if (orderType === "takeaway") {
    if (status === "packed_ready") return "Ready for Pickup";
    if (status === "delivered") return "Picked Up";
  }
  if (orderType === "dine_in") {
    if (status === "packed_ready") return "Ready to Serve";
    if (status === "delivered") return "Served";
  }
  const defaults: Record<OrderStatus, string> = {
    placed: "Order Placed",
    accepted: "Order Accepted",
    preparing: "Preparing Your Food",
    packed_ready: "Packed & Ready",
    out_for_delivery: "Out for Delivery",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };
  return defaults[status];
}
