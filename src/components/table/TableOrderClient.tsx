"use client";

import React, { useEffect, useState } from "react";
import { QrCode, ShoppingBag } from "lucide-react";
import {
  MenuCategory,
  MenuItem,
  RestaurantSettings,
  RestaurantTable,
} from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { DigitalMenuSection } from "@/components/sections/DigitalMenuSection";

export function TableOrderClient({
  table,
  settings,
  categories,
  menuItems,
}: {
  table: RestaurantTable;
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
}) {
  const { setTableSession, openDrawer, itemCount } = useCart();
  const [activeCategory, setActiveCategory] = useState("all");

  useEffect(() => {
    setTableSession({
      tableNumber: table.tableNumber,
      tableToken: table.token,
      label: table.label,
    });
  }, [table, setTableSession]);

  return (
    <main className="min-h-screen bg-obsidian pt-24 text-cream">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border border-gold/40 bg-charcoal p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center border border-gold/40 bg-obsidian text-gold">
              <QrCode className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
                Verified QR Table Session
              </p>
              <h1 className="font-display text-3xl font-extrabold uppercase">
                {table.label} ({table.seats} Seats)
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex items-center gap-2 bg-mafia-red px-5 py-3 text-xs font-bold tracking-wider uppercase hover:bg-flame"
          >
            <ShoppingBag className="h-4 w-4" />
            Review Table Order ({itemCount})
          </button>
        </div>
      </div>

      <DigitalMenuSection
        settings={settings}
        categories={categories}
        menuItems={menuItems}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
      />
    </main>
  );
}
