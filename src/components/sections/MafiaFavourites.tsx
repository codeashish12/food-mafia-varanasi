"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Rotate3D } from "lucide-react";
import { Dish360PreviewTarget } from "@/components/three/Dish360Modal";
import { Dish3DType } from "@/components/three/Dish360Viewer";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { useDeviceCapabilities } from "@/lib/webgl-support";

gsap.registerPlugin(ScrollTrigger);

const KNOWN_DISHES: {
  index: string;
  categorySlug: string;
  dish3D: Dish3DType;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  alt: string;
  note: string;
}[] = [
  {
    index: "01",
    categorySlug: "indian-main-course",
    dish3D: "kadhai-paneer",
    title: "Kadhai Paneer",
    subtitle: "Known Indian Classic",
    description:
      "Golden seared paneer cubes tossed with charred capsicum, onions, crushed coriander seeds, and slow-simmered tomato kadhai gravy.",
    imageUrl: "/images/kadhai-paneer.jpg",
    alt: "Kadhai Paneer served hot in an iron kadhai with charred bell peppers and fresh coriander",
    note: "Pair with fresh Tawa Roti",
  },
  {
    index: "02",
    categorySlug: "breads",
    dish3D: "tawa-roti",
    title: "Tawa Roti",
    subtitle: "Fresh Off The Iron Griddle",
    description:
      "Wholesome whole-wheat flatbread cooked hot to order on a seasoned iron tawa—light, blistered, and served warm for family dining.",
    imageUrl: "/images/tawa-roti.jpg",
    alt: "Stack of blistered whole-wheat Indian Tawa Roti flatbreads",
    note: "Available plain or brushed with butter",
  },
  {
    index: "03",
    categorySlug: "burgers",
    dish3D: "burger",
    title: "Signature Burgers",
    subtitle: "Flame & Crisp Layers",
    description:
      "Stacked toasted brioche buns layered with crisp seasoned patties, melted cheese, caramelized onions, and bold house sauces.",
    imageUrl: "/images/hero-burger.jpg",
    alt: "Gourmet stacked burger with melted cheese and toasted sesame bun",
    note: "Crafted for quick bites & combos",
  },
  {
    index: "04",
    categorySlug: "chinese",
    dish3D: "hakka-noodles",
    title: "Wok-Tossed Noodles",
    subtitle: "High-Flame Indo-Chinese",
    description:
      "Smoky street-inspired noodles tossed over roaring wok heat with julienned bell peppers, spring onions, and savoury aromatics.",
    imageUrl: "/images/hakka-noodles.jpg",
    alt: "Wok-tossed Hakka noodles with crisp vegetables and rising steam",
    note: "Great for dine-in or takeaway",
  },
];

export function MafiaFavourites({
  onSelectCategory,
  onOpen360,
}: {
  onSelectCategory?: (slug: string) => void;
  onOpen360?: (target: Dish360PreviewTarget) => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const { prefersReducedMotion } = useDeviceCapabilities();

  useEffect(() => {
    if (prefersReducedMotion) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>(".favourite-row");
      cards.forEach((card) => {
        gsap.fromTo(
          card,
          { opacity: 0, y: 42 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 82%",
              once: true,
            },
          }
        );
      });
    }, sectionRef);
    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const handleJump = (slug: string) => {
    onSelectCategory?.(slug);
    document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="favourites"
      ref={sectionRef}
      className="relative bg-obsidian py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-10 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Known House Offerings
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl lg:text-7xl">
              THE MAFIA <span className="text-mafia-red">FAVOURITES</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-cream/65">
            Featuring Food Mafia&apos;s known dishes across Indian classics,
            freshly griddled breads, stacked burgers, and wok-tossed noodles—now
            with interactive 360° 3D inspection.
          </p>
        </div>

        {/* Alternating Showcase */}
        <div className="mt-16 space-y-20 lg:space-y-28">
          {KNOWN_DISHES.map((dish, idx) => {
            const isReversed = idx % 2 === 1;
            return (
              <article
                key={dish.index}
                className="favourite-row grid items-center gap-8 lg:grid-cols-12 lg:gap-14"
              >
                {/* Photo */}
                <div
                  className={`group relative aspect-[16/11] overflow-hidden border border-white/10 bg-charcoal shadow-[0_24px_60px_rgba(0,0,0,0.7)] lg:col-span-7 ${
                    isReversed ? "lg:order-2" : ""
                  }`}
                >
                  <Image
                    src={dish.imageUrl}
                    alt={dish.alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-obsidian/70 via-transparent to-transparent" />
                  <span className="absolute left-5 top-5 font-display text-4xl font-extrabold text-cream/85 drop-shadow">
                    {dish.index}
                  </span>

                  {onOpen360 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpen360({
                          title: dish.title,
                          subtitle: dish.subtitle,
                          dishType: dish.dish3D,
                          fallbackImage: dish.imageUrl,
                        })
                      }
                      className="absolute bottom-4 right-4 inline-flex items-center gap-2 border border-white/25 bg-obsidian/85 px-3.5 py-2 text-[11px] font-bold tracking-wider text-cream uppercase backdrop-blur-sm transition-colors hover:border-flame hover:bg-mafia-red"
                    >
                      <Rotate3D className="h-3.5 w-3.5 text-flame" />
                      <span>360° 3D View</span>
                    </button>
                  )}
                </div>

                {/* Editorial Copy */}
                <div
                  className={`lg:col-span-5 ${isReversed ? "lg:order-1" : ""}`}
                >
                  <p className="text-xs font-bold tracking-[0.22em] text-flame uppercase">
                    {dish.subtitle}
                  </p>
                  <h3 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-cream uppercase sm:text-5xl">
                    {dish.title}
                  </h3>
                  <p className="mt-4 text-base leading-relaxed text-cream/75">
                    {dish.description}
                  </p>
                  <p className="mt-4 border-l border-gold/50 pl-3 font-editorial text-sm italic text-gold">
                    {dish.note}
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <MagneticButton
                      onClick={() => handleJump(dish.categorySlug)}
                      className="inline-flex items-center gap-2 border border-white/20 bg-charcoal px-6 py-3 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:border-flame hover:bg-mafia-red"
                    >
                      <span>Explore {dish.title}</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </MagneticButton>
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
