"use client";

import React from "react";
import {
  buildInvoiceViewModel,
  formatInrSymbol,
} from "@/lib/invoice/invoice-model";
import type { OrderRecord, RestaurantSettings } from "@/types/restaurant";

function BrandCrestSvg() {
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 42 42"
      fill="none"
      aria-hidden="true"
      className="h-10 w-10 shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="40"
        height="40"
        fill="#111111"
        stroke="#B8862D"
        strokeWidth="1.5"
      />
      <text
        x="8"
        y="27"
        fill="#FFFFFF"
        fontSize="17"
        fontWeight="800"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        F
      </text>
      <text
        x="19"
        y="27"
        fill="#D71932"
        fontSize="17"
        fontWeight="800"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        M
      </text>
    </svg>
  );
}

export function InvoicePaper({
  order,
  settings,
  compact = false,
}: {
  order: OrderRecord;
  settings: RestaurantSettings;
  compact?: boolean;
}) {
  const model = buildInvoiceViewModel(order, settings);

  const badgeStyle =
    model.paymentStatusTone === "paid"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : model.paymentStatusTone === "failed"
        ? "border-red-200 bg-red-50 text-red-800"
        : model.paymentStatusTone === "neutral"
          ? "border-neutral-300 bg-neutral-100 text-neutral-700"
          : "border-amber-200 bg-amber-50 text-amber-800";

  return (
    <article
      className={`relative mx-auto overflow-hidden border border-neutral-200 bg-white text-neutral-900 shadow-sm print:border-0 print:shadow-none ${
        compact ? "max-w-[330px] p-4 font-mono text-xs" : "max-w-3xl"
      }`}
    >
      {/* Signature Top Accent Bar */}
      <div className="h-1.5 w-full bg-[#D71932]" />
      <div className="h-[1px] w-full bg-[#B8862D]" />

      {/* Subtle Diagonal Watermark for Test Mode */}
      {model.isTestInvoice && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.06] select-none"
        >
          <p className="-rotate-30 text-center text-4xl font-extrabold tracking-[0.2em] text-[#D71932] uppercase sm:text-5xl">
            TEST INVOICE
          </p>
        </div>
      )}

      <div className={compact ? "space-y-4 pt-3" : "space-y-6 p-6 sm:p-10"}>
        {/* Header Row */}
        <header className="flex flex-col justify-between gap-5 border-b border-neutral-200 pb-6 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2.5">
            <div className="flex items-center gap-3">
              <BrandCrestSvg />
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-2xl">
                  {model.restaurantName.toUpperCase() === "FOOD MAFIA" ? (
                    <>
                      FOOD <span className="text-[#D71932]">MAFIA</span>
                    </>
                  ) : (
                    model.restaurantName
                  )}
                </h1>
                <p className="text-[10px] font-bold tracking-[0.22em] text-[#B8862D] uppercase">
                  {model.subtitle}
                </p>
              </div>
            </div>
            <div className="max-w-sm space-y-0.5 text-xs leading-relaxed text-neutral-600">
              <p className="break-words">{model.address}</p>
              <p>Phone: {model.phone}</p>
            </div>
          </div>

          <div className={compact ? "space-y-1.5" : "space-y-1.5 sm:text-right"}>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="text-lg font-extrabold tracking-wider text-[#111111] uppercase">
                INVOICE
              </span>
              <span
                className={`inline-flex items-center border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${badgeStyle}`}
              >
                {model.paymentStatusLabel}
              </span>
            </div>

            <dl className="space-y-0.5 text-xs">
              <div className="flex gap-2 sm:justify-end">
                <dt className="text-neutral-500">Invoice No:</dt>
                <dd className="font-mono font-bold text-[#111111]">
                  {model.invoiceNumber}
                </dd>
              </div>
              <div className="flex gap-2 sm:justify-end">
                <dt className="text-neutral-500">Order ID:</dt>
                <dd className="font-mono font-semibold text-[#111111]">
                  {model.orderCode}
                </dd>
              </div>
              <div className="flex gap-2 sm:justify-end">
                <dt className="text-neutral-500">Date:</dt>
                <dd className="text-[#111111]">{model.issuedAtFormatted}</dd>
              </div>
              <div className="flex gap-2 sm:justify-end">
                <dt className="text-neutral-500">Order Type:</dt>
                <dd className="font-semibold text-[#111111]">
                  {model.orderTypeLabel}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        {/* Test Mode Callout */}
        {model.isTestInvoice && (
          <div className="border border-[#D71932]/50 bg-red-50/90 px-4 py-2 text-center text-[11px] font-bold tracking-[0.14em] text-[#991B1B] uppercase">
            {model.testBannerText}
          </div>
        )}

        {/* Customer & Payment Details */}
        <section className="grid gap-4 border border-neutral-200 bg-[#FAFAFA] p-4 text-xs sm:grid-cols-2">
          <div className="min-w-0 space-y-1">
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#B8862D] uppercase">
              Bill To
            </p>
            <p className="text-sm font-bold text-[#111111]">
              {model.customerName}
            </p>
            <p className="text-neutral-700">Phone: {model.customerPhone}</p>
            <p className="break-words leading-relaxed text-neutral-600">
              {model.deliveryAddress
                ? model.deliveryZoneName
                  ? `${model.deliveryAddress} (${model.deliveryZoneName})`
                  : model.deliveryAddress
                : model.fulfillmentAddressLabel}
            </p>
            {model.specialInstructions && (
              <p className="pt-1 break-words text-[11px] text-neutral-500">
                Order Note: {model.specialInstructions}
              </p>
            )}
          </div>

          <div className="min-w-0 space-y-1 border-t border-neutral-200 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#B8862D] uppercase">
              Payment Summary
            </p>
            <p className="font-semibold text-[#111111]">
              {model.paymentMethodLabel}
            </p>
            <p
              className={`text-[11px] font-semibold ${
                model.signatureVerified || model.isPaid
                  ? "text-emerald-800"
                  : "text-neutral-600"
              }`}
            >
              {model.signatureVerified
                ? "Verified Payment Signature (HMAC-SHA256)"
                : model.isPaid
                  ? "Payment Confirmed"
                  : "Awaiting Payment Settlement"}
            </p>
            {model.razorpayPaymentId && (
              <p className="break-all font-mono text-[11px] text-neutral-700">
                Payment Ref: {model.razorpayPaymentId}
              </p>
            )}
            {model.razorpayOrderId && (
              <p className="break-all font-mono text-[11px] text-neutral-500">
                Gateway Order: {model.razorpayOrderId}
              </p>
            )}
            {model.paymentReference && !model.razorpayPaymentId && (
              <p className="break-all font-mono text-[11px] text-neutral-700">
                Ref: {model.paymentReference}
              </p>
            )}
          </div>
        </section>

        {/* Line Items Table */}
        <section className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#111111] text-[10px] font-bold tracking-wider text-white uppercase">
                <th className="px-3 py-2.5">Item Description</th>
                <th className="px-2 py-2.5 text-right whitespace-nowrap">Qty</th>
                {!compact && (
                  <th className="px-2 py-2.5 text-right whitespace-nowrap">
                    Unit Price
                  </th>
                )}
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Line Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {model.items.map((item, idx) => (
                <tr key={idx} className="break-inside-avoid align-top">
                  <td className="px-3 py-3 pr-2">
                    <p className="font-semibold text-[#111111] break-words">
                      {item.name}
                      {item.isDemo && (
                        <span className="ml-1.5 text-[10px] font-medium text-neutral-500">
                          [Sample Price]
                        </span>
                      )}
                    </p>
                    {item.optionLabels.length > 0 && (
                      <ul className="mt-0.5 space-y-0.5 pl-2.5 text-[11px] text-neutral-600">
                        {item.optionLabels.map((opt, optIdx) => (
                          <li key={optIdx}>+ {opt}</li>
                        ))}
                      </ul>
                    )}
                    {item.specialInstructions && (
                      <p className="mt-0.5 pl-2.5 text-[11px] text-neutral-500 italic break-words">
                        Note: {item.specialInstructions}
                      </p>
                    )}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums text-[#111111]">
                    {item.quantity}
                  </td>
                  {!compact && (
                    <td className="px-2 py-3 text-right whitespace-nowrap tabular-nums text-neutral-700">
                      {formatInrSymbol(item.unitPriceInr)}
                    </td>
                  )}
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums text-[#111111]">
                    {formatInrSymbol(item.lineTotalInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Financial Summary */}
        <section className="break-inside-avoid flex justify-end border-t border-neutral-200 pt-4">
          <div className={compact ? "w-full space-y-1.5 text-xs" : "w-full max-w-xs space-y-1.5 text-xs"}>
            <div className="flex justify-between text-neutral-700">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {formatInrSymbol(model.subtotalInr)}
              </span>
            </div>
            {model.discountInr > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  Discount{model.couponCode ? ` (${model.couponCode})` : ""}
                </span>
                <span className="tabular-nums">
                  -{formatInrSymbol(model.discountInr)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-neutral-700">
              <span>{model.packagingLabel}</span>
              <span className="tabular-nums">
                {formatInrSymbol(model.packagingChargesInr)}
              </span>
            </div>
            {model.showDeliveryLine && (
              <div className="flex justify-between text-neutral-700">
                <span>Delivery Charges</span>
                <span className="tabular-nums">
                  {formatInrSymbol(model.deliveryFeeInr)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-neutral-700">
              <span>{model.taxLabel}</span>
              <span className="tabular-nums">
                {formatInrSymbol(model.taxInr)}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between border border-[#111111] bg-[#FAFAFA] px-3 py-2.5">
              <span className="text-xs font-extrabold tracking-wider text-[#111111] uppercase">
                Total Payable
              </span>
              <span className="text-base font-extrabold tabular-nums text-[#D71932]">
                {formatInrSymbol(model.totalPayableInr)}
              </span>
            </div>

            <div className="flex justify-between pt-1 font-bold">
              <span className={model.isPaid ? "text-emerald-800" : "text-amber-800"}>
                {model.isPaid ? "Amount Paid" : "Balance Due"}
              </span>
              <span
                className={`tabular-nums ${
                  model.isPaid ? "text-emerald-800" : "text-amber-800"
                }`}
              >
                {formatInrSymbol(
                  model.isPaid ? model.amountPaidInr : model.balanceDueInr
                )}
              </span>
            </div>
          </div>
        </section>

        {/* Thank-You Footer */}
        <footer className="break-inside-avoid border-t border-[#B8862D]/60 pt-4 text-center">
          <p className="text-xs font-bold tracking-wide text-[#D71932]">
            {model.thankYouHeadline}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {model.thankYouSubtext}
          </p>
        </footer>
      </div>
    </article>
  );
}
