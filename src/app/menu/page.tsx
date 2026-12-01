import React from "react";
import type { Metadata } from "next";
import { getPublicBootstrapData } from "@/lib/data-store";
import { MenuPageClient } from "@/components/MenuPageClient";

export const metadata: Metadata = {
  title: "Digital Menu — Burgers, Chinese, Kadhai Paneer & Tawa Roti",
  description:
    "Explore the digital menu at Food Mafia, Vidyapeeth Rd, Sigra, Varanasi. Filter by category, customize dishes, and request Takeaway or No-contact Delivery.",
  alternates: { canonical: "/menu" },
};

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const { settings, categories, menuItems } = await getPublicBootstrapData();

  return (
    <main className="pt-20">
      <MenuPageClient
        settings={settings}
        categories={categories}
        menuItems={menuItems}
      />
    </main>
  );
}
