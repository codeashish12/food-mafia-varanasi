"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarCheck,
  Camera,
  Check,
  ChefHat,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  LogOut,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  CateringStatus,
  MediaApprovalStatus,
  MediaAssetCategory,
  MediaPermissionStatus,
  MenuItem,
  MoodTag,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  ReservationStatus,
  RestaurantSettings,
  ReviewStatus,
  RiderPublic,
  StoreSnapshot,
} from "@/types/restaurant";
import { AdminIdentity } from "@/lib/auth";
import { formatInr, formatTime12h, ORDER_STAGE_LABELS } from "@/lib/utils";
import {
  getAllowedNextStatuses,
  getStageLabelForOrder,
} from "@/lib/order-workflow";
import { qrMatrixToSvgDataUri } from "@/lib/qr-svg";
import { useToast } from "@/components/providers/ToastProvider";
import { InvoicePaper } from "@/components/invoice/InvoicePaper";

type AdminTab =
  | "overview"
  | "orders"
  | "menu"
  | "media"
  | "delivery"
  | "catering"
  | "tables_coupons"
  | "customers"
  | "reservations"
  | "reviews"
  | "settings";

type AdminSnapshotPayload = Omit<
  StoreSnapshot,
  "localAdmin" | "riders" | "whatsappOptOuts" | "whatsappSessions"
> & {
  riders: RiderPublic[];
  whatsappLogStorageAvailable: boolean;
};

const MOOD_LIST: MoodTag[] = [
  "Spicy",
  "Cheesy",
  "Super Hungry",
  "Light & Fresh",
  "Family Time",
  "Something Sweet",
  "Budget Friendly",
];

