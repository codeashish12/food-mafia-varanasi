"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CreditCard, Printer } from "lucide-react";
import { CateringEnquiry, RestaurantSettings } from "@/types/restaurant";
import { formatInr } from "@/lib/utils";
import { openRazorpayCheckout } from "@/lib/payments/razorpay-client";
import { useToast } from "@/components/providers/ToastProvider";

export function CateringQuotationClient({
  enquiry: initialEnquiry,
  settings,
}: {
  enquiry: CateringEnquiry;
  settings: RestaurantSettings;
}) {
  const [enquiry, setEnquiry] = useState<CateringEnquiry>(initialEnquiry);
  const [paying, setPaying] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const { pushToast } = useToast();

  const balanceInr = Math.max(0, enquiry.quotationTotalInr - enquiry.advancePaidInr);
  const isTestQuotation = Boolean(
    enquiry.isTestCateringPayment || enquiry.advancePaymentMode === "test"
  );
  const canPayTestAdvance =
    enquiry.advanceRequiredInr > 0 &&
    enquiry.advancePaymentStatus !== "paid" &&
    enquiry.advancePaymentStatus !== "recorded_offline";

  const handlePayAdvance = async () => {
    setPaying(true);
    setPaymentMessage("");
    try {
      const res = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "catering_advance",
          enquiryCode: enquiry.enquiryCode,
          customerPhone: enquiry.customerPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || "Unable to initialize catering advance checkout."
        );
      }

      let terminalHandled = false;
      const opened = await openRazorpayCheckout(
        {
          key: data.keyId,
          amount: data.amountPaise,
          currency: data.currency,
          name: `${settings.restaurantName} Catering (TEST MODE)`,
          description: `Booking Advance for ${enquiry.enquiryCode}`,
          order_id: data.razorpayOrderId,
          prefill: {
            name: enquiry.customerName,
            email: enquiry.customerEmail,
            contact: enquiry.customerPhone,
          },
          notes: {
            mode: "test",
            enquiryCode: enquiry.enquiryCode,
          },
          theme: { color: "#C9A66B" },
          modal: {
            ondismiss: async () => {
              if (terminalHandled) return;
              terminalHandled = true;
              await fetch("/api/payments/razorpay/status", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  purpose: "catering_advance",
                  referenceCode: enquiry.enquiryCode,
                  outcome: "cancelled",
                  customerPhone: enquiry.customerPhone,
                }),
              }).catch(() => {});
              setPaymentMessage("Advance test payment was cancelled.");
              setPaying(false);
            },
          },
          handler: async (rzpResponse) => {
            terminalHandled = true;
            try {
              const vRes = await fetch("/api/payments/razorpay/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  purpose: "catering_advance",
                  referenceCode: enquiry.enquiryCode,
                  razorpay_order_id: rzpResponse.razorpay_order_id,
                  razorpay_payment_id: rzpResponse.razorpay_payment_id,
                  razorpay_signature: rzpResponse.razorpay_signature,
                }),
              });
              const vData = await vRes.json();
              if (!vRes.ok || !vData.verified) {
                throw new Error(vData.error || "Advance verification failed.");
              }
              setEnquiry(vData.enquiry);
              pushToast({
                type: "success",
                title: "Test Advance Recorded",
                description: `Payment ${rzpResponse.razorpay_payment_id} verified in TEST MODE.`,
              });
            } catch (err) {
              setPaymentMessage(
                err instanceof Error ? err.message : "Verification error."
              );
            } finally {
              setPaying(false);
            }
          },
        },
        async (failedRes) => {
          if (terminalHandled) return;
          terminalHandled = true;
          const desc =
            failedRes?.error?.description || "Test advance payment failed.";
          await fetch("/api/payments/razorpay/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              purpose: "catering_advance",
              referenceCode: enquiry.enquiryCode,
              outcome: "failed",
              customerPhone: enquiry.customerPhone,
              razorpayPaymentId: failedRes?.error?.metadata?.payment_id,
              reason: desc,
            }),
          }).catch(() => {});
          setPaymentMessage(desc);
          setPaying(false);
        }
      );

      if (!opened) {
        throw new Error("Unable to load Razorpay Checkout script.");
      }
    } catch (err) {
      setPaymentMessage(
        err instanceof Error ? err.message : "Unable to start test checkout."
      );
      setPaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-obsidian px-4 py-8 text-cream print:bg-white print:p-0 print:text-black">
      <div className="no-print mx-auto mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 border border-white/15 bg-charcoal p-4">
        <Link
          href="/catering"
          className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-cream/75 uppercase hover:text-gold"
        >
          <ArrowLeft className="h-4 w-4" /> Catering Desk
        </Link>

        <div className="flex flex-wrap gap-2.5">
          {canPayTestAdvance && (
            <button
              type="button"
              disabled={paying}
              onClick={handlePayAdvance}
              className="inline-flex items-center gap-2 border border-gold bg-mafia-red px-4 py-2 text-xs font-extrabold tracking-wider text-cream uppercase hover:bg-flame disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" />
              {paying
                ? "Opening Test Checkout..."
                : `Pay Advance (TEST MODE) • ${formatInr(
                    enquiry.advanceRequiredInr
                  )}`}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-gold px-4 py-2 text-xs font-extrabold tracking-wider text-obsidian uppercase hover:bg-cream"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF Quotation
          </button>
        </div>
      </div>

      {paymentMessage && (
        <div className="no-print mx-auto mb-4 max-w-3xl border border-mafia-red/50 bg-mafia-red/15 px-4 py-3 text-xs text-cream">
          {paymentMessage}
        </div>
      )}

      <div className="relative mx-auto max-w-3xl overflow-hidden bg-white p-8 text-neutral-900 shadow-2xl sm:p-12 print:shadow-none">
        {isTestQuotation && (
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

        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-neutral-300 pb-6">
          <div>
            <p className="text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
              {settings.parentBrand}
            </p>
            <h1 className="mt-1 font-display text-4xl font-extrabold tracking-wide text-neutral-900 uppercase">
              {settings.restaurantName}
            </h1>
            <p className="mt-1 max-w-sm text-xs text-neutral-600">
              {settings.address}
            </p>
            <p className="mt-0.5 text-xs text-neutral-600">
              Phone: {settings.phone} • Plus Code: {settings.mapsPlusCode}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs font-bold tracking-[0.2em] text-red-700 uppercase">
              Catering Quotation
            </p>
            <p className="mt-1 font-mono text-lg font-bold">
              {enquiry.quotationNumber ?? enquiry.enquiryCode}
            </p>
            <p className="text-xs text-neutral-600">
              Enquiry ID: {enquiry.enquiryCode}
            </p>
            <p className="text-xs text-neutral-600">
              Status: {enquiry.status.replace(/_/g, " ").toUpperCase()}
            </p>
          </div>
        </div>

        <div className="my-6 grid gap-6 border-b border-neutral-200 pb-6 text-xs sm:grid-cols-2">
          <div>
            <p className="font-bold tracking-wider text-neutral-500 uppercase">
              Prepared For
            </p>
            <p className="mt-1 text-sm font-bold">{enquiry.customerName}</p>
            <p className="text-neutral-700">{enquiry.customerPhone}</p>
            {enquiry.customerEmail && (
              <p className="text-neutral-600">{enquiry.customerEmail}</p>
            )}
          </div>
          <div>
            <p className="font-bold tracking-wider text-neutral-500 uppercase">
              Event Details
            </p>
            <p className="mt-1 font-semibold">
              {enquiry.eventType} • {enquiry.guestCount} Guests
            </p>
            <p className="text-neutral-700">
              Date: {enquiry.eventDate} • Venue: {enquiry.eventLocation}
            </p>
            <p className="text-neutral-600">
              Cuisine: {enquiry.preferredCuisine} ({enquiry.foodPreferences || "Custom"})
            </p>
          </div>
        </div>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-neutral-300 text-neutral-500 uppercase">
              <th className="py-2.5">Description</th>
              <th className="py-2.5 text-center">Qty / Plates</th>
              <th className="py-2.5 text-right">Unit Rate</th>
              <th className="py-2.5 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {enquiry.quotationItems.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-6 text-center text-neutral-500 italic"
                >
                  Itemized catering package pricing is currently under preparation.
                </td>
              </tr>
            ) : (
              enquiry.quotationItems.map((line, idx) => (
                <tr key={idx}>
                  <td className="py-3 font-medium text-neutral-900">
                    {line.label}
                  </td>
                  <td className="py-3 text-center">{line.quantity}</td>
                  <td className="py-3 text-right">
                    {formatInr(line.unitPriceInr)}
                  </td>
                  <td className="py-3 text-right font-semibold">
                    {formatInr(line.quantity * line.unitPriceInr)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className="mt-6 flex flex-col items-end space-y-1.5 border-t border-neutral-300 pt-4 text-xs">
          <div className="flex w-full max-w-xs justify-between text-base font-bold text-neutral-900">
            <span>Estimated Quotation Total</span>
            <span>{formatInr(enquiry.quotationTotalInr)}</span>
          </div>
          {enquiry.advanceRequiredInr > 0 && (
            <div className="flex w-full max-w-xs justify-between text-neutral-600">
              <span>Booking Advance Required</span>
              <span>{formatInr(enquiry.advanceRequiredInr)}</span>
            </div>
          )}
          <div className="flex w-full max-w-xs justify-between text-neutral-600">
            <span>
              Advance Status ({enquiry.advancePaymentStatus.toUpperCase()}
              {isTestQuotation ? " • TEST MODE" : ""})
            </span>
            <span>{formatInr(enquiry.advancePaidInr)}</span>
          </div>
          {enquiry.advanceRazorpayPaymentId && (
            <div className="flex w-full max-w-xs justify-between font-mono text-[11px] text-neutral-500">
              <span>RZP Payment ID</span>
              <span>{enquiry.advanceRazorpayPaymentId}</span>
            </div>
          )}
          <div className="flex w-full max-w-xs justify-between border-t border-neutral-300 pt-2 font-bold">
            <span>Balance Due</span>
            <span>{formatInr(balanceInr)}</span>
          </div>
        </div>

        <div className="mt-10 border-t border-neutral-200 pt-4 text-[11px] text-neutral-500">
          <p className="font-semibold text-neutral-700">
            Terms: Event dates are locked only after written customer approval and
            confirmed booking advance. Menu adjustments may be revised up to 48
            hours before event date.
          </p>
          <p className="mt-1">
            Generated by {settings.restaurantName} ({settings.parentBrand}) • Sigra, Varanasi
          </p>
        </div>
      </div>
    </div>
  );
}
