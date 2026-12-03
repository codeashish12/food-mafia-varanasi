"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { OrderRecord, RestaurantSettings } from "@/types/restaurant";
import { InvoicePaper } from "@/components/invoice/InvoicePaper";

type LayoutMode = "a4" | "thermal" | "kot";

export function InvoiceViewClient({
  order,
  settings,
  phoneQuery = "",
}: {
  order: OrderRecord;
  settings: RestaurantSettings;
  phoneQuery?: string;
}) {
  const [mode, setMode] = useState<LayoutMode>("a4");

  const pdfHref = phoneQuery.trim()
    ? `/api/orders/invoice?code=${encodeURIComponent(
        order.orderCode
      )}&phone=${encodeURIComponent(phoneQuery.trim())}`
    : `/api/orders/invoice?code=${encodeURIComponent(order.orderCode)}`;

  const trackHref = phoneQuery.trim()
    ? `/track/${order.orderCode}?phone=${encodeURIComponent(phoneQuery.trim())}`
    : `/track/${order.orderCode}`;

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
          href={trackHref}
          className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-cream/75 uppercase hover:text-gold"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Order
        </Link>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "a4", label: "Standard / A4 Invoice" },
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

          <a
            href={pdfHref}
            download
            className="inline-flex items-center gap-2 border border-white/20 bg-obsidian px-3.5 py-2 text-xs font-bold tracking-wider text-cream uppercase hover:border-gold hover:text-gold"
          >
            <Download className="h-4 w-4" /> Download PDF
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-gold px-4 py-2 text-xs font-extrabold tracking-wider text-obsidian uppercase hover:bg-cream"
          >
            <Printer className="h-4 w-4" /> Print A4
          </button>
        </div>
      </div>

      {mode === "kot" ? (
        <div className="relative mx-auto max-w-[330px] overflow-hidden border border-neutral-200 bg-white p-4 font-mono text-xs text-neutral-900 shadow-sm print:border-0 print:shadow-none">
          {isTestInvoice && (
            <div className="mb-3 border border-dashed border-[#D71932] bg-red-50 px-2 py-1.5 text-center text-[10px] font-bold text-[#991B1B] uppercase">
              TEST TICKET — DO NOT COOK REAL
            </div>
          )}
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
              <p className="font-bold">ORDER NOTE: {order.specialInstructions}</p>
            )}
          </div>
        </div>
      ) : (
        <InvoicePaper
          order={order}
          settings={settings}
          compact={mode === "thermal"}
        />
      )}
    </div>
  );
}
