"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Phone, ShoppingBag, UtensilsCrossed, Flame } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { RestaurantSettings } from "@/types/restaurant";

export function MobileBottomBar({ settings }: { settings: RestaurantSettings }) {
  const pathname = usePathname();
  const { itemCount, openDrawer } = useCart();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile Quick Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-obsidian/95 backdrop-blur-md md:hidden"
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
          className="relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wider text-cream/85 uppercase active:text-flame"
        >
          <div className="relative">
            <ShoppingBag className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center bg-mafia-red px-1 text-[9px] font-bold text-cream">
                {itemCount}
              </span>
            )}
          </div>
          <span>Cart</span>
        </button>
        <a
          href={`tel:${settings.phone.replace(/\s+/g, "")}`}
          className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wider text-cream/75 uppercase active:text-flame"
        >
          <Phone className="h-4 w-4" />
          <span>Call</span>
        </a>
        <button
          type="button"
          onClick={() => {
            if (itemCount > 0) {
              openDrawer();
            } else {
              document
                .getElementById("menu")
                ?.scrollIntoView({ behavior: "smooth" });
            }
          }}
          className="flex min-h-[58px] flex-col items-center justify-center gap-1 bg-mafia-red text-[10px] font-bold tracking-wider text-cream uppercase"
        >
          <Flame className="h-4 w-4" />
          <span>Order</span>
        </button>
      </div>
    </nav>
  );
}
