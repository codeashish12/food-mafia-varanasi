"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Truck,
} from "lucide-react";
import { OrderRecord } from "@/types/restaurant";
import { RiderIdentity } from "@/lib/auth";
import { formatInr, ORDER_STAGE_LABELS } from "@/lib/utils";
import { useToast } from "@/components/providers/ToastProvider";

export function RiderPanelClient({
  initialRider,
}: {
  initialRider: RiderIdentity | null;
}) {
  const [rider, setRider] = useState<RiderIdentity | null>(initialRider);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [requireOtp, setRequireOtp] = useState(true);
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [cashChecked, setCashChecked] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const { pushToast } = useToast();

  const fetchOrders = useCallback(async () => {
    const res = await fetch("/api/rider/orders", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders ?? []);
      setRequireOtp(Boolean(data.requireDeliveryOtp));
    }
  }, []);

  useEffect(() => {
    if (!rider) return;
    fetchOrders();
    const poll = setInterval(fetchOrders, 8000);
    const onFocus = () => fetchOrders();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", onFocus);
    };
  }, [rider, fetchOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/rider/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      setRider(data.rider);
      pushToast({ type: "success", title: `Signed in as ${data.rider.name}` });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Rider Login Failed",
        description: err instanceof Error ? err.message : "Invalid PIN",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/rider/auth", { method: "DELETE" });
    setRider(null);
    setOrders([]);
  };

  const handleUpdate = async (
    order: OrderRecord,
    action: "pickup" | "deliver"
  ) => {
    const res = await fetch("/api/rider/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: order.id,
        orderCode: order.orderCode,
        action,
        otp: otpInputs[order.id] ?? "",
        paymentCollectedCash: Boolean(cashChecked[order.id]),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({
        type: "error",
        title: "Update Rejected",
        description: data.error || "Unable to update delivery.",
      });
      return;
    }
    pushToast({
      type: "success",
      title:
        action === "pickup" ? "Picked Up — Out For Delivery" : "Delivered!",
    });
    await fetchOrders();
  };

  if (!rider) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-obsidian px-4 text-cream">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md space-y-4 border border-white/15 bg-charcoal p-7"
        >
          <div className="flex items-center gap-3">
            <Truck className="h-7 w-7 text-flame" />
            <div>
              <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
                Food Mafia Delivery
              </p>
              <h1 className="font-display text-3xl font-extrabold uppercase">
                Rider Panel Login
              </h1>
            </div>
          </div>

          <p className="text-xs text-cream/65">
            Use the mobile number and 4+ digit access PIN created by restaurant
            management in Admin → Riders.
          </p>

          <div>
            <label className="mb-1 block text-xs text-cream/75">
              Registered Mobile *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit phone"
              className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-cream/75">
              Rider Access PIN *
            </label>
            <input
              type="password"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-mafia-red py-3.5 text-xs font-bold tracking-[0.18em] uppercase hover:bg-flame"
          >
            {submitting ? "Signing In..." : "Access Assigned Deliveries"}
          </button>

          <Link
            href="/"
            className="block text-center text-xs text-cream/55 hover:text-gold"
          >
            ← Back to Website
          </Link>
        </form>
      </main>
    );
  }

  const active = orders.filter(
    (o) => o.status !== "delivered" && o.status !== "cancelled"
  );
  const completed = orders.filter((o) => o.status === "delivered");

  return (
    <div className="min-h-screen bg-obsidian text-cream">
      <header className="border-b border-white/10 bg-charcoal px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
              Rider Panel • {rider.phone}
            </p>
            <h1 className="font-display text-2xl font-extrabold uppercase">
              {rider.name}
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={fetchOrders}
              className="border border-white/15 bg-obsidian p-2.5 hover:border-flame"
              aria-label="Refresh deliveries"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 border border-mafia-red/40 bg-mafia-red/15 px-3.5 py-2 text-xs font-bold uppercase"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-8">
        <section className="space-y-4">
          <h2 className="font-display text-3xl font-bold uppercase">
            Active Assigned Deliveries ({active.length})
          </h2>

          {active.length === 0 ? (
            <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
              No active deliveries assigned to you right now.
            </div>
          ) : (
            active.map((order) => (
              <div
                key={order.id}
                className="space-y-4 border border-white/15 bg-charcoal p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-base font-bold text-gold">
                      {order.orderCode}
                    </span>
                    <span className="ml-2 border border-white/15 bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase">
                      {ORDER_STAGE_LABELS[order.status]}
                    </span>
                    {order.isTestOrder && (
                      <span className="ml-2 border border-gold/50 bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold uppercase">
                        TEST MODE
                      </span>
                    )}
                    <p className="mt-1 text-sm font-semibold">
                      {order.customerName}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl font-bold text-gold">
                      {formatInr(order.totalInr)}
                    </p>
                    <p className="text-[11px] text-cream/65 uppercase">
                      {order.paymentStatus.replace("_", " ")}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 border-y border-white/10 py-3 text-xs text-cream/80">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-flame" />
                    <span>{order.deliveryAddress}</span>
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <a
                      href={`tel:${order.customerPhone}`}
                      className="inline-flex items-center gap-1.5 border border-white/20 bg-obsidian px-3 py-1.5 font-bold uppercase hover:border-flame"
                    >
                      <Phone className="h-3.5 w-3.5 text-flame" /> Call{" "}
                      {order.customerPhone}
                    </a>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        order.deliveryAddress + " Varanasi"
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 border border-gold/40 bg-obsidian px-3 py-1.5 font-bold text-gold uppercase"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Navigate
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3">
                  {order.status === "packed_ready" ? (
                    <button
                      type="button"
                      onClick={() => handleUpdate(order, "pickup")}
                      className="bg-flame px-5 py-3 text-xs font-bold tracking-wider text-obsidian uppercase hover:bg-gold"
                    >
                      Confirm Pickup (Out for Delivery)
                    </button>
                  ) : order.status !== "out_for_delivery" ? (
                    <span className="border border-gold/35 bg-obsidian px-4 py-2.5 text-[11px] font-bold text-gold uppercase">
                      Waiting for Kitchen to Pack ({ORDER_STAGE_LABELS[order.status]})
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      {requireOtp && order.deliveryOtp && (
                        <input
                          type="text"
                          maxLength={6}
                          value={otpInputs[order.id] ?? ""}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [order.id]: e.target.value,
                            }))
                          }
                          placeholder="Customer 4-digit OTP"
                          className="w-full border border-white/20 bg-obsidian px-3 py-2.5 text-xs text-cream focus:border-flame focus:outline-none sm:w-44"
                        />
                      )}
                      {order.paymentMethod === "cod" &&
                        order.paymentStatus !== "paid" && (
                          <label className="flex items-center gap-2 text-xs text-gold">
                            <input
                              type="checkbox"
                              checked={Boolean(cashChecked[order.id])}
                              onChange={(e) =>
                                setCashChecked((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.checked,
                                }))
                              }
                            />
                            <span>Cash Collected ({formatInr(order.totalInr)})</span>
                          </label>
                        )}
                      <button
                        type="button"
                        onClick={() => handleUpdate(order, "deliver")}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Confirm Delivered
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase text-cream/75">
            Completed Delivery History ({completed.length})
          </h2>
          {completed.map((order) => (
            <div
              key={order.id}
              className="flex items-center justify-between border border-white/10 bg-charcoal/50 p-4 text-xs"
            >
              <div>
                <span className="font-mono font-bold text-gold">
                  {order.orderCode}
                </span>{" "}
                — {order.customerName}
              </div>
              <span className="text-emerald-400">
                Delivered • {formatInr(order.totalInr)}
              </span>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
