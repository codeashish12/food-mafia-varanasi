"use client";

import React, { useState } from "react";
import {
  GalleryItem,
  MenuCategory,
  MenuItem,
  RestaurantSettings,
  ReviewRecord,
} from "@/types/restaurant";
import { Hero3DStory } from "@/components/sections/Hero3DStory";
import { BrandStrip } from "@/components/sections/BrandStrip";
import { MafiaFavourites } from "@/components/sections/MafiaFavourites";
import { DigitalMenuSection } from "@/components/sections/DigitalMenuSection";
import { AboutSection } from "@/components/sections/AboutSection";
import { GallerySection } from "@/components/sections/GallerySection";
import { ReviewsSection } from "@/components/sections/ReviewsSection";
import { ReservationSection } from "@/components/sections/ReservationSection";
import { LocationSection } from "@/components/sections/LocationSection";
import {
  Dish360Modal,
  Dish360PreviewTarget,
} from "@/components/three/Dish360Modal";
import { CinematicParticles } from "@/components/ui/CinematicParticles";

interface HomeExperienceProps {
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  reviews: ReviewRecord[];
  gallery: GalleryItem[];
}

export function HomeExperience({
  settings,
  categories,
  menuItems,
  reviews,
  gallery,
}: HomeExperienceProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [active360Target, setActive360Target] =
    useState<Dish360PreviewTarget | null>(null);

  return (
    <main className="relative">
      <CinematicParticles />
      <Hero3DStory settings={settings} />
      <BrandStrip />
      <MafiaFavourites
        onSelectCategory={setActiveCategory}
        onOpen360={setActive360Target}
      />
      <DigitalMenuSection
        settings={settings}
        categories={categories}
        menuItems={menuItems}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        onOpen360={setActive360Target}
      />
      <AboutSection settings={settings} />
      <GallerySection items={gallery} />
      <ReviewsSection settings={settings} initialReviews={reviews} />
      <ReservationSection settings={settings} />
      <LocationSection settings={settings} />

      <Dish360Modal
        target={active360Target}
        onClose={() => setActive360Target(null)}
      />
    </main>
  );
}
