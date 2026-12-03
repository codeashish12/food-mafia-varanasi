"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Package,
  Phone,
  RefreshCw,
  Search,
  Truck,
  Utensils,
} from "lucide-react";
import { OrderRecord, OrderStatus, OrderType } from "@/types/restaurant";
import { formatInr } from "@/lib/utils";
import { getStageLabelForOrder } from "@/lib/order-workflow";

function getStagesForOrderType(
  orderType?: OrderType
): { status: OrderStatus; label: string; icon: React.ElementType }[] {
  if (orderType === "takeaway") {
    return [
      { status: "placed", label: "Order Placed", icon: Clock },
      { status: "accepted", label: "Order Accepted", icon: CheckCircle2 },
      { status: "preparing", label: "Preparing Your Food", icon: Utensils },
      { status: "packed_ready", label: "Ready for Pickup", icon: Package },
      { status: "delivered", label: "Picked Up", icon: CheckCircle2 },
    ];
  }
  if (orderType === "dine_in") {
    return [
      { status: "placed", label: "Order Placed", icon: Clock },
      { status: "accepted", label: "Order Accepted", icon: CheckCircle2 },
      { status: "preparing", label: "Preparing Your Food", icon: Utensils },
      { status: "packed_ready", label: "Ready to Serve", icon: Package },
      { status: "delivered", label: "Served", icon: CheckCircle2 },
    ];
  }
  return [
    { status: "placed", label: "Order Placed", icon: Clock },
    { status: "accepted", label: "Order Accepted", icon: CheckCircle2 },
    { status: "preparing", label: "Preparing Your Food", icon: Utensils },
    { status: "packed_ready", label: "Packed & Ready", icon: Package },
    { status: "out_for_delivery", label: "Out for Delivery", icon: Truck },
    { status: "delivered", label: "Delivered", icon: CheckCircle2 },
  ];
}

