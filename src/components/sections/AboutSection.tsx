"use client";

import React from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Car, CheckCircle2, MapPin, Truck, UtensilsCrossed } from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";

export function AboutSection({ settings }: { settings: RestaurantSettings }) {
  const prefersReducedMotion = useReducedMotion();

  const serviceHighlights = [
    {
      icon: UtensilsCrossed,
      title: "Family Dine-In",
      text: "Comfortable, welcoming seating for friends, students, and families near Vidyapeeth Road.",
    },
    {
      icon: Car,
      title: "Drive-Through",
      text: "Convenient pickup access right off Vidyapeeth Rd, Chhittupura for busy evenings.",
    },
    {
      icon: Truck,
      title: "No-Contact Delivery",
      text: "Carefully packed hot meals delivered safely across Sigra and nearby Varanasi.",
    },
  ];

  return (
    <section
      id="about"
      className="relative border-t border-white/10 bg-obsidian py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Editorial Photo */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6 }}
            className="relative lg:col-span-6"
          >
            <div className="relative aspect-[4/4.6] overflow-hidden border border-white/10 bg-charcoal">
              <Image
                src="/images/restaurant-interior.jpg"
                alt="Food Mafia family restaurant ambience concept with warm amber lighting"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/85 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between border-t border-white/15 pt-4">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
                    Visual Ambience Placeholder
                  </p>
                  <p className="mt-0.5 text-xs text-cream/75">
                    Replaceable with verified interior photography in Admin
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Brand Story & Verified Facts */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6"
          >
            <p className="font-editorial text-sm italic text-gold">
              {settings.parentBrand} • {settings.businessType}
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-cream uppercase sm:text-6xl">
              More Than Just <span className="text-mafia-red">A Meal.</span>
            </h2>

            <p className="mt-6 text-base leading-relaxed text-cream/80 sm:text-lg">
              Situated on Vidyapeeth Road in Chhittupura, Sigra, Food Mafia is a
              local family restaurant built around bold everyday flavours and
              accessible pricing ({settings.priceRange}).
            </p>

            <p className="mt-4 text-sm leading-relaxed text-cream/70 sm:text-base">
              Whether you are stopping by for freshly cooked Kadhai Paneer and
              Tawa Roti with family, grabbing a quick burger between errands, or
              sharing hot wok-tossed noodles with friends, our focus stays simple:
              generous plates, clean preparation, and reliable local hospitality.
            </p>

            {/* Service Pillars */}
            <div className="mt-8 space-y-4 border-y border-white/10 py-6">
              {serviceHighlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 bg-charcoal text-flame">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-bold tracking-wide text-cream uppercase">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-sm text-cream/65">
                        {item.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-6 text-xs text-cream/75">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-flame" />
                Vidyapeeth Rd, Sigra, Varanasi
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-gold" />
                Plus Code: {settings.mapsPlusCode}
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
