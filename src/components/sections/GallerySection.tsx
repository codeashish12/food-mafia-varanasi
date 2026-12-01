"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand, Info, X } from "lucide-react";
import { GalleryItem } from "@/types/restaurant";

export function GallerySection({ items }: { items: GalleryItem[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  const handleNext = useCallback(() => {
    setActiveIndex((idx) =>
      idx === null ? null : (idx + 1) % items.length
    );
  }, [items.length]);

  const handlePrev = useCallback(() => {
    setActiveIndex((idx) =>
      idx === null ? null : (idx - 1 + items.length) % items.length
    );
  }, [items.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") handleNext();
      if (e.key === "ArrowLeft") handlePrev();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, handleNext, handlePrev]);

  const activeItem = activeIndex !== null ? items[activeIndex] : null;
  const hasPlaceholders = items.some((i) => i.isPlaceholder);

  return (
    <section
      id="gallery"
      className="relative border-t border-white/10 bg-charcoal/40 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Visual Storytelling &amp; Plates
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl">
              FOOD &amp; <span className="text-mafia-red">AMBIENCE</span>
            </h2>
          </div>

          {hasPlaceholders && (
            <div className="inline-flex items-center gap-2 border border-white/15 bg-obsidian px-3.5 py-2 text-xs text-cream/70">
              <Info className="h-4 w-4 text-gold shrink-0" />
              <span>
                Concept photography shown until authentic restaurant photos are
                supplied.
              </span>
            </div>
          )}
        </div>

        {/* Masonry-style Responsive Grid */}
        <div className="mt-12 columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group relative block w-full break-inside-avoid overflow-hidden border border-white/10 bg-obsidian text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-flame"
            >
              <div
                className={`relative w-full overflow-hidden ${
                  idx % 3 === 0
                    ? "aspect-[4/5]"
                    : idx % 3 === 1
                    ? "aspect-[4/3]"
                    : "aspect-square"
                }`}
              >
                <Image
                  src={item.imageUrl}
                  alt={item.altText}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/20 to-transparent opacity-80 transition-opacity group-hover:opacity-95" />

                <div className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center border border-white/20 bg-obsidian/70 text-cream opacity-0 transition-opacity group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </div>

                <div className="absolute inset-x-0 bottom-0 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold tracking-[0.2em] text-flame uppercase">
                      {item.category}
                    </span>
                    {item.isPlaceholder && (
                      <span className="border border-gold/35 bg-obsidian/80 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-gold uppercase">
                        Visual Placeholder
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-display text-xl font-bold tracking-wide text-cream uppercase">
                    {item.title}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-md"
            onClick={() => setActiveIndex(null)}
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const diff = e.changedTouches[0].clientX - touchStartX.current;
              if (diff > 45) handlePrev();
              if (diff < -45) handleNext();
              touchStartX.current = null;
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex w-full max-w-4xl flex-col"
            >
              <div className="mb-3 flex items-center justify-between text-cream">
                <div>
                  <p className="text-xs font-bold tracking-[0.2em] text-flame uppercase">
                    {activeItem.category}
                    {activeItem.isPlaceholder ? " • Visual Placeholder" : ""}
                  </p>
                  <p className="font-display text-2xl font-bold uppercase">
                    {activeItem.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  aria-label="Close lightbox"
                  className="flex h-10 w-10 items-center justify-center border border-white/20 text-cream hover:border-flame"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden border border-white/15 bg-obsidian">
                <Image
                  src={activeItem.imageUrl}
                  alt={activeItem.altText}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex items-center gap-2 border border-white/20 bg-charcoal px-4 py-2 text-xs font-bold tracking-wider text-cream uppercase hover:border-flame"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span className="text-xs text-cream/60">
                  {(activeIndex ?? 0) + 1} / {items.length} (Swipe or use arrow keys)
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 border border-white/20 bg-charcoal px-4 py-2 text-xs font-bold tracking-wider text-cream uppercase hover:border-flame"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
