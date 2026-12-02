"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "framer-motion";
import { Plus, Sparkles } from "lucide-react";
import { MenuItem } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { formatInr } from "@/lib/utils";
import { useDeviceCapabilities } from "@/lib/webgl-support";

gsap.registerPlugin(ScrollTrigger);

export function SignatureExperienceSection({
  menuItems,
}: {
  menuItems: MenuItem[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const { prefersReducedMotion } = useDeviceCapabilities();
  const { addToCart } = useCart();
  const { pushToast } = useToast();

  // Select up to 4 signature/known dishes from the live menu database
  const showcaseDishes = menuItems
    .filter((m) => m.isKnownDish || m.isVerified)
    .slice(0, 4);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const ctx = gsap.context(() => {
      const frames = gsap.utils.toArray<HTMLElement>(".experience-frame");
      frames.forEach((frame, idx) => {
        gsap.fromTo(
          frame,
          { opacity: 0, y: 40, clipPath: "inset(6% 0% 0% 0%)" },
          {
            opacity: 1,
            y: 0,
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 0.85,
            delay: idx * 0.08,
            ease: "power3.out",
            scrollTrigger: {
              trigger: frame,
              start: "top 85%",
              once: true,
            },
          }
        );
      });
    }, sectionRef);
    return () => ctx.revert();
  }, [prefersReducedMotion]);

  if (showcaseDishes.length === 0) return null;

  return (
    <section
      id="experience"
      ref={sectionRef}
      className="relative border-t border-white/10 bg-obsidian py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-10 md:flex-row md:items-end">
          <div>
            <p className="inline-flex items-center gap-2 font-editorial text-sm italic text-gold">
              <Sparkles className="h-3.5 w-3.5" /> Culinary Craft • Sigra, Varanasi
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl lg:text-7xl">
              NOT JUST FOOD.{" "}
              <span className="text-mafia-red">AN EXPERIENCE.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-cream/65">
            From rich Kadhai Paneer and fresh Tawa Roti to stacked burgers and
            smoky wok-tossed noodles — discover Food Mafia&apos;s signature
            plates with instant ordering.
          </p>
        </div>

        {/* Asymmetric Full-Width Editorial Photography Composition */}
        <div className="mt-14 grid gap-6 lg:grid-cols-12">
          {showcaseDishes.map((dish, idx) => {
            const isHeroSpan = idx === 0 || idx === 3;
            return (
              <article
                key={dish.id}
                className={`experience-frame group relative overflow-hidden border border-white/10 bg-charcoal ${
                  isHeroSpan
                    ? "lg:col-span-7 aspect-[16/10]"
                    : "lg:col-span-5 aspect-[4/3.6] lg:aspect-auto lg:min-h-[380px]"
                }`}
              >
                <Image
                  src={dish.imageUrl}
                  alt={`${dish.name} — Food Mafia Sigra`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />

                {/* Cinematic dark vignette */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/35 to-transparent opacity-90 transition-opacity group-hover:opacity-95" />

                {/* Top Floating Tag */}
                <div className="absolute left-5 top-5 flex items-center gap-2">
                  <span className="border border-white/20 bg-obsidian/80 px-2.5 py-1 text-[10px] font-bold tracking-[0.2em] text-gold uppercase backdrop-blur-sm">
                    0{idx + 1} • {dish.categorySlug}
                  </span>
                  {dish.isDemo && (
                    <span className="border border-gold/40 bg-obsidian/80 px-2 py-1 text-[10px] font-semibold text-gold uppercase backdrop-blur-sm">
                      Sample Price
                    </span>
                  )}
                </div>

                {/* Floating Dish Name, Price & Animated Add to Cart */}
                <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-6">
                  <div>
                    <h3 className="font-display text-3xl font-extrabold tracking-wide text-cream uppercase sm:text-4xl">
                      {dish.name}
                    </h3>
                    <p className="mt-1 max-w-md text-xs leading-relaxed text-cream/75 line-clamp-2">
                      {dish.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-display text-3xl font-extrabold text-gold">
                      {formatInr(dish.priceInr)}
                    </span>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      disabled={!dish.isAvailable}
                      onClick={() => {
                        addToCart(dish, 1, [], "");
                        pushToast({
                          type: "success",
                          title: `Added ${dish.name}`,
                          description: "Ready in your Food Mafia cart.",
                        });
                      }}
                      className="inline-flex items-center gap-2 bg-mafia-red px-5 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase transition-colors hover:bg-flame disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{dish.isAvailable ? "Add to Cart" : "Sold Out"}</span>
                    </motion.button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