export function OrderTrackerClient({
  initialOrder,
  initialCode = "",
  initialPiiRestricted = false,
}: {
  initialOrder: OrderRecord | null;
  initialCode?: string;
  initialPiiRestricted?: boolean;
}) {
  const [query, setQuery] = useState(initialCode);
  const [phoneQuery, setPhoneQuery] = useState("");
  const [order, setOrder] = useState<OrderRecord | null>(initialOrder);
  const [piiRestricted, setPiiRestricted] = useState(initialPiiRestricted);
  const [historyOrders, setHistoryOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchByCode = useCallback(async (code: string, phone?: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const qs = new URLSearchParams({ code: code.trim() });
      if (phone?.trim()) qs.set("phone", phone.trim());
      const res = await fetch(`/api/orders/track?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order not found");
      setOrder(data.order);
      setPiiRestricted(Boolean(data.piiRestricted));
    } catch (err) {
      if (!phone?.trim()) setOrder(null);
      setErrorMsg(err instanceof Error ? err.message : "Order not found");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchByPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneQuery.trim()) return;
    if (query.trim()) {
      await fetchByCode(query, phoneQuery);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(
        `/api/orders/track?phone=${encodeURIComponent(phoneQuery.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to look up order history.");
      }
      setHistoryOrders(data.orders ?? []);
      if ((data.orders ?? []).length === 0) {
        setErrorMsg("No orders found for that phone number.");
      }
    } catch (err) {
      setHistoryOrders([]);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to look up order history."
      );
    } finally {
      setLoading(false);
    }
  };

  const activeOrderCode = order?.orderCode;
  const activeOrderStatus = order?.status;

  // Live backend polling every 5s + focus refresh while tracking an active order
  useEffect(() => {
    if (
      !activeOrderCode ||
      activeOrderStatus === "delivered" ||
      activeOrderStatus === "cancelled"
    ) {
      return;
    }
    const pollNow = () => {
      const qs = new URLSearchParams({ code: activeOrderCode });
      if (phoneQuery.trim()) qs.set("phone", phoneQuery.trim());
      fetch(`/api/orders/track?${qs.toString()}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.order) {
            setOrder(data.order);
            setPiiRestricted(Boolean(data.piiRestricted));
          }
        })
        .catch(() => {});
    };
    const interval = setInterval(pollNow, 5000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") pollNow();
    };
    window.addEventListener("focus", pollNow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", pollNow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeOrderCode, activeOrderStatus, phoneQuery]);

  const stages = getStagesForOrderType(order?.orderType);
  const activeStageIndex = order
    ? stages.findIndex((s) => s.status === order.status)
    : -1;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-28 text-cream sm:px-6">
      <p className="font-editorial text-sm italic text-gold">
        Real-Time Backend Order Status
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold uppercase sm:text-6xl">
        TRACK YOUR <span className="text-mafia-red">ORDER</span>
      </h1>
      <p className="mt-2 max-w-xl text-sm text-cream/70">
        Enter your Food Mafia Order ID (e.g., FM-...) or search by your 10-digit
        mobile number to inspect live kitchen, delivery, and payment status.
      </p>

      {/* Lookup Forms */}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchByCode(query);
          }}
          className="flex flex-col gap-2 border border-white/15 bg-charcoal p-4 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Order ID (e.g. FM-...)"
              className="w-full border border-white/15 bg-obsidian py-2.5 pl-9 pr-3 text-sm text-cream uppercase focus:border-flame focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-mafia-red px-5 py-2.5 text-xs font-bold tracking-wider uppercase hover:bg-flame disabled:opacity-50"
          >
            Track
          </button>
        </form>

        <form
          onSubmit={fetchByPhone}
          className="flex flex-col gap-2 border border-white/15 bg-charcoal p-4 sm:flex-row"
        >
          <div className="relative flex-1">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40" />
            <input
              type="tel"
              value={phoneQuery}
              onChange={(e) => setPhoneQuery(e.target.value)}
              placeholder="Or lookup by 10-digit mobile"
              className="w-full border border-white/15 bg-obsidian py-2.5 pl-9 pr-3 text-sm text-cream focus:border-flame focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="border border-gold/40 bg-obsidian px-5 py-2.5 text-xs font-bold tracking-wider text-gold uppercase hover:bg-gold hover:text-obsidian disabled:opacity-50"
          >
            History
          </button>
        </form>
      </div>

      {errorMsg && (
        <div className="mt-6 border border-mafia-red/40 bg-mafia-red/15 p-4 text-sm text-cream">
          {errorMsg}
        </div>
      )}

      {/* History Results */}
      {historyOrders.length > 0 && (
        <div className="mt-6 border border-white/10 bg-charcoal p-5">
          <p className="text-xs font-bold tracking-wider text-gold uppercase">
            Recent Orders For {phoneQuery}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {historyOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setOrder(o);
                  setQuery(o.orderCode);
                }}
                className="flex items-center justify-between border border-white/10 bg-obsidian p-3.5 text-left hover:border-flame"
              >
                <div>
                  <p className="font-mono text-sm font-bold text-gold">
                    {o.orderCode}
                  </p>
                  <p className="text-xs text-cream/65">
                    {getStageLabelForOrder(o.status, o.orderType)} • {formatInr(o.totalInr)}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-flame uppercase">
                  Inspect →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Tracked Order */}
      {order && (
        <div className="mt-8 space-y-6 border border-white/15 bg-charcoal p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-lg font-bold text-gold">
                  {order.orderCode}
                </span>
                <span className="border border-white/15 bg-obsidian px-2.5 py-0.5 text-[10px] font-bold uppercase">
                  {order.orderType.replace("_", " ")}
                </span>
                <span
                  className={`px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    order.paymentStatus === "paid"
                      ? "bg-emerald-900/60 text-emerald-300"
                      : "bg-gold/15 text-gold"
                  }`}
                >
                  Payment: {order.paymentStatus.replace("_", " ")}
                </span>
                {order.isTestOrder && (
                  <span className="bg-flame/20 px-2.5 py-0.5 text-[10px] font-bold text-flame uppercase">
                    {order.paymentMethod === "razorpay_test"
                      ? "Razorpay Test Mode"
                      : "Dev Test Order"}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-cream/65">
                Placed on {new Date(order.createdAt).toLocaleString("en-IN")}
                {order.estimatedDeliveryMinutes
                  ? ` • Est. Delivery: ~${order.estimatedDeliveryMinutes} mins`
                  : ""}
              </p>
              {order.razorpayPaymentId && (
                <p className="mt-1 font-mono text-[11px] text-emerald-300">
                  Test Payment ID: {order.razorpayPaymentId}
                </p>
              )}
              {order.paymentFailureReason &&
                order.paymentStatus !== "paid" && (
                  <p className="mt-1 text-xs text-flame">
                    Payment Note: {order.paymentFailureReason}
                  </p>
                )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => fetchByCode(order.orderCode, phoneQuery)}
                className="inline-flex items-center gap-1.5 border border-white/20 bg-obsidian px-3.5 py-2 text-xs font-bold uppercase hover:border-flame"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
              <a
                href={
                  phoneQuery.trim()
                    ? `/api/orders/invoice?code=${encodeURIComponent(
                        order.orderCode
                      )}&phone=${encodeURIComponent(phoneQuery.trim())}`
                    : `/api/orders/invoice?code=${encodeURIComponent(
                        order.orderCode
                      )}`
                }
                download
                className="inline-flex items-center gap-1.5 border border-gold/40 bg-obsidian px-3.5 py-2 text-xs font-bold text-gold uppercase hover:bg-gold hover:text-obsidian"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </a>
              <Link
                href={
                  phoneQuery.trim()
                    ? `/invoice/${order.orderCode}?phone=${encodeURIComponent(
                        phoneQuery.trim()
                      )}`
                    : `/invoice/${order.orderCode}`
                }
                className="inline-flex items-center gap-1.5 bg-mafia-red px-4 py-2 text-xs font-bold uppercase hover:bg-flame"
              >
                <FileText className="h-3.5 w-3.5" /> Invoice / Print
              </Link>
            </div>
          </div>

          {piiRestricted && (
            <div className="border border-gold/30 bg-obsidian p-4 text-xs text-cream/80">
              Customer contact details, delivery address, and OTP are hidden for
              privacy. Enter your <strong>Order ID + 10-digit Mobile</strong>{" "}
              above and click <strong>Verify / History</strong> to unlock full
              details &amp; PDF invoice.
            </div>
          )}

          {/* 6-Stage Animated Timeline */}
          {order.status === "cancelled" ? (
            <div className="border border-mafia-red/40 bg-mafia-red/15 p-5 text-sm">
              This order was cancelled. Call +91 6387318802 if you need
              assistance.
            </div>
          ) : (
            <div className="relative py-4">
              <div
                className={`grid gap-4 ${
                  stages.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-6"
                }`}
              >
                {stages.map((stage, idx) => {
                  const Icon = stage.icon;
                  const reached = idx <= activeStageIndex;
                  const current = idx === activeStageIndex;
                  return (
                    <motion.div
                      key={stage.status}
                      initial={{ opacity: 0.5 }}
                      animate={{ opacity: reached ? 1 : 0.45 }}
                      className={`relative flex flex-col items-start border p-3.5 sm:items-center sm:text-center ${
                        current
                          ? "border-flame bg-flame/15"
                          : reached
                          ? "border-gold/40 bg-obsidian"
                          : "border-white/10 bg-obsidian/50"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center border ${
                          current
                            ? "border-flame bg-flame text-obsidian"
                            : reached
                            ? "border-gold bg-gold/20 text-gold"
                            : "border-white/15 text-cream/40"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="mt-2.5 text-xs font-bold tracking-wider uppercase">
                        {stage.label}
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Rider & OTP Info */}
          {(order.assignedRiderName || order.deliveryOtp) && (
            <div className="grid gap-4 border border-white/10 bg-obsidian p-4 sm:grid-cols-2 text-xs">
              {order.assignedRiderName && (
                <div>
                  <p className="font-bold tracking-wider text-gold uppercase">
                    Assigned Delivery Rider
                  </p>
                  <p className="mt-1 text-sm font-semibold text-cream">
                    {order.assignedRiderName}
                  </p>
                  {order.assignedRiderPhone && (
                    <a
                      href={`tel:${order.assignedRiderPhone}`}
                      className="mt-0.5 inline-block text-flame hover:underline"
                    >
                      Call Rider: {order.assignedRiderPhone}
                    </a>
                  )}
                </div>
              )}
              {order.deliveryOtp && (
                <div>
                  <p className="font-bold tracking-wider text-gold uppercase">
                    Delivery Verification OTP
                  </p>
                  <p className="mt-1 font-mono text-2xl font-extrabold text-cream">
                    {order.deliveryOtp}
                  </p>
                  <p className="text-cream/55">
                    Share this code with your rider upon delivery handoff.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Ordered Items & Totals */}
          <div className="grid gap-6 md:grid-cols-12">
            <div className="space-y-2 md:col-span-7">
              <p className="text-xs font-bold tracking-wider text-cream/60 uppercase">
                Items Ordered
              </p>
              <div className="divide-y divide-white/10 border border-white/10 bg-obsidian px-4">
                {order.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {item.name} × {item.quantity}
                      </p>
                      <p className="text-[11px] text-cream/55">
                        {formatInr(item.unitPriceInr)} each
                      </p>
                      {item.selectedOptions.length > 0 && (
                        <p className="text-xs text-cream/65">
                          + {item.selectedOptions.map((o) => o.label).join(", ")}
                        </p>
                      )}
                      {item.specialInstructions && (
                        <p className="text-[11px] italic text-cream/50">
                          Note: {item.specialInstructions}
                        </p>
                      )}
                    </div>
                    <span className="font-semibold text-gold">
                      {formatInr(item.unitPriceInr * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 border border-white/10 bg-obsidian p-4 text-sm md:col-span-5">
              <p className="text-xs font-bold tracking-wider text-cream/60 uppercase">
                Billing Summary
              </p>
              <div className="flex justify-between pt-2 text-cream/80">
                <span>Subtotal</span>
                <span>{formatInr(order.subtotalInr)}</span>
              </div>
              {order.discountInr > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>
                    Discount{order.couponCode ? ` (${order.couponCode})` : ""}
                  </span>
                  <span>-{formatInr(order.discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-cream/75">
                <span>Packaging Charges</span>
                <span>{formatInr(0)}</span>
              </div>
              {(order.orderType === "delivery" || order.deliveryFeeInr > 0) && (
                <div className="flex justify-between text-cream/75">
                  <span>Delivery Charges</span>
                  <span>{formatInr(order.deliveryFeeInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-cream/75">
                <span>Taxes</span>
                <span>{formatInr(order.taxInr)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold">
                <span>Total Payable</span>
                <span className="text-gold">{formatInr(order.totalInr)}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span
                  className={
                    order.paymentStatus === "paid"
                      ? "text-emerald-300"
                      : "text-gold"
                  }
                >
                  {order.paymentStatus === "paid" ? "Amount Paid" : "Balance Due"}
                </span>
                <span
                  className={
                    order.paymentStatus === "paid"
                      ? "text-emerald-300"
                      : "text-gold"
                  }
                >
                  {formatInr(order.totalInr)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
