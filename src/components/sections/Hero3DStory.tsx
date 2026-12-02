"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Crown,
  Eye,
  IndianRupee,
  MapPin,
  Sparkles,
  Utensils,
} from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useDeviceCapabilities } from "@/lib/webgl-support";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { ThreeErrorBoundary } from "@/components/three/ThreeErrorBoundary";

gsap.registerPlugin(ScrollTrigger);

const Hero3DCanvas = dynamic(
  () => import("@/components/three/Hero3DCanvas"),
  {
    ssr: false,
    loading: () => null,
  }
);

const LAYER_CALLOUTS = [
  {
    num: "01",
    title: "Sesame Brioche Crown",
    desc: "Light, golden & egg-washed with toasted white sesame seeds.",
    side: "left",
    topClass: "top-[14%]",
  },
  {
    num: "02",
    title: "Melted Aged Cheddar",
    desc: "Flame-softened rich cheddar draping over warm seared edges.",
    side: "right",
    topClass: "top-[28%]",
  },
  {
    num: "03",
    title: "Vine Tomato & Crisp Lettuce",
    desc: "Garden crunch and bright acidity balancing savoury spice.",
    side: "left",
    topClass: "top-[46%]",
  },
  {
    num: "04",
    title: "Char-Grilled Double Patty",
    desc: "Bold house-spiced crust seared on roaring flame with onion rings.",
    side: "right",
    topClass: "top-[64%]",
  },
  {
    num: "05",
    title: "Toasted Crumb Base",
    desc: "Caramelized brioche heel engineered to hold every bold drop.",
    side: "left",
    topClass: "top-[78%]",
  },
] as const;

