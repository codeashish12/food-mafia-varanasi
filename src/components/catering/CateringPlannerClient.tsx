"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Crown, Lock, Phone, Sparkles } from "lucide-react";
import { CateringEnquiry, RestaurantSettings } from "@/types/restaurant";
import { cateringEnquirySchema } from "@/lib/validation";
import { useToast } from "@/components/providers/ToastProvider";

type CateringFormValues = z.infer<typeof cateringEnquirySchema>;

export function CateringPlannerClient({
  settings,
}: {
  settings: RestaurantSettings;
}) {
  const { pushToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedEnquiry, setSubmittedEnquiry] =
    useState<CateringEnquiry | null>(null);

  const todayIso = new Date().toISOString().split("T")[0];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CateringFormValues>({
    resolver: zodResolver(cateringEnquirySchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      eventType: settings.approvedCateringTypes[0] ?? "Wedding Catering",
      eventDate: todayIso,
      eventLocation: "",
      guestCount: 50,
      preferredCuisine: "North Indian & Indo-Chinese",
      foodPreferences: "Pure Vegetarian",
      estimatedBudget: "",
      serviceRequirements: "Full Buffet Setup & Service",
      additionalInstructions: "",
    },
  });

  const onSubmit = async (values: CateringFormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/catering", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");
      setSubmittedEnquiry(data.enquiry);
      reset();
      pushToast({
        type: "success",
        title: `Enquiry ${data.enquiry.enquiryCode} Received`,
        description: "Our catering desk will review and share a quotation.",
      });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Catering Enquiry Error",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-obsidian pb-24 pt-28 text-cream">
      {/* Editorial Header */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 border-b border-gold/25 pb-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 font-editorial text-sm italic text-gold">
              <Crown className="h-4 w-4" /> Bespoke Hospitality by{" "}
              {settings.parentBrand}
            </p>
            <h1 className="mt-4 font-display text-5xl font-extrabold leading-[0.9] tracking-tight text-cream uppercase sm:text-7xl">
              YOUR OCCASION.
              <span className="mt-1 block text-gold">OUR FLAVOURS.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-cream/75 sm:text-lg">
              From intimate family celebrations and birthdays to corporate
              gatherings and wedding hospitality across Varanasi — Food Mafia
              crafts dependable, generous catering experiences tailored to your
              guest list.
            </p>

            {/* Approved Event Categories */}
            <div className="mt-8 flex flex-wrap gap-2">
              {settings.approvedCateringTypes.map((type) => (
                <span
                  key={type}
                  className="border border-gold/30 bg-charcoal px-3.5 py-2 text-xs font-semibold tracking-wider text-cream/90 uppercase"
                >
                  {type}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[4/3.4] overflow-hidden border border-gold/30 bg-charcoal">
              <Image
                src="/images/kadhai-paneer.jpg"
                alt="Food Mafia Varanasi luxury catering presentation"
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/85 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 border-t border-gold/30 pt-3">
                <p className="font-editorial text-lg italic text-gold">
                  Custom Quotations • Varanasi &amp; Sigra
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catering Workflow Steps */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            "01. Enquiry Received",
            "02. Under Review",
            "03. Quotation Sent",
            "04. Customer Approved",
            "05. Booking Confirmed",
            "06. Event Completed",
          ].map((step) => (
            <div
              key={step}
              className="border border-gold/20 bg-charcoal/70 p-4 text-center text-xs font-bold tracking-wider text-gold uppercase"
            >
              {step}
            </div>
          ))}
        </div>
      </section>

      {/* Smart Catering Planner Form */}
      <section className="mx-auto mt-16 max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="border border-gold/30 bg-charcoal p-6 sm:p-10">
          <div className="border-b border-white/10 pb-6">
            <p className="flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-gold uppercase">
              <Sparkles className="h-4 w-4" /> Smart Catering Planner
            </p>
            <h2 className="mt-2 font-display text-4xl font-extrabold uppercase">
              Request A Tailored Quotation
            </h2>
            <p className="mt-2 text-sm text-cream/70">
              Share your event details below. Our team will prepare an itemized
              catering quotation for your approval.
            </p>
          </div>

          {!settings.cateringEnabled ? (
            <div className="mt-6 border border-white/15 bg-obsidian p-6 text-sm text-cream/80">
              Catering bookings via web form are temporarily paused. Please call{" "}
              <a
                href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                className="text-gold underline"
              >
                {settings.phone}
              </a>
              .
            </div>
          ) : submittedEnquiry ? (
            <div className="mt-8 space-y-4 border border-gold/40 bg-obsidian p-6">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-widest text-gold uppercase">
                <CheckCircle2 className="h-4 w-4" /> Status: Enquiry Received
              </div>
              <h3 className="font-display text-3xl font-bold uppercase">
                Reference: {submittedEnquiry.enquiryCode}
              </h3>
              <p className="text-sm leading-relaxed text-cream/80">
                Thank you, <strong>{submittedEnquiry.customerName}</strong>.
                We have logged your{" "}
                <strong>{submittedEnquiry.eventType}</strong> enquiry for{" "}
                <strong>{submittedEnquiry.guestCount} guests</strong> on{" "}
                <strong>{submittedEnquiry.eventDate}</strong>.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-2 bg-gold px-5 py-3 text-xs font-bold tracking-wider text-obsidian uppercase hover:bg-cream"
                >
                  <Phone className="h-4 w-4" /> Call {settings.phone}
                </a>
                <button
                  type="button"
                  onClick={() => setSubmittedEnquiry(null)}
                  className="border border-white/20 px-5 py-3 text-xs font-bold uppercase hover:border-gold"
                >
                  Submit Another Enquiry
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="mt-8 space-y-5"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    placeholder="Full name"
                    {...register("customerName")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                  {errors.customerName && (
                    <p className="mt-1 text-xs text-mafia-red">
                      {errors.customerName.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    placeholder="10-digit mobile"
                    {...register("customerPhone")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                  {errors.customerPhone && (
                    <p className="mt-1 text-xs text-mafia-red">
                      {errors.customerPhone.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="email@example.com"
                    {...register("customerEmail")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Event Type *
                  </label>
                  <select
                    {...register("eventType")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  >
                    {settings.approvedCateringTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    min={todayIso}
                    {...register("eventDate")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                  {errors.eventDate && (
                    <p className="mt-1 text-xs text-mafia-red">
                      {errors.eventDate.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Number of Guests *
                  </label>
                  <input
                    type="number"
                    min={10}
                    {...register("guestCount")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                  {errors.guestCount && (
                    <p className="mt-1 text-xs text-mafia-red">
                      {errors.guestCount.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Event Location / Venue *
                  </label>
                  <input
                    type="text"
                    placeholder="Area, banquet, or address in Varanasi"
                    {...register("eventLocation")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                  {errors.eventLocation && (
                    <p className="mt-1 text-xs text-mafia-red">
                      {errors.eventLocation.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Preferred Cuisine *
                  </label>
                  <input
                    type="text"
                    {...register("preferredCuisine")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Dietary Preference
                  </label>
                  <select
                    {...register("foodPreferences")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  >
                    <option value="Pure Vegetarian">Pure Vegetarian</option>
                    <option value="Vegetarian + Non-Veg">
                      Vegetarian + Non-Veg
                    </option>
                    <option value="Jain / No Onion Garlic">
                      Jain / No Onion Garlic
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Estimated Budget (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., ₹25,000 – ₹45,000"
                    {...register("estimatedBudget")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-cream/75">
                    Service Requirement
                  </label>
                  <select
                    {...register("serviceRequirements")}
                    className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                  >
                    <option value="Full Buffet Setup & Service">
                      Full Buffet Setup &amp; Service
                    </option>
                    <option value="Bulk Drop-Off / Boxed Meals">
                      Bulk Drop-Off / Boxed Meals
                    </option>
                    <option value="Live Counters + Buffet">
                      Live Counters + Buffet
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-cream/75">
                  Additional Instructions (Menu ideas, timing, setup notes)
                </label>
                <textarea
                  rows={3}
                  {...register("additionalInstructions")}
                  className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream focus:border-gold focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 border border-white/10 bg-obsidian p-3 text-xs text-cream/65">
                <Lock className="h-4 w-4 shrink-0 text-gold" />
                <span>
                  Online advance payment collection is currently disabled until
                  Razorpay integration is activated. Quotations and offline
                  advances are confirmed directly with management.
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <Link
                  href="/"
                  className="text-xs font-bold tracking-wider text-cream/60 uppercase hover:text-gold"
                >
                  ← Back to Storefront
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-gold px-8 py-4 text-xs font-extrabold tracking-[0.18em] text-obsidian uppercase transition-colors hover:bg-cream disabled:opacity-50"
                >
                  {submitting
                    ? "Submitting Enquiry..."
                    : "Submit Catering Enquiry"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
