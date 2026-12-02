"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PackageSearch, ShoppingBag, User, UtensilsCrossed } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";

export function MobileBottomBar() {
  const pathname = usePathname();
  const { itemCount, openDrawer } = useCart();

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/kitchen") ||
    pathname.startsWith("/rider") ||
    pathname.startsWith("/invoice")
  ) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile Quick Navigation"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-obsidian/95 backdrop-blur-md md:hidden"
    >
      <div className="grid grid-cols-5 items-center">
        <Link
          href="/#home"
          className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wider text-cream/75 uppercase active:text-flame"
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link
          href="/#menu"
          className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wider text-cream/75 uppercase active:text-flame"
        >
          <UtensilsCrossed className="h-4 w-4" />
          <span>Menu</span>
        </Link>
        <button
          type="button"
          onClick={openDrawer}
          className="relative flex min-h-[58px] flex-col items-center justify-center gap-1 bg-mafia-red text-[10px] font-bold tracking-wider text-cream uppercase"
        >
          <div className="relative">
            <ShoppingBag className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-obsidian px-1 text-[9px] font-bold text-gold">
                {itemCount}
              </span>
            )}
          </div>
          <span>Cart</span>
        </button>
        <Link
          href="/track"
          className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wider text-cream/75 uppercase active:text-flame"
        >
          <PackageSearch className="h-4 w-4" />
          <span>Track</span>
        </Link>
        <Link
          href="/account"
          className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wider text-cream/75 uppercase active:text-flame"
        >
          <User className="h-4 w-4" />
          <span>Account</span>
        </Link>
      </div>
    </nav>
  );
}
