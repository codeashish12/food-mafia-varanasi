import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import {
  getPublicBootstrapData,
  verifyTableToken,
} from "@/lib/data-store";
import { TableOrderClient } from "@/components/table/TableOrderClient";

export const dynamic = "force-dynamic";

export default async function TableOrderingPage({
  params,
  searchParams,
}: {
  params: Promise<{ tableNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { tableNumber } = await params;
  const { token } = await searchParams;

  const verifiedTable = token
    ? await verifyTableToken(tableNumber, token)
    : null;

  if (!verifiedTable) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-4 pt-20 text-center text-cream">
        <ShieldAlert className="h-12 w-12 text-mafia-red" />
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase">
          Table QR Verification Required
        </h1>
        <p className="mt-2 max-w-md text-sm text-cream/70">
          Unauthorized remote table orders are blocked. Please scan the official
          QR code placed at your Food Mafia dining table, or browse our regular
          delivery &amp; pickup menu.
        </p>
        <Link
          href="/menu"
          className="mt-6 bg-mafia-red px-6 py-3 text-xs font-bold tracking-wider uppercase hover:bg-flame"
        >
          Go To Storefront Menu
        </Link>
      </main>
    );
  }

  const { settings, categories, menuItems } = await getPublicBootstrapData();

  return (
    <TableOrderClient
      table={verifiedTable}
      settings={settings}
      categories={categories}
      menuItems={menuItems}
    />
  );
}
