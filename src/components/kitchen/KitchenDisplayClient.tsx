"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  PackageCheck,
  RefreshCw,
} from "lucide-react";
import { KitchenOrderView } from "@/types/restaurant";
import { useToast } from "@/components/providers/ToastProvider";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore audio block
  }
}

export function KitchenDisplayClient({
  initialOrders,
  initialSoundEnabled,
  role,
}: {
  initialOrders: KitchenOrderView[];
  initialSoundEnabled: boolean;
  role: string;
}) {
  const [orders, setOrders] = useState<KitchenOrderView[]>(initialOrders);
  const [soundEnabled, setSoundEnabled] = useState(initialSoundEnabled);
  const [view, setView] = useState<"active" | "completed">("active");
  const [showTestTickets, setShowTestTickets] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevIdsRef = useRef<Set<string>>(new Set(initialOrders.map((o) => o.id)));
  const { pushToast } = useToast();

  const refresh = useCallback(async () => {
    const res = await fetch("/api/kitchen/orders", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const nextOrders: KitchenOrderView[] = data.orders ?? [];
    const incomingNew = nextOrders.some(
      (o) => !prevIdsRef.current.has(o.id) && o.status === "placed"
    );
    if (incomingNew && soundEnabled) {
      playChime();
    }
    prevIdsRef.current = new Set(nextOrders.map((o) => o.id));
    setOrders(nextOrders);
  }, [soundEnabled]);

  useEffect(() => {
    const poll = setInterval(refresh, 8000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [refresh]);

  const updateStage = async (
    id: string,
    status: "accepted" | "preparing" | "packed_ready"
  ) => {
    const res = await fetch("/api/kitchen/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      pushToast({
        type: "error",
        title: "Ticket Update Rejected",
        description: data.error || "Invalid kitchen status transition.",
      });
      await refresh();
      return;
    }
    pushToast({ type: "success", title: `Ticket updated: ${status}` });
    await refresh();
  };

  const visibleOrders = showTestTickets
    ? orders
    : orders.filter((o) => !o.isTestOrder);
  const activeOrders = visibleOrders.filter((o) =>
    ["placed", "accepted", "preparing"].includes(o.status)
  );
  const completedOrders = visibleOrders.filter((o) =>
    ["packed_ready", "out_for_delivery", "delivered"].includes(o.status)
  );
  const displayList = view === "active" ? activeOrders : completedOrders;

  return (
    <div className="min-h-screen bg-obsidian text-cream">
      <header className="border-b border-white/10 bg-charcoal px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center bg-mafia-red text-cream">
              <ChefHat className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
                Kitchen Display System • Role: {role}
              </p>
              <h1 className="font-display text-2xl font-extrabold uppercase sm:text-3xl">
                FOOD MAFIA <span className="text-mafia-red">KDS</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setView("active")}
              className={`border px-3.5 py-2 text-xs font-bold uppercase ${
                view === "active"
                  ? "border-flame bg-mafia-red text-cream"
                  : "border-white/15 bg-obsidian text-cream/70"
              }`}
            >
              Active Queue ({activeOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setView("completed")}
              className={`border px-3.5 py-2 text-xs font-bold uppercase ${
                view === "completed"
                  ? "border-gold bg-gold text-obsidian"
                  : "border-white/15 bg-obsidian text-cream/70"
              }`}
            >
              Ready / History ({completedOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setShowTestTickets((v) => !v)}
              className={`border px-3 py-2 text-xs font-bold uppercase ${
                showTestTickets
                  ? "border-gold/50 bg-gold/15 text-gold"
                  : "border-white/15 bg-obsidian text-cream/65"
              }`}
            >
              {showTestTickets ? "Test Tickets: Shown" : "Live Ops Only"}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label="Toggle notification sound"
              className="border border-white/15 bg-obsidian p-2 text-cream/80 hover:border-gold"
            >
              {soundEnabled ? (
                <Bell className="h-4 w-4 text-gold" />
              ) : (
                <BellOff className="h-4 w-4 text-cream/45" />
              )}
            </button>
            <button
              type="button"
              onClick={refresh}
              className="border border-white/15 bg-obsidian p-2 text-cream/80 hover:border-flame"
              aria-label="Refresh tickets"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            {role !== "kitchen" && (
              <Link
                href="/admin"
                className="border border-white/15 bg-obsidian px-3.5 py-2 text-xs font-bold uppercase hover:border-gold"
              >
                Admin
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        {displayList.length === 0 ? (
          <div className="border border-white/10 bg-charcoal p-16 text-center">
            <ChefHat className="mx-auto h-8 w-8 text-cream/40" />
            <p className="mt-3 font-display text-2xl font-bold uppercase">
              {view === "active"
                ? "No Active Kitchen Tickets"
                : "No Ready Tickets Yet"}
            </p>
            <p className="mt-1 text-xs text-cream/55">
              Incoming dine-in, takeaway, and delivery orders appear here
              automatically.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {displayList.map((ticket) => {
              const elapsedSec = Math.max(
                0,
                Math.floor((nowMs - new Date(ticket.createdAt).getTime()) / 1000)
              );
              const mins = Math.floor(elapsedSec / 60);
              const secs = elapsedSec % 60;
              const isUrgent = mins >= 12 && ticket.status !== "packed_ready";

              return (
                <article
                  key={ticket.id}
                  className={`flex flex-col justify-between border bg-charcoal p-5 ${
                    isUrgent
                      ? "border-mafia-red"
                      : ticket.status === "preparing"
                      ? "border-flame"
                      : "border-white/15"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div>
                        <span className="font-mono text-base font-extrabold text-gold">
                          {ticket.orderCode}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase">
                          <span className="bg-obsidian px-2 py-0.5 text-cream">
                            {ticket.orderType.replace("_", " ")}
                          </span>
                          {ticket.tableNumber && (
                            <span className="bg-gold px-2 py-0.5 text-obsidian">
                              TABLE {ticket.tableNumber}
                            </span>
                          )}
                          {ticket.isTestOrder && (
                            <span className="border border-gold/60 bg-gold/20 px-2 py-0.5 text-gold">
                              TEST ORDER • DO NOT COOK REAL
                            </span>
                          )}
                          <span className="text-flame">
                            {ticket.status.replace("_", " ")}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex items-center gap-1 font-mono text-xs font-bold ${
                          isUrgent ? "text-mafia-red" : "text-cream/75"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {String(mins).padStart(2, "0")}:
                          {String(secs).padStart(2, "0")}
                        </span>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-2.5 text-sm">
                      {ticket.items.map((item, idx) => (
                        <li
                          key={idx}
                          className="border-b border-white/5 pb-2 last:border-0"
                        >
                          <p className="font-bold text-cream">
                            <span className="mr-1.5 text-gold">
                              {item.quantity}×
                            </span>
                            {item.name}
                          </p>
                          {item.selectedOptions.length > 0 && (
                            <p className="mt-0.5 pl-5 text-xs text-flame">
                              +{" "}
                              {item.selectedOptions
                                .map((o) => o.label)
                                .join(", ")}
                            </p>
                          )}
                          {item.specialInstructions && (
                            <p className="mt-0.5 pl-5 text-xs italic text-gold">
                              Note: {item.specialInstructions}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>

                    {ticket.specialInstructions && (
                      <div className="mt-3 border border-gold/30 bg-obsidian p-2.5 text-xs text-gold">
                        <strong>Order Note:</strong>{" "}
                        {ticket.specialInstructions}
                      </div>
                    )}
                  </div>

                  {view === "active" && (
                    <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
                      {ticket.status === "placed" && role === "kitchen" && (
                        <p className="border border-gold/30 bg-obsidian px-2.5 py-1.5 text-center text-[10px] font-bold text-gold uppercase">
                          Awaiting Admin Acceptance Before Cooking
                        </p>
                      )}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => updateStage(ticket.id, "accepted")}
                          disabled={role === "kitchen" || ticket.status !== "placed"}
                          className="flex items-center justify-center gap-1 border border-white/20 bg-obsidian py-2.5 text-[10px] font-bold uppercase hover:border-gold disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStage(ticket.id, "preparing")}
                          disabled={ticket.status !== "accepted"}
                          className="flex items-center justify-center gap-1 border border-flame/40 bg-flame/15 py-2.5 text-[10px] font-bold text-flame uppercase hover:bg-flame hover:text-obsidian disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Flame className="h-3.5 w-3.5" /> Cook
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStage(ticket.id, "packed_ready")}
                          disabled={ticket.status !== "preparing"}
                          className="flex items-center justify-center gap-1 bg-emerald-600 py-2.5 text-[10px] font-bold text-white uppercase hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />{" "}
                          {ticket.orderType === "takeaway" ? "Pickup Ready" : "Ready"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
