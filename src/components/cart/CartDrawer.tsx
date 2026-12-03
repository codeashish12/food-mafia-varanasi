"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  CreditCard,
  FileText,
  Lock,
  MessageSquare,
  Minus,
  PackageSearch,
  Phone,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  MenuItem,
  OrderRecord,
  OrderType,
  RestaurantSettings,
} from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { buildWhatsAppOrderMessage, formatInr } from "@/lib/utils";
import { openRazorpayCheckout } from "@/lib/payments/razorpay-client";

const checkoutFormSchema = z
  .object({
    orderType: z.enum(["takeaway", "delivery", "dine_in"]),
    customerName: z
      .string()
      .trim()
      .min(2, "Please enter your name.")
      .max(80),
    customerPhone: z
      .string()
      .trim()
      .regex(
        /^(\+91[\-\s]?)?[6-9]\d{9}$/,
        "Enter a valid 10-digit Indian mobile number."
      ),
    deliveryZoneId: z.string().optional().default(""),
    deliveryAddress: z.string().trim().max(300).optional().default(""),
    specialInstructions: z.string().trim().max(300).optional().default(""),
    whatsappOptIn: z.boolean().default(false),
    paymentMethod: z
      .enum(["whatsapp_request", "cod", "pay_at_counter", "dev_test", "razorpay_test"])
      .default("whatsapp_request"),
  })
  .superRefine((data, ctx) => {
    if (
      data.orderType === "delivery" &&
      (!data.deliveryAddress || data.deliveryAddress.trim().length < 8)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deliveryAddress"],
        message: "Enter your full delivery address in Varanasi (min 8 chars).",
      });
    }
  });

