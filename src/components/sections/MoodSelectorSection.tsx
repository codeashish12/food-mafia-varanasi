"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, Plus, Sparkles } from "lucide-react";
import { MenuItem, MoodTag } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { formatInr } from "@/lib/utils";
import { TiltCard3D } from "@/components/ui/TiltCard3D";

const MOODS: { tag: MoodTag; hint: string }[] = [
  { tag: "Spicy", hint: "High-heat wok & kadhai spice" },
  { tag: "Cheesy", hint: "Rich cheddar & paneer melts" },
  { tag: "Super Hungry", hint: "Heavy-hitter plates & doubles" },
  { tag: "Light & Fresh", hint: "Crisp greens, breads & coolers" },
  { tag: "Family Time", hint: "Shareable Indian & Chinese mains" },
  { tag: "Something Sweet", hint: "Desserts when added by kitchen" },
  { tag: "Budget Friendly", hint: "Value favourites under ₹200" },
];

export function MoodSelectorSection({ menuItems }: { menuItems: MenuItem[] }) {
  const [selectedMood, setSelectedMood] = useState<MoodTag>("Spicy");
  const { addToCart } = useCart();
  const { pushToast } = useToast();

  const matchingDishes = useMemo(() => {
    return menuItems.filter(
      (item) => item.isAvailable && item.moodTags.includes(selectedMood)
    );
  }, [menuItems, selectedMood]);

  return (
    <section
      id="mood-selector"
      className="relative border-t border-white/10 bg-obsidian py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Your mood. Your food. Your rules.
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl lg:text-7xl">
              WHAT&apos;S YOUR <span className="text-mafia-red">MOOD TODAY?</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-cream/65">
            Pick a craving mood below and we&apos;ll filter live available dishes
            straight from Food Mafia&apos;s kitchen menu.
          </p>
        </div>

        {/* Mood Selector Pills */}
        <div className="mt-10 flex flex-wrap gap-2.5">
          {MOODS.map((m) => {
            const active = selectedMood === m.tag;
            return (
              <button
                key={m.tag}
                type="button"
                onClick={() => setSelectedMood(m.tag)}
                className={`group flex items-center gap-2 border px-5 py-3 text-xs font-bold tracking-[0.14em] uppercase transition-all ${
                  active
                    ? "border-flame bg-mafia-red text-cream shadow-[0_10px_28px_rgba(215,25,50,0.35)]"
                    : "border-white/15 bg-charcoal text-cream/75 hover:border-gold hover:text-cream"
                }`}
              >
                <Flame
                  className={`h-3.5 w-3.5 ${
                    active ? "text-gold" : "text-flame/60 group-hover:text-flame"
                  }`}
                />
                <span>{m.tag}</span>
              </button>
            );
          })}
        </div>

        {/* Dynamic Recommendations */}
        <div className="mt-10 min-h-[260px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedMood}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              {matchingDishes.length === 0 ? (
                <div className="border border-white/10 bg-charcoal/50 p-10 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-gold/70" />
                  <p className="mt-3 font-display text-2xl font-bold uppercase text-cream">
                    No Available Dishes For &ldquo;{selectedMood}&rdquo; Right Now
                  </p>
                  <p className="mt-1.5 text-sm text-cream/65">
                    We only recommend dishes currently listed and available in
                    the restaurant menu. Try another mood or check back once the
                    kitchen adds items to this tag.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {matchingDishes.map((item) => (
                    <TiltCard3D
                      key={item.id}
                      className="flex flex-col justify-between border border-white/10 bg-charcoal"
                    >
                      <div>
                        <div className="relative aspect-[16/10] overflow-hidden bg-obsidian">
                          <Image
                            src={item.imageUrl}
                            alt={item.name}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className="object-cover transition-transform duration-500 hover:scale-105"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/80 via-transparent to-transparent" />
                          <span className="absolute left-3 top-3 border border-white/15 bg-obsidian/85 px-2.5 py-1 text-[10px] font-bold tracking-wider text-flame uppercase">
                            {item.spiceLevel} Spice
                          </span>
                        </div>
                        <div className="p-5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-2xl font-bold uppercase text-cream">
                              {item.name}
                            </h3>
                            <span className="font-display text-2xl font-bold text-gold">
                              {formatInr(item.priceInr)}
                            </span>
                          </div>
                          {item.isDemo && (
                            <span className="mt-1 inline-block border border-gold/30 px-2 py-0.5 text-[10px] font-semibold text-gold uppercase">
                              Sample Price
                            </span>
                          )}
                          <p className="mt-2.5 text-sm leading-relaxed text-cream/70">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-20 flex items-center justify-between border-t border-white/10 px-5 py-4">
                        <span className="text-[11px] font-semibold text-cream/55 uppercase">
                          Mood: {selectedMood}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(item, 1, [], "");
                            pushToast({
                              type: "success",
                              title: `Added ${item.name}`,
                              description: `Matched from ${selectedMood} mood.`,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 bg-mafia-red px-4 py-2 text-xs font-bold tracking-wider text-cream uppercase hover:bg-flame"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add to Cart
                        </button>
                      </div>
                    </TiltCard3D>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
