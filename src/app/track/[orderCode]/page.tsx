import React from "react";
import { getOrderByCode } from "@/lib/data-store";
import { OrderTrackerClient } from "@/components/track/OrderTrackerClient";

export const dynamic = "force-dynamic";

export default async function TrackSpecificOrderPage({
  params,
}: {
  params: Promise<{ orderCode: string }>;
}) {
  const { orderCode } = await params;
  const order = await getOrderByCode(orderCode);

  return <OrderTrackerClient initialOrder={order} initialCode={orderCode} />;
}
