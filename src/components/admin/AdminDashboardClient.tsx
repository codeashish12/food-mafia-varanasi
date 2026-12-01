"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarCheck,
  Check,
  Download,
  ExternalLink,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  MenuItem,
  OrderStatus,
  ReservationStatus,
  RestaurantSettings,
  ReviewStatus,
  StoreSnapshot,
} from "@/types/restaurant";
import { AdminIdentity } from "@/lib/auth";
import { formatInr, formatTime12h } from "@/lib/utils";
import { useToast } from "@/components/providers/ToastProvider";

type AdminTab =
  | "overview"
  | "menu"
  | "orders"
  | "reservations"
  | "reviews"
  | "settings";

export function AdminDashboardClient({
  admin,
  initialSnapshot,
}: {
  admin: AdminIdentity;
  initialSnapshot: Omit<StoreSnapshot, "localAdmin">;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [settingsForm, setSettingsForm] = useState<RestaurantSettings>(
    initialSnapshot.settings
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // New / Editing Menu Item Modal State
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(
    null
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const refreshDashboard = async () => {
    const res = await fetch("/api/admin/dashboard");
    if (res.ok) {
      const data = await res.json();
      setSnapshot({
        settings: data.settings,
        categories: data.categories,
        menuItems: data.menuItems,
        orders: data.orders,
        reservations: data.reservations,
        reviews: data.reviews,
        gallery: data.gallery,
      });
      setSettingsForm(data.settings);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.replace("/admin/login");
    router.refresh();
  };

  // Menu Item Actions
  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setEditingItem((prev) => ({ ...(prev ?? {}), imageUrl: data.imageUrl }));
      pushToast({ type: "success", title: "Image Uploaded" });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Upload Error",
        description: err instanceof Error ? err.message : "Failed",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      const res = await fetch("/api/admin/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingItem),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save item");
      pushToast({ type: "success", title: "Menu Item Saved" });
      setEditingItem(null);
      await refreshDashboard();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Save Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const handleToggleItemField = async (
    item: MenuItem,
    patch: Partial<MenuItem>
  ) => {
    const payload = { ...item, ...patch };
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Updated ${item.name}` });
      await refreshDashboard();
    }
  };

  const handleDeleteMenuItem = async (id: string, name: string) => {
    const res = await fetch(`/api/admin/menu?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      pushToast({ type: "info", title: `Deleted ${name}` });
      await refreshDashboard();
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "category",
        name: newCategoryName.trim(),
        isConfirmed: true,
        isActive: true,
      }),
    });
    if (res.ok) {
      setNewCategoryName("");
      pushToast({ type: "success", title: "Category Added" });
      await refreshDashboard();
    }
  };

  // Order Status Update
  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Order marked ${status}` });
      await refreshDashboard();
    }
  };

  // Reservation Status Update
  const handleReservationStatus = async (
    id: string,
    status: ReservationStatus
  ) => {
    const res = await fetch("/api/admin/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Reservation ${status}` });
      await refreshDashboard();
    }
  };

  // Review Moderation & Reply
  const handleReviewUpdate = async (
    id: string,
    payload: { status?: ReviewStatus; managementResponse?: string }
  ) => {
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...payload }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Feedback Updated" });
      await refreshDashboard();
    }
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update settings");
      pushToast({
        type: "success",
        title: "Restaurant Settings Saved",
        description: "Public storefront updated immediately.",
      });
      await refreshDashboard();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Settings Error",
        description: err instanceof Error ? err.message : "Check fields",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  // Derived Analytics
  const pendingOrdersCount = snapshot.orders.filter(
    (o) => o.status === "pending_confirmation"
  ).length;
  const pendingReservationsCount = snapshot.reservations.filter(
    (r) => r.status === "pending_review"
  ).length;
  const activeOrderValue = snapshot.orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalInr, 0);
  const confirmedMenuCount = snapshot.menuItems.filter(
    (m) => m.isVerified && !m.isDemo
  ).length;

  const tabs: { id: AdminTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "menu", label: "Menu", icon: UtensilsCrossed },
    {
      id: "orders",
      label: "Orders",
      icon: ShoppingBag,
      badge: pendingOrdersCount,
    },
    {
      id: "reservations",
      label: "Reservations",
      icon: CalendarCheck,
      badge: pendingReservationsCount,
    },
    { id: "reviews", label: "Feedback", icon: MessageSquare },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-obsidian text-cream">
      {/* Top Bar */}
      <header className="border-b border-white/10 bg-charcoal px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
              {snapshot.settings.parentBrand} • Staff Portal ({admin.role})
            </p>
            <h1 className="font-display text-2xl font-extrabold uppercase sm:text-3xl">
              FOOD MAFIA <span className="text-mafia-red">ADMIN</span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-cream/60 sm:inline">
              Signed in as {admin.email}
            </span>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 border border-white/15 bg-obsidian px-3.5 py-2 text-xs font-bold tracking-wider uppercase hover:border-gold"
            >
              <span>Live Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 border border-mafia-red/40 bg-mafia-red/15 px-3.5 py-2 text-xs font-bold tracking-wider text-cream uppercase hover:bg-mafia-red"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto mt-4 flex max-w-7xl gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 border px-4 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
                  tab === t.id
                    ? "border-mafia-red bg-mafia-red text-cream"
                    : "border-white/10 bg-obsidian text-cream/70 hover:text-cream"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                {t.badge !== undefined && t.badge > 0 && (
                  <span className="bg-gold px-1.5 py-0.5 text-[10px] font-extrabold text-obsidian">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">
                  Total Order Requests
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-cream">
                  {snapshot.orders.length}
                </p>
                <p className="mt-1 text-xs text-gold">
                  {pendingOrdersCount} pending confirmation
                </p>
              </div>
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">
                  Reservation Requests
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-cream">
                  {snapshot.reservations.length}
                </p>
                <p className="mt-1 text-xs text-flame">
                  {pendingReservationsCount} awaiting staff review
                </p>
              </div>
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">
                  Order Request Volume
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-gold">
                  {formatInr(activeOrderValue)}
                </p>
                <p className="mt-1 text-xs text-cream/55">
                  Excluding cancelled requests
                </p>
              </div>
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">Menu Status</p>
                <p className="mt-2 font-display text-4xl font-extrabold text-cream">
                  {snapshot.menuItems.length}
                </p>
                <p className="mt-1 text-xs text-cream/60">
                  {confirmedMenuCount} verified live •{" "}
                  {snapshot.settings.showDemoMenu ? "Demo Shown" : "Live Only"}
                </p>
              </div>
            </div>

            <div className="border border-white/10 bg-charcoal p-6">
              <h2 className="font-display text-2xl font-bold uppercase">
                Pre-Launch Verification Checklist
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                <div className="border border-white/10 bg-obsidian p-4">
                  <p className="font-bold text-gold uppercase">
                    1. Menu Prices &amp; Items
                  </p>
                  <p className="mt-1 text-cream/70">
                    Currently{" "}
                    {snapshot.settings.showDemoMenu
                      ? "showing clearly labelled demo items."
                      : "strictly showing verified items only."}
                  </p>
                </div>
                <div className="border border-white/10 bg-obsidian p-4">
                  <p className="font-bold text-gold uppercase">
                    2. WhatsApp (+91 6387318802)
                  </p>
                  <p className="mt-1 text-cream/70">
                    Status:{" "}
                    {snapshot.settings.whatsappConfirmed
                      ? "Confirmed & Active"
                      : "Pending Verification (Enable in Settings)"}
                  </p>
                </div>
                <div className="border border-white/10 bg-obsidian p-4">
                  <p className="font-bold text-gold uppercase">
                    3. Opening &amp; Closing Hours
                  </p>
                  <p className="mt-1 text-cream/70">
                    {snapshot.settings.hoursVerified
                      ? `Verified: ${snapshot.settings.openingTime} – ${snapshot.settings.closingTime}`
                      : snapshot.settings.hoursNote}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MENU MANAGEMENT TAB */}
        {tab === "menu" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-charcoal p-5">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase">
                  Menu &amp; Category Control
                </h2>
                <p className="text-xs text-cream/65">
                  Verify dishes, update ₹ pricing, toggle availability, or add
                  new items with photography.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const nextVal = !snapshot.settings.showDemoMenu;
                    const res = await fetch("/api/admin/settings", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        ...snapshot.settings,
                        showDemoMenu: nextVal,
                      }),
                    });
                    if (res.ok) {
                      pushToast({
                        type: "info",
                        title: nextVal
                          ? "Demo Menu Preview Enabled"
                          : "Live Mode: Only Verified Items Shown",
                      });
                      await refreshDashboard();
                    }
                  }}
                  className="border border-gold/40 bg-obsidian px-4 py-2.5 text-xs font-bold tracking-wider text-gold uppercase hover:bg-gold hover:text-obsidian"
                >
                  {snapshot.settings.showDemoMenu
                    ? "Switch to Verified-Only Live Mode"
                    : "Show Demo Items Too"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setEditingItem({
                      name: "",
                      categorySlug: snapshot.categories[0]?.slug ?? "burgers",
                      description: "",
                      priceInr: 0,
                      isVeg: true,
                      isAvailable: true,
                      isKnownDish: false,
                      isVerified: true,
                      isDemo: false,
                      imageUrl: "/images/hero-burger.jpg",
                      customizationOptions: [],
                    })
                  }
                  className="inline-flex items-center gap-2 bg-mafia-red px-4 py-2.5 text-xs font-bold tracking-wider text-cream uppercase hover:bg-flame"
                >
                  <Plus className="h-4 w-4" /> Add Dish
                </button>
              </div>
            </div>

            {/* Quick Add Category */}
            <form
              onSubmit={handleAddCategory}
              className="flex flex-wrap items-center gap-3 border border-white/10 bg-charcoal/60 p-4"
            >
              <span className="text-xs font-bold tracking-wider text-cream/70 uppercase">
                Categories ({snapshot.categories.length}):
              </span>
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name..."
                className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream focus:border-flame focus:outline-none"
              />
              <button
                type="submit"
                className="border border-white/20 bg-obsidian px-4 py-2 text-xs font-bold uppercase hover:border-flame"
              >
                Add Category
              </button>
            </form>

            {/* Menu Items Table */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {snapshot.menuItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between border border-white/10 bg-charcoal p-4"
                >
                  <div>
                    <div className="flex gap-3">
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-white/10 bg-obsidian">
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1">
                        <p className="font-display text-xl font-bold uppercase">
                          {item.name}
                        </p>
                        <p className="text-xs text-cream/60">
                          {item.categorySlug} •{" "}
                          <strong className="text-gold">
                            {formatInr(item.priceInr)}
                          </strong>
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase">
                          <span
                            className={`px-1.5 py-0.5 ${
                              item.isVerified && !item.isDemo
                                ? "bg-emerald-900/60 text-emerald-300"
                                : "bg-gold/15 text-gold"
                            }`}
                          >
                            {item.isVerified && !item.isDemo
                              ? "Confirmed Live"
                              : "Sample / Demo"}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 ${
                              item.isAvailable
                                ? "bg-white/10 text-cream"
                                : "bg-mafia-red/40 text-cream"
                            }`}
                          >
                            {item.isAvailable ? "In Stock" : "Unavailable"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-cream/65 line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleItemField(item, {
                            isAvailable: !item.isAvailable,
                          })
                        }
                        className="border border-white/15 bg-obsidian px-2.5 py-1.5 text-[10px] font-bold uppercase hover:border-flame"
                      >
                        {item.isAvailable ? "Mark Sold Out" : "Mark Available"}
                      </button>
                      {item.isDemo && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleItemField(item, {
                              isDemo: false,
                              isVerified: true,
                            })
                          }
                          className="border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1.5 text-[10px] font-bold text-emerald-300 uppercase hover:bg-emerald-900/60"
                        >
                          Confirm Price
                        </button>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingItem(item)}
                        className="border border-white/15 px-2.5 py-1.5 text-[10px] font-bold uppercase hover:border-gold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMenuItem(item.id, item.name)}
                        aria-label={`Delete ${item.name}`}
                        className="border border-white/15 p-1.5 text-cream/60 hover:border-mafia-red hover:text-mafia-red"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === "orders" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-charcoal p-5">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase">
                  Order Requests ({snapshot.orders.length})
                </h2>
                <p className="text-xs text-cream/65">
                  Review incoming takeaway &amp; delivery requests before
                  confirming with the guest.
                </p>
              </div>
              <a
                href="/api/admin/orders?format=csv"
                className="inline-flex items-center gap-2 border border-gold/40 bg-obsidian px-4 py-2.5 text-xs font-bold tracking-wider text-gold uppercase hover:bg-gold hover:text-obsidian"
              >
                <Download className="h-4 w-4" /> Export CSV
              </a>
            </div>

            {snapshot.orders.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
                No order requests submitted yet.
              </div>
            ) : (
              <div className="space-y-4">
                {snapshot.orders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-white/10 bg-charcoal p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-sm font-bold text-gold">
                            {order.orderCode}
                          </span>
                          <span className="border border-white/15 bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase">
                            {order.orderType}
                          </span>
                          <span className="bg-mafia-red/20 px-2 py-0.5 text-[10px] font-bold text-flame uppercase">
                            {order.status.replace("_", " ")}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold">
                          {order.customerName} • {order.customerPhone}
                        </p>
                        {order.deliveryAddress && (
                          <p className="mt-0.5 text-xs text-cream/70">
                            Address: {order.deliveryAddress}
                          </p>
                        )}
                        {order.specialInstructions && (
                          <p className="mt-0.5 text-xs italic text-gold/80">
                            Note: {order.specialInstructions}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="font-display text-2xl font-bold text-gold">
                          {formatInr(order.totalInr)}
                        </p>
                        <p className="text-[11px] text-cream/50">
                          {new Date(order.createdAt).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-white/10 pt-3 text-xs text-cream/80">
                      {order.items.map((i, idx) => (
                        <span key={idx} className="mr-4 inline-block">
                          • {i.name} × {i.quantity} (
                          {formatInr(i.unitPriceInr * i.quantity)})
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {(
                        [
                          "pending_confirmation",
                          "accepted",
                          "preparing",
                          "completed",
                          "cancelled",
                        ] as const
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleOrderStatus(order.id, st)}
                          className={`border px-3 py-1.5 text-[10px] font-bold uppercase ${
                            order.status === st
                              ? "border-flame bg-flame text-obsidian"
                              : "border-white/15 bg-obsidian text-cream/75 hover:border-white/40"
                          }`}
                        >
                          {st.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* RESERVATIONS TAB */}
        {tab === "reservations" && (
          <div className="space-y-4">
            <div className="border border-white/10 bg-charcoal p-5">
              <h2 className="font-display text-2xl font-bold uppercase">
                Table Reservation Requests ({snapshot.reservations.length})
              </h2>
              <p className="text-xs text-cream/65">
                Accept or reject pending seating requests before notifying the
                guest.
              </p>
            </div>

            {snapshot.reservations.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
                No reservation requests yet.
              </div>
            ) : (
              snapshot.reservations.map((res) => (
                <div
                  key={res.id}
                  className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-charcoal p-5"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-gold">
                        {res.reservationCode}
                      </span>
                      <span className="border border-white/15 bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase">
                        {res.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold">
                      {res.customerName} ({res.customerPhone}) —{" "}
                      {res.guestCount} Guests
                    </p>
                    <p className="text-xs text-cream/70">
                      {res.reservationDate} at{" "}
                      {formatTime12h(res.reservationTime)}
                    </p>
                    {res.specialRequests && (
                      <p className="mt-1 text-xs italic text-gold/80">
                        Request: {res.specialRequests}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleReservationStatus(res.id, "confirmed")
                      }
                      className="inline-flex items-center gap-1 border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-300 uppercase hover:bg-emerald-900"
                    >
                      <Check className="h-3.5 w-3.5" /> Confirm Table
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleReservationStatus(res.id, "rejected")
                      }
                      className="border border-mafia-red/40 bg-mafia-red/15 px-3 py-2 text-xs font-bold text-cream uppercase hover:bg-mafia-red"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* REVIEWS TAB */}
        {tab === "reviews" && (
          <div className="space-y-4">
            <div className="border border-white/10 bg-charcoal p-5">
              <h2 className="font-display text-2xl font-bold uppercase">
                Customer Feedback Moderation ({snapshot.reviews.length})
              </h2>
              <p className="text-xs text-cream/65">
                Approve genuine guest feedback and publish official management
                responses.
              </p>
            </div>

            {snapshot.reviews.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
                No customer feedback submissions yet.
              </div>
            ) : (
              snapshot.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="border border-white/10 bg-charcoal p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {rev.reviewerName} • {rev.rating}/5 Stars (
                        {rev.visitType})
                      </p>
                      <p className="text-xs text-cream/55">
                        Status:{" "}
                        <strong className="text-gold uppercase">
                          {rev.status}
                        </strong>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleReviewUpdate(rev.id, { status: "approved" })
                        }
                        className="border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300 uppercase"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleReviewUpdate(rev.id, { status: "hidden" })
                        }
                        className="border border-white/15 px-3 py-1.5 text-xs font-bold uppercase"
                      >
                        Hide
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-cream/85">&ldquo;{rev.comment}&rdquo;</p>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={
                        replyDrafts[rev.id] ?? rev.managementResponse ?? ""
                      }
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [rev.id]: e.target.value,
                        }))
                      }
                      placeholder="Write management response..."
                      className="flex-1 border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream focus:border-flame focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleReviewUpdate(rev.id, {
                          managementResponse:
                            replyDrafts[rev.id] ?? rev.managementResponse ?? "",
                        })
                      }
                      className="bg-mafia-red px-4 py-2 text-xs font-bold uppercase hover:bg-flame"
                    >
                      Save Reply
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="space-y-6 border border-white/10 bg-charcoal p-6"
          >
            <div className="border-b border-white/10 pb-4">
              <h2 className="font-display text-2xl font-bold uppercase">
                Business Info, Hours &amp; Verification Settings
              </h2>
              <p className="text-xs text-cream/65">
                All business information is editable here. Only verified
                channels and taxes appear as active on the live site.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  value={settingsForm.restaurantName}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      restaurantName: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Parent Brand
                </label>
                <input
                  type="text"
                  value={settingsForm.parentBrand}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      parentBrand: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-cream/75">
                  Address
                </label>
                <input
                  type="text"
                  value={settingsForm.address}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      address: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={settingsForm.phone}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, phone: e.target.value })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Price Range
                </label>
                <input
                  type="text"
                  value={settingsForm.priceRange}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      priceRange: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Opening Time (HH:MM, optional)
                </label>
                <input
                  type="text"
                  placeholder="11:00"
                  value={settingsForm.openingTime}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      openingTime: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Closing Time (HH:MM)
                </label>
                <input
                  type="text"
                  value={settingsForm.closingTime}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      closingTime: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-cream/75">
                  Hours Display Note
                </label>
                <input
                  type="text"
                  value={settingsForm.hoursNote}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      hoursNote: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Channel Verifications */}
            <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
              <label className="flex items-center gap-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={settingsForm.whatsappConfirmed}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      whatsappConfirmed: e.target.checked,
                    })
                  }
                />
                <span>
                  Confirm WhatsApp Ordering on +91 {settingsForm.whatsappNumber}
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={settingsForm.hoursVerified}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      hoursVerified: e.target.checked,
                    })
                  }
                />
                <span>Opening &amp; Closing Hours Verified</span>
              </label>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={settingsForm.instagramVerified}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        instagramVerified: e.target.checked,
                      })
                    }
                  />
                  <span>Instagram Verified</span>
                </label>
                <input
                  type="url"
                  placeholder="https://instagram.com/..."
                  value={settingsForm.instagramUrl}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      instagramUrl: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={settingsForm.swiggyVerified}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        swiggyVerified: e.target.checked,
                      })
                    }
                  />
                  <span>Swiggy Verified</span>
                </label>
                <input
                  type="url"
                  placeholder="https://www.swiggy.com/..."
                  value={settingsForm.swiggyUrl}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      swiggyUrl: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={settingsForm.taxesVerified}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        taxesVerified: e.target.checked,
                      })
                    }
                  />
                  <span>Enable Verified Tax (%)</span>
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsForm.taxRatePercent}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      taxRatePercent: Number(e.target.value),
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={settingsForm.deliveryFeeVerified}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        deliveryFeeVerified: e.target.checked,
                      })
                    }
                  />
                  <span>Enable Verified Delivery Fee (₹)</span>
                </label>
                <input
                  type="number"
                  value={settingsForm.deliveryFeeInr}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      deliveryFeeInr: Number(e.target.value),
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Promotional Banner */}
            <div className="space-y-2 border-t border-white/10 pt-5">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={settingsForm.promoBannerEnabled}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      promoBannerEnabled: e.target.checked,
                    })
                  }
                />
                <span>Show Top Announcement Banner</span>
              </label>
              <input
                type="text"
                placeholder="Verified restaurant announcement..."
                value={settingsForm.promoBannerText}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    promoBannerText: e.target.value,
                  })
                }
                className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="bg-mafia-red px-7 py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase hover:bg-flame disabled:opacity-50"
            >
              {savingSettings ? "Saving..." : "Save Restaurant Settings"}
            </button>
          </form>
        )}
      </main>

      {/* Menu Item Add/Edit Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={handleSaveMenuItem}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-white/15 bg-obsidian p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-2xl font-bold uppercase">
                {editingItem.id ? "Edit Dish" : "Add New Dish"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-cream/60 hover:text-cream"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-cream/75">
                  Dish Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingItem.name ?? ""}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, name: e.target.value })
                  }
                  className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Category *
                </label>
                <select
                  value={editingItem.categorySlug ?? ""}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      categorySlug: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm"
                >
                  {snapshot.categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Price (₹ INR) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingItem.priceInr ?? 0}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      priceInr: Number(e.target.value),
                    })
                  }
                  className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-cream/75">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingItem.description ?? ""}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      description: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs text-cream/75">
                  Dish Image URL or Upload
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={editingItem.imageUrl ?? ""}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        imageUrl: e.target.value,
                      })
                    }
                    className="flex-1 border border-white/15 bg-charcoal px-3 py-2 text-xs"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 border border-white/20 bg-charcoal px-3 py-2 text-xs font-bold uppercase hover:border-flame">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingImage ? "Uploading..." : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 border-t border-white/10 pt-3 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingItem.isVeg ?? true}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, isVeg: e.target.checked })
                  }
                />
                <span>Vegetarian</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingItem.isAvailable ?? true}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      isAvailable: e.target.checked,
                    })
                  }
                />
                <span>Available</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingItem.isVerified ?? false}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      isVerified: e.target.checked,
                      isDemo: !e.target.checked,
                    })
                  }
                />
                <span>Verified Live Price</span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full bg-mafia-red py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase hover:bg-flame"
            >
              Save Menu Item
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
