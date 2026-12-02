import React from "react";
import { getOrderByCode } from "@/lib/data-store";
import {
  getAuthenticatedAdmin,
  getAuthenticatedCustomer,
  getAuthenticatedRider,
  hasBrowserOrderAccess,
} from "@/lib/auth";
import {
  isAuthorizedForOrder,
  sanitizeOrderForPublicTrack,
} from "@/lib/order-privacy";
import { OrderTrackerClient } from "@/components/track/OrderTrackerClient";

export const dynamic = "force-dynamic";

export default async function TrackSpecificOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderCode: string }>;
  searchParams: Promise<{ phone?: string }>;
}) {
  const [{ orderCode }, { phone }] = await Promise.all([params, searchParams]);
  const order = await getOrderByCode(orderCode);

  if (!order) {
    return <OrderTrackerClient initialOrder={null} initialCode={orderCode} />;
  }

  const [admin, rider, customer, browserHasAccess] = await Promise.all([
    getAuthenticatedAdmin(),
    getAuthenticatedRider(),
    getAuthenticatedCustomer(),
    hasBrowserOrderAccess(order.orderCode),
  ]);

  const authorized = isAuthorizedForOrder(order, {
    admin,
    rider,
    customer,
    phoneParam: phone,
    browserHasAccess,
  });

  const { order: safeOrder, piiRestricted } = sanitizeOrderForPublicTrack(
    order,
    authorized
  );

  return (
    <OrderTrackerClient
      initialOrder={safeOrder}
      initialCode={orderCode}
      initialPiiRestricted={piiRestricted}
    />
  );
}
