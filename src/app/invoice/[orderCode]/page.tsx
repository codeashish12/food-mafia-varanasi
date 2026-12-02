import React from "react";
import Link from "next/link";
import { getOrderByCode, getRestaurantSettings } from "@/lib/data-store";
import { InvoiceViewClient } from "@/components/invoice/InvoiceViewClient";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ orderCode: string }>;
}) {
  const { orderCode } = await params;
  const [order, settings] = await Promise.all([
    getOrderByCode(orderCode),
    getRestaurantSettings(),
  ]);

  if (!order) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-4 text-center text-cream">
        <h1 className="font-display text-4xl font-bold uppercase">
          Invoice Not Found
        </h1>
        <p className="mt-2 text-sm text-cream/65">
          No order matched code {orderCode}.
        </p>
        <Link
          href="/track"
          className="mt-6 bg-mafia-red px-6 py-3 text-xs font-bold uppercase"
        >
          Lookup Order
        </Link>
      </main>
    );
  }

  return <InvoiceViewClient order={order} settings={settings} />;
}
