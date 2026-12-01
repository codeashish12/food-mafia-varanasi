"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowDown, ArrowRight, MapPin, IndianRupee, Utensils } from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";

export function HeroSection({ settings }: { settings: RestaurantSettings }) {
  const containerRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { itemCount, openDrawer } = useCart();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const imageY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 56]
  );
  const textY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReducedMotion ? [0, 0] : [0, 24]
  );

  return (
    <section
      id="home"
      ref={containerRef}
      className="relative flex min-h-screen items-center overflow-hidden bg-obsidian pt-24 pb-16 sm:pt-28 lg:pb-20"
    >
      {/* Controlled ambient rim light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/4 h-[520px] w-[520px] rounded-full bg-radial-ember blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-obsidian to-transparent"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left Column — Editorial Typography */}
        <motion.div
          style={{ y: textY }}
          className="lg:col-span-6 xl:col-span-6"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-3 border-l-2 border-mafia-red pl-3.5"
          >
            <span className="font-editorial text-sm italic text-gold sm:text-base">
              {settings.parentBrand}
            </span>
            <span className="h-1 w-1 rounded-full bg-cream/40" />
            <span className="text-[11px] font-semibold tracking-[0.22em] text-cream/70 uppercase">
              {settings.businessType}
            </span>
          </motion.div>

          <motion.h1
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="mt-6 font-display text-6xl font-extrabold leading-[0.88] tracking-tight text-cream uppercase sm:text-7xl lg:text-[5.5rem] xl:text-[6.25rem]"
          >
            GOOD FOOD.
            <span className="mt-1 block text-mafia-red">BADASS MOOD.</span>
          </motion.h1>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            className="mt-5 font-editorial text-xl italic text-cream/90 sm:text-2xl"
          >
            Varanasi, Meet Your Next Food Obsession.
          </motion.p>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.22 }}
            className="mt-4 max-w-xl text-base leading-relaxed text-cream/70 sm:text-lg"
          >
            Discover bold flavours and satisfying food moments at Food Mafia,
            your local food destination in Sigra, Varanasi.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.28 }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <a
              href="#menu"
              className="group inline-flex h-13 items-center gap-3 bg-mafia-red px-7 py-4 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-all hover:bg-flame"
            >
              <span>Explore Our Menu</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>

            <button
              type="button"
              onClick={() => {
                if (itemCount > 0) {
                  openDrawer();
                } else {
                  document
                    .getElementById("menu")
                    ?.scrollIntoView({ behavior: "smooth" });
                }
              }}
              className="inline-flex h-13 items-center gap-3 border border-cream/25 bg-charcoal/60 px-7 py-4 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:border-gold hover:text-gold"
            >
              Order Now
            </button>
          </motion.div>

          {/* Compact Verified Info Bar */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.36 }}
            className="mt-10 grid grid-cols-1 gap-3 border-t border-white/10 pt-6 sm:grid-cols-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-cream/80">
              <MapPin className="h-4 w-4 shrink-0 text-flame" />
              <span>Located in Sigra, Varanasi</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-cream/80">
              <IndianRupee className="h-4 w-4 shrink-0 text-gold" />
              <span>{settings.priceRange}</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-cream/80">
              <Utensils className="h-4 w-4 shrink-0 text-mafia-red" />
              <span>Dine-in &amp; Delivery</span>
            </div>
          </motion.div>
        </motion.div>

        {/* Right Column — Cinematic Hero Dish Composition */}
        <motion.div
          style={{ y: imageY }}
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="relative lg:col-span-6 xl:col-span-6"
        >
          <div className="relative mx-auto aspect-[4/4.3] w-full max-w-xl overflow-hidden border border-white/10 bg-charcoal shadow-[0_30px_90px_rgba(0,0,0,0.85)]">
            <Image
              src="/images/hero-burger.jpg"
              alt="Food Mafia gourmet double-patty burger with flame-grilled char and melted cheese"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
            />

            {/* Subtle gradient framing */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/80 via-transparent to-obsidian/20" />

            {/* Gentle Steam Wisps */}
            {!prefersReducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/4 flex justify-center gap-10"
              >
                <span className="h-24 w-10 rounded-full bg-cream/10 blur-2xl animate-steam" />
                <span
                  className="h-28 w-12 rounded-full bg-flame/10 blur-2xl animate-steam"
                  style={{ animationDelay: "1.4s" }}
                />
                <span
                  className="h-20 w-8 rounded-full bg-cream/10 blur-2xl animate-steam"
                  style={{ animationDelay: "2.6s" }}
                />
              </div>
            )}

            {/* Subtle Floating Micro-Ingredient Accents */}
            <div className="pointer-events-none absolute left-5 top-5 border border-white/15 bg-obsidian/75 px-3 py-1.5 backdrop-blur-sm">
              <p className="text-[10px] font-bold tracking-[0.22em] text-gold uppercase">
                Sigra • Vidyapeeth Rd
              </p>
            </div>

            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between border-t border-white/15 pt-4">
              <div>
                <p className="font-display text-xl font-bold tracking-wider text-cream uppercase">
                  Kitchen Craft &amp; Flame
                </p>
                <p className="text-xs text-cream/65">
                  Burgers • Noodles • Kadhai Paneer • Tawa Roti
                </p>
              </div>
              <span className="hidden border border-flame/40 bg-flame/15 px-2.5 py-1 text-[10px] font-bold tracking-widest text-flame uppercase sm:inline-block">
                Visual Concept
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Scroll Indicator */}
      <a
        href="#brand-strip"
        aria-label="Scroll down to explore"
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-cream/50 uppercase transition-colors hover:text-gold md:flex"
      >
        <span>Scroll</span>
        <ArrowDown className="h-4 w-4 animate-bounce text-flame" />
      </a>
    </section>
  );
}
