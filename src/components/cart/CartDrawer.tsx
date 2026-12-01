"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  Copy,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { OrderRecord, OrderType, RestaurantSettings } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { buildWhatsAppOrderMessage, formatInr } from "@/lib/utils";

const checkoutFormSchema = z
  .object({
    orderType: z.enum(["takeaway", "delivery"]),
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
    deliveryAddress: z.string().trim().max(300).optional().default(""),
    specialInstructions: z.string().trim().max(300).optional().default(""),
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

export function CartDrawer({ settings }: { settings: RestaurantSettings }) {
  const {
    items,
    subtotalInr,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { pushToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<{
    order: OrderRecord;
    whatsappMessage: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      orderType: "takeaway",
      customerName: "",
      customerPhone: "",
      deliveryAddress: "",
      specialInstructions: "",
    },
  });

  const orderType = watch("orderType");
  const customerName = watch("customerName");
  const customerPhone = watch("customerPhone");
  const deliveryAddress = watch("deliveryAddress");
  const specialInstructions = watch("specialInstructions");

  const taxInr = useMemo(() => {
    if (!settings.taxesVerified || settings.taxRatePercent <= 0) return 0;
    return Math.round((subtotalInr * settings.taxRatePercent) / 100);
  }, [subtotalInr, settings.taxesVerified, settings.taxRatePercent]);

  const deliveryFeeInr = useMemo(() => {
    if (orderType !== "delivery" || !settings.deliveryFeeVerified) return 0;
    return settings.deliveryFeeInr;
  }, [orderType, settings.deliveryFeeVerified, settings.deliveryFeeInr]);

  const totalInr = subtotalInr + taxInr + deliveryFeeInr;

  const hasDemoItems = items.some((i) => i.isDemo);

  const livePreviewMessage = useMemo(() => {
    return buildWhatsAppOrderMessage({
      items,
      subtotalInr,
      taxInr,
      deliveryFeeInr,
      totalInr,
      orderType: orderType as OrderType,
      customerName: customerName || "Guest",
      customerPhone: customerPhone || "Not provided",
      deliveryAddress,
      specialInstructions,
      settings,
    });
  }, [
    items,
    subtotalInr,
    taxInr,
    deliveryFeeInr,
    totalInr,
    orderType,
    customerName,
    customerPhone,
    deliveryAddress,
    specialInstructions,
    settings,
  ]);

  const onSubmit = async (values: CheckoutFormValues) => {
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        channel: settings.whatsappConfirmed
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

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit order request.");
      }

      const whatsappMessage = buildWhatsAppOrderMessage({
        items,
        subtotalInr: data.order.subtotalInr,
        taxInr: data.order.taxInr,
        deliveryFeeInr: data.order.deliveryFeeInr,
        totalInr: data.order.totalInr,
        orderType: values.orderType,
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        deliveryAddress: values.deliveryAddress,
        specialInstructions: values.specialInstructions,
        settings,
      });

      setSubmittedOrder({ order: data.order, whatsappMessage });
      clearCart();
      pushToast({
        type: "success",
        title: `Order Request ${data.order.orderCode} Received`,
        description:
          "Pending restaurant confirmation. Food Mafia will confirm availability and final amount.",
      });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Order Request Failed",
        description:
          err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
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
        description: "Paste directly when messaging or calling the restaurant.",
      });
    } catch {
      pushToast({
        type: "error",
        title: "Copy Unavailable",
        description: "Please select and copy the summary text manually.",
      });
    }
  };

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
                  Your Order Request
                </p>
                <p className="text-xs text-cream/60">
                  {settings.restaurantName} • Sigra, Varanasi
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
                        Status: Pending Confirmation
                      </span>
                      <span className="font-mono text-xs text-cream/70">
                        {submittedOrder.order.orderCode}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-bold tracking-wide uppercase">
                      Request Sent to Kitchen Desk
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-cream/75">
                      Your order is <strong className="text-cream">not yet confirmed</strong>.
                      Food Mafia staff will verify item availability, taxes/delivery
                      (if applicable), and confirm the final amount with you.
                    </p>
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
                            <Copy className="h-3.5 w-3.5" /> Copy Summary
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-cream/85">
                      {submittedOrder.whatsappMessage}
                    </pre>
                  </div>

                  <div className="space-y-2.5">
                    {settings.whatsappConfirmed ? (
                      <a
                        href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
                          submittedOrder.whatsappMessage
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-2 bg-emerald-600 px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-white uppercase transition-colors hover:bg-emerald-500"
                      >
                        <MessageSquare className="h-4 w-4" />
                        Continue on WhatsApp (+91 6387318802)
                      </a>
                    ) : (
                      <div className="border border-white/10 bg-charcoal p-3.5 text-xs text-cream/75">
                        WhatsApp ordering handoff will appear here once Food Mafia
                        confirms WhatsApp availability on {settings.phone}. Meanwhile,
                        please call us directly to confirm your request faster.
                      </div>
                    )}

                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                      className="flex w-full items-center justify-center gap-2 border border-white/20 bg-charcoal px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-cream uppercase transition-colors hover:border-flame"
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
                      className="w-full py-2.5 text-xs font-semibold tracking-wider text-cream/60 uppercase hover:text-cream"
                    >
                      Done & Back to Menu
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
                    Explore Kadhai Paneer, Tawa Roti, Burgers, and Noodles from our
                    digital menu to start an order request.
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
                    Browse Our Menu
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {hasDemoItems && (
                    <div className="flex items-start gap-2.5 border border-gold/30 bg-gold/10 p-3 text-xs text-gold">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Your cart includes sample menu items whose prices are
                        pending final confirmation from Food Mafia.
                      </span>
                    </div>
                  )}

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

                  {/* Subtotal Breakdown */}
                  <div className="space-y-2 border border-white/10 bg-charcoal/70 p-4 text-sm">
                    <div className="flex justify-between text-cream/80">
                      <span>Subtotal</span>
                      <span className="font-semibold text-cream">
                        {formatInr(subtotalInr)}
                      </span>
                    </div>
                    {settings.taxesVerified && taxInr > 0 && (
                      <div className="flex justify-between text-xs text-cream/70">
                        <span>Verified Tax ({settings.taxRatePercent}%)</span>
                        <span>{formatInr(taxInr)}</span>
                      </div>
                    )}
                    {orderType === "delivery" &&
                      settings.deliveryFeeVerified && (
                        <div className="flex justify-between text-xs text-cream/70">
                          <span>Verified Delivery Fee</span>
                          <span>{formatInr(deliveryFeeInr)}</span>
                        </div>
                      )}
                    {(!settings.taxesVerified ||
                      (orderType === "delivery" &&
                        !settings.deliveryFeeVerified)) && (
                      <p className="border-t border-white/10 pt-2 text-[11px] leading-relaxed text-cream/60">
                        Applicable taxes & delivery fees (if any) will be
                        confirmed by Food Mafia before acceptance.
                      </p>
                    )}
                    <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold text-cream">
                      <span>Estimated Total</span>
                      <span className="text-gold">{formatInr(totalInr)}</span>
                    </div>
                  </div>

                  {/* Order Request Form */}
                  <form
                    id="checkout-order-form"
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-4"
                  >
                    <div>
                      <span className="mb-2 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        Order Type
                      </span>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setValue("orderType", "takeaway")}
                          className={`border py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
                            orderType === "takeaway"
                              ? "border-flame bg-flame/15 text-cream"
                              : "border-white/15 bg-charcoal text-cream/65 hover:text-cream"
                          }`}
                        >
                          Takeaway / Drive-Thru
                        </button>
                        <button
                          type="button"
                          onClick={() => setValue("orderType", "delivery")}
                          className={`border py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
                            orderType === "delivery"
                              ? "border-flame bg-flame/15 text-cream"
                              : "border-white/15 bg-charcoal text-cream/65 hover:text-cream"
                          }`}
                        >
                          No-Contact Delivery
                        </button>
                      </div>
                    </div>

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
                          Delivery Address in Varanasi *
                        </label>
                        <textarea
                          rows={2}
                          placeholder="House/Flat no., Landmark, Area (e.g., Sigra / Vidyapeeth Rd)"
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
                        Special Instructions (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Spice level, no onion/garlic, landmark notes..."
                        {...register("specialInstructions")}
                        className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                      />
                    </div>

                    {/* Live WhatsApp Summary Preview */}
                    <details className="border border-white/10 bg-charcoal/50 p-3 text-xs">
                      <summary className="cursor-pointer font-semibold tracking-wider text-cream/75 uppercase">
                        Preview Structured Order Summary
                      </summary>
                      <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-cream/70">
                        {livePreviewMessage}
                      </pre>
                    </details>
                  </form>
                </div>
              )}
            </div>

            {/* Footer CTA */}
            {!submittedOrder && items.length > 0 && (
              <div className="border-t border-white/10 bg-obsidian p-5">
                <button
                  type="submit"
                  form="checkout-order-form"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 bg-mafia-red py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame disabled:opacity-50"
                >
                  {submitting
                    ? "Submitting Request..."
                    : settings.whatsappConfirmed
                    ? "Submit Request & Prepare WhatsApp"
                    : "Submit Order Request"}
                </button>
                <p className="mt-2 text-center text-[11px] text-cream/55">
                  Orders are confirmed only after acceptance by Food Mafia staff.
                </p>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