type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export function CartDrawer({
  settings,
  menuItems = [],
}: {
  settings: RestaurantSettings;
  menuItems?: MenuItem[];
}) {
  const {
    items,
    subtotalInr,
    isDrawerOpen,
    tableSession,
    closeDrawer,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { pushToast } = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountInr: number;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [submittedOrder, setSubmittedOrder] = useState<{
    order: OrderRecord;
    whatsappMessage: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [rzpConfig, setRzpConfig] = useState<{
    configured: boolean;
    blockedReason?: string | null;
  }>({ configured: false });
  const [paymentNotice, setPaymentNotice] = useState<{
    type: "error" | "info";
    text: string;
  } | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : String(Date.now())
  );

  const activeZones = useMemo(
    () => settings.deliveryZones.filter((z) => z.isActive),
    [settings.deliveryZones]
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      orderType: tableSession ? "dine_in" : "takeaway",
      customerName: "",
      customerPhone: "",
      deliveryZoneId: activeZones[0]?.id ?? "",
      deliveryAddress: "",
      specialInstructions: "",
      whatsappOptIn: false,
      paymentMethod: "whatsapp_request",
    },
  });

  // Prefill from logged-in customer account & table QR session
  useEffect(() => {
    if (tableSession) {
      setValue("orderType", "dine_in");
      setValue("paymentMethod", "pay_at_counter");
    }
  }, [tableSession, setValue]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    fetch("/api/payments/razorpay/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg) {
          setRzpConfig({
            configured: Boolean(cfg.configured),
            blockedReason: cfg.blockedReason,
          });
        }
      })
      .catch(() => {});
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.customer) {
          if (!watch("customerName")) setValue("customerName", data.customer.name);
          if (!watch("customerPhone")) setValue("customerPhone", data.customer.phone);
          if (!watch("deliveryAddress") && data.customer.address) {
            setValue("deliveryAddress", data.customer.address);
          }
        }
      })
      .catch(() => {});
  }, [isDrawerOpen, setValue, watch]);

  const orderType = watch("orderType");
  const deliveryZoneId = watch("deliveryZoneId");
  const customerName = watch("customerName");
  const customerPhone = watch("customerPhone");
  const deliveryAddress = watch("deliveryAddress");
  const specialInstructions = watch("specialInstructions");
  const paymentMethod = watch("paymentMethod");

  const selectedZone = useMemo(
    () => activeZones.find((z) => z.id === deliveryZoneId),
    [activeZones, deliveryZoneId]
  );

  const discountInr = appliedCoupon?.discountInr ?? 0;
  const taxableBase = Math.max(0, subtotalInr - discountInr);

  const taxInr = useMemo(() => {
    if (!settings.taxesVerified || settings.taxRatePercent <= 0) return 0;
    return Math.round((taxableBase * settings.taxRatePercent) / 100);
  }, [taxableBase, settings.taxesVerified, settings.taxRatePercent]);

  const deliveryFeeInr = useMemo(() => {
    if (orderType !== "delivery") return 0;
    if (selectedZone) return selectedZone.feeInr;
    return settings.deliveryFeeVerified ? settings.deliveryFeeInr : 0;
  }, [
    orderType,
    selectedZone,
    settings.deliveryFeeVerified,
    settings.deliveryFeeInr,
  ]);

  const totalInr = taxableBase + taxInr + deliveryFeeInr;
  const belowMinDelivery =
    orderType === "delivery" &&
    settings.minOrderInr > 0 &&
    subtotalInr < settings.minOrderInr;

  const recommendedAddOns = useMemo(() => {
    const inCart = new Set(items.map((i) => i.menuItemId));
    return menuItems
      .filter((m) => m.isAvailable && !inCart.has(m.id))
      .slice(0, 3);
  }, [items, menuItems]);

  const livePreviewMessage = useMemo(() => {
    return buildWhatsAppOrderMessage({
      items,
      subtotalInr,
      discountInr,
      couponCode: appliedCoupon?.code,
      taxInr,
      deliveryFeeInr,
      totalInr,
      orderType: orderType as OrderType,
      tableNumber: tableSession?.tableNumber,
      customerName: customerName || "Guest",
      customerPhone: customerPhone || "Not provided",
      deliveryAddress,
      deliveryZoneName: selectedZone?.name,
      specialInstructions,
      settings,
    });
  }, [
    items,
    subtotalInr,
    discountInr,
    appliedCoupon,
    taxInr,
    deliveryFeeInr,
    totalInr,
    orderType,
    tableSession,
    customerName,
    customerPhone,
    deliveryAddress,
    selectedZone,
    specialInstructions,
    settings,
  ]);

  const handleApplyCoupon = async () => {
    setCouponError("");
    if (!couponInput.trim()) return;
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotalInr }),
      });
      const data = await res.json();
      if (!data.valid) {
        setAppliedCoupon(null);
        setCouponError(data.reason || "Invalid coupon code.");
        return;
      }
      setAppliedCoupon({
        code: data.coupon.code,
        discountInr: data.discountInr,
      });
      pushToast({
        type: "success",
        title: `Coupon ${data.coupon.code} Applied`,
        description: `Saved ${formatInr(data.discountInr)}.`,
      });
    } catch {
      setCouponError("Unable to validate coupon.");
    }
  };

  const onSubmit = async (values: CheckoutFormValues) => {
    if (items.length === 0) return;
    if (belowMinDelivery) {
      pushToast({
        type: "error",
        title: "Minimum Order Required",
        description: `Minimum ₹${settings.minOrderInr} required for delivery.`,
      });
      return;
    }

    setSubmitting(true);
    setPaymentNotice(null);

    const finalizeSuccessfulOrder = (order: OrderRecord) => {
      const whatsappMessage = buildWhatsAppOrderMessage({
        items,
        subtotalInr: order.subtotalInr,
        discountInr: order.discountInr,
        couponCode: order.couponCode,
        taxInr: order.taxInr,
        deliveryFeeInr: order.deliveryFeeInr,
        totalInr: order.totalInr,
        orderType: values.orderType,
        tableNumber: tableSession?.tableNumber,
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        deliveryAddress: values.deliveryAddress,
        deliveryZoneName: selectedZone?.name,
        specialInstructions: values.specialInstructions,
        settings,
        orderCode: order.orderCode,
      });

      setSubmittedOrder({ order, whatsappMessage });
      clearCart();
      setAppliedCoupon(null);
      setCouponInput("");
      setIdempotencyKey(crypto.randomUUID());
      pushToast({
        type: "success",
        title: `Order ${order.orderCode} Confirmed`,
        description:
          order.paymentStatus === "paid"
            ? "Test payment verified! Track kitchen status or download PDF invoice."
            : "Track live kitchen progress or view invoice.",
      });
    };

    try {
      const basePayload = {
        ...values,
        couponCode: appliedCoupon?.code ?? "",
        tableNumber: tableSession?.tableNumber ?? "",
        tableToken: tableSession?.tableToken ?? "",
        idempotencyKey,
        channel:
          values.paymentMethod === "razorpay_test"
            ? ("razorpay_test" as const)
            : values.paymentMethod === "dev_test"
            ? ("dev_test" as const)
            : values.orderType === "dine_in"
            ? ("qr_table" as const)
            : settings.whatsappConfirmed
            ? ("whatsapp_handoff" as const)
            : ("web_request" as const),
        items: items.map((item) => ({
          menuItemId: item.menuItemId,
          name: item.name,
          unitPriceInr: item.priceInr,
          quantity: item.quantity,
          selectedOptions: item.selectedOptions,
          specialInstructions: item.specialInstructions,
          isDemo: item.isDemo,
        })),
      };

      // Official Razorpay Standard Web Checkout (TEST MODE ONLY)
      if (values.paymentMethod === "razorpay_test") {
        const initRes = await fetch("/api/payments/razorpay/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(basePayload),
        });
        const initData = await initRes.json();
        if (!initRes.ok) {
          throw new Error(
            initData.error || "Unable to initialize Razorpay Test checkout."
          );
        }

        if (initData.alreadyPaid && initData.order) {
          finalizeSuccessfulOrder(initData.order);
          setSubmitting(false);
          return;
        }

        let terminalHandled = false;
        const opened = await openRazorpayCheckout(
          {
            key: initData.keyId,
            amount: initData.amountPaise,
            currency: initData.currency,
            name: `${settings.restaurantName} (TEST MODE)`,
            description: `Order ${initData.referenceCode} — No real money collected`,
            order_id: initData.razorpayOrderId,
            prefill: {
              name: values.customerName,
              contact: values.customerPhone,
            },
            notes: {
              mode: "test",
              orderCode: initData.referenceCode,
            },
            theme: { color: "#D71932" },
            modal: {
              ondismiss: async () => {
                if (terminalHandled) return;
                terminalHandled = true;
                await fetch("/api/payments/razorpay/status", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    purpose: "food_order",
                    referenceCode: initData.referenceCode,
                    outcome: "cancelled",
                    customerPhone: values.customerPhone,
                    reason: "Checkout closed by customer before payment completion.",
                  }),
                }).catch(() => {});
                setPaymentNotice({
                  type: "info",
                  text: `Payment cancelled for ${initData.referenceCode}. Your cart is intact—click Pay Online to retry.`,
                });
                setIdempotencyKey(crypto.randomUUID());
                setSubmitting(false);
              },
            },
            handler: async (rzpResponse) => {
              terminalHandled = true;
              try {
                const verifyRes = await fetch("/api/payments/razorpay/verify", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    purpose: "food_order",
                    referenceCode: initData.referenceCode,
                    razorpay_order_id: rzpResponse.razorpay_order_id,
                    razorpay_payment_id: rzpResponse.razorpay_payment_id,
                    razorpay_signature: rzpResponse.razorpay_signature,
                  }),
                });
                const verifyData = await verifyRes.json();
                if (!verifyRes.ok || !verifyData.verified) {
                  throw new Error(
                    verifyData.error || "Payment verification failed."
                  );
                }
                finalizeSuccessfulOrder(verifyData.order);
              } catch (vErr) {
                const msg =
                  vErr instanceof Error
                    ? vErr.message
                    : "Unable to verify payment signature.";
                setPaymentNotice({ type: "error", text: msg });
                pushToast({
                  type: "error",
                  title: "Verification Failed",
                  description: msg,
                });
                setIdempotencyKey(crypto.randomUUID());
              } finally {
                setSubmitting(false);
              }
            },
          },
          async (failedRes) => {
            if (terminalHandled) return;
            terminalHandled = true;
            const desc =
              failedRes?.error?.description ||
              failedRes?.error?.reason ||
              "Test payment failed in Razorpay checkout.";
            await fetch("/api/payments/razorpay/status", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                purpose: "food_order",
                referenceCode: initData.referenceCode,
                outcome: "failed",
                customerPhone: values.customerPhone,
                razorpayPaymentId: failedRes?.error?.metadata?.payment_id,
                reason: desc,
              }),
            }).catch(() => {});
            setPaymentNotice({
              type: "error",
              text: `${desc} (Order ${initData.referenceCode} not confirmed — click Pay Online to retry.)`,
            });
            setIdempotencyKey(crypto.randomUUID());
            setSubmitting(false);
          }
        );

        if (!opened) {
          throw new Error(
            "Unable to load Razorpay Checkout script. Check browser script/network permissions."
          );
        }
        return;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(basePayload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit order request.");
      }

      finalizeSuccessfulOrder(data.order);
      setSubmitting(false);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Order Failed",
        description:
          err instanceof Error ? err.message : "Please check your details.",
      });
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      pushToast({
        type: "info",
        title: "Order Summary Copied",
      });
    } catch {
      // ignore
    }
  };

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
          onClick={closeDrawer}
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Order Cart Drawer"
            className="ml-auto flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-obsidian text-cream shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <div>
                <p className="font-display text-2xl font-bold tracking-wider uppercase">
                  Checkout &amp; Cart
                </p>
                <p className="text-xs text-cream/60">
                  {tableSession
                    ? `QR Dine-In • Table ${tableSession.tableNumber}`
                    : `${settings.restaurantName} • Sigra, Varanasi`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmittedOrder(null);
                  closeDrawer();
                }}
                aria-label="Close cart drawer"
                className="flex h-10 w-10 items-center justify-center border border-white/15 text-cream/80 transition-colors hover:border-flame hover:text-cream"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {submittedOrder ? (
                <div className="space-y-5">
                  <div className="border border-gold/40 bg-charcoal p-5">
                    <div className="flex items-center justify-between">
                      <span className="bg-gold/15 px-2.5 py-1 text-[11px] font-bold tracking-widest text-gold uppercase">
                        {submittedOrder.order.paymentMode === "test"
                          ? "TEST MODE • "
                          : ""}
                        Order Placed • Payment:{" "}
                        {submittedOrder.order.paymentStatus.replace("_", " ")}
                      </span>
                      <span className="font-mono text-xs text-cream/80">
                        {submittedOrder.order.orderCode}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-bold tracking-wide uppercase">
                      Sent To Food Mafia Kitchen
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-cream/75">
                      Invoice{" "}
                      <strong className="text-cream">
                        {submittedOrder.order.invoiceNumber}
                      </strong>{" "}
                      generated (marked{" "}
                      <strong className="text-gold">
                        {submittedOrder.order.paymentStatus.toUpperCase()}
                      </strong>
                      ).
                      {submittedOrder.order.deliveryOtp && (
                        <span className="mt-2 block border border-flame/40 bg-obsidian p-2.5 text-xs text-cream">
                          Delivery Verification OTP:{" "}
                          <strong className="font-mono text-base text-gold">
                            {submittedOrder.order.deliveryOtp}
                          </strong>{" "}
                          (Share with rider upon delivery)
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Direct Tracking & Invoice Actions */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href={`/track/${submittedOrder.order.orderCode}`}
                      onClick={closeDrawer}
                      className="flex items-center justify-center gap-2 bg-mafia-red px-4 py-3 text-xs font-bold tracking-wider text-cream uppercase hover:bg-flame"
                    >
                      <PackageSearch className="h-4 w-4" />
                      Track Live
                    </Link>
                    <Link
                      href={`/invoice/${submittedOrder.order.orderCode}`}
                      onClick={closeDrawer}
                      className="flex items-center justify-center gap-2 border border-gold/40 bg-charcoal px-4 py-3 text-xs font-bold tracking-wider text-gold uppercase hover:bg-gold hover:text-obsidian"
                    >
                      <FileText className="h-4 w-4" />
                      View Invoice
                    </Link>
                  </div>

                  <div className="border border-white/10 bg-charcoal/60 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold tracking-wider text-cream/70 uppercase">
                        Structured Order Summary
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyMessage(submittedOrder.whatsappMessage)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold hover:text-cream"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-cream/85">
                      {submittedOrder.whatsappMessage}
                    </pre>
                  </div>

                  <div className="space-y-2.5">
                    {settings.whatsappConfirmed && (
                      <a
                        href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
                          submittedOrder.whatsappMessage
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-2 bg-emerald-600 px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-white uppercase hover:bg-emerald-500"
                      >
                        <MessageSquare className="h-4 w-4" />
                        Send Summary on WhatsApp
                      </a>
                    )}
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                      className="flex w-full items-center justify-center gap-2 border border-white/20 bg-charcoal px-5 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase hover:border-flame"
                    >
                      <Phone className="h-4 w-4 text-flame" />
                      Call {settings.phone}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedOrder(null);
                        closeDrawer();
                      }}
                      className="w-full py-2 text-xs font-semibold tracking-wider text-cream/60 uppercase hover:text-cream"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-16 w-16 items-center justify-center border border-white/15 bg-charcoal text-cream/50">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-bold tracking-wider uppercase">
                    Your Cart Is Empty
                  </h3>
                  <p className="mt-2 max-w-xs text-sm text-cream/65">
                    Add Kadhai Paneer, Tawa Roti, Burgers, or Noodles from our
                    digital menu to begin checkout.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      document
                        .getElementById("menu")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="mt-6 bg-mafia-red px-6 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase hover:bg-flame"
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Cart Items */}
                  <div className="divide-y divide-white/10 border-y border-white/10">
                    {items.map((item) => {
                      const optDelta = item.selectedOptions.reduce(
                        (s, o) => s + o.priceDeltaInr,
                        0
                      );
                      const unitTotal = item.priceInr + optDelta;
                      return (
                        <div key={item.cartKey} className="flex gap-3.5 py-4">
                          <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-white/10 bg-charcoal">
                            <Image
                              src={item.imageUrl}
                              alt={item.name}
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-cream">
                                  {item.name}
                                </p>
                                {item.selectedOptions.length > 0 && (
                                  <p className="mt-0.5 text-[11px] text-cream/60">
                                    {item.selectedOptions
                                      .map((o) => o.label)
                                      .join(", ")}
                                  </p>
                                )}
                                {item.specialInstructions && (
                                  <p className="mt-0.5 text-[11px] italic text-gold/80">
                                    Note: {item.specialInstructions}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeItem(item.cartKey)}
                                aria-label={`Remove ${item.name}`}
                                className="text-cream/40 transition-colors hover:text-mafia-red"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="mt-2.5 flex items-center justify-between">
                              <div className="inline-flex items-center border border-white/15 bg-charcoal">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuantity(
                                      item.cartKey,
                                      item.quantity - 1
                                    )
                                  }
                                  aria-label="Decrease quantity"
                                  className="flex h-7 w-7 items-center justify-center text-cream/80 hover:text-flame"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-7 text-center text-xs font-bold">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuantity(
                                      item.cartKey,
                                      item.quantity + 1
                                    )
                                  }
                                  aria-label="Increase quantity"
                                  className="flex h-7 w-7 items-center justify-center text-cream/80 hover:text-flame"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="text-sm font-semibold text-cream">
                                {formatInr(unitTotal * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Recommended Add-Ons */}
                  {recommendedAddOns.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-bold tracking-wider text-cream/65 uppercase">
                        Recommended Add-ons
                      </p>
                      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                        {recommendedAddOns.map((addon) => (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() => addToCart(addon, 1, [], "")}
                            className="shrink-0 border border-white/15 bg-charcoal px-3 py-2 text-left text-xs hover:border-flame"
                          >
                            <p className="font-semibold text-cream">
                              {addon.name}
                            </p>
                            <p className="text-[11px] text-gold">
                              + {formatInr(addon.priceInr)}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Coupon Validation */}
                  <div className="border border-white/10 bg-charcoal/60 p-3.5">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gold" />
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Coupon code (if issued)"
                          className="w-full border border-white/15 bg-obsidian py-2 pl-8 pr-3 text-xs text-cream uppercase placeholder:normal-case focus:border-flame focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="border border-gold/40 bg-obsidian px-4 py-2 text-xs font-bold tracking-wider text-gold uppercase hover:bg-gold hover:text-obsidian"
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && (
                      <p className="mt-1.5 text-[11px] text-mafia-red">
                        {couponError}
                      </p>
                    )}
                    {appliedCoupon && (
                      <div className="mt-2 flex items-center justify-between text-xs text-emerald-400">
                        <span>
                          Applied {appliedCoupon.code} (-
                          {formatInr(appliedCoupon.discountInr)})
                        </span>
                        <button
                          type="button"
                          onClick={() => setAppliedCoupon(null)}
                          className="underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Subtotal Breakdown */}
                  <div className="space-y-2 border border-white/10 bg-charcoal/70 p-4 text-sm">
                    <div className="flex justify-between text-cream/80">
                      <span>Subtotal</span>
                      <span className="font-semibold text-cream">
                        {formatInr(subtotalInr)}
                      </span>
                    </div>
                    {discountInr > 0 && (
                      <div className="flex justify-between text-xs text-emerald-400">
                        <span>Coupon Discount</span>
                        <span>-{formatInr(discountInr)}</span>
                      </div>
                    )}
                    {settings.taxesVerified && taxInr > 0 && (
                      <div className="flex justify-between text-xs text-cream/70">
                        <span>Verified Tax ({settings.taxRatePercent}%)</span>
                        <span>{formatInr(taxInr)}</span>
                      </div>
                    )}
                    {orderType === "delivery" && (
                      <div className="flex justify-between text-xs text-cream/70">
                        <span>
                          Delivery Charge
                          {selectedZone ? ` (${selectedZone.name})` : ""}
                        </span>
                        <span>
                          {deliveryFeeInr > 0
                            ? formatInr(deliveryFeeInr)
                            : "₹0 / To Confirm"}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold text-cream">
                      <span>Final Payable</span>
                      <span className="text-gold">{formatInr(totalInr)}</span>
                    </div>
                  </div>

                  {/* Checkout Form */}
                  <form
                    id="checkout-order-form"
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-4"
                  >
                    <div>
                      <span className="mb-2 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        Fulfillment Mode
                      </span>
                      <div
                        className={`grid gap-2 ${
                          tableSession ? "grid-cols-3" : "grid-cols-2"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setValue("orderType", "takeaway")}
                          className={`border py-2.5 text-[11px] font-bold tracking-wider uppercase transition-colors ${
                            orderType === "takeaway"
                              ? "border-flame bg-flame/15 text-cream"
                              : "border-white/15 bg-charcoal text-cream/65 hover:text-cream"
                          }`}
                        >
                          Self-Pickup
                        </button>
                        <button
                          type="button"
                          onClick={() => setValue("orderType", "delivery")}
                          className={`border py-2.5 text-[11px] font-bold tracking-wider uppercase transition-colors ${
                            orderType === "delivery"
                              ? "border-flame bg-flame/15 text-cream"
                              : "border-white/15 bg-charcoal text-cream/65 hover:text-cream"
                          }`}
                        >
                          Delivery
                        </button>
                        {tableSession && (
                          <button
                            type="button"
                            onClick={() => setValue("orderType", "dine_in")}
                            className={`border py-2.5 text-[11px] font-bold tracking-wider uppercase transition-colors ${
                              orderType === "dine_in"
                                ? "border-flame bg-flame/15 text-cream"
                                : "border-white/15 bg-charcoal text-cream/65 hover:text-cream"
                            }`}
                          >
                            Table {tableSession.tableNumber}
                          </button>
                        )}
                      </div>
                    </div>

                    {orderType === "delivery" && activeZones.length > 0 && (
                      <div>
                        <label className="mb-1 block text-xs text-cream/75">
                          Varanasi Delivery Zone *
                        </label>
                        <select
                          {...register("deliveryZoneId")}
                          className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-xs text-cream focus:border-flame focus:outline-none"
                        >
                          {activeZones.map((zone) => (
                            <option key={zone.id} value={zone.id}>
                              {zone.name} ({zone.estimatedMinutes} mins •{" "}
                              {zone.feeInr > 0
                                ? formatInr(zone.feeInr)
                                : "Fee to confirm"}
                              )
                            </option>
                          ))}
                        </select>
                        {belowMinDelivery && (
                          <p className="mt-1 text-xs text-flame">
                            Minimum order of ₹{settings.minOrderInr} required
                            for delivery.
                          </p>
                        )}
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-cream/75">
                          Your Name *
                        </label>
                        <input
                          type="text"
                          placeholder="Full name"
                          {...register("customerName")}
                          className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                        />
                        {errors.customerName && (
                          <p className="mt-1 text-xs text-mafia-red">
                            {errors.customerName.message}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-cream/75">
                          Mobile Number *
                        </label>
                        <input
                          type="tel"
                          placeholder="10-digit mobile"
                          {...register("customerPhone")}
                          className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                        />
                        {errors.customerPhone && (
                          <p className="mt-1 text-xs text-mafia-red">
                            {errors.customerPhone.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {orderType === "delivery" && (
                      <div>
                        <label className="mb-1 block text-xs text-cream/75">
                          Delivery Address *
                        </label>
                        <textarea
                          rows={2}
                          placeholder="House/Flat no., Landmark, Sigra / Vidyapeeth Rd..."
                          {...register("deliveryAddress")}
                          className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                        />
                        {errors.deliveryAddress && (
                          <p className="mt-1 text-xs text-mafia-red">
                            {errors.deliveryAddress.message}
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs text-cream/75">
                        Delivery / Kitchen Instructions
                      </label>
                      <input
                        type="text"
                        placeholder="Gate code, spice level, no onion/garlic..."
                        {...register("specialInstructions")}
                        className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                      />
                    </div>

                    <label className="flex items-start gap-2 text-xs leading-relaxed text-cream/70">
                      <input
                        type="checkbox"
                        {...register("whatsappOptIn")}
                        className="mt-0.5 accent-emerald-500"
                      />
                      <span>
                        Send me order and delivery updates on WhatsApp, including
                        my invoice. You can opt out by replying STOP. This is
                        optional and is not marketing.
                      </span>
                    </label>

                    {/* Payment Method Selection */}
                    <div className="space-y-2 border border-white/10 bg-charcoal/50 p-3.5">
                      <p className="text-[11px] font-bold tracking-wider text-cream/75 uppercase">
                        Payment Option
                      </p>

                      <label className="flex cursor-pointer items-center justify-between gap-2 border border-gold/35 bg-charcoal/80 p-2.5 text-xs">
                        <span className="flex items-center gap-2 font-semibold text-cream">
                          <input
                            type="radio"
                            value="razorpay_test"
                            checked={paymentMethod === "razorpay_test"}
                            onChange={() =>
                              setValue("paymentMethod", "razorpay_test")
                            }
                          />
                          <CreditCard className="h-3.5 w-3.5 text-gold" />
                          <span>Pay Online (Razorpay Checkout)</span>
                        </span>
                        <span className="border border-gold/50 bg-gold/15 px-1.5 py-0.5 text-[9px] font-extrabold tracking-widest text-gold uppercase">
                          TEST MODE
                        </span>
                      </label>

                      {paymentMethod === "razorpay_test" &&
                        !rzpConfig.configured && (
                          <p className="border border-gold/25 bg-obsidian px-2.5 py-2 text-[11px] text-gold/90">
                            {rzpConfig.blockedReason ??
                              "Razorpay Test Mode is not configured for this deployment."}
                          </p>
                        )}

                      <label className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="radio"
                          value="whatsapp_request"
                          checked={paymentMethod === "whatsapp_request"}
                          onChange={() =>
                            setValue("paymentMethod", "whatsapp_request")
                          }
                        />
                        <span>Confirm &amp; Pay via Restaurant Desk / Call</span>
                      </label>

                      {settings.codEnabled && orderType === "delivery" && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs">
                          <input
                            type="radio"
                            value="cod"
                            checked={paymentMethod === "cod"}
                            onChange={() => setValue("paymentMethod", "cod")}
                          />
                          <span>Cash on Delivery (COD)</span>
                        </label>
                      )}

                      {orderType !== "delivery" && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs">
                          <input
                            type="radio"
                            value="pay_at_counter"
                            checked={paymentMethod === "pay_at_counter"}
                            onChange={() =>
                              setValue("paymentMethod", "pay_at_counter")
                            }
                          />
                          <span>Pay at Restaurant Counter</span>
                        </label>
                      )}

                      {isDev && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-gold">
                          <input
                            type="radio"
                            value="dev_test"
                            checked={paymentMethod === "dev_test"}
                            onChange={() =>
                              setValue("paymentMethod", "dev_test")
                            }
                          />
                          <span>
                            Dev Test Checkout (Unpaid Test Order Only)
                          </span>
                        </label>
                      )}

                      <div className="flex items-center gap-2 border-t border-white/10 pt-2 text-[11px] text-gold/85">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Razorpay Standard Web Checkout runs strictly in TEST
                          MODE only. No real money is collected.
                        </span>
                      </div>
                    </div>

                    {paymentNotice && (
                      <div
                        className={`border p-3 text-xs ${
                          paymentNotice.type === "error"
                            ? "border-mafia-red/50 bg-mafia-red/15 text-cream"
                            : "border-gold/40 bg-gold/10 text-gold"
                        }`}
                      >
                        {paymentNotice.text}
                      </div>
                    )}

                    <details className="border border-white/10 bg-charcoal/50 p-3 text-xs">
                      <summary className="cursor-pointer font-semibold tracking-wider text-cream/75 uppercase">
                        Preview Structured Order Summary
                      </summary>
                      <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-cream/70">
                        {livePreviewMessage}
                      </pre>
                    </details>
                  </form>
                </div>
              )}
            </div>

            {!submittedOrder && items.length > 0 && (
              <div className="border-t border-white/10 bg-obsidian p-5">
                <button
                  type="submit"
                  form="checkout-order-form"
                  disabled={submitting || belowMinDelivery}
                  className={`flex w-full items-center justify-center gap-2 py-3.5 text-xs font-extrabold tracking-[0.18em] uppercase transition-colors disabled:opacity-50 ${
                    paymentMethod === "razorpay_test"
                      ? "border border-gold bg-gradient-to-r from-mafia-red via-flame to-gold text-obsidian hover:brightness-110"
                      : "bg-mafia-red text-cream hover:bg-flame"
                  }`}
                >
                  {paymentMethod === "razorpay_test" ? (
                    <>
                      <CreditCard className="h-4 w-4" />
                      <span>
                        {submitting
                          ? "Opening Test Checkout..."
                          : `Pay Online (TEST MODE) • ${formatInr(totalInr)}`}
                      </span>
                    </>
                  ) : submitting ? (
                    "Placing Order..."
                  ) : (
                    `Place Order • ${formatInr(totalInr)}`
                  )}
                </button>
                <p className="mt-2 text-center text-[11px] text-cream/55">
                  {paymentMethod === "razorpay_test"
                    ? "TEST MODE ONLY — Official Razorpay Checkout; no live payment will be charged."
                    : "Unpaid orders remain marked pending until paid at delivery or counter."}
                </p>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
