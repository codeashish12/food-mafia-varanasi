"use client";

import React, { useMemo, useState } from "react";
import { Layers, Plus } from "lucide-react";
import { MenuItem, RestaurantSettings } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { formatInr } from "@/lib/utils";

export function ComboBuilderSection({
  settings,
  menuItems,
}: {
  settings: RestaurantSettings;
  menuItems: MenuItem[];
}) {
  const { addToCart, openDrawer } = useCart();
  const { pushToast } = useToast();

  const mains = useMemo(
    () => menuItems.filter((m) => m.isAvailable && m.comboRole === "main"),
    [menuItems]
  );
  const sides = useMemo(
    () => menuItems.filter((m) => m.isAvailable && m.comboRole === "side"),
    [menuItems]
  );
  const beverages = useMemo(
    () => menuItems.filter((m) => m.isAvailable && m.comboRole === "beverage"),
    [menuItems]
  );
  const desserts = useMemo(
    () => menuItems.filter((m) => m.isAvailable && m.comboRole === "dessert"),
    [menuItems]
  );

  const [mainId, setMainId] = useState(mains[0]?.id ?? "");
  const [sideId, setSideId] = useState(sides[0]?.id ?? "");
  const [beverageId, setBeverageId] = useState(beverages[0]?.id ?? "");
  const [dessertId, setDessertId] = useState("");

  const selectedItems = useMemo(() => {
    return [mainId, sideId, beverageId, dessertId]
      .filter(Boolean)
      .map((id) => menuItems.find((m) => m.id === id))
      .filter((m): m is MenuItem => Boolean(m));
  }, [mainId, sideId, beverageId, dessertId, menuItems]);

  const rawTotal = selectedItems.reduce((sum, i) => sum + i.priceInr, 0);
  const discountAmount =
    settings.comboDiscountPercent > 0
      ? Math.round((rawTotal * settings.comboDiscountPercent) / 100)
      : 0;
  const finalTotal = rawTotal - discountAmount;

  if (mains.length === 0) return null;

  const handleAddCombo = () => {
    if (selectedItems.length < 2) {
      pushToast({
        type: "error",
        title: "Select at least 2 items",
        description: "Pair a main dish with a side or beverage.",
      });
      return;
    }

    for (const item of selectedItems) {
      addToCart(item, 1, [], "Part of Custom Mafia Combo");
    }
    pushToast({
      type: "success",
      title: "Mafia Combo Added",
      description: `${selectedItems.length} paired items added to cart.`,
    });
    openDrawer();
  };

  return (
    <section
      id="combo-builder"
      className="relative border-t border-white/10 bg-obsidian py-24 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Pair Verified &amp; Sample Menu Dishes
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl">
              MAFIA <span className="text-mafia-red">COMBO BUILDER</span>
            </h2>
          </div>
          <p className="max-w-md text-sm text-cream/65">
            Build your own meal pairing directly from live menu items. Prices
            reflect exact menu rates unless an owner-configured combo discount
            is active.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-8">
            {/* Step 1: Main Dish */}
            <div className="border border-white/10 bg-charcoal p-5">
              <p className="text-[11px] font-bold tracking-[0.2em] text-flame uppercase">
                01 / Select Main Dish
              </p>
              <div className="mt-3 space-y-2">
                {mains.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMainId(m.id)}
                    className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors ${
                      mainId === m.id
                        ? "border-flame bg-flame/15 text-cream"
                        : "border-white/10 bg-obsidian text-cream/75 hover:border-white/25"
                    }`}
                  >
                    <span className="font-semibold">{m.name}</span>
                    <span className="font-bold text-gold">
                      {formatInr(m.priceInr)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Side Dish */}
            <div className="border border-white/10 bg-charcoal p-5">
              <p className="text-[11px] font-bold tracking-[0.2em] text-flame uppercase">
                02 / Select Side / Bread
              </p>
              <div className="mt-3 space-y-2">
                {sides.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSideId(s.id === sideId ? "" : s.id)}
                    className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors ${
                      sideId === s.id
                        ? "border-flame bg-flame/15 text-cream"
                        : "border-white/10 bg-obsidian text-cream/75 hover:border-white/25"
                    }`}
                  >
                    <span className="font-semibold">{s.name}</span>
                    <span className="font-bold text-gold">
                      {formatInr(s.priceInr)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Beverage */}
            <div className="border border-white/10 bg-charcoal p-5">
              <p className="text-[11px] font-bold tracking-[0.2em] text-flame uppercase">
                03 / Select Beverage
              </p>
              <div className="mt-3 space-y-2">
                {beverages.length === 0 ? (
                  <p className="text-xs text-cream/55">
                    No beverages currently listed.
                  </p>
                ) : (
                  beverages.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        setBeverageId(b.id === beverageId ? "" : b.id)
                      }
                      className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors ${
                        beverageId === b.id
                          ? "border-flame bg-flame/15 text-cream"
                          : "border-white/10 bg-obsidian text-cream/75 hover:border-white/25"
                      }`}
                    >
                      <span className="font-semibold">{b.name}</span>
                      <span className="font-bold text-gold">
                        {formatInr(b.priceInr)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Step 4: Optional Dessert */}
            <div className="border border-white/10 bg-charcoal p-5">
              <p className="text-[11px] font-bold tracking-[0.2em] text-flame uppercase">
                04 / Optional Dessert
              </p>
              <div className="mt-3 space-y-2">
                {desserts.length === 0 ? (
                  <p className="text-xs leading-relaxed text-cream/55">
                    No desserts are currently listed on the confirmed menu.
                    Add desserts in Admin to enable Step 4.
                  </p>
                ) : (
                  desserts.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        setDessertId(d.id === dessertId ? "" : d.id)
                      }
                      className={`flex w-full items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors ${
                        dessertId === d.id
                          ? "border-flame bg-flame/15 text-cream"
                          : "border-white/10 bg-obsidian text-cream/75 hover:border-white/25"
                      }`}
                    >
                      <span className="font-semibold">{d.name}</span>
                      <span className="font-bold text-gold">
                        {formatInr(d.priceInr)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Combo Summary Card */}
          <div className="lg:col-span-4">
            <div className="border border-white/15 bg-charcoal p-6">
              <p className="flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-gold uppercase">
                <Layers className="h-4 w-4" /> Your Meal Pairing
              </p>

              <div className="mt-5 space-y-3 border-y border-white/10 py-4 text-sm">
                {selectedItems.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span className="text-cream/85">{item.name}</span>
                    <span className="font-semibold text-gold">
                      {formatInr(item.priceInr)}
                    </span>
                  </div>
                ))}
              </div>

              {discountAmount > 0 && (
                <div className="mt-3 flex justify-between text-xs text-emerald-400">
                  <span>
                    Owner Combo Discount ({settings.comboDiscountPercent}%)
                  </span>
                  <span>-{formatInr(discountAmount)}</span>
                </div>
              )}

              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-xs font-bold tracking-wider text-cream/60 uppercase">
                  Combo Total
                </span>
                <span className="font-display text-4xl font-extrabold text-gold">
                  {formatInr(finalTotal)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleAddCombo}
                className="mt-6 flex w-full items-center justify-center gap-2 bg-mafia-red py-4 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame"
              >
                <Plus className="h-4 w-4" /> Add Combo To Cart
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
