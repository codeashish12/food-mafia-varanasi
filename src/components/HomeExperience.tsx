"use client";

import React, { useState } from "react";
import {
  MediaAssetRecord,
  MenuCategory,
  MenuItem,
  RestaurantSettings,
  ReviewRecord,
} from "@/types/restaurant";
import { Hero3DStory } from "@/components/sections/Hero3DStory";
import { BrandStrip } from "@/components/sections/BrandStrip";
import { SignatureExperienceSection } from "@/components/sections/SignatureExperienceSection";
import { MoodSelectorSection } from "@/components/sections/MoodSelectorSection";
import { MafiaFavourites } from "@/components/sections/MafiaFavourites";
import { DigitalMenuSection } from "@/components/sections/DigitalMenuSection";
import { MealBuilderSection } from "@/components/sections/MealBuilderSection";
import { ComboBuilderSection } from "@/components/sections/ComboBuilderSection";
import { AboutSection } from "@/components/sections/AboutSection";
import { GallerySection } from "@/components/sections/GallerySection";
import { ReviewsSection } from "@/components/sections/ReviewsSection";
import { SocialSection } from "@/components/sections/SocialSection";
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
  mediaAssets: MediaAssetRecord[];
  popularCombinations: {
    pairNames: [string, string];
    itemIds: [string, string];
    count: number;
  }[];
}

export function HomeExperience({
  settings,
  categories,
  menuItems,
  reviews,
  mediaAssets,
  popularCombinations,
}: HomeExperienceProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [active360Target, setActive360Target] =
    useState<Dish360PreviewTarget | null>(null);

  return (
    <main className="relative">
      <CinematicParticles />
      <Hero3DStory settings={settings} />
      <BrandStrip />
      <SignatureExperienceSection menuItems={menuItems} />
      <MoodSelectorSection menuItems={menuItems} />
      <MafiaFavourites
        onSelectCategory={setActiveCategory}
        onOpen360={setActive360Target}
      />
      <DigitalMenuSection
        settings={settings}
        categories={categories}
        menuItems={menuItems}
        popularCombinations={popularCombinations}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        onOpen360={setActive360Target}
      />
      <MealBuilderSection menuItems={menuItems} />
      <ComboBuilderSection settings={settings} menuItems={menuItems} />
      <AboutSection settings={settings} />
      <GallerySection mediaAssets={mediaAssets} />
      <ReviewsSection settings={settings} initialReviews={reviews} />
      <SocialSection settings={settings} />
      <ReservationSection settings={settings} />
      <LocationSection settings={settings} />

      <Dish360Modal
        target={active360Target}
        onClose={() => setActive360Target(null)}
      />
    </main>
  );
}
