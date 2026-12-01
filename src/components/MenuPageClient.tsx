"use client";

import React, { useState } from "react";
import { MenuCategory, MenuItem, RestaurantSettings } from "@/types/restaurant";
import { DigitalMenuSection } from "@/components/sections/DigitalMenuSection";
import {
  Dish360Modal,
  Dish360PreviewTarget,
} from "@/components/three/Dish360Modal";

export function MenuPageClient({
  settings,
  categories,
  menuItems,
}: {
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
}) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [active360Target, setActive360Target] =
    useState<Dish360PreviewTarget | null>(null);

  return (
    <>
      <DigitalMenuSection
        settings={settings}
        categories={categories}
        menuItems={menuItems}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        onOpen360={setActive360Target}
      />
      <Dish360Modal
        target={active360Target}
        onClose={() => setActive360Target(null)}
      />
    </>
  );
}
