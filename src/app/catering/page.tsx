import React from "react";
import type { Metadata } from "next";
import { getRestaurantSettings } from "@/lib/data-store";
import { CateringPlannerClient } from "@/components/catering/CateringPlannerClient";

export const metadata: Metadata = {
  title: "Luxury Catering Services — Your Occasion. Our Flavours.",
  description:
    "Wedding catering, birthday parties, corporate events, and bulk food orders in Varanasi by Food Mafia — A Unit Of Pihu Foods.",
  alternates: { canonical: "/catering" },
};

export const dynamic = "force-dynamic";

export default async function CateringPage() {
  const settings = await getRestaurantSettings();
  return <CateringPlannerClient settings={settings} />;
}