export function Hero3DStory({ settings }: { settings: RestaurantSettings }) {
  const { itemCount, openDrawer } = useCart();
  const caps = useDeviceCapabilities();
  const [forceLite, setForceLite] = useState(false);

  const storyTrackRef = useRef<HTMLDivElement>(null);
  const heroVisualRef = useRef<HTMLDivElement>(null);
  const calloutRefs = useRef<(HTMLDivElement | null)[]>([]);
  const phaseLabelRef = useRef<HTMLParagraphElement>(null);
  const explosionRef = useRef<number>(0);
  const mouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [storyPhase, setStoryPhase] = useState<
    "assembled" | "exploded" | "reassembled"
  >("assembled");

  const use3D = caps.ready && caps.canRender3D && !forceLite;

  // Smooth mouse-controlled rotation for the 3D burger
  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!use3D) return;
    const x = (e.clientX / window.innerWidth - 0.5) * 2;
    const y = (e.clientY / window.innerHeight - 0.5) * 2;
    mouseRef.current = { x, y };
  };

  // GSAP ScrollTrigger — natural scroll storytelling (no scroll hijacking)
  useEffect(() => {
    if (caps.prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const track = storyTrackRef.current;
      if (!track) return;

      const state = { exp: 0 };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.9,
          onUpdate: (self) => {
            const p = self.progress;
            if (p < 0.22) setStoryPhase("assembled");
            else if (p < 0.7) setStoryPhase("exploded");
            else setStoryPhase("reassembled");
          },
        },
      });

      // Phase 1 (0 -> 0.2): gentle entry
      tl.to(state, {
        exp: 0.15,
        duration: 0.2,
        ease: "power1.inOut",
        onUpdate: () => {
          explosionRef.current = state.exp;
        },
      });

      // Phase 2 (0.2 -> 0.55): separate into floating layers
      tl.to(state, {
        exp: 1,
        duration: 0.35,
        ease: "power2.out",
        onUpdate: () => {
          explosionRef.current = state.exp;
        },
      });

      // Reveal ingredient callouts during exploded phase
      calloutRefs.current.forEach((el, idx) => {
        if (!el) return;
        tl.fromTo(
          el,
          { opacity: 0, y: 20, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.12 },
          0.24 + idx * 0.045
        );
      });

      // Fade out callouts & reassemble into full burger (0.62 -> 0.9)
      calloutRefs.current.forEach((el) => {
        if (!el) return;
        tl.to(el, { opacity: 0, y: -14, duration: 0.1 }, 0.62);
      });

      tl.to(
        state,
        {
          exp: 0,
          duration: 0.28,
          ease: "power2.inOut",
          onUpdate: () => {
            explosionRef.current = state.exp;
          },
        },
        0.65
      );
    }, storyTrackRef);

    return () => ctx.revert();
  }, [caps.prefersReducedMotion]);

  const fallbackPhoto = (
    <div className="relative h-full w-full overflow-hidden border border-white/10 bg-charcoal shadow-[0_30px_90px_rgba(0,0,0,0.85)]">
      <Image
        src={settings.heroImageUrl || "/images/hero-burger.jpg"}
        alt="Food Mafia Sigra gourmet burger photography"
        fill
        priority
        sizes="(max-width: 1024px) 100vw, 50vw"
        className="object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/80 via-transparent to-transparent" />
    </div>
  );

  return (
    <div onPointerMove={handlePointerMove} className="relative bg-obsidian">
      {/* 1. 3D HERO STAGE */}
      <section
        id="home"
        className="relative flex min-h-screen items-center overflow-hidden pt-24 pb-16 sm:pt-28"
      >
        {/* Cinematic Black & Deep Blood Red Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_68%_45%,rgba(200,16,46,0.22),rgba(255,107,0,0.06)_38%,#080808_72%)]"
        />

        {/* Oversized Editorial Typography Behind 3D Model */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none overflow-hidden text-center"
        >
          <p className="font-anton text-[18vw] leading-[0.82] tracking-tight text-cream/[0.035] uppercase">
            FOOD MAFIA
          </p>
          <p className="font-anton text-[13vw] leading-[0.85] tracking-tight text-mafia-red/[0.06] uppercase">
            OF FLAVOUR
          </p>
        </div>

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Left Editorial Column (Loads Immediately, Independently of 3D) */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-3 border-l-2 border-mafia-red pl-3.5">
              <span className="font-editorial text-sm italic text-gold sm:text-base">
                {settings.parentBrand}
              </span>
              <span className="h-1 w-1 rounded-full bg-cream/40" />
              <span className="text-[11px] font-semibold tracking-[0.22em] text-cream/70 uppercase">
                Sigra, Varanasi
              </span>
            </div>

            <h1 className="mt-6 font-display text-6xl font-extrabold leading-[0.88] tracking-tight text-cream uppercase sm:text-7xl xl:text-[6.25rem]">
              THE MAFIA
              <span className="mt-1 block text-mafia-red">OF FLAVOUR.</span>
            </h1>

            <p className="mt-5 font-editorial text-2xl italic text-cream/95 sm:text-3xl">
              Real Food. Bold Flavours. Made in Varanasi.
            </p>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-cream/70 sm:text-lg">
              Authentic family dining on Vidyapeeth Road, Chhittupura, Sigra.
              Experience real kitchen classics alongside our interactive 3D
              culinary showcase.
            </p>

            {/* 4 Magnetic & Action CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <MagneticButton
                onClick={() => {
                  if (itemCount > 0) {
                    openDrawer();
                  } else {
                    document
                      .getElementById("menu")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                className="group inline-flex h-12 items-center gap-2.5 bg-mafia-red px-6 py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame"
              >
                <span>Order Now</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </MagneticButton>

              <MagneticButton
                href="#menu"
                className="inline-flex h-12 items-center gap-2 border border-cream/25 bg-charcoal/80 px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-cream uppercase transition-colors hover:border-gold hover:text-gold"
              >
                <span>Explore Menu</span>
              </MagneticButton>

              <MagneticButton
                href="#contact"
                className="inline-flex h-12 items-center gap-2 border border-white/15 bg-obsidian/80 px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-cream/85 uppercase transition-colors hover:border-flame hover:text-cream"
              >
                <MapPin className="h-3.5 w-3.5 text-flame" />
                <span>Visit Restaurant</span>
              </MagneticButton>

              <Link
                href="/catering"
                className="inline-flex h-12 items-center gap-2 border border-gold/40 bg-obsidian px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-gold uppercase transition-colors hover:bg-gold hover:text-obsidian"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Book Catering</span>
              </Link>
            </div>

            {/* Verified Info Strip */}
            <div className="mt-10 grid grid-cols-1 gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-xs text-cream/80">
                <MapPin className="h-4 w-4 shrink-0 text-flame" />
                <span>Sigra, Varanasi</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-cream/80">
                <IndianRupee className="h-4 w-4 shrink-0 text-gold" />
                <span>{settings.priceRange}</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-cream/80">
                <Utensils className="h-4 w-4 shrink-0 text-mafia-red" />
                <span>Dine-in &amp; Delivery</span>
              </div>
            </div>
          </div>

          {/* Right 3D Interactive Gourmet Burger Viewport */}
          <div
            ref={heroVisualRef}
            className="relative h-[430px] w-full sm:h-[520px] lg:col-span-6 lg:h-[590px]"
          >
            {use3D ? (
              <ThreeErrorBoundary fallback={fallbackPhoto}>
                <Hero3DCanvas
                  explosionRef={explosionRef}
                  mouseRef={mouseRef}
                  qualityTier={caps.qualityTier}
                />
              </ThreeErrorBoundary>
            ) : (
              fallbackPhoto
            )}

            {/* Interaction Hint + Lite Toggle */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="border border-white/10 bg-obsidian/75 px-3 py-1.5 text-[10px] font-semibold tracking-wider text-cream/70 uppercase backdrop-blur-sm">
                {use3D
                  ? "Move cursor to tilt • Scroll down to explode layers"
                  : "High-speed photographic preview"}
              </span>

              {caps.canRender3D && (
                <button
                  type="button"
                  onClick={() => setForceLite((v) => !v)}
                  className="inline-flex items-center gap-1.5 border border-white/15 bg-obsidian/80 px-3 py-1.5 text-[10px] font-bold tracking-wider text-gold uppercase backdrop-blur-sm hover:border-flame"
                >
                  <Eye className="h-3 w-3" />
                  <span>{forceLite ? "Enable 3D" : "Lite View"}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <a
          href="#craft-story"
          aria-label="Scroll to interactive burger breakdown"
          className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1.5 text-[10px] font-semibold tracking-[0.25em] text-cream/55 uppercase hover:text-gold md:flex"
        >
          <span>Scroll To Deconstruct</span>
          <ArrowDown className="h-4 w-4 animate-bounce text-flame" />
        </a>
      </section>

      {/* 2. GSAP SCROLLTRIGGER EXPLODED BURGER STORYTELLING */}
      {use3D && (
        <section
          id="craft-story"
          ref={storyTrackRef}
          aria-label="Interactive 3D Layer Storytelling"
          className="relative hidden min-h-[240vh] border-t border-white/10 bg-obsidian lg:block"
        >
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-hidden">
            {/* Ambient Crimson Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(200,16,46,0.18),#080808_68%)]"
            />

            {/* Giant Background Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center select-none"
            >
              <p className="font-anton text-[14vw] leading-none text-cream/[0.03] uppercase">
                {storyPhase === "exploded"
                  ? "ANATOMY"
                  : storyPhase === "reassembled"
                  ? "CRAFTED"
                  : "LAYERS"}
              </p>
            </div>

            {/* Phase Header */}
            <div className="pointer-events-none absolute top-24 left-8 right-8 z-20 flex items-end justify-between">
              <div>
                <p className="font-editorial text-sm italic text-gold">
                  Scroll-Driven Culinary Breakdown
                </p>
                <p
                  ref={phaseLabelRef}
                  className="mt-1 font-display text-3xl font-extrabold tracking-wider text-cream uppercase"
                >
                  {storyPhase === "assembled" && "01 / Built With Bold Layers"}
                  {storyPhase === "exploded" && "02 / Every Ingredient Matters"}
                  {storyPhase === "reassembled" &&
                    "03 / Reassembled For Pure Craving"}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 border border-white/15 bg-charcoal/80 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-cream/75 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-flame" />
                Keep Scrolling Naturally
              </span>
            </div>

            {/* Centered 3D Exploded Canvas */}
            <div className="relative z-10 h-[78vh] w-full max-w-3xl">
              <ThreeErrorBoundary fallback={fallbackPhoto}>
                <Hero3DCanvas
                  explosionRef={explosionRef}
                  mouseRef={mouseRef}
                  qualityTier={caps.qualityTier}
                />
              </ThreeErrorBoundary>
            </div>

            {/* Ingredient Callouts Positioned Beside Floating Layers */}
            <div className="pointer-events-none absolute inset-0 z-20 mx-auto max-w-7xl px-8">
              {LAYER_CALLOUTS.map((layer, idx) => (
                <div
                  key={layer.num}
                  ref={(el) => {
                    calloutRefs.current[idx] = el;
                  }}
                  style={{ opacity: 0 }}
                  className={`absolute ${layer.topClass} ${
                    layer.side === "left" ? "left-8" : "right-8 text-right"
                  } w-72 border border-white/15 bg-obsidian/85 p-4 backdrop-blur-md`}
                >
                  <p className="text-[10px] font-bold tracking-[0.22em] text-flame uppercase">
                    Layer {layer.num}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-cream uppercase">
                    {layer.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-cream/70">
                    {layer.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
