"use client";

import React, { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, Clock, Info, Users } from "lucide-react";
import { ReservationRecord, RestaurantSettings } from "@/types/restaurant";
import {
  createReservationSchema,
  normalizeTimeToMinutes,
} from "@/lib/validation";
import { formatTime12h } from "@/lib/utils";
import { useToast } from "@/components/providers/ToastProvider";

interface ReservationFormValues {
  customerName: string;
  customerPhone: string;
  reservationDate: string;
  reservationTime: string;
  guestCount: number;
  specialRequests?: string;
}

export function ReservationSection({
  settings,
}: {
  settings: RestaurantSettings;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [submittedReservation, setSubmittedReservation] =
    useState<ReservationRecord | null>(null);
  const { pushToast } = useToast();

  const schema = useMemo(
    () => createReservationSchema(settings.openingTime, settings.closingTime),
    [settings.openingTime, settings.closingTime]
  );

  const timeSlots = useMemo(() => {
    const startMins = normalizeTimeToMinutes(settings.openingTime) ?? 11 * 60;
    const endMins = normalizeTimeToMinutes(settings.closingTime) ?? 20 * 60;
    const slots: string[] = [];
    for (let m = startMins; m <= endMins; m += 30) {
      const hh = String(Math.floor(m / 60)).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      slots.push(`${hh}:${mm}`);
    }
    return slots;
  }, [settings.openingTime, settings.closingTime]);

  const todayIso = new Date().toISOString().split("T")[0];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReservationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      reservationDate: todayIso,
      reservationTime: timeSlots[Math.min(4, timeSlots.length - 1)] ?? "19:00",
      guestCount: 2,
      specialRequests: "",
    },
  });

  const onSubmit = async (values: ReservationFormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit reservation request.");
      }

      setSubmittedReservation(data.reservation);
      reset();
      pushToast({
        type: "success",
        title: `Request ${data.reservation.reservationCode} Sent`,
        description:
          "Pending staff confirmation. Reservations are confirmed after review.",
      });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Reservation Error",
        description:
          err instanceof Error ? err.message : "Please check your inputs.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reserve"
      className="relative border-t border-white/10 bg-charcoal/40 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-5">
            <p className="font-editorial text-sm italic text-gold">
              Family Dining &amp; Group Gatherings
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-cream uppercase sm:text-6xl">
              RESERVE <span className="text-mafia-red">YOUR TABLE</span>
            </h2>
            <p className="mt-5 text-base leading-relaxed text-cream/75">
              Planning dinner with family or friends on Vidyapeeth Road? Submit
              a table reservation request below.
            </p>

            <div className="mt-8 space-y-4 border-t border-white/10 pt-6 text-sm text-cream/75">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                <div>
                  <p className="font-semibold text-cream">Operating Window</p>
                  <p className="text-xs text-cream/60">
                    {settings.hoursVerified && settings.openingTime
                      ? `${formatTime12h(settings.openingTime)} – ${formatTime12h(
                          settings.closingTime
                        )}`
                      : settings.hoursNote}
                    . Requests outside verified hours are not accepted.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <p className="font-semibold text-cream">
                    Request vs. Confirmed Booking
                  </p>
                  <p className="text-xs text-cream/60">
                    Submitting this form creates a{" "}
                    <strong className="text-cream">Reservation Request</strong>.
                    Our staff will confirm availability before marking it
                    confirmed.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Form */}
          <div className="lg:col-span-7">
            <div className="border border-white/15 bg-obsidian p-6 sm:p-8">
              {submittedReservation ? (
                <div className="space-y-4">
                  <div className="inline-block border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-bold tracking-widest text-gold uppercase">
                    Status: Pending Staff Review
                  </div>
                  <h3 className="font-display text-3xl font-bold uppercase text-cream">
                    Table Request Received ({submittedReservation.reservationCode})
                  </h3>
                  <p className="text-sm leading-relaxed text-cream/75">
                    Thank you,{" "}
                    <strong className="text-cream">
                      {submittedReservation.customerName}
                    </strong>
                    . Your request for{" "}
                    <strong className="text-cream">
                      {submittedReservation.guestCount} guests
                    </strong>{" "}
                    on{" "}
                    <strong className="text-cream">
                      {submittedReservation.reservationDate}
                    </strong>{" "}
                    at{" "}
                    <strong className="text-cream">
                      {formatTime12h(submittedReservation.reservationTime)}
                    </strong>{" "}
                    has been queued for review. Please note this table is{" "}
                    <strong className="text-gold">not yet confirmed</strong>.
                  </p>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                      className="bg-mafia-red px-5 py-3 text-xs font-bold tracking-wider text-cream uppercase hover:bg-flame"
                    >
                      Call {settings.phone} for Urgent Inquiry
                    </a>
                    <button
                      type="button"
                      onClick={() => setSubmittedReservation(null)}
                      className="border border-white/20 px-5 py-3 text-xs font-bold tracking-wider text-cream uppercase hover:border-flame"
                    >
                      New Request
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        Customer Name *
                      </label>
                      <input
                        type="text"
                        placeholder="Full name"
                        {...register("customerName")}
                        className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                      />
                      {errors.customerName && (
                        <p className="mt-1 text-xs text-mafia-red">
                          {errors.customerName.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        placeholder="10-digit mobile"
                        {...register("customerPhone")}
                        className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                      />
                      {errors.customerPhone && (
                        <p className="mt-1 text-xs text-mafia-red">
                          {errors.customerPhone.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        <CalendarDays className="h-3.5 w-3.5 text-flame" />
                        Preferred Date *
                      </label>
                      <input
                        type="date"
                        min={todayIso}
                        {...register("reservationDate")}
                        className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream focus:border-flame focus:outline-none"
                      />
                      {errors.reservationDate && (
                        <p className="mt-1 text-xs text-mafia-red">
                          {errors.reservationDate.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        <Clock className="h-3.5 w-3.5 text-flame" />
                        Preferred Time *
                      </label>
                      <select
                        {...register("reservationTime")}
                        className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream focus:border-flame focus:outline-none"
                      >
                        {timeSlots.map((slot) => (
                          <option key={slot} value={slot}>
                            {formatTime12h(slot)}
                          </option>
                        ))}
                      </select>
                      {errors.reservationTime && (
                        <p className="mt-1 text-xs text-mafia-red">
                          {errors.reservationTime.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cream/75 uppercase">
                        <Users className="h-3.5 w-3.5 text-flame" />
                        Guests *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        {...register("guestCount")}
                        className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream focus:border-flame focus:outline-none"
                      />
                      {errors.guestCount && (
                        <p className="mt-1 text-xs text-mafia-red">
                          {errors.guestCount.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                      Special Requests (Optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Family seating preference, high chair, celebration notes..."
                      {...register("specialRequests")}
                      className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-mafia-red py-4 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame disabled:opacity-50"
                  >
                    {submitting
                      ? "Sending Request..."
                      : "Request Table Reservation"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
