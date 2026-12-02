import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getKitchenOrders, getRestaurantSettings } from "@/lib/data-store";
import { KitchenDisplayClient } from "@/components/kitchen/KitchenDisplayClient";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const staff = await getAuthenticatedAdmin();
  if (!staff) {
    redirect("/admin/login");
  }

  const [orders, settings] = await Promise.all([
    getKitchenOrders(),
    getRestaurantSettings(),
  ]);

  return (
    <KitchenDisplayClient
      initialOrders={orders}
      initialSoundEnabled={settings.kitchenSoundEnabled}
      role={staff.role}
    />
  );
}