export function AdminDashboardClient({
  admin,
  initialSnapshot,
}: {
  admin: AdminIdentity;
  initialSnapshot: AdminSnapshotPayload;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [settingsForm, setSettingsForm] = useState<RestaurantSettings>(
    initialSnapshot.settings
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [retryingWhatsAppId, setRetryingWhatsAppId] = useState<string | null>(null);
  const [whatsappAction, setWhatsAppAction] = useState<string | null>(null);
  const [selectedWhatsAppOrderCode, setSelectedWhatsAppOrderCode] = useState("");

  // Order search/filter
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<"all" | OrderStatus>("all");
  const [orderScopeFilter, setOrderScopeFilter] = useState<"all" | "live_ops" | "test_only">("all");
  const [previewInvoiceOrder, setPreviewInvoiceOrder] = useState<OrderRecord | null>(null);

  // Menu editing modal
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Delivery rider / zone form
  const [riderForm, setRiderForm] = useState({
    name: "",
    phone: "",
    vehicle: "Two-Wheeler",
    accessPin: "",
  });
  const [zoneForm, setZoneForm] = useState({
    name: "",
    areas: "",
    pincode: "",
    feeInr: 0,
    estimatedMinutes: 35,
  });

  // Coupon & Table form
  const [couponForm, setCouponForm] = useState({
    code: "",
    description: "",
    discountType: "percent" as "percent" | "flat",
    discountValue: 10,
    minOrderInr: 200,
    maxDiscountInr: 100,
  });
  const [tableForm, setTableForm] = useState({
    tableNumber: "",
    label: "",
    seats: 4,
  });

  // Catering quotation draft
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, { label: string; quantity: number; unitPriceInr: number }>
  >({});

  // Media Asset & Swiggy Import Review State
  const [mediaForm, setMediaForm] = useState<{
    title: string;
    imageUrl: string;
    altText: string;
    originalSourceUrl: string;
    restaurantOutlet: string;
    imageCategory: MediaAssetCategory;
    permissionStatus: MediaPermissionStatus;
    approvalStatus: MediaApprovalStatus;
    sortOrder: number;
  }>({
    title: "",
    imageUrl: "",
    altText: "",
    originalSourceUrl: "owner-upload",
    restaurantOutlet: "Food Mafia — Sigra, Varanasi (rest1046425)",
    imageCategory: "Our Food",
    permissionStatus: "authorized_owner",
    approvalStatus: "approved",
    sortOrder: 1,
  });
  const [importDrafts, setImportDrafts] = useState<
    Record<string, { name: string; priceInr: string; description: string }>
  >({});

  const refreshDashboard = useCallback(async (syncSettings = true) => {
    const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSnapshot(data);
      if (syncSettings) {
        setSettingsForm(data.settings);
      }
    }
  }, []);

  useEffect(() => {
    const poll = setInterval(() => {
      void refreshDashboard(false);
    }, 10_000);
    return () => clearInterval(poll);
  }, [refreshDashboard]);

  const handleRetryWhatsAppMessage = async (messageId: string) => {
    setRetryingWhatsAppId(messageId);
    try {
      const response = await fetch("/api/admin/whatsapp/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      const result = await response.json();
      if (!response.ok) {
        pushToast({
          type: "error",
          title: "WhatsApp Retry Failed",
          description: result.error ?? "Unable to retry notification.",
        });
        return;
      }
      pushToast({
        type: "info",
        title: "WhatsApp Retry Attempted",
        description: result.message,
      });
      await refreshDashboard();
    } catch {
      pushToast({
        type: "error",
        title: "WhatsApp Retry Failed",
        description: "Unable to reach the notification service.",
      });
    } finally {
      setRetryingWhatsAppId(null);
    }
  };

  const handleWhatsAppAction = async (
    action: "test_message" | "test_invoice" | "resend_invoice"
  ) => {
    const orderCode =
      eligibleWhatsAppTestOrders.find(
        (order) => order.orderCode === selectedWhatsAppOrderCode
      )?.orderCode ?? eligibleWhatsAppTestOrders[0]?.orderCode;
    if (action !== "test_message" && !orderCode) {
      pushToast({
        type: "error",
        title: "No eligible test order",
        description:
          "A paid, server-verified test order with WhatsApp consent and the authorized recipient is required.",
      });
      return;
    }

    setWhatsAppAction(action);
    try {
      const response = await fetch("/api/admin/whatsapp/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "test_message" ? {} : { orderCode }),
          requestId: crypto.randomUUID(),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        pushToast({
          type: "error",
          title: "WhatsApp action failed",
          description: result.error ?? "Unable to process WhatsApp request.",
        });
        return;
      }
      pushToast({
        type: "info",
        title: "WhatsApp attempt submitted",
        description: result.message,
      });
      await refreshDashboard();
    } catch {
      pushToast({
        type: "error",
        title: "WhatsApp action failed",
        description: "Unable to reach the notification service.",
      });
    } finally {
      setWhatsAppAction(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.replace("/admin/login");
    router.refresh();
  };

  // Menu Actions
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
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingItem),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Save Failed", description: data.error });
      return;
    }
    pushToast({ type: "success", title: "Menu Item Saved" });
    setEditingItem(null);
    await refreshDashboard();
  };

  const handleToggleItemField = async (item: MenuItem, patch: Partial<MenuItem>) => {
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, ...patch }),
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

  // Order Actions
  const handleOrderPatch = async (
    id: string,
    patch: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      paymentReference?: string;
      assignedRiderId?: string;
    }
  ) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      pushToast({
        type: "error",
        title: "Order Update Rejected",
        description: data.error ?? "Unable to update order.",
      });
      return;
    }
    pushToast({ type: "success", title: "Order Updated" });
    await refreshDashboard(false);
  };

  // Rider & Zone Actions
  const handleAddRider = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/riders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...riderForm, isAvailable: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Rider Error", description: data.error });
      return;
    }
    setRiderForm({ name: "", phone: "", vehicle: "Two-Wheeler", accessPin: "" });
    pushToast({ type: "success", title: `Added Rider ${data.rider.name}` });
    await refreshDashboard();
  };

  const handleToggleRider = async (r: RiderPublic) => {
    await fetch("/api/admin/riders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...r, isAvailable: !r.isAvailable }),
    });
    await refreshDashboard();
  };

  const handleAddDeliveryZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneForm.name.trim()) return;
    const nextZones = [
      ...settingsForm.deliveryZones,
      {
        id: `zone-${Date.now().toString(36)}`,
        name: zoneForm.name.trim(),
        areas: zoneForm.areas.trim(),
        pincode: zoneForm.pincode.trim(),
        feeInr: Number(zoneForm.feeInr),
        estimatedMinutes: Number(zoneForm.estimatedMinutes),
        isActive: true,
      },
    ];
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...settingsForm, deliveryZones: nextZones }),
    });
    if (res.ok) {
      setZoneForm({ name: "", areas: "", pincode: "", feeInr: 0, estimatedMinutes: 35 });
      pushToast({ type: "success", title: "Delivery Zone Saved" });
      await refreshDashboard();
    }
  };

  // Coupon & Table Actions
  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...couponForm, isActive: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: "Coupon Error", description: data.error });
      return;
    }
    setCouponForm({
      code: "",
      description: "",
      discountType: "percent",
      discountValue: 10,
      minOrderInr: 200,
      maxDiscountInr: 100,
    });
    pushToast({ type: "success", title: `Coupon ${data.coupon.code} Created` });
    await refreshDashboard();
  };

  const handleSaveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...tableForm, isActive: true }),
    });
    if (res.ok) {
      setTableForm({ tableNumber: "", label: "", seats: 4 });
      pushToast({ type: "success", title: "Table Saved & QR Generated" });
      await refreshDashboard();
    }
  };

  // Catering Actions
  const handleCateringPatch = async (
    id: string,
    patch: {
      status?: CateringStatus;
      quotationItems?: { label: string; quantity: number; unitPriceInr: number }[];
      advancePaymentStatus?: "unpaid" | "recorded_offline";
    }
  ) => {
    const res = await fetch("/api/admin/catering", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Catering Record Updated" });
      await refreshDashboard();
    }
  };

  // Reservation & Review Actions
  const handleReservationStatus = async (id: string, status: ReservationStatus) => {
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
        title: "Settings Saved",
        description: "Storefront and operational rules updated.",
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

  // Real Analytics (strictly derived from actual non-cancelled orders)
  const analytics = useMemo(() => {
    const now = Date.now();
    const dayMs = 86_400_000;
    const activeOrders = snapshot.orders.filter((o) => o.status !== "cancelled");

    const sumWithin = (ms: number) =>
      activeOrders
        .filter((o) => now - new Date(o.createdAt).getTime() <= ms)
        .reduce((s, o) => s + o.totalInr, 0);

    const itemCounts = new Map<string, { name: string; qty: number }>();
    for (const o of activeOrders) {
      for (const item of o.items) {
        const cur = itemCounts.get(item.name);
        if (cur) cur.qty += item.quantity;
        else itemCounts.set(item.name, { name: item.name, qty: item.quantity });
      }
    }
    const popularItems = Array.from(itemCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      dailySales: sumWithin(dayMs),
      weeklySales: sumWithin(dayMs * 7),
      monthlySales: sumWithin(dayMs * 30),
      activeCount: activeOrders.length,
      pendingCount: snapshot.orders.filter((o) => o.status === "placed").length,
      popularItems,
    };
  }, [snapshot.orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return snapshot.orders.filter((o) => {
      if (orderScopeFilter === "live_ops" && o.isTestOrder) return false;
      if (orderScopeFilter === "test_only" && !o.isTestOrder) return false;
      if (orderStatusFilter !== "all" && o.status !== orderStatusFilter) {
        return false;
      }
      if (
        q &&
        !o.orderCode.toLowerCase().includes(q) &&
        !o.customerName.toLowerCase().includes(q) &&
        !o.customerPhone.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [snapshot.orders, orderSearch, orderStatusFilter, orderScopeFilter]);

  const eligibleWhatsAppTestOrders = useMemo(
    () =>
      snapshot.orders.filter(
        (order) =>
          order.paymentStatus === "paid" &&
          order.razorpaySignatureVerified &&
          (order.isTestOrder || order.paymentMode === "test") &&
          order.whatsappOptIn
      ),
    [snapshot.orders]
  );

  const originUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://food-mafia-varanasi.vercel.app";

  const tabs: {
    id: AdminTab;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    {
      id: "orders",
      label: "Orders & Bills",
      icon: ShoppingBag,
      badge: analytics.pendingCount,
    },
    { id: "menu", label: "Menu", icon: UtensilsCrossed },
    {
      id: "media",
      label: "Media & Photos",
      icon: Camera,
      badge: snapshot.mediaAssets.filter(
        (m) => m.approvalStatus === "pending_approval"
      ).length,
    },
    { id: "delivery", label: "Delivery & Riders", icon: Truck },
    {
      id: "catering",
      label: "Catering",
      icon: Crown,
      badge: snapshot.cateringEnquiries.filter(
        (c) => c.status === "enquiry_received"
      ).length,
    },
    { id: "tables_coupons", label: "QR & Coupons", icon: QrCode },
    { id: "customers", label: "Customers", icon: Users },
    {
      id: "reservations",
      label: "Reservations",
      icon: CalendarCheck,
      badge: snapshot.reservations.filter((r) => r.status === "pending_review")
        .length,
    },
    { id: "reviews", label: "Feedback", icon: MessageSquare },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-obsidian text-cream">
      {/* Header */}
      <header className="border-b border-white/10 bg-charcoal px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
              {snapshot.settings.parentBrand} • Role: {admin.role}
            </p>
            <h1 className="font-display text-2xl font-extrabold uppercase sm:text-3xl">
              FOOD MAFIA <span className="text-mafia-red">OPERATIONS</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/kitchen"
              target="_blank"
              className="inline-flex items-center gap-1.5 border border-flame/40 bg-obsidian px-3 py-2 text-xs font-bold tracking-wider text-flame uppercase hover:bg-flame hover:text-obsidian"
            >
              <ChefHat className="h-3.5 w-3.5" /> Kitchen (KDS)
            </Link>
            <Link
              href="/rider"
              target="_blank"
              className="inline-flex items-center gap-1.5 border border-white/15 bg-obsidian px-3 py-2 text-xs font-bold tracking-wider uppercase hover:border-gold"
            >
              <Truck className="h-3.5 w-3.5" /> Rider Panel
            </Link>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 border border-white/15 bg-obsidian px-3 py-2 text-xs font-bold tracking-wider uppercase hover:border-gold"
            >
              <span>Live Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 border border-mafia-red/40 bg-mafia-red/15 px-3 py-2 text-xs font-bold tracking-wider text-cream uppercase hover:bg-mafia-red"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>

        <nav className="mx-auto mt-4 flex max-w-7xl gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 border px-3.5 py-2 text-xs font-bold tracking-wider uppercase transition-colors ${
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
        {/* OVERVIEW & REAL ANALYTICS */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">24h Order Value</p>
                <p className="mt-2 font-display text-4xl font-extrabold text-gold">
                  {formatInr(analytics.dailySales)}
                </p>
                <p className="mt-1 text-[11px] text-cream/55">
                  Computed from recorded orders
                </p>
              </div>
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">7-Day Order Value</p>
                <p className="mt-2 font-display text-4xl font-extrabold text-cream">
                  {formatInr(analytics.weeklySales)}
                </p>
                <p className="mt-1 text-[11px] text-cream/55">
                  30-day: {formatInr(analytics.monthlySales)}
                </p>
              </div>
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">
                  Active / Pending Orders
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-cream">
                  {analytics.activeCount}
                </p>
                <p className="mt-1 text-xs text-flame">
                  {analytics.pendingCount} newly placed
                </p>
              </div>
              <div className="border border-white/10 bg-charcoal p-5">
                <p className="text-xs text-cream/60 uppercase">
                  Catering &amp; Reservations
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-cream">
                  {snapshot.cateringEnquiries.length} /{" "}
                  {snapshot.reservations.length}
                </p>
                <p className="mt-1 text-xs text-cream/55">
                  Catering enquiries / Table requests
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-white/10 bg-charcoal p-5">
                <h2 className="font-display text-2xl font-bold uppercase">
                  Popular Dishes (Based on Actual Sales)
                </h2>
                {analytics.popularItems.length === 0 ? (
                  <p className="mt-3 text-xs text-cream/60">
                    No recorded orders yet. Real item popularity appears here
                    once orders are placed.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-sm">
                    {analytics.popularItems.map((p) => (
                      <li
                        key={p.name}
                        className="flex justify-between border-b border-white/10 pb-2"
                      >
                        <span>{p.name}</span>
                        <strong className="text-gold">{p.qty} sold</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border border-white/10 bg-charcoal p-5">
                <h2 className="font-display text-2xl font-bold uppercase">
                  Recent Automation Event Bus ({snapshot.eventLogs.length})
                </h2>
                {snapshot.eventLogs.length === 0 ? (
                  <p className="mt-3 text-xs text-cream/60">
                    Order and catering events are recorded here.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-xs">
                    {snapshot.eventLogs.slice(0, 6).map((ev) => (
                      <li
                        key={ev.id}
                        className="flex justify-between border-b border-white/10 pb-1.5"
                      >
                        <span className="font-mono text-gold">
                          {ev.eventType}
                        </span>
                        <span className="text-cream/55">
                          {new Date(ev.createdAt).toLocaleTimeString("en-IN")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-6 border-t border-white/10 pt-4">
                <h3 className="font-display text-xl font-bold uppercase">
                  WhatsApp Notifications (
                  {snapshot.whatsappMessageLogs.length})
                </h3>
                <p className="mt-1 text-xs text-cream/55">
                  Provider: {(settingsForm.whatsappProvider ?? "meta").toUpperCase()} ·{" "}
                  {settingsForm.whatsappCloudApiEnabled
                    ? "notifications enabled"
                    : "notifications disabled"}
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="min-w-52 space-y-1 text-xs text-cream/65">
                    <span>Paid, verified test order with customer consent</span>
                    <select
                      value={
                        eligibleWhatsAppTestOrders.some(
                          (order) => order.orderCode === selectedWhatsAppOrderCode
                        )
                          ? selectedWhatsAppOrderCode
                          : eligibleWhatsAppTestOrders[0]?.orderCode ?? ""
                      }
                      onChange={(event) =>
                        setSelectedWhatsAppOrderCode(event.target.value)
                      }
                      className="w-full border border-white/15 bg-obsidian px-2 py-2 text-xs text-cream"
                    >
                      {eligibleWhatsAppTestOrders.length === 0 ? (
                        <option value="">No eligible test orders</option>
                      ) : (
                        eligibleWhatsAppTestOrders.map((order) => (
                          <option key={order.orderCode} value={order.orderCode}>
                            {order.orderCode} · {order.customerName}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleWhatsAppAction("test_message")}
                    disabled={
                      whatsappAction !== null ||
                      !snapshot.whatsappLogStorageAvailable ||
                      !settingsForm.whatsappCloudApiEnabled ||
                      settingsForm.whatsappProvider !== "twilio"
                    }
                    className="border border-gold/40 px-3 py-2 text-[10px] font-bold tracking-wider text-gold uppercase disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {whatsappAction === "test_message"
                      ? "Sending..."
                      : "Send test message"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWhatsAppAction("test_invoice")}
                    disabled={
                      whatsappAction !== null ||
                      !snapshot.whatsappLogStorageAvailable ||
                      !settingsForm.whatsappCloudApiEnabled ||
                      eligibleWhatsAppTestOrders.length === 0
                    }
                    className="border border-gold/40 px-3 py-2 text-[10px] font-bold tracking-wider text-gold uppercase disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {whatsappAction === "test_invoice"
                      ? "Sending..."
                      : "Send test PDF invoice"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWhatsAppAction("resend_invoice")}
                    disabled={
                      whatsappAction !== null ||
                      !snapshot.whatsappLogStorageAvailable ||
                      !settingsForm.whatsappCloudApiEnabled ||
                      eligibleWhatsAppTestOrders.length === 0
                    }
                    className="border border-white/20 px-3 py-2 text-[10px] font-bold tracking-wider text-cream uppercase disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {whatsappAction === "resend_invoice"
                      ? "Resending..."
                      : "Resend invoice"}
                  </button>
                </div>
                {!snapshot.whatsappLogStorageAvailable ? (
                  <p className="mt-3 text-xs text-gold/80">
                    Persistent WhatsApp logs are unavailable. Configure Supabase
                    and apply migrations 006–008 to enable delivery tracking.
                  </p>
                ) : snapshot.whatsappMessageLogs.length === 0 ? (
                  <p className="mt-3 text-xs text-cream/60">
                    No WhatsApp notifications have been attempted.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {snapshot.whatsappMessageLogs.slice(0, 8).map((message) => (
                      <li
                        key={message.id}
                        className="border-b border-white/10 pb-2"
                      >
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="font-mono text-gold">
                            {message.orderCode} ·{" "}
                            {message.eventType.replace(/_/g, " ")} ·{" "}
                            {message.provider.toUpperCase()}
                          </span>
                          <span
                            className={
                              message.status === "failed"
                                ? "font-bold text-mafia-red uppercase"
                                : message.status === "delivered" ||
                                    message.status === "read"
                                  ? "font-bold text-emerald-400 uppercase"
                                  : "font-bold text-cream/65 uppercase"
                            }
                          >
                            {message.status}
                          </span>
                        </div>
                        <p className="mt-1 text-cream/55">
                          {message.environment} ·{" "}
                          {message.templateName
                            ? `${message.templateName} · `
                            : ""}
                          {new Date(message.updatedAt).toLocaleString("en-IN")}
                          {message.recipientPhone
                            ? ` · +${message.recipientPhone.slice(0, 2)}••••${message.recipientPhone.slice(-4)}`
                            : ""}
                        </p>
                        {message.failureReason && (
                          <p className="mt-1 break-all text-cream/50">
                            {message.failureReason}
                          </p>
                        )}
                        {message.providerMessageId && (
                          <p className="mt-1 break-all font-mono text-cream/50">
                            Message SID: {message.providerMessageId}
                          </p>
                        )}
                        {message.retryCount > 0 && (
                          <p className="mt-1 text-cream/50">
                            Retry attempts: {message.retryCount}/3
                          </p>
                        )}
                        {message.retryable &&
                          message.retryCount < 3 &&
                          (message.status === "failed" ||
                            message.status === "skipped") && (
                            <button
                              type="button"
                              disabled={retryingWhatsAppId === message.id}
                              onClick={() =>
                                handleRetryWhatsAppMessage(message.id)
                              }
                              className="mt-2 border border-gold/40 px-2.5 py-1 text-[10px] font-bold tracking-wider text-gold uppercase hover:border-gold disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {retryingWhatsAppId === message.id
                                ? "Retrying..."
                                : "Retry notification"}
                            </button>
                          )}
                      </li>
                    ))}
                  </ul>
                )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS & BILLING */}
        {tab === "orders" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-charcoal p-5">
              <div className="flex flex-wrap gap-3">
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order ID, name, phone..."
                  className="border border-white/15 bg-obsidian px-3.5 py-2 text-xs text-cream focus:border-flame focus:outline-none"
                />
                <select
                  value={orderScopeFilter}
                  onChange={(e) =>
                    setOrderScopeFilter(e.target.value as typeof orderScopeFilter)
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream"
                >
                  <option value="all">All Orders</option>
                  <option value="live_ops">Live Operations Only</option>
                  <option value="test_only">Test Mode Only</option>
                </select>
                <select
                  value={orderStatusFilter}
                  onChange={(e) =>
                    setOrderStatusFilter(e.target.value as typeof orderStatusFilter)
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream"
                >
                  <option value="all">All Statuses</option>
                  {(
                    [
                      "placed",
                      "accepted",
                      "preparing",
                      "packed_ready",
                      "out_for_delivery",
                      "delivered",
                      "cancelled",
                    ] as const
                  ).map((s) => (
                    <option key={s} value={s}>
                      {ORDER_STAGE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <a
                href="/api/admin/orders?format=csv"
                className="inline-flex items-center gap-2 border border-gold/40 bg-obsidian px-4 py-2 text-xs font-bold text-gold uppercase hover:bg-gold hover:text-obsidian"
              >
                <Download className="h-4 w-4" /> Export CSV
              </a>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
                No orders match your filter.
              </div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="space-y-4 border border-white/10 bg-charcoal p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-bold text-gold">
                          {order.orderCode}
                        </span>
                        <span className="border border-white/15 bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase">
                          {order.orderType.replace("_", " ")}
                          {order.tableNumber ? ` (T${order.tableNumber})` : ""}
                        </span>
                        <span className="bg-mafia-red/25 px-2 py-0.5 text-[10px] font-bold text-flame uppercase">
                          {getStageLabelForOrder(order.status, order.orderType)}
                        </span>
                        <span className="border border-gold/30 px-2 py-0.5 text-[10px] font-bold text-gold uppercase">
                          {order.paymentStatus.replace("_", " ")}
                        </span>
                        {(order.isTestOrder || order.paymentMode === "test") && (
                          <span className="border border-flame/40 bg-flame/15 px-2 py-0.5 text-[10px] font-extrabold text-flame uppercase">
                            TEST MODE
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {order.customerName} • {order.customerPhone}
                      </p>
                      {(order.razorpayOrderId || order.razorpayPaymentId) && (
                        <p className="mt-0.5 font-mono text-[11px] text-emerald-300/90">
                          RZP Order: {order.razorpayOrderId ?? "—"} • Payment:{" "}
                          {order.razorpayPaymentId ?? "—"}
                        </p>
                      )}
                      {order.paymentFailureReason &&
                        order.paymentStatus !== "paid" && (
                          <p className="mt-0.5 text-[11px] text-mafia-red">
                            Payment Note: {order.paymentFailureReason}
                          </p>
                        )}
                      {order.deliveryAddress && (
                        <p className="text-xs text-cream/70">
                          {order.deliveryAddress}
                          {order.deliveryZoneName
                            ? ` (${order.deliveryZoneName})`
                            : ""}
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="font-display text-2xl font-bold text-gold">
                        {formatInr(order.totalInr)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewInvoiceOrder(order)}
                          className="inline-flex items-center gap-1 border border-gold/40 bg-obsidian px-2 py-1 text-[11px] font-bold text-gold hover:bg-gold hover:text-obsidian"
                        >
                          <Eye className="h-3 w-3" /> Preview
                        </button>
                        <a
                          href={`/api/orders/invoice?code=${encodeURIComponent(
                            order.orderCode
                          )}`}
                          download
                          className="inline-flex items-center gap-1 border border-white/20 bg-obsidian px-2 py-1 text-[11px] font-bold text-cream/85 hover:border-gold hover:text-gold"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </a>
                        <Link
                          href={`/invoice/${order.orderCode}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs font-bold text-cream/80 underline hover:text-gold"
                        >
                          <FileText className="h-3 w-3" /> {order.invoiceNumber}
                        </Link>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-3 text-xs text-cream/80">
                    {order.items.map((i, idx) => (
                      <span key={idx} className="mr-4 inline-block">
                        • {i.name} × {i.quantity} (
                        {formatInr(i.unitPriceInr * i.quantity)})
                      </span>
                    ))}
                  </div>

                  {/* Stage Controls + Rider Assignment + Payment Recording */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(order.orderType === "delivery"
                        ? ([
                            "placed",
                            "accepted",
                            "preparing",
                            "packed_ready",
                            "out_for_delivery",
                            "delivered",
                            "cancelled",
                          ] as const)
                        : ([
                            "placed",
                            "accepted",
                            "preparing",
                            "packed_ready",
                            "delivered",
                            "cancelled",
                          ] as const)
                      ).map((st) => {
                        const isCurrent = order.status === st;
                        const allowedNext = getAllowedNextStatuses(
                          order.orderType,
                          order.status,
                          "admin"
                        );
                        const canTransition = allowedNext.includes(st);
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={!isCurrent && !canTransition}
                            onClick={() =>
                              handleOrderPatch(order.id, { status: st })
                            }
                            className={`border px-2.5 py-1.5 text-[10px] font-bold uppercase ${
                              isCurrent
                                ? "border-flame bg-flame text-obsidian"
                                : canTransition
                                ? "border-gold/50 bg-obsidian text-gold hover:border-gold"
                                : "border-white/10 bg-obsidian/50 text-cream/35 disabled:cursor-not-allowed"
                            }`}
                          >
                            {getStageLabelForOrder(st, order.orderType)}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.orderType === "delivery" &&
                        snapshot.riders.length > 0 && (
                          <select
                            value={order.assignedRiderId ?? ""}
                            onChange={(e) => {
                              if (e.target.value) {
                                handleOrderPatch(order.id, {
                                  assignedRiderId: e.target.value,
                                });
                              }
                            }}
                            className="border border-white/15 bg-obsidian px-2.5 py-1.5 text-xs text-cream"
                          >
                            <option value="">Assign Rider...</option>
                            {snapshot.riders.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({r.isAvailable ? "Free" : "Busy"})
                              </option>
                            ))}
                          </select>
                        )}

                      {order.paymentStatus !== "paid" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOrderPatch(order.id, {
                              paymentStatus: "paid",
                              paymentReference: `OFFLINE-${admin.email}`,
                            })
                          }
                          className="border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-[10px] font-bold text-emerald-300 uppercase hover:bg-emerald-900"
                        >
                          Mark Offline Paid
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}

            {/* Payment Management & Razorpay Test Transaction Log */}
            <div className="border border-white/10 bg-charcoal p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <h3 className="font-display text-xl font-bold uppercase text-gold">
                  Payment Management &amp; Razorpay Test Audit Log (
                  {(snapshot.paymentTransactions ?? []).length})
                </h3>
                <span className="border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[10px] font-bold text-gold uppercase">
                  TEST MODE ONLY
                </span>
              </div>
              {(snapshot.paymentTransactions ?? []).length === 0 ? (
                <p className="mt-4 text-xs text-cream/55">
                  No Razorpay test checkout events recorded yet.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-cream/50 uppercase">
                        <th className="py-2 pr-3">Ref</th>
                        <th className="py-2 pr-3">Purpose</th>
                        <th className="py-2 pr-3">Event</th>
                        <th className="py-2 pr-3">RZP Order / Payment ID</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {(snapshot.paymentTransactions ?? []).slice(0, 25).map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2 pr-3 font-mono font-bold text-gold">
                            {tx.referenceCode}
                          </td>
                          <td className="py-2 pr-3 uppercase">{tx.purpose}</td>
                          <td className="py-2 pr-3 font-mono">{tx.eventType}</td>
                          <td className="py-2 pr-3 font-mono text-[11px] text-cream/75">
                            {tx.razorpayOrderId}
                            {tx.razorpayPaymentId
                              ? ` / ${tx.razorpayPaymentId}`
                              : ""}
                          </td>
                          <td className="py-2 pr-3">
                            {formatInr(tx.amountPaise / 100)}
                          </td>
                          <td className="py-2 uppercase">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold ${
                                tx.status === "captured"
                                  ? "bg-emerald-950 text-emerald-300"
                                  : tx.status === "failed" ||
                                    tx.status === "cancelled"
                                  ? "bg-mafia-red/25 text-flame"
                                  : "bg-gold/15 text-gold"
                              }`}
                            >
                              {tx.status}
                              {tx.signatureVerified ? " ✓" : ""}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MENU MANAGEMENT */}
        {tab === "menu" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-charcoal p-5">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase">
                  Menu, Price Approval &amp; Mood Tags
                </h2>
                <p className="text-xs text-cream/65">
                  Owner price approval workflow: confirm exact ₹ prices and
                  verify each item below so dishes graduate from Sample / Test
                  Mode to live production ordering.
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
                          : "Live Mode: Verified Items Only",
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
                      moodTags: [],
                      spiceLevel: "Medium",
                      ingredients: [],
                      allergens: [],
                      allergensConfirmed: false,
                      builderEligible: false,
                      builderGroups: [],
                      comboRole: null,
                    })
                  }
                  className="inline-flex items-center gap-2 bg-mafia-red px-4 py-2.5 text-xs font-bold tracking-wider text-cream uppercase hover:bg-flame"
                >
                  <Plus className="h-4 w-4" /> Add Dish
                </button>
              </div>
            </div>

            <form
              onSubmit={handleAddCategory}
              className="flex flex-wrap items-center gap-3 border border-white/10 bg-charcoal/60 p-4"
            >
              <span className="text-xs font-bold uppercase text-cream/70">
                Categories ({snapshot.categories.length}):
              </span>
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category..."
                className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream"
              />
              <button
                type="submit"
                className="border border-white/20 bg-obsidian px-4 py-2 text-xs font-bold uppercase hover:border-flame"
              >
                Add Category
              </button>
            </form>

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
                        <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold uppercase">
                          <span
                            className={`px-1.5 py-0.5 ${
                              item.isVerified && !item.isDemo
                                ? "bg-emerald-900/60 text-emerald-300"
                                : "bg-gold/15 text-gold"
                            }`}
                          >
                            {item.isVerified && !item.isDemo
                              ? "Verified"
                              : "Sample"}
                          </span>
                          <span className="bg-white/10 px-1.5 py-0.5">
                            {item.spiceLevel}
                          </span>
                        </div>
                      </div>
                    </div>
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
                        {item.isAvailable ? "Mark Out" : "Available"}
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
                          className="border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1.5 text-[10px] font-bold text-emerald-300 uppercase"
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
                        className="border border-white/15 p-1.5 text-cream/60 hover:text-mafia-red"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Swiggy Listing Import Review Queue */}
            {snapshot.menuImportQueue.filter(
              (q) => q.status === "awaiting_owner_approval"
            ).length > 0 && (
              <div className="space-y-3 border border-gold/35 bg-charcoal p-5">
                <div>
                  <h3 className="font-display text-2xl font-bold text-gold uppercase">
                    Swiggy Sigra Menu Review Queue
                  </h3>
                  <p className="text-xs text-cream/70">
                    Categories referenced from Swiggy (rest1046425). Enter the
                    confirmed dish name and ₹ price before publishing to the live
                    menu. Existing prices are never overwritten automatically.
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {snapshot.menuImportQueue
                    .filter((q) => q.status === "awaiting_owner_approval")
                    .map((cand) => {
                      const d = importDrafts[cand.id] ?? {
                        name: "",
                        priceInr: "",
                        description: cand.suggestedDescription,
                      };
                      return (
                        <div
                          key={cand.id}
                          className="space-y-2 border border-white/10 bg-obsidian p-4 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-flame uppercase">
                              Category: {cand.categoryName}
                            </span>
                            <a
                              href={cand.sourceListingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-gold underline"
                            >
                              Swiggy Ref
                            </a>
                          </div>
                          <input
                            type="text"
                            placeholder={`Confirmed ${cand.categoryName} dish name...`}
                            value={d.name}
                            onChange={(e) =>
                              setImportDrafts((p) => ({
                                ...p,
                                [cand.id]: { ...d, name: e.target.value },
                              }))
                            }
                            className="w-full border border-white/15 bg-charcoal px-2.5 py-2"
                          />
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min={1}
                              placeholder="Confirmed Price ₹"
                              value={d.priceInr}
                              onChange={(e) =>
                                setImportDrafts((p) => ({
                                  ...p,
                                  [cand.id]: { ...d, priceInr: e.target.value },
                                }))
                              }
                              className="w-36 border border-white/15 bg-charcoal px-2.5 py-2"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch("/api/admin/media", {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    kind: "swiggy_import",
                                    id: cand.id,
                                    action: "approve",
                                    name: d.name,
                                    categoryName: cand.categoryName,
                                    categorySlug: cand.categorySlug,
                                    description: d.description,
                                    priceInr: Number(d.priceInr),
                                    isVeg: cand.isVeg,
                                  }),
                                });
                                const out = await res.json();
                                if (!res.ok) {
                                  pushToast({
                                    type: "error",
                                    title: "Approval Required",
                                    description: out.error,
                                  });
                                  return;
                                }
                                pushToast({
                                  type: "success",
                                  title: `Published ${d.name}`,
                                });
                                await refreshDashboard();
                              }}
                              className="bg-emerald-600 px-3 py-2 font-bold text-white uppercase hover:bg-emerald-500"
                            >
                              Approve &amp; Publish
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch("/api/admin/media", {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    kind: "swiggy_import",
                                    id: cand.id,
                                    action: "dismiss",
                                  }),
                                });
                                await refreshDashboard();
                              }}
                              className="border border-white/15 px-3 py-2 font-bold uppercase"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MEDIA & PHOTO ASSET MANAGEMENT */}
        {tab === "media" && (
          <div className="space-y-6">
            <div className="grid gap-4 border border-white/10 bg-charcoal p-6 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-gold uppercase">
                  Hero Photograph URL (Real Outlet Photo)
                </label>
                <input
                  type="text"
                  value={settingsForm.heroImageUrl}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      heroImageUrl: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gold uppercase">
                  Exterior / Entrance Photograph URL
                </label>
                <input
                  type="text"
                  value={settingsForm.exteriorImageUrl}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      exteriorImageUrl: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="bg-mafia-red px-5 py-2.5 text-xs font-bold uppercase hover:bg-flame"
                >
                  Save Hero &amp; Exterior Images
                </button>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/admin/media", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(mediaForm),
                });
                const data = await res.json();
                if (!res.ok) {
                  pushToast({
                    type: "error",
                    title: "Media Error",
                    description: data.error,
                  });
                  return;
                }
                setMediaForm({
                  ...mediaForm,
                  title: "",
                  imageUrl: "",
                  altText: "",
                });
                pushToast({
                  type: "success",
                  title: "Media Asset Added to Registry",
                });
                await refreshDashboard();
              }}
              className="space-y-4 border border-white/10 bg-charcoal p-6 text-xs"
            >
              <h2 className="font-display text-2xl font-bold uppercase">
                Upload &amp; Register Restaurant Photography
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Photo Title (e.g. Sigra Entrance)"
                  value={mediaForm.title}
                  onChange={(e) =>
                    setMediaForm({ ...mediaForm, title: e.target.value })
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2"
                />
                <select
                  value={mediaForm.imageCategory}
                  onChange={(e) =>
                    setMediaForm({
                      ...mediaForm,
                      imageCategory: e.target.value as MediaAssetCategory,
                    })
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2"
                >
                  {(
                    [
                      "Hero",
                      "Our Food",
                      "Our Space",
                      "Dining Experience",
                      "Behind the Scenes",
                      "Catering Events",
                      "Exterior",
                    ] as const
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Sort Order"
                  value={mediaForm.sortOrder}
                  onChange={(e) =>
                    setMediaForm({
                      ...mediaForm,
                      sortOrder: Number(e.target.value),
                    })
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  placeholder="Image URL or upload original photo..."
                  value={mediaForm.imageUrl}
                  onChange={(e) =>
                    setMediaForm({ ...mediaForm, imageUrl: e.target.value })
                  }
                  className="flex-1 border border-white/15 bg-obsidian px-3 py-2"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 border border-gold/40 bg-obsidian px-4 py-2 font-bold text-gold uppercase">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Original</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const fd = new FormData();
                      fd.append("file", f);
                      const up = await fetch("/api/admin/upload", {
                        method: "POST",
                        body: fd,
                      });
                      const out = await up.json();
                      if (up.ok) {
                        setMediaForm((prev) => ({
                          ...prev,
                          imageUrl: out.imageUrl,
                        }));
                        pushToast({ type: "success", title: "Photo Uploaded" });
                      } else {
                        pushToast({
                          type: "error",
                          title: "Upload Failed",
                          description: out.error,
                        });
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Original Source URL"
                  value={mediaForm.originalSourceUrl}
                  onChange={(e) =>
                    setMediaForm({
                      ...mediaForm,
                      originalSourceUrl: e.target.value,
                    })
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Accessible Alt Description"
                  value={mediaForm.altText}
                  onChange={(e) =>
                    setMediaForm({ ...mediaForm, altText: e.target.value })
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2"
                />
                <select
                  value={mediaForm.permissionStatus}
                  onChange={(e) =>
                    setMediaForm({
                      ...mediaForm,
                      permissionStatus: e.target
                        .value as MediaPermissionStatus,
                    })
                  }
                  className="border border-white/15 bg-obsidian px-3 py-2"
                >
                  <option value="authorized_owner">
                    Authorized Owner Asset
                  </option>
                  <option value="google_places_api">Google Places API</option>
                  <option value="illustrative_pending_owner_upload">
                    Illustrative (Pending Upload)
                  </option>
                </select>
              </div>

              <button
                type="submit"
                className="bg-mafia-red px-5 py-2.5 font-bold uppercase hover:bg-flame"
              >
                Add Media Asset
              </button>
            </form>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {snapshot.mediaAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between border border-white/10 bg-charcoal p-4 text-xs"
                >
                  <div>
                    <div className="relative aspect-[16/10] overflow-hidden border border-white/10 bg-obsidian">
                      <Image
                        src={asset.imageUrl}
                        alt={asset.altText || asset.title}
                        fill
                        sizes="300px"
                        className="object-cover"
                      />
                    </div>
                    <p className="mt-3 font-display text-xl font-bold uppercase">
                      {asset.title}
                    </p>
                    <p className="text-[11px] text-flame uppercase">
                      {asset.imageCategory} • Order #{asset.sortOrder}
                    </p>
                    <p className="mt-1 text-[11px] text-cream/60 break-all">
                      Source: {asset.originalSourceUrl}
                    </p>
                    <p className="text-[11px] text-cream/60">
                      Outlet: {asset.restaurantOutlet}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase">
                      <span className="border border-white/15 px-1.5 py-0.5">
                        {asset.permissionStatus.replace(/_/g, " ")}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 ${
                          asset.approvalStatus === "approved"
                            ? "bg-emerald-900/60 text-emerald-300"
                            : "bg-gold/15 text-gold"
                        }`}
                      >
                        {asset.approvalStatus.replace("_", " ")}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    {asset.approvalStatus !== "approved" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/admin/media", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              ...asset,
                              approvalStatus: "approved",
                              permissionStatus: "authorized_owner",
                            }),
                          });
                          await refreshDashboard();
                        }}
                        className="border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 text-[10px] font-bold text-emerald-300 uppercase"
                      >
                        Approve Asset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/media?id=${asset.id}`, {
                          method: "DELETE",
                        });
                        await refreshDashboard();
                      }}
                      className="border border-white/15 px-2.5 py-1 text-[10px] font-bold uppercase hover:text-mafia-red"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DELIVERY & RIDERS */}
        {tab === "delivery" && (
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-4 border border-white/10 bg-charcoal p-6">
              <h2 className="font-display text-2xl font-bold uppercase">
                Delivery Zones ({settingsForm.deliveryZones.length})
              </h2>
              <div className="space-y-2.5">
                {settingsForm.deliveryZones.map((zone) => (
                  <div
                    key={zone.id}
                    className="flex items-center justify-between border border-white/10 bg-obsidian p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-cream">{zone.name}</p>
                      <p className="text-cream/60">
                        {zone.areas} • {zone.pincode} • ~{zone.estimatedMinutes}{" "}
                        mins • {formatInr(zone.feeInr)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={handleAddDeliveryZone}
                className="space-y-3 border-t border-white/10 pt-4 text-xs"
              >
                <p className="font-bold text-gold uppercase">Add New Zone</p>
                <input
                  type="text"
                  required
                  placeholder="Zone Name (e.g. Lanka / BHU)"
                  value={zoneForm.name}
                  onChange={(e) =>
                    setZoneForm({ ...zoneForm, name: e.target.value })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Covered Areas"
                  value={zoneForm.areas}
                  onChange={(e) =>
                    setZoneForm({ ...zoneForm, areas: e.target.value })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Pincode"
                    value={zoneForm.pincode}
                    onChange={(e) =>
                      setZoneForm({ ...zoneForm, pincode: e.target.value })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Fee ₹"
                    value={zoneForm.feeInr}
                    onChange={(e) =>
                      setZoneForm({
                        ...zoneForm,
                        feeInr: Number(e.target.value),
                      })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="ETA mins"
                    value={zoneForm.estimatedMinutes}
                    onChange={(e) =>
                      setZoneForm({
                        ...zoneForm,
                        estimatedMinutes: Number(e.target.value),
                      })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-mafia-red px-4 py-2 font-bold uppercase hover:bg-flame"
                >
                  Add Zone
                </button>
              </form>
            </div>

            <div className="space-y-4 border border-white/10 bg-charcoal p-6">
              <h2 className="font-display text-2xl font-bold uppercase">
                Delivery Riders ({snapshot.riders.length})
              </h2>
              <div className="space-y-2.5">
                {snapshot.riders.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between border border-white/10 bg-obsidian p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-cream">{r.name}</p>
                      <p className="text-cream/60">
                        {r.phone} • {r.vehicle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleRider(r)}
                      className={`px-3 py-1 font-bold uppercase ${
                        r.isAvailable
                          ? "bg-emerald-900/60 text-emerald-300"
                          : "bg-white/10 text-cream/60"
                      }`}
                    >
                      {r.isAvailable ? "Available" : "Offline"}
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddRider}
                className="space-y-3 border-t border-white/10 pt-4 text-xs"
              >
                <p className="font-bold text-gold uppercase">
                  Add Delivery Rider (For /rider Panel Login)
                </p>
                <input
                  type="text"
                  required
                  placeholder="Rider Name"
                  value={riderForm.name}
                  onChange={(e) =>
                    setRiderForm({ ...riderForm, name: e.target.value })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    placeholder="10-digit Mobile"
                    value={riderForm.phone}
                    onChange={(e) =>
                      setRiderForm({ ...riderForm, phone: e.target.value })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                  <input
                    type="password"
                    required
                    minLength={4}
                    placeholder="4+ Digit Access PIN"
                    value={riderForm.accessPin}
                    onChange={(e) =>
                      setRiderForm({ ...riderForm, accessPin: e.target.value })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-mafia-red px-4 py-2 font-bold uppercase hover:bg-flame"
                >
                  Create Rider Account
                </button>
              </form>
            </div>
          </div>
        )}

        {/* CATERING ENQUIRIES & QUOTATIONS */}
        {tab === "catering" && (
          <div className="space-y-4">
            <div className="border border-white/10 bg-charcoal p-5">
              <h2 className="font-display text-2xl font-bold uppercase">
                Catering Enquiries &amp; Quotations (
                {snapshot.cateringEnquiries.length})
              </h2>
            </div>

            {snapshot.cateringEnquiries.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
                No catering enquiries submitted yet.
              </div>
            ) : (
              snapshot.cateringEnquiries.map((enq) => {
                const draft = quoteDrafts[enq.id] ?? {
                  label: "Per Plate Buffet Package",
                  quantity: enq.guestCount,
                  unitPriceInr: 450,
                };
                return (
                  <div
                    key={enq.id}
                    className="space-y-4 border border-gold/30 bg-charcoal p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="font-mono text-sm font-bold text-gold">
                          {enq.enquiryCode}
                        </span>
                        <span className="ml-2 border border-gold/40 bg-obsidian px-2 py-0.5 text-[10px] font-bold text-gold uppercase">
                          {enq.status.replace("_", " ")}
                        </span>
                        <h3 className="mt-1 font-display text-2xl font-bold uppercase">
                          {enq.eventType} — {enq.guestCount} Guests
                        </h3>
                        <p className="text-xs text-cream/75">
                          {enq.customerName} ({enq.customerPhone}) •{" "}
                          {enq.eventDate} • {enq.eventLocation}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl font-bold text-gold">
                          {formatInr(enq.quotationTotalInr)}
                        </p>
                        <p className="text-[11px] text-cream/55">
                          {enq.quotationNumber ?? "No quotation yet"} •{" "}
                          {enq.advancePaymentStatus}
                        </p>
                        <Link
                          href={`/catering/quotation/${enq.enquiryCode}`}
                          target="_blank"
                          className="mt-2 inline-block border border-gold/40 bg-obsidian px-2.5 py-1 text-[10px] font-bold tracking-wider text-gold uppercase hover:bg-gold hover:text-obsidian"
                        >
                          Print / PDF Quotation →
                        </Link>
                      </div>
                    </div>

                    {/* Workflow Status */}
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          "enquiry_received",
                          "under_review",
                          "quotation_sent",
                          "customer_approved",
                          "booking_confirmed",
                          "event_completed",
                        ] as const
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            handleCateringPatch(enq.id, { status: st })
                          }
                          className={`border px-2.5 py-1 text-[10px] font-bold uppercase ${
                            enq.status === st
                              ? "border-gold bg-gold text-obsidian"
                              : "border-white/15 bg-obsidian text-cream/75"
                          }`}
                        >
                          {st.replace("_", " ")}
                        </button>
                      ))}
                    </div>

                    {/* Quotation Builder */}
                    <div className="border-t border-white/10 pt-3 text-xs space-y-2">
                      {enq.quotationItems.map((line, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>
                            {line.label} × {line.quantity}
                          </span>
                          <span className="text-gold">
                            {formatInr(line.quantity * line.unitPriceInr)}
                          </span>
                        </div>
                      ))}

                      <div className="flex flex-wrap gap-2 pt-2">
                        <input
                          type="text"
                          value={draft.label}
                          onChange={(e) =>
                            setQuoteDrafts((p) => ({
                              ...p,
                              [enq.id]: { ...draft, label: e.target.value },
                            }))
                          }
                          placeholder="Line item"
                          className="flex-1 border border-white/15 bg-obsidian px-2.5 py-1.5"
                        />
                        <input
                          type="number"
                          value={draft.quantity}
                          onChange={(e) =>
                            setQuoteDrafts((p) => ({
                              ...p,
                              [enq.id]: {
                                ...draft,
                                quantity: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-20 border border-white/15 bg-obsidian px-2.5 py-1.5"
                        />
                        <input
                          type="number"
                          value={draft.unitPriceInr}
                          onChange={(e) =>
                            setQuoteDrafts((p) => ({
                              ...p,
                              [enq.id]: {
                                ...draft,
                                unitPriceInr: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-24 border border-white/15 bg-obsidian px-2.5 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleCateringPatch(enq.id, {
                              quotationItems: [...enq.quotationItems, draft],
                            })
                          }
                          className="bg-gold px-3 py-1.5 font-bold text-obsidian uppercase"
                        >
                          + Add Line
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* QR TABLES & COUPONS */}
        {tab === "tables_coupons" && (
          <div className="grid gap-8 lg:grid-cols-2">
            {/* QR Tables */}
            <div className="space-y-4 border border-white/10 bg-charcoal p-6">
              <h2 className="font-display text-2xl font-bold uppercase">
                Smart QR Table Ordering ({snapshot.tables.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {snapshot.tables.map((t) => {
                  const tableUrl = `${originUrl}/table/${t.tableNumber}?token=${t.token}`;
                  const qrUri = qrMatrixToSvgDataUri(tableUrl);
                  return (
                    <div
                      key={t.id}
                      className="border border-white/10 bg-obsidian p-4 text-center"
                    >
                      <Image
                        src={qrUri}
                        alt={`QR Code for ${t.label}`}
                        width={144}
                        height={144}
                        unoptimized
                        className="mx-auto h-36 w-36 border border-white/15"
                      />
                      <p className="mt-3 font-display text-xl font-bold uppercase">
                        {t.label}
                      </p>
                      <p className="text-[11px] text-cream/60">
                        Seats: {t.seats} • Token: {t.token}
                      </p>
                      <Link
                        href={`/table/${t.tableNumber}?token=${t.token}`}
                        target="_blank"
                        className="mt-2 inline-block text-xs font-bold text-gold underline"
                      >
                        Open Table Menu →
                      </Link>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSaveTable}
                className="flex flex-wrap gap-2 border-t border-white/10 pt-4 text-xs"
              >
                <input
                  type="text"
                  required
                  placeholder="Table #"
                  value={tableForm.tableNumber}
                  onChange={(e) =>
                    setTableForm({ ...tableForm, tableNumber: e.target.value })
                  }
                  className="w-20 border border-white/15 bg-obsidian px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Label (e.g. Table 05 Patio)"
                  value={tableForm.label}
                  onChange={(e) =>
                    setTableForm({ ...tableForm, label: e.target.value })
                  }
                  className="flex-1 border border-white/15 bg-obsidian px-3 py-2"
                />
                <button
                  type="submit"
                  className="bg-mafia-red px-4 py-2 font-bold uppercase"
                >
                  Add Table QR
                </button>
              </form>
            </div>

            {/* Coupons */}
            <div className="space-y-4 border border-white/10 bg-charcoal p-6">
              <h2 className="font-display text-2xl font-bold uppercase">
                Coupon Manager ({snapshot.coupons.length})
              </h2>
              <div className="space-y-2.5">
                {snapshot.coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between border border-white/10 bg-obsidian p-3.5 text-xs"
                  >
                    <div>
                      <p className="flex items-center gap-1.5 font-mono text-sm font-bold text-gold">
                        <Tag className="h-3.5 w-3.5" /> {c.code}
                      </p>
                      <p className="text-cream/65">
                        {c.discountType === "percent"
                          ? `${c.discountValue}% off`
                          : `${formatInr(c.discountValue)} off`}{" "}
                        • Min order {formatInr(c.minOrderInr)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/coupons?id=${c.id}`, {
                          method: "DELETE",
                        });
                        await refreshDashboard();
                      }}
                      className="text-cream/55 hover:text-mafia-red"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSaveCoupon}
                className="space-y-3 border-t border-white/10 pt-4 text-xs"
              >
                <p className="font-bold text-gold uppercase">Create Coupon</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="CODE (e.g. SIGRA10)"
                    value={couponForm.code}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, code: e.target.value })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2 uppercase"
                  />
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountType: e.target.value as "percent" | "flat",
                      })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat (₹)</option>
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    placeholder="Value"
                    value={couponForm.discountValue}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountValue: Number(e.target.value),
                      })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Min Order ₹"
                    value={couponForm.minOrderInr}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        minOrderInr: Number(e.target.value),
                      })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Max Cap ₹"
                    value={couponForm.maxDiscountInr}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        maxDiscountInr: Number(e.target.value),
                      })
                    }
                    className="border border-white/15 bg-obsidian px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-mafia-red px-4 py-2 font-bold uppercase"
                >
                  Save Coupon
                </button>
              </form>
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {tab === "customers" && (
          <div className="space-y-4 border border-white/10 bg-charcoal p-6">
            <h2 className="font-display text-2xl font-bold uppercase">
              Customers &amp; Mafia Club ({snapshot.customers.length})
            </h2>
            {snapshot.customers.length === 0 ? (
              <p className="text-sm text-cream/60">
                Registered customers and order guests appear here automatically.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {snapshot.customers.map((c) => (
                  <div
                    key={c.id}
                    className="border border-white/10 bg-obsidian p-4 text-xs"
                  >
                    <p className="text-sm font-bold text-cream">
                      {c.name} ({c.phone})
                    </p>
                    <p className="mt-1 text-gold">
                      Tier: {c.tier} • Referral: {c.referralCode}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* RESERVATIONS */}
        {tab === "reservations" && (
          <div className="space-y-4">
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
                    <span className="font-mono text-sm font-bold text-gold">
                      {res.reservationCode}
                    </span>
                    <span className="ml-2 border border-white/15 bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase">
                      {res.status.replace("_", " ")}
                    </span>
                    <p className="mt-1 text-sm font-semibold">
                      {res.customerName} ({res.customerPhone}) —{" "}
                      {res.guestCount} Guests
                    </p>
                    <p className="text-xs text-cream/70">
                      {res.reservationDate} at{" "}
                      {formatTime12h(res.reservationTime)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleReservationStatus(res.id, "confirmed")
                      }
                      className="inline-flex items-center gap-1 border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-300 uppercase"
                    >
                      <Check className="h-3.5 w-3.5" /> Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleReservationStatus(res.id, "rejected")
                      }
                      className="border border-mafia-red/40 bg-mafia-red/15 px-3 py-2 text-xs font-bold uppercase"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* REVIEWS */}
        {tab === "reviews" && (
          <div className="space-y-4">
            {snapshot.reviews.length === 0 ? (
              <div className="border border-white/10 bg-charcoal p-10 text-center text-sm text-cream/60">
                No customer feedback submissions yet.
              </div>
            ) : (
              snapshot.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="space-y-3 border border-white/10 bg-charcoal p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {rev.reviewerName} • {rev.rating}/5 Stars ({rev.visitType})
                    </p>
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
                  <p className="text-sm text-cream/85">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div className="flex gap-2">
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
                      placeholder="Official management response..."
                      className="flex-1 border border-white/15 bg-obsidian px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleReviewUpdate(rev.id, {
                          managementResponse:
                            replyDrafts[rev.id] ?? rev.managementResponse ?? "",
                        })
                      }
                      className="bg-mafia-red px-4 py-2 text-xs font-bold uppercase"
                    >
                      Save Reply
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* SETTINGS */}
        {tab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="space-y-6 border border-white/10 bg-charcoal p-6"
          >
            <h2 className="font-display text-2xl font-bold uppercase">
              Storefront, Payments, Socials &amp; Automation Settings
            </h2>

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
                  Minimum Delivery Order (₹)
                </label>
                <input
                  type="number"
                  value={settingsForm.minOrderInr}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      minOrderInr: Number(e.target.value),
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Combo Discount (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={settingsForm.comboDiscountPercent}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      comboDiscountPercent: Number(e.target.value),
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Google Analytics ID (GA4, Optional)
                </label>
                <input
                  type="text"
                  placeholder="G-XXXXXXXXXX"
                  value={settingsForm.gaMeasurementId}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      gaMeasurementId: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Google Place ID (Optional, for Places API)
                </label>
                <input
                  type="text"
                  placeholder="ChIJ..."
                  value={settingsForm.googlePlaceId}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      googlePlaceId: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Meta Pixel ID (Optional)
                </label>
                <input
                  type="text"
                  value={settingsForm.metaPixelId}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      metaPixelId: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.codEnabled}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      codEnabled: e.target.checked,
                    })
                  }
                />
                <span>Enable Cash on Delivery (COD)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.requireDeliveryOtp}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      requireDeliveryOtp: e.target.checked,
                    })
                  }
                />
                <span>Require 4-Digit Delivery OTP</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.loyaltyEnabled}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      loyaltyEnabled: e.target.checked,
                    })
                  }
                />
                <span>Enable Mafia Club Loyalty Rewards</span>
              </label>
              <label className="flex items-center gap-2">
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
                <span>Confirm WhatsApp Ordering (+91 6387318802)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.whatsappCloudApiEnabled}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      whatsappCloudApiEnabled: e.target.checked,
                    })
                  }
                />
                <span>Enable WhatsApp Notifications</span>
              </label>
              <label className="space-y-1">
                <span>WhatsApp provider</span>
                <select
                  value={settingsForm.whatsappProvider ?? "meta"}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      whatsappProvider:
                        e.target.value === "twilio" ? "twilio" : "meta",
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2 text-sm"
                >
                  <option value="meta">Meta Cloud API</option>
                  <option value="twilio">Twilio WhatsApp Sandbox</option>
                </select>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settingsForm.kitchenSoundEnabled}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      kitchenSoundEnabled: e.target.checked,
                    })
                  }
                />
                <span>Kitchen Display Sound Alerts</span>
              </label>
            </div>

            <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2 text-xs">
              <div className="space-y-1.5">
                <label className="flex items-center gap-2">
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
                  className="w-full border border-white/15 bg-obsidian px-3 py-2"
                />
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settingsForm.facebookVerified}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        facebookVerified: e.target.checked,
                      })
                    }
                  />
                  <span>Facebook Verified</span>
                </label>
                <input
                  type="url"
                  placeholder="https://facebook.com/..."
                  value={settingsForm.facebookUrl}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      facebookUrl: e.target.value,
                    })
                  }
                  className="w-full border border-white/15 bg-obsidian px-3 py-2"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="bg-mafia-red px-7 py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase hover:bg-flame disabled:opacity-50"
            >
              {savingSettings ? "Saving..." : "Save Settings"}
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
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-white/15 bg-obsidian p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-2xl font-bold uppercase">
                {editingItem.id ? "Edit Dish" : "Add Dish"}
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
                  className="w-full border border-white/15 bg-charcoal px-3 py-2 text-sm"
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
                  className="w-full border border-white/15 bg-charcoal px-3 py-2 text-sm"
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
                  Price (₹) *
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
                  className="w-full border border-white/15 bg-charcoal px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Spice Level
                </label>
                <select
                  value={editingItem.spiceLevel ?? "Medium"}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      spiceLevel: e.target.value as MenuItem["spiceLevel"],
                    })
                  }
                  className="w-full border border-white/15 bg-charcoal px-3 py-2 text-sm"
                >
                  <option value="Mild">Mild</option>
                  <option value="Medium">Medium</option>
                  <option value="Spicy">Spicy</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-cream/75">
                  Combo Role
                </label>
                <select
                  value={editingItem.comboRole ?? ""}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      comboRole: (e.target.value || null) as MenuItem["comboRole"],
                    })
                  }
                  className="w-full border border-white/15 bg-charcoal px-3 py-2 text-sm"
                >
                  <option value="">None</option>
                  <option value="main">Main Dish</option>
                  <option value="side">Side / Bread</option>
                  <option value="beverage">Beverage</option>
                  <option value="dessert">Dessert</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-cream/75">
                  Mood Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {MOOD_LIST.map((tag) => {
                    const active = (editingItem.moodTags ?? []).includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const cur = editingItem.moodTags ?? [];
                          setEditingItem({
                            ...editingItem,
                            moodTags: active
                              ? cur.filter((t) => t !== tag)
                              : [...cur, tag],
                          });
                        }}
                        className={`border px-2.5 py-1 text-[10px] font-bold uppercase ${
                          active
                            ? "border-flame bg-flame/20 text-cream"
                            : "border-white/15 bg-charcoal text-cream/60"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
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
                  className="w-full border border-white/15 bg-charcoal px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs text-cream/75">
                  Image URL or Upload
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
                  <label className="inline-flex cursor-pointer items-center gap-1.5 border border-white/20 bg-charcoal px-3 py-2 text-xs font-bold uppercase">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingImage ? "..." : "Upload"}</span>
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
                <span>Veg</span>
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
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingItem.allergensConfirmed ?? false}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      allergensConfirmed: e.target.checked,
                    })
                  }
                />
                <span>Allergens Confirmed</span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full bg-mafia-red py-3 text-xs font-bold tracking-[0.16em] uppercase hover:bg-flame"
            >
              Save Dish
            </button>
          </form>
        </div>
      )}
      {previewInvoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-obsidian/90 p-4 py-8 backdrop-blur-sm">
          <div className="w-full max-w-3xl space-y-3">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border border-white/15 bg-charcoal p-3.5">
              <div>
                <p className="text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
                  Admin Invoice Preview
                </p>
                <p className="font-mono text-xs text-cream">
                  {previewInvoiceOrder.invoiceNumber} •{" "}
                  {previewInvoiceOrder.orderCode}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/api/orders/invoice?code=${encodeURIComponent(
                    previewInvoiceOrder.orderCode
                  )}`}
                  download
                  className="inline-flex items-center gap-1.5 border border-white/20 bg-obsidian px-3 py-1.5 text-xs font-bold uppercase hover:border-gold hover:text-gold"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </a>
                <Link
                  href={`/invoice/${previewInvoiceOrder.orderCode}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 bg-gold px-3.5 py-1.5 text-xs font-extrabold text-obsidian uppercase hover:bg-cream"
                >
                  <Printer className="h-3.5 w-3.5" /> Full Print View
                </Link>
                <button
                  type="button"
                  onClick={() => setPreviewInvoiceOrder(null)}
                  className="border border-white/20 bg-obsidian p-1.5 text-cream/75 hover:border-flame hover:text-cream"
                  aria-label="Close invoice preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <InvoicePaper order={previewInvoiceOrder} settings={settingsForm} />
          </div>
        </div>
      )}
    </div>
  );
}
