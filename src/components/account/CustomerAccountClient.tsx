"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Copy,
  FileText,
  LogOut,
  PackageSearch,
  RefreshCw,
  User,
} from "lucide-react";
import {
  CustomerAccount,
  MenuItem,
  OrderRecord,
} from "@/types/restaurant";
import { formatInr, ORDER_STAGE_LABELS } from "@/lib/utils";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";

export function CustomerAccountClient({
  menuItems,
}: {
  menuItems: MenuItem[];
}) {
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerAccount | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [birthday, setBirthday] = useState("");
  const [verifyOrderCode, setVerifyOrderCode] = useState("");
  const [requireVerification, setRequireVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { addToCart, openDrawer } = useCart();
  const { pushToast } = useToast();

  const loadAccount = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/account");
      const data = await res.json();
      setLoyaltyEnabled(Boolean(data.loyaltyEnabled));
      if (data.authenticated && data.customer) {
        setCustomer(data.customer);
        setOrders(data.orders ?? []);
      } else {
        setCustomer(null);
        setOrders([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email,
          birthday,
          verifyOrderCode: verifyOrderCode || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requireVerification) setRequireVerification(true);
        throw new Error(data.error || "Sign-in failed");
      }
      setRequireVerification(false);
      setCustomer(data.customer);
      setOrders(data.orders ?? []);
      setLoyaltyEnabled(Boolean(data.loyaltyEnabled));
      pushToast({
        type: "success",
        title: `Welcome, ${data.customer.name}`,
        description: "Your Food Mafia account & order history are loaded.",
      });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Account Error",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/account", { method: "DELETE" });
    setCustomer(null);
    setOrders([]);
  };

  const handleReorder = (order: OrderRecord) => {
    let addedCount = 0;
    const itemMap = new Map(menuItems.map((m) => [m.id, m]));
    for (const orderItem of order.items) {
      const liveItem = itemMap.get(orderItem.menuItemId);
      if (liveItem && liveItem.isAvailable) {
        addToCart(
          liveItem,
          orderItem.quantity,
          orderItem.selectedOptions,
          orderItem.specialInstructions
        );
        addedCount++;
      }
    }
    if (addedCount > 0) {
      pushToast({
        type: "success",
        title: "Items Added To Cart",
        description: `Loaded ${addedCount} item(s) from ${order.orderCode}.`,
      });
      openDrawer();
    } else {
      pushToast({
        type: "info",
        title: "Items Unavailable",
        description: "Items from that order are currently unavailable.",
      });
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-28 text-cream sm:px-6">
      <p className="font-editorial text-sm italic text-gold">
        Mafia Club &amp; Order History
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold uppercase sm:text-6xl">
        YOUR <span className="text-mafia-red">MAFIA ACCOUNT</span>
      </h1>

      {loading ? (
        <div className="mt-8 h-48 animate-pulse bg-charcoal" />
      ) : !customer ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleLogin}
            className="space-y-4 border border-white/15 bg-charcoal p-6 sm:p-8 lg:col-span-7"
          >
            <h2 className="font-display text-3xl font-bold uppercase">
              Access Order History &amp; Club Card
            </h2>
            <p className="text-xs leading-relaxed text-cream/65">
              Sign in with your name and 10-digit mobile number to view past
              orders, reorder in one click, and track Mafia Club status.
            </p>
            <div>
              <label className="mb-1 block text-xs text-cream/75">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-cream/75">
                10-Digit Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Birthday (Optional)
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm"
                />
              </div>
            </div>

            {requireVerification && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-gold">
                  Verify With Any Past Order ID *
                </label>
                <input
                  type="text"
                  required
                  value={verifyOrderCode}
                  onChange={(e) => setVerifyOrderCode(e.target.value)}
                  placeholder="e.g. FM-ABC123"
                  className="w-full border border-gold/40 bg-obsidian px-3.5 py-3 text-sm uppercase"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-mafia-red py-3.5 text-xs font-bold tracking-[0.18em] uppercase hover:bg-flame disabled:opacity-50"
            >
              {submitting ? "Loading..." : "Continue To Account"}
            </button>
          </form>

          <div className="border border-gold/30 bg-gradient-to-br from-charcoal to-obsidian p-6 lg:col-span-5">
            <Award className="h-7 w-7 text-gold" />
            <h3 className="mt-4 font-display text-3xl font-bold uppercase text-gold">
              Mafia Club Digital Pass
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-cream/75">
              Sign in to preview your personalized digital membership pass,
              referral code, and one-click order history.
            </p>
            {!loyaltyEnabled && (
              <p className="mt-4 border border-white/10 bg-obsidian p-3 text-xs text-cream/60">
                Note: Reward points redemption is currently disabled until Food
                Mafia management finalizes and activates the loyalty program.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {/* Digital Membership Card */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="relative overflow-hidden border border-gold/40 bg-gradient-to-br from-[#1b1512] via-charcoal to-obsidian p-7 shadow-2xl lg:col-span-7">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.25em] text-gold uppercase">
                    Food Mafia Club • Varanasi
                  </p>
                  <h2 className="mt-2 font-display text-4xl font-extrabold uppercase">
                    {customer.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-cream/65">
                    {customer.phone}
                  </p>
                </div>
                <span className="border border-gold/50 bg-gold/15 px-3 py-1 text-xs font-bold tracking-wider text-gold uppercase">
                  {customer.tier} Tier
                </span>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-xs">
                <div>
                  <p className="text-cream/50 uppercase">Reward Points</p>
                  <p className="mt-1 font-display text-3xl font-bold text-gold">
                    {loyaltyEnabled ? customer.pointsBalance : "Pending Launch"}
                  </p>
                </div>
                <div>
                  <p className="text-cream/50 uppercase">Referral Code</p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(customer.referralCode);
                      pushToast({ type: "info", title: "Referral Code Copied" });
                    }}
                    className="mt-1 inline-flex items-center gap-1.5 font-mono text-base font-bold text-cream hover:text-gold"
                  >
                    {customer.referralCode} <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {!loyaltyEnabled && (
                <p className="mt-4 text-[11px] text-cream/55">
                  Loyalty points earning &amp; birthday perks activate once
                  Food Mafia enables the reward structure in Admin.
                </p>
              )}
            </div>

            <div className="flex flex-col justify-between border border-white/10 bg-charcoal p-6 lg:col-span-5">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold tracking-wider text-cream/60 uppercase">
                  <User className="h-4 w-4 text-flame" /> Profile Summary
                </p>
                <p className="mt-3 text-sm text-cream/85">
                  Total Orders Logged:{" "}
                  <strong className="text-gold">{orders.length}</strong>
                </p>
                {customer.address && (
                  <p className="mt-2 text-xs text-cream/65">
                    Saved Address: {customer.address}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-6 inline-flex items-center justify-center gap-2 border border-white/20 py-3 text-xs font-bold tracking-wider uppercase hover:border-mafia-red hover:text-mafia-red"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </div>

          {/* Order History & One-Click Reorder */}
          <div className="space-y-4">
            <h3 className="font-display text-3xl font-bold uppercase">
              Your Order History ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-8 text-center text-sm text-cream/65">
                No past orders yet.{" "}
                <Link href="/menu" className="text-gold underline">
                  Browse Our Menu
                </Link>
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-charcoal p-5"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-gold">
                        {order.orderCode}
                      </span>
                      <span className="border border-white/15 bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase">
                        {ORDER_STAGE_LABELS[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-cream/70">
                      {order.items
                        .map((i) => `${i.name} × ${i.quantity}`)
                        .join(", ")}
                    </p>
                    <p className="mt-1 text-[11px] text-cream/50">
                      {new Date(order.createdAt).toLocaleString("en-IN")} •{" "}
                      {formatInr(order.totalInr)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="inline-flex items-center gap-1.5 bg-mafia-red px-4 py-2 text-xs font-bold uppercase hover:bg-flame"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Reorder
                    </button>
                    <Link
                      href={`/track/${order.orderCode}`}
                      className="inline-flex items-center gap-1.5 border border-white/20 bg-obsidian px-3.5 py-2 text-xs font-bold uppercase hover:border-gold"
                    >
                      <PackageSearch className="h-3.5 w-3.5" /> Track
                    </Link>
                    <Link
                      href={`/invoice/${order.orderCode}`}
                      className="inline-flex items-center gap-1.5 border border-white/20 bg-obsidian px-3.5 py-2 text-xs font-bold uppercase hover:border-gold"
                    >
                      <FileText className="h-3.5 w-3.5" /> Invoice
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </main>
  );
}
