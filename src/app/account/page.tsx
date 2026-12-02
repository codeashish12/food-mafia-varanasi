import React from "react";
import type { Metadata } from "next";
import { getPublicBootstrapData } from "@/lib/data-store";
import { CustomerAccountClient } from "@/components/account/CustomerAccountClient";

export const metadata: Metadata = {
  title: "Mafia Club & Customer Account",
  description:
    "View your Food Mafia Varanasi order history, reorder dishes in one click, and manage your Mafia Club pass.",
  alternates: { canonical: "/account" },
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { menuItems } = await getPublicBootstrapData();
  return <CustomerAccountClient menuItems={menuItems} />;
}
