"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  Info,
  Minus,
  Plus,
  Rotate3D,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  CustomizationOption,
  MenuCategory,
  MenuItem,
  MoodTag,
  RestaurantSettings,
  SpiceLevel,
} from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { formatInr } from "@/lib/utils";
import { TiltCard3D } from "@/components/ui/TiltCard3D";
import { Dish360PreviewTarget } from "@/components/three/Dish360Modal";
import { Dish3DType } from "@/components/three/Dish360Viewer";
import { useDeviceCapabilities } from "@/lib/webgl-support";

gsap.registerPlugin(ScrollTrigger);

function getDish3DType(item: MenuItem): Dish3DType | null {
  if (item.categorySlug === "burgers") return "burger";
  if (item.slug.includes("kadhai-paneer")) return "kadhai-paneer";
  if (item.slug.includes("tawa-roti")) return "tawa-roti";
  if (item.slug.includes("noodles")) return "hakka-noodles";
  return null;
}

interface DigitalMenuSectionProps {
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  popularCombinations?: {
    pairNames: [string, string];
    itemIds: [string, string];
    count: number;
  }[];
  activeCategory: string;
  onCategoryChange: (slug: string) => void;
  onOpen360?: (target: Dish360PreviewTarget) => void;
}

export function DigitalMenuSection({
  settings,
  categories,
  menuItems,
  popularCombinations = [],
  activeCategory,
  onCategoryChange,
  onOpen360,
}: DigitalMenuSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState<"all" | "veg" | "non-veg">("all");
  const [priceRangeFilter, setPriceRangeFilter] = useState<
    "all" | "under150" | "150to220" | "above220"
  >("all");
  const [spiceFilter, setSpiceFilter] = useState<"all" | SpiceLevel>("all");
  const [moodFilter, setMoodFilter] = useState<"all" | MoodTag>("all");
  const [availableOnly, setAvailableOnly] = useState(false);

  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<CustomizationOption[]>(
    []
  );
  const [modalQuantity, setModalQuantity] = useState(1);
  const [specialNote, setSpecialNote] = useState("");

  const sectionRef = useRef<HTMLElement>(null);
  const { prefersReducedMotion } = useDeviceCapabilities();
  const { addToCart, openDrawer } = useCart();
  const { pushToast } = useToast();

  useEffect(() => {
    if (prefersReducedMotion) return;
    const ctx = gsap.context(() => {
      if (!sectionRef.current) return;
      gsap.fromTo(
        sectionRef.current.querySelector(".menu-cinematic-header"),
        { opacity: 0, y: 34 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          ease: "power3.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            once: true,
          },
        }
      );
    }, sectionRef);
    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== "all" && item.categorySlug !== activeCategory) {
        return false;
      }
      if (vegOnly === "veg" && !item.isVeg) return false;
      if (vegOnly === "non-veg" && item.isVeg) return false;
      if (availableOnly && !item.isAvailable) return false;
      if (spiceFilter !== "all" && item.spiceLevel !== spiceFilter) return false;
      if (moodFilter !== "all" && !item.moodTags.includes(moodFilter)) {
        return false;
      }
      if (priceRangeFilter === "under150" && item.priceInr >= 150) return false;
      if (
        priceRangeFilter === "150to220" &&
        (item.priceInr < 150 || item.priceInr > 220)
      ) {
        return false;
      }
      if (priceRangeFilter === "above220" && item.priceInr <= 220) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.ingredients.some((ing) => ing.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [
    menuItems,
    activeCategory,
    vegOnly,
    availableOnly,
    spiceFilter,
    moodFilter,
    priceRangeFilter,
    searchQuery,
  ]);

  const relatedItems = useMemo(() => {
    if (!detailItem) return [];
    return menuItems
      .filter(
        (m) =>
          m.id !== detailItem.id &&
          m.isAvailable &&
          (m.categorySlug === detailItem.categorySlug ||
            m.moodTags.some((t) => detailItem.moodTags.includes(t)))
      )
      .slice(0, 2);
  }, [detailItem, menuItems]);

  const handleQuickAdd = (item: MenuItem) => {
    if (!item.isAvailable) return;
    if (item.customizationOptions.length > 0) {
      setCustomizingItem(item);
      setSelectedOptions([]);
      setModalQuantity(1);
      setSpecialNote("");
      return;
    }
    addToCart(item, 1, [], "");
    pushToast({
      type: "success",
      title: `Added ${item.name}`,
      description: "Open cart whenever you're ready to submit your order.",
    });
  };

  const handleConfirmCustomized = () => {
    if (!customizingItem) return;
    addToCart(customizingItem, modalQuantity, selectedOptions, specialNote);
    pushToast({
      type: "success",
      title: `Added ${modalQuantity}× ${customizingItem.name}`,
      description:
        selectedOptions.length > 0
          ? selectedOptions.map((o) => o.label).join(", ")
          : "Added to your order.",
    });
    setCustomizingItem(null);
  };

  const toggleOption = (opt: CustomizationOption) => {
    setSelectedOptions((prev) => {
      const exists = prev.some((o) => o.id === opt.id);
      if (exists) return prev.filter((o) => o.id !== opt.id);
      return [...prev, opt];
    });
  };

  return (
    <section
      id="menu"
      ref={sectionRef}
      className="relative border-t border-white/10 bg-charcoal/40 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="menu-cinematic-header flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Smart Food Discovery • Sigra, Varanasi
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl lg:text-7xl">
              OUR <span className="text-mafia-red">DIGITAL MENU</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="border border-white/15 bg-obsidian px-3.5 py-2 text-xs text-cream/80">
              Typical Range:{" "}
              <strong className="text-gold">{settings.priceRange}</strong>
            </span>
            <button
              type="button"
              onClick={openDrawer}
              className="border border-flame/40 bg-flame/10 px-4 py-2 text-xs font-bold tracking-wider text-flame uppercase transition-colors hover:bg-flame hover:text-obsidian"
            >
              Review Cart
            </button>
          </div>
        </div>

        {/* Demo Data Transparency Notice */}
        {settings.showDemoMenu && menuItems.length > 0 && (
          <div className="mt-8 flex items-start gap-3 border border-gold/30 bg-obsidian/90 p-4 text-xs leading-relaxed text-cream/85">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <div>
              <strong className="text-gold uppercase tracking-wider">
                Menu Verification Preview:
              </strong>{" "}
              Items marked{" "}
              <span className="border border-gold/40 px-1.5 py-0.5 text-[10px] uppercase text-gold">
                Pending Confirmation
              </span>{" "}
              show indicative pricing while management finalizes the live menu.
              Direct live orders open as each dish is approved.
            </div>
          </div>
        )}

        {/* Frequently Ordered Combinations (only from real order records) */}
        {popularCombinations.length > 0 && (
          <div className="mt-8 border border-white/10 bg-obsidian p-5">
            <p className="flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-gold uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Frequently Ordered Together (Based On Order History)
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {popularCombinations.map((combo, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    combo.itemIds.forEach((id) => {
                      const found = menuItems.find((m) => m.id === id);
                      if (found && found.isAvailable) addToCart(found, 1, [], "");
                    });
                    pushToast({
                      type: "success",
                      title: "Pairing Added",
                      description: `${combo.pairNames[0]} + ${combo.pairNames[1]}`,
                    });
                  }}
                  className="inline-flex items-center gap-2 border border-white/15 bg-charcoal px-3.5 py-2 text-xs text-cream hover:border-flame"
                >
                  <span>
                    {combo.pairNames[0]} + {combo.pairNames[1]}
                  </span>
                  <span className="text-[10px] font-bold text-gold">
                    ({combo.count}×) + Add
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Smart Discovery Filters */}
        <div className="mt-8 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dish, ingredient, Kadhai Paneer, Noodles..."
                aria-label="Search menu items"
                className="h-12 w-full border border-white/15 bg-obsidian pl-10 pr-4 text-sm text-cream placeholder:text-cream/40 focus:border-flame focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-cream/55">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Discovery:
              </span>
              {(
                [
                  { key: "all", label: "All" },
                  { key: "veg", label: "Pure Veg" },
                  { key: "non-veg", label: "Non-Veg" },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setVegOnly(f.key)}
                  className={`border px-3 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                    vegOnly === f.key
                      ? "border-flame bg-flame/15 text-cream"
                      : "border-white/15 bg-obsidian text-cream/65 hover:text-cream"
                  }`}
                >
                  {f.label}
                </button>
              ))}

              <select
                aria-label="Filter by price range"
                value={priceRangeFilter}
                onChange={(e) =>
                  setPriceRangeFilter(e.target.value as typeof priceRangeFilter)
                }
                className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream focus:border-flame focus:outline-none"
              >
                <option value="all">Any Price</option>
                <option value="under150">Under ₹150</option>
                <option value="150to220">₹150 – ₹220</option>
                <option value="above220">Above ₹220</option>
              </select>

              <select
                aria-label="Filter by spice level"
                value={spiceFilter}
                onChange={(e) =>
                  setSpiceFilter(e.target.value as typeof spiceFilter)
                }
                className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream focus:border-flame focus:outline-none"
              >
                <option value="all">Any Spice</option>
                <option value="Mild">Mild</option>
                <option value="Medium">Medium</option>
                <option value="Spicy">Spicy</option>
              </select>

              <select
                aria-label="Filter by mood"
                value={moodFilter}
                onChange={(e) =>
                  setMoodFilter(e.target.value as typeof moodFilter)
                }
                className="border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream focus:border-flame focus:outline-none"
              >
                <option value="all">Any Mood</option>
                <option value="Spicy">Spicy</option>
                <option value="Cheesy">Cheesy</option>
                <option value="Super Hungry">Super Hungry</option>
                <option value="Light & Fresh">Light &amp; Fresh</option>
                <option value="Family Time">Family Time</option>
                <option value="Budget Friendly">Budget Friendly</option>
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 border border-white/15 bg-obsidian px-3 py-2 text-xs text-cream/80">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                />
                <span>Available Only</span>
              </label>
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Menu Categories"
          className="mt-6 flex gap-2 overflow-x-auto pb-2 no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "all"}
            onClick={() => onCategoryChange("all")}
            className={`shrink-0 border px-4 py-2.5 text-xs font-bold tracking-[0.14em] uppercase transition-colors ${
              activeCategory === "all"
                ? "border-mafia-red bg-mafia-red text-cream"
                : "border-white/10 bg-obsidian text-cream/70 hover:border-white/30 hover:text-cream"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.slug}
              onClick={() => onCategoryChange(cat.slug)}
              className={`shrink-0 border px-4 py-2.5 text-xs font-bold tracking-[0.14em] uppercase transition-colors ${
                activeCategory === cat.slug
                  ? "border-mafia-red bg-mafia-red text-cream"
                  : "border-white/10 bg-obsidian text-cream/70 hover:border-white/30 hover:text-cream"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu Grid */}
        {menuItems.length === 0 ? (
          <div className="mt-12 border border-gold/30 bg-obsidian p-8 text-center sm:p-12">
            <p className="text-[11px] font-bold tracking-[0.22em] text-gold uppercase">
              Confirmed Kitchen Categories • Sigra, Varanasi
            </p>
            <h3 className="mt-2 font-display text-3xl font-extrabold text-cream uppercase sm:text-4xl">
              Live Online Menu Under Final Price Verification
            </h3>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-cream/70">
              Unverified sample items are held offline in draft status so every
              dish price you see is 100% owner-confirmed. Known Food Mafia Sigra
              favourites include <strong>Kadhai Paneer</strong>,{" "}
              <strong>Tawa Roti</strong>, <strong>Burgers</strong>, and{" "}
              <strong>Noodles</strong> ({settings.priceRange}).
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              {settings.swiggyVerified && settings.swiggyUrl && (
                <a
                  href={settings.swiggyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-mafia-red px-6 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase hover:bg-flame"
                >
                  Order on Swiggy Sigra →
                </a>
              )}
              <a
                href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                className="border border-gold/40 bg-charcoal px-6 py-3 text-xs font-bold tracking-[0.16em] text-gold uppercase hover:bg-gold hover:text-obsidian"
              >
                Call Kitchen Desk ({settings.phone})
              </a>
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="mt-12 border border-white/10 bg-obsidian p-12 text-center">
            <p className="font-display text-2xl font-bold tracking-wide text-cream uppercase">
              No Dishes Match Your Filter
            </p>
            <p className="mt-2 text-sm text-cream/65">
              Try resetting your search, price, spice, or mood filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                onCategoryChange("all");
                setVegOnly("all");
                setPriceRangeFilter("all");
                setSpiceFilter("all");
                setMoodFilter("all");
                setAvailableOnly(false);
              }}
              className="mt-5 border border-white/20 px-5 py-2.5 text-xs font-bold tracking-wider text-cream uppercase hover:border-flame"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <motion.div
            layout
            className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout">
              {filteredItems.map((item) => {
                const dish3D = getDish3DType(item);
                return (
                  <motion.div
                    layout
                    key={item.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25 }}
                    className="h-full"
                  >
                    <TiltCard3D className="flex h-full flex-col justify-between border border-white/10 bg-obsidian">
                      <div>
                        <div className="group relative aspect-[16/10] overflow-hidden bg-charcoal">
                          <Image
                            src={item.imageUrl}
                            alt={item.name}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/85 via-transparent to-transparent" />

                          <div
                            title={item.isVeg ? "Vegetarian" : "Non-Vegetarian"}
                            className="absolute left-3.5 top-3.5 flex h-5 w-5 items-center justify-center border border-white/30 bg-obsidian/90"
                          >
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${
                                item.isVeg ? "bg-emerald-500" : "bg-mafia-red"
                              }`}
                            />
                          </div>

                          <div className="absolute right-3.5 top-3.5 flex flex-wrap justify-end gap-1.5">
                            {item.isKnownDish && (
                              <span className="border border-flame/40 bg-obsidian/90 px-2 py-0.5 text-[10px] font-bold tracking-wider text-flame uppercase">
                                Known Dish
                              </span>
                            )}
                            {!item.isAvailable && (
                              <span className="bg-mafia-red px-2 py-0.5 text-[10px] font-bold tracking-wider text-cream uppercase">
                                Unavailable
                              </span>
                            )}
                          </div>

                          {dish3D && onOpen360 && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpen360({
                                  title: item.name,
                                  subtitle: item.description,
                                  dishType: dish3D,
                                  fallbackImage: item.imageUrl,
                                })
                              }
                              className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 border border-white/20 bg-obsidian/85 px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-cream uppercase backdrop-blur-sm transition-colors hover:border-flame hover:bg-mafia-red"
                            >
                              <Rotate3D className="h-3.5 w-3.5 text-flame" />
                              <span>360° 3D</span>
                            </button>
                          )}
                        </div>

                        <div className="p-5">
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              className="text-left font-display text-2xl font-bold tracking-wide text-cream uppercase hover:text-flame"
                            >
                              {item.name}
                            </button>
                            <div className="shrink-0 text-right">
                              <span className="font-display text-2xl font-bold text-gold">
                                {formatInr(item.priceInr)}
                              </span>
                            </div>
                          </div>

                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {item.isDemo && (
                              <span className="border border-gold/35 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-gold uppercase">
                                Sample · Pending Confirmation
                              </span>
                            )}
                            <span className="border border-white/10 px-2 py-0.5 text-[10px] text-cream/65 uppercase">
                              {item.spiceLevel}
                            </span>
                          </div>

                          <p className="mt-3 text-sm leading-relaxed text-cream/70">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="relative z-20 flex items-center justify-between border-t border-white/10 px-5 py-4">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wider text-cream/60 uppercase hover:text-gold"
                        >
                          <Info className="h-3.5 w-3.5" /> Details
                        </button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          disabled={!item.isAvailable}
                          onClick={() => handleQuickAdd(item)}
                          className="inline-flex items-center gap-2 border border-white/20 bg-charcoal px-4 py-2 text-xs font-bold tracking-[0.14em] text-cream uppercase transition-colors hover:border-mafia-red hover:bg-mafia-red disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>
                            {item.isAvailable
                              ? item.customizationOptions.length > 0
                                ? "Select & Add"
                                : "Add to Cart"
                              : "Sold Out"}
                          </span>
                        </motion.button>
                      </div>
                    </TiltCard3D>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Dish Detail Modal (Ingredients, Confirmed Allergens & Related Items) */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/15 bg-obsidian text-cream shadow-2xl"
            >
              <div className="relative aspect-[16/9] w-full bg-charcoal">
                <Image
                  src={detailItem.imageUrl}
                  alt={detailItem.name}
                  fill
                  className="object-cover"
                />
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  aria-label="Close dish details"
                  className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center border border-white/20 bg-obsidian/80 text-cream hover:border-flame"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold tracking-[0.18em] text-flame uppercase">
                      {detailItem.categorySlug} • {detailItem.spiceLevel} Spice
                    </p>
                    <h3 className="mt-1 font-display text-4xl font-extrabold uppercase">
                      {detailItem.name}
                    </h3>
                  </div>
                  <p className="font-display text-4xl font-extrabold text-gold">
                    {formatInr(detailItem.priceInr)}
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-cream/80">
                  {detailItem.description}
                </p>

                {detailItem.ingredients.length > 0 && (
                  <div>
                    <p className="text-xs font-bold tracking-wider text-cream/60 uppercase">
                      Key Ingredients
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {detailItem.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="border border-white/10 bg-charcoal px-2.5 py-1 text-xs text-cream/85"
                        >
                          {ing}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border border-white/10 bg-charcoal/60 p-3.5 text-xs text-cream/75">
                  <strong className="text-gold uppercase">Allergens: </strong>
                  {detailItem.allergensConfirmed &&
                  detailItem.allergens.length > 0
                    ? detailItem.allergens.join(", ")
                    : "Please confirm specific food allergies directly with our kitchen (+91 6387318802) before ordering."}
                </div>

                {relatedItems.length > 0 && (
                  <div className="border-t border-white/10 pt-4">
                    <p className="text-xs font-bold tracking-wider text-cream/60 uppercase">
                      Pairs Well With
                    </p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      {relatedItems.map((rel) => (
                        <div
                          key={rel.id}
                          className="flex items-center justify-between border border-white/10 bg-charcoal p-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-cream">{rel.name}</p>
                            <p className="text-gold">{formatInr(rel.priceInr)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(rel)}
                            className="border border-white/20 px-3 py-1.5 font-bold uppercase hover:border-flame hover:bg-mafia-red"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end border-t border-white/10 pt-4">
                  <button
                    type="button"
                    disabled={!detailItem.isAvailable}
                    onClick={() => {
                      const target = detailItem;
                      setDetailItem(null);
                      handleQuickAdd(target);
                    }}
                    className="bg-mafia-red px-7 py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase hover:bg-flame disabled:opacity-40"
                  >
                    Add To Order • {formatInr(detailItem.priceInr)}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customization Modal */}
      <AnimatePresence>
        {customizingItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setCustomizingItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md border border-white/15 bg-obsidian p-6 text-cream shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.18em] text-gold uppercase">
                    Customize Dish
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold uppercase">
                    {customizingItem.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomizingItem(null)}
                  aria-label="Close customization dialog"
                  className="text-cream/60 hover:text-cream"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 space-y-5">
                {customizingItem.customizationOptions.length > 0 && (
                  <div>
                    <p className="mb-2.5 text-xs font-semibold tracking-wider text-cream/70 uppercase">
                      Optional Add-ons &amp; Preferences
                    </p>
                    <div className="space-y-2">
                      {customizingItem.customizationOptions.map((opt) => {
                        const checked = selectedOptions.some(
                          (o) => o.id === opt.id
                        );
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleOption(opt)}
                            className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-sm transition-colors ${
                              checked
                                ? "border-flame bg-flame/15 text-cream"
                                : "border-white/10 bg-charcoal text-cream/80 hover:border-white/25"
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className={`flex h-4 w-4 items-center justify-center border ${
                                  checked
                                    ? "border-flame bg-flame text-obsidian"
                                    : "border-white/30"
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                              {opt.label}
                            </span>
                            <span className="text-xs font-semibold text-gold">
                              {opt.priceDeltaInr > 0
                                ? `+${formatInr(opt.priceDeltaInr)}`
                                : "Included"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wider text-cream/70 uppercase">
                    Special Kitchen Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    placeholder="Less oil, extra spicy, etc."
                    className="w-full border border-white/15 bg-charcoal px-3 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-4">
                  <div className="inline-flex items-center border border-white/15 bg-charcoal">
                    <button
                      type="button"
                      onClick={() =>
                        setModalQuantity((q) => Math.max(1, q - 1))
                      }
                      aria-label="Decrease quantity"
                      className="flex h-10 w-10 items-center justify-center hover:text-flame"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold">
                      {modalQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalQuantity((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="flex h-10 w-10 items-center justify-center hover:text-flame"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmCustomized}
                    className="bg-mafia-red px-6 py-3 text-xs font-bold tracking-[0.16em] text-cream uppercase transition-colors hover:bg-flame"
                  >
                    Add •{" "}
                    {formatInr(
                      (customizingItem.priceInr +
                        selectedOptions.reduce(
                          (s, o) => s + o.priceDeltaInr,
                          0
                        )) *
                        modalQuantity
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
