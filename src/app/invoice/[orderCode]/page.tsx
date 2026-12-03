import React from "react";
import Link from "next/link";
import { getOrderByCode, getRestaurantSettings } from "@/lib/data-store";
import {
  getAuthenticatedAdmin,
  getAuthenticatedCustomer,
  getAuthenticatedRider,
  hasBrowserOrderAccess,
} from "@/lib/auth";
import { isAuthorizedForOrder } from "@/lib/order-privacy";
import { InvoiceViewClient } from "@/components/invoice/InvoiceViewClient";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ orderCode: string }>;
  searchParams: Promise<{ phone?: string }>;
}) {
  const [{ orderCode }, { phone }] = await Promise.all([params, searchParams]);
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

  if (!authorized) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-4 text-cream">
        <div className="w-full max-w-md border border-white/15 bg-charcoal p-8 text-center">
          <p className="text-[11px] font-bold tracking-[0.22em] text-gold uppercase">
            Customer Privacy Protection
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold uppercase">
            Verify Mobile To View Invoice
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-cream/70">
            Enter the 10-digit mobile number used when placing order{" "}
            <span className="font-mono font-bold text-gold">
              {order.orderCode}
            </span>
            .
          </p>
          {phone && (
            <p className="mt-3 border border-mafia-red/40 bg-mafia-red/15 px-3 py-2 text-xs text-cream">
              The entered mobile number did not match this order.
            </p>
          )}
          <form method="GET" className="mt-5 space-y-3 text-left">
            <input
              type="tel"
              name="phone"
              required
              placeholder="10-digit mobile number"
              className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-flame focus:outline-none"
            />
            <button
              type="submit"
              className="w-full bg-mafia-red py-3 text-xs font-bold tracking-wider text-cream uppercase hover:bg-flame"
            >
              Unlock &amp; Print Invoice
            </button>
          </form>
          <Link
            href={`/track/${order.orderCode}`}
            className="mt-4 inline-block text-xs text-cream/60 underline hover:text-gold"
          >
            ← Back to Live Order Status
          </Link>
        </div>
      </main>
    );
  }

  return (
    <InvoiceViewClient
      order={order}
      settings={settings}
      phoneQuery={phone ?? ""}
    />
  );
}
