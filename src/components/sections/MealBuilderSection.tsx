"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check, ChefHat, Plus } from "lucide-react";
import {
  CustomizationOption,
  MealBuilderOption,
  MenuItem,
} from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { formatInr } from "@/lib/utils";

export function MealBuilderSection({ menuItems }: { menuItems: MenuItem[] }) {
  const eligibleItems = useMemo(
    () =>
      menuItems.filter(
        (m) => m.isAvailable && m.builderEligible && m.builderGroups.length > 0
      ),
    [menuItems]
  );

  const [selectedDishId, setSelectedDishId] = useState<string>(
    eligibleItems[0]?.id ?? ""
  );
  const [selections, setSelections] = useState<Record<string, MealBuilderOption[]>>({});
  const [specialNote, setSpecialNote] = useState("");
  const { addToCart, openDrawer } = useCart();
  const { pushToast } = useToast();

  const activeDish = useMemo(
    () =>
      eligibleItems.find((i) => i.id === selectedDishId) ?? eligibleItems[0],
    [eligibleItems, selectedDishId]
  );

  // Initialize required defaults when switching dishes
  useEffect(() => {
    if (!activeDish) return;
    const defaults: Record<string, MealBuilderOption[]> = {};
    for (const grp of activeDish.builderGroups) {
      if (grp.required) {
        const firstAvailable = grp.options.find((o) => o.isAvailable);
        if (firstAvailable) defaults[grp.id] = [firstAvailable];
      }
    }
    setSelections(defaults);
    setSpecialNote("");
  }, [activeDish]);

  if (!activeDish) return null;

  const toggleOption = (
    groupId: string,
    multiSelect: boolean,
    option: MealBuilderOption
  ) => {
    if (!option.isAvailable) return;
    setSelections((prev) => {
      const current = prev[groupId] ?? [];
      const exists = current.some((o) => o.id === option.id);
      if (!multiSelect) {
        return { ...prev, [groupId]: [option] };
      }
      return {
        ...prev,
        [groupId]: exists
          ? current.filter((o) => o.id !== option.id)
          : [...current, option],
      };
    });
  };

  const selectedList = Object.values(selections).flat();
  const extrasTotal = selectedList.reduce((sum, o) => sum + o.priceDeltaInr, 0);
  const finalPrice = activeDish.priceInr + extrasTotal;

  const handleAddBuiltMeal = () => {
    // Validate required groups
    for (const grp of activeDish.builderGroups) {
      if (grp.required && !(selections[grp.id]?.length > 0)) {
        pushToast({
          type: "error",
          title: `Select ${grp.name}`,
          description: "Please choose a required option before adding.",
        });
        return;
      }
    }

    const mappedOptions: CustomizationOption[] = selectedList.map((o) => ({
      id: o.id,
      label: o.label,
      priceDeltaInr: o.priceDeltaInr,
    }));

    addToCart(activeDish, 1, mappedOptions, specialNote);
    pushToast({
      type: "success",
      title: `Custom ${activeDish.name} Added`,
      description: `Configured at ${formatInr(finalPrice)}.`,
    });
    openDrawer();
  };

  return (
    <section
      id="meal-builder"
      className="relative border-t border-white/10 bg-charcoal/35 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Serious About Flavour • Interactive Customizer
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl">
              BUILD YOUR <span className="text-mafia-red">OWN MEAL</span>
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {eligibleItems.map((dish) => (
              <button
                key={dish.id}
                type="button"
                onClick={() => setSelectedDishId(dish.id)}
                className={`border px-4 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
                  activeDish.id === dish.id
                    ? "border-mafia-red bg-mafia-red text-cream"
                    : "border-white/15 bg-obsidian text-cream/70 hover:text-cream"
                }`}
              >
                {dish.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Left: Customization Groups */}
          <div className="space-y-6 lg:col-span-7">
            {activeDish.builderGroups.map((group) => {
              const chosen = selections[group.id] ?? [];
              return (
                <div
                  key={group.id}
                  className="border border-white/10 bg-obsidian p-5"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <h3 className="font-display text-xl font-bold tracking-wider uppercase text-cream">
                      {group.name}
                    </h3>
                    <span className="text-[11px] font-semibold tracking-wider text-gold uppercase">
                      {group.required ? "Required" : "Optional"} •{" "}
                      {group.multiSelect ? "Multi-select" : "Pick 1"}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {group.options.map((opt) => {
                      const isSelected = chosen.some((c) => c.id === opt.id);
                      return (
                        <motion.button
                          key={opt.id}
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          disabled={!opt.isAvailable}
                          onClick={() =>
                            toggleOption(group.id, group.multiSelect, opt)
                          }
                          className={`flex items-center justify-between border px-3.5 py-3 text-left text-xs transition-colors ${
                            !opt.isAvailable
                              ? "cursor-not-allowed border-white/5 bg-charcoal/40 text-cream/30"
                              : isSelected
                              ? "border-flame bg-flame/15 text-cream"
                              : "border-white/10 bg-charcoal text-cream/80 hover:border-white/30"
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <span
                              className={`flex h-4 w-4 items-center justify-center border ${
                                isSelected
                                  ? "border-flame bg-flame text-obsidian"
                                  : "border-white/30"
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3" />}
                            </span>
                            {opt.label}
                          </span>
                          <span className="font-bold text-gold">
                            {!opt.isAvailable
                              ? "Out"
                              : opt.priceDeltaInr > 0
                              ? `+${formatInr(opt.priceDeltaInr)}`
                              : "Included"}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="border border-white/10 bg-obsidian p-5">
              <label className="mb-2 block text-xs font-bold tracking-wider text-cream/75 uppercase">
                Special Kitchen Instructions
              </label>
              <input
                type="text"
                value={specialNote}
                onChange={(e) => setSpecialNote(e.target.value)}
                placeholder="Extra crisp, less oil, no onion..."
                className="w-full border border-white/15 bg-charcoal px-3.5 py-3 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
              />
            </div>
          </div>

          {/* Right: Live Visual Preview & Dynamic Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 border border-white/15 bg-obsidian p-6">
              <div className="relative aspect-[16/10] overflow-hidden border border-white/10 bg-charcoal">
                <Image
                  src={activeDish.imageUrl}
                  alt={activeDish.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 bg-obsidian/85 px-2.5 py-1 text-[10px] font-bold tracking-wider text-gold uppercase">
                    <ChefHat className="h-3 w-3" /> Made To Order
                  </span>
                  {activeDish.isDemo && (
                    <span className="bg-obsidian/85 px-2 py-1 text-[10px] font-semibold text-gold uppercase">
                      Sample Price
                    </span>
                  )}
                </div>
              </div>

              <h3 className="mt-5 font-display text-3xl font-extrabold uppercase text-cream">
                {activeDish.name}
              </h3>

              <div className="mt-4 space-y-2 border-y border-white/10 py-4 text-xs">
                <div className="flex justify-between text-cream/80">
                  <span>Base Price</span>
                  <span className="font-semibold">
                    {formatInr(activeDish.priceInr)}
                  </span>
                </div>
                {selectedList.map((opt) => (
                  <div
                    key={opt.id}
                    className="flex justify-between text-cream/70"
                  >
                    <span>+ {opt.label}</span>
                    <span>
                      {opt.priceDeltaInr > 0
                        ? formatInr(opt.priceDeltaInr)
                        : "Included"}
                    </span>
                  </div>
                ))}
                {specialNote && (
                  <p className="pt-1 text-[11px] italic text-gold">
                    Note: {specialNote}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-xs font-bold tracking-wider text-cream/60 uppercase">
                  Configured Total
                </span>
                <span className="font-display text-4xl font-extrabold text-gold">
                  {formatInr(finalPrice)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleAddBuiltMeal}
                className="mt-6 flex w-full items-center justify-center gap-2 bg-mafia-red py-4 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame"
              >
                <Plus className="h-4 w-4" />
                <span>Add Custom Meal To Cart</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
