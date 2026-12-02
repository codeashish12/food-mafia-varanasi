"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Receipt } from "lucide-react";
import { OrderRecord, RestaurantSettings } from "@/types/restaurant";
import { formatInr, ORDER_STAGE_LABELS } from "@/lib/utils";

type LayoutMode = "a4" | "thermal" | "kot";

export function InvoiceViewClient({
  order,
  settings,
}: {
  order: OrderRecord;
  settings: RestaurantSettings;
}) {
  const [mode, setMode] = useState<LayoutMode>("a4");

  const isPaid = order.paymentStatus === "paid";
  const isTestInvoice = Boolean(
    order.isTestOrder ||
      order.paymentMethod === "razorpay_test" ||
      order.paymentMethod === "dev_test" ||
      order.paymentMode === "test"
  );

  return (
    <div className="min-h-screen bg-obsidian px-4 py-8 text-cream print:bg-white print:p-0 print:text-black">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 border border-white/15 bg-charcoal p-4">
        <Link
          href={`/track/${order.orderCode}`}
          className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-cream/75 uppercase hover:text-gold"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Order
        </Link>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "a4", label: "Standard / PDF Invoice" },
              { id: "thermal", label: "80mm Thermal" },
              { id: "kot", label: "Kitchen Ticket (KOT)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`border px-3 py-2 text-xs font-bold uppercase ${
                mode === tab.id
                  ? "border-flame bg-mafia-red text-cream"
                  : "border-white/15 bg-obsidian text-cream/70 hover:text-cream"
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-gold px-4 py-2 text-xs font-extrabold tracking-wider text-obsidian uppercase hover:bg-cream"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Invoice Surface */}
      <div
        className={`relative mx-auto overflow-hidden bg-white text-neutral-900 shadow-2xl print:shadow-none ${
          mode === "thermal" || mode === "kot"
            ? "max-w-[320px] p-4 font-mono text-xs"
            : "max-w-3xl p-8 sm:p-12"
        }`}
      >
        {isTestInvoice && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.09] select-none"
            >
              <p className="-rotate-30 text-center font-display text-4xl font-extrabold tracking-[0.18em] text-red-700 uppercase sm:text-5xl">
                TEST INVOICE — NO REAL MONEY COLLECTED
              </p>
            </div>
            <div className="mb-4 border-2 border-dashed border-red-700 bg-red-50 px-3 py-2 text-center text-[11px] font-extrabold tracking-widest text-red-800 uppercase">
              TEST INVOICE — NO REAL MONEY COLLECTED
            </div>
          </>
        )}
        {mode === "kot" ? (
          <div className="space-y-3">
            <div className="border-b border-dashed border-black pb-2 text-center">
              <p className="text-base font-bold uppercase">KITCHEN ORDER TICKET</p>
              <p className="font-bold">
                {settings.restaurantName} • {order.orderCode}
              </p>
              <p>
                Type: {order.orderType.toUpperCase()}
                {order.tableNumber ? ` | TABLE ${order.tableNumber}` : ""}
              </p>
              <p>{new Date(order.createdAt).toLocaleString("en-IN")}</p>
            </div>
            <div className="space-y-2 border-b border-dashed border-black pb-2">
              {order.items.map((item, idx) => (
                <div key={idx}>
                  <p className="font-bold">
                    {item.quantity}x {item.name}
                  </p>
                  {item.selectedOptions.length > 0 && (
                    <p className="pl-3 text-[11px]">
                      + {item.selectedOptions.map((o) => o.label).join(", ")}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="pl-3 text-[11px] font-semibold">
                      NOTE: {item.specialInstructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {order.specialInstructions && (
              <p className="font-bold">
                ORDER NOTE: {order.specialInstructions}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-neutral-900 pb-5">
              <div>
                <p className="text-xs font-bold tracking-widest text-neutral-600 uppercase">
                  {settings.parentBrand}
                </p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight uppercase">
                  {settings.restaurantName}
                </h1>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-neutral-600">
                  {settings.address}
                  <br />
                  Phone: {settings.phone}
                </p>
              </div>
              <div className={mode === "thermal" ? "" : "text-right"}>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase">
                  <Receipt className="h-3.5 w-3.5" /> Tax / Order Invoice
                </p>
                <p className="mt-1 font-mono text-sm font-bold">
                  {order.invoiceNumber}
                </p>
                <p className="text-xs text-neutral-600">
                  Order: {order.orderCode}
                </p>
                <p className="text-xs text-neutral-600">
                  {new Date(order.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Payment & Status Strip — NEVER marks unpaid as paid */}
            <div className="grid gap-3 border border-neutral-300 bg-neutral-100 p-3 text-xs sm:grid-cols-2">
              <div>
                <p className="font-bold uppercase">Customer</p>
                <p>{order.customerName}</p>
                <p>{order.customerPhone}</p>
                {order.deliveryAddress && (
                  <p className="text-neutral-600">{order.deliveryAddress}</p>
                )}
              </div>
              <div>
                <p className="font-bold uppercase">Status &amp; Payment</p>
                <p>Order Status: {ORDER_STAGE_LABELS[order.status]}</p>
                <p className="font-bold">
                  Payment Status:{" "}
                  {isPaid
                    ? isTestInvoice
                      ? "PAID (TEST MODE)"
                      : "PAID"
                    : order.paymentStatus === "cod_pending"
                    ? "CASH ON DELIVERY (UNPAID)"
                    : order.paymentStatus === "failed"
                    ? "PAYMENT FAILED"
                    : order.paymentStatus === "cancelled"
                    ? "PAYMENT CANCELLED"
                    : order.paymentStatus === "test_unpaid"
                    ? "DEV TEST ORDER (UNPAID)"
                    : "UNPAID / PENDING"}
                </p>
                {order.razorpayOrderId && (
                  <p className="font-mono text-[11px] text-neutral-600">
                    RZP Order: {order.razorpayOrderId}
                  </p>
                )}
                {order.razorpayPaymentId && (
                  <p className="font-mono text-[11px] text-neutral-700">
                    RZP Payment: {order.razorpayPaymentId}
                  </p>
                )}
                {order.paymentReference && !order.razorpayPaymentId && (
                  <p>Ref: {order.paymentReference}</p>
                )}
              </div>
            </div>

            {/* Line Items */}
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-900">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {order.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-2">
                      <p className="font-semibold">
                        {item.name}
                        {item.isDemo ? " [Sample Price]" : ""}
                      </p>
                      {item.selectedOptions.length > 0 && (
                        <p className="text-[11px] text-neutral-600">
                          {item.selectedOptions.map((o) => o.label).join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 text-center">{item.quantity}</td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatInr(item.unitPriceInr * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div className="space-y-1.5 border-t-2 border-neutral-900 pt-3 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatInr(order.subtotalInr)}</span>
              </div>
              {order.discountInr > 0 && (
                <div className="flex justify-between">
                  <span>
                    Discount{order.couponCode ? ` (${order.couponCode})` : ""}
                  </span>
                  <span>-{formatInr(order.discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>
                  Taxes{" "}
                  {settings.taxesVerified
                    ? `(${settings.taxRatePercent}%)`
                    : "(Pending confirmation if applicable)"}
                </span>
                <span>{formatInr(order.taxInr)}</span>
              </div>
              {order.orderType === "delivery" && (
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span>{formatInr(order.deliveryFeeInr)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-neutral-400 pt-2 text-base font-extrabold">
                <span>TOTAL PAYABLE</span>
                <span>{formatInr(order.totalInr)}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-neutral-400 pt-4 text-center text-[11px] text-neutral-600">
              <p className="font-bold uppercase">
                {isPaid
                  ? "Thank you for dining with Food Mafia!"
                  : "UNPAID ORDER BILL — Payment to be collected upon confirmation/delivery."}
              </p>
              <p className="mt-1">Stay Hungry. Stay Mafia.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
