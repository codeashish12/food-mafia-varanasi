import React from "react";
import { getPublicBootstrapData } from "@/lib/data-store";
import { HomeExperience } from "@/components/HomeExperience";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const {
    settings,
    categories,
    menuItems,
    reviews,
    mediaAssets,
    popularCombinations,
  } = await getPublicBootstrapData();

  return (
    <HomeExperience
      settings={settings}
      categories={categories}
      menuItems={menuItems}
      reviews={reviews}
      mediaAssets={mediaAssets}
      popularCombinations={popularCombinations}
    />
  );
}
