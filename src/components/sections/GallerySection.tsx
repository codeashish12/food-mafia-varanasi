"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Info,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  MediaAssetCategory,
  MediaAssetRecord,
} from "@/types/restaurant";

const GALLERY_CATEGORIES: ("All" | Exclude<MediaAssetCategory, "Hero" | "Exterior">)[] = [
  "All",
  "Our Food",
  "Our Space",
  "Dining Experience",
  "Behind the Scenes",
  "Catering Events",
];

interface GalleryDisplayItem {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  altText: string;
  isAuthorized: boolean;
  attributionHtml?: string;
}

export function GallerySection({
  mediaAssets,
}: {
  mediaAssets: MediaAssetRecord[];
}) {
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof GALLERY_CATEGORIES)[number]>("All");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [googlePhotos, setGooglePhotos] = useState<GalleryDisplayItem[]>([]);
  const touchStartX = useRef<number | null>(null);

  // Pull official Google Places photos if Google Places API is configured
  useEffect(() => {
    fetch("/api/google-places")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.configured && Array.isArray(data.photos)) {
          const mapped: GalleryDisplayItem[] = data.photos.map(
            (p: { proxyUrl: string; htmlAttributions?: string[] }, idx: number) => ({
              id: `gp-${idx}`,
              title: `Food Mafia Sigra — Google Maps Photo #${idx + 1}`,
              category: "Our Space",
              imageUrl: p.proxyUrl,
              altText: `Verified Google Places photograph of Food Mafia Sigra Varanasi`,
              isAuthorized: true,
              attributionHtml: p.htmlAttributions?.join(" ") || "Google Places",
            })
          );
          setGooglePhotos(mapped);
        }
      })
      .catch(() => {});
  }, []);

  const allItems: GalleryDisplayItem[] = useMemo(() => {
    const curated: GalleryDisplayItem[] = mediaAssets
      .filter((a) => a.approvalStatus !== "rejected" && a.imageCategory !== "Hero")
      .map((a) => ({
        id: a.id,
        title: a.title,
        category:
          a.imageCategory === "Exterior" ? "Our Space" : a.imageCategory,
        imageUrl: a.imageUrl,
        altText: a.altText || a.title,
        isAuthorized:
          a.approvalStatus === "approved" &&
          a.permissionStatus !== "illustrative_pending_owner_upload",
      }));

    return [...googlePhotos, ...curated];
  }, [mediaAssets, googlePhotos]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === "All") return allItems;
    return allItems.filter((item) => item.category === selectedCategory);
  }, [allItems, selectedCategory]);

  const handleNext = useCallback(() => {
    setZoomed(false);
    setActiveIndex((idx) =>
      idx === null || filteredItems.length === 0
        ? null
        : (idx + 1) % filteredItems.length
    );
  }, [filteredItems.length]);

  const handlePrev = useCallback(() => {
    setZoomed(false);
    setActiveIndex((idx) =>
      idx === null || filteredItems.length === 0
        ? null
        : (idx - 1 + filteredItems.length) % filteredItems.length
    );
  }, [filteredItems.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
        setZoomed(false);
      }
      if (e.key === "ArrowRight") handleNext();
      if (e.key === "ArrowLeft") handlePrev();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, handleNext, handlePrev]);

  const activeItem =
    activeIndex !== null ? filteredItems[activeIndex] ?? null : null;
  const hasPendingAssets = allItems.some((i) => !i.isAuthorized);

  return (
    <section
      id="gallery"
      className="relative border-t border-white/10 bg-charcoal/40 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Vidyapeeth Road • Sigra, Varanasi
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl lg:text-7xl">
              STEP INSIDE <span className="text-mafia-red">FOOD MAFIA.</span>
            </h2>
          </div>

          {hasPendingAssets && (
            <div className="inline-flex max-w-md items-start gap-2 border border-gold/30 bg-obsidian px-3.5 py-2.5 text-xs text-cream/75">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span>
                Representative culinary &amp; dining visuals shown below alongside
                verified Sigra location listings.
              </span>
            </div>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-8 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {GALLERY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setActiveIndex(null);
              }}
              className={`shrink-0 border px-4 py-2.5 text-xs font-bold tracking-[0.14em] uppercase transition-colors ${
                selectedCategory === cat
                  ? "border-mafia-red bg-mafia-red text-cream"
                  : "border-white/10 bg-obsidian text-cream/70 hover:border-white/30 hover:text-cream"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Masonry Gallery */}
        {filteredItems.length === 0 ? (
          <div className="mt-10 border border-white/10 bg-obsidian p-12 text-center text-sm text-cream/65">
            No photographs published in &ldquo;{selectedCategory}&rdquo; yet.
          </div>
        ) : (
          <div className="mt-10 columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3">
            {filteredItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setActiveIndex(idx);
                }}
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
                    unoptimized={item.imageUrl.startsWith("/api/google-places/")}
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
                      <span
                        className={`border px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase ${
                          item.isAuthorized
                            ? "border-emerald-500/40 bg-emerald-950/60 text-emerald-300"
                            : "border-gold/35 bg-obsidian/80 text-gold"
                        }`}
                      >
                        {item.isAuthorized
                          ? "Authorized Photo"
                          : "Illustrative · Pending Owner"}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-xl font-bold tracking-wide text-cream uppercase">
                      {item.title}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox with Image Zoom & Touch Swipe */}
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
                    {!activeItem.isAuthorized
                      ? " • Illustrative Pending Owner Upload"
                      : ""}
                  </p>
                  <p className="font-display text-2xl font-bold uppercase">
                    {activeItem.title}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    aria-label="Toggle image zoom"
                    className="flex h-10 w-10 items-center justify-center border border-white/20 text-cream hover:border-gold"
                  >
                    {zoomed ? (
                      <ZoomOut className="h-4 w-4" />
                    ) : (
                      <ZoomIn className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(null)}
                    aria-label="Close lightbox"
                    className="flex h-10 w-10 items-center justify-center border border-white/20 text-cream hover:border-flame"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden border border-white/15 bg-obsidian">
                <Image
                  src={activeItem.imageUrl}
                  alt={activeItem.altText}
                  fill
                  unoptimized={activeItem.imageUrl.startsWith("/api/google-places/")}
                  sizes="100vw"
                  onClick={() => setZoomed((z) => !z)}
                  className={`cursor-zoom-in object-contain transition-transform duration-300 ${
                    zoomed ? "scale-150 cursor-zoom-out" : "scale-100"
                  }`}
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
                  {(activeIndex ?? 0) + 1} / {filteredItems.length} (Click image
                  to zoom • Swipe or arrows)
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
