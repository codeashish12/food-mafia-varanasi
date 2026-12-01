"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Phone, ShoppingBag, X } from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";
import { useCart } from "@/components/providers/CartProvider";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Home", href: "/#home" },
  { label: "Our Menu", href: "/#menu" },
  { label: "About Us", href: "/#about" },
  { label: "Gallery", href: "/#gallery" },
  { label: "Reviews", href: "/#reviews" },
  { label: "Contact", href: "/#contact" },
];

export function Navbar({ settings }: { settings: RestaurantSettings }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { itemCount, openDrawer } = useCart();
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-40 transition-all duration-300",
          scrolled
            ? "bg-obsidian/90 backdrop-blur-md border-b border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
            : "bg-gradient-to-b from-obsidian/85 via-obsidian/40 to-transparent border-b border-transparent"
        )}
      >
        {settings.promoBannerEnabled && settings.promoBannerText && (
          <div className="bg-mafia-red px-4 py-1.5 text-center text-xs font-medium tracking-wider text-cream uppercase">
            {settings.promoBannerText}
          </div>
        )}

        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Wordmark */}
          <Link
            href="/#home"
            className="group flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-flame"
          >
            <span className="font-display text-2xl font-extrabold tracking-[0.14em] text-cream uppercase transition-colors group-hover:text-white sm:text-3xl">
              FOOD <span className="text-mafia-red">MAFIA</span>
            </span>
            <span className="text-[10px] font-medium tracking-[0.22em] text-gold/90 uppercase">
              {settings.parentBrand}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-7 lg:flex"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="relative text-xs font-semibold tracking-[0.16em] text-cream/80 uppercase transition-colors hover:text-cream after:absolute after:-bottom-1 after:left-0 after:h-[1.5px] after:w-0 after:bg-flame after:transition-all after:duration-300 hover:after:w-full"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open shopping cart with ${itemCount} items`}
              className="relative flex h-11 w-11 items-center justify-center border border-white/15 bg-charcoal/70 text-cream transition-colors hover:border-flame hover:text-flame focus:outline-none focus-visible:ring-2 focus-visible:ring-flame"
            >
              <ShoppingBag className="h-4 w-4" />
              <AnimatePresence mode="popLayout">
                {itemCount > 0 && (
                  <motion.span
                    key={itemCount}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center bg-mafia-red px-1 text-[10px] font-bold text-cream"
                  >
                    {itemCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            <Link
              href={itemCount > 0 ? "#menu" : "/#menu"}
              onClick={(e) => {
                if (itemCount > 0) {
                  e.preventDefault();
                  openDrawer();
                }
              }}
              className="hidden h-11 items-center bg-mafia-red px-5 text-xs font-bold tracking-[0.16em] text-cream uppercase transition-all hover:bg-flame sm:inline-flex"
            >
              Order Now
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open mobile navigation menu"
              className="flex h-11 w-11 items-center justify-center border border-white/15 bg-charcoal/70 text-cream lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
              className="ml-auto flex h-full w-full max-w-xs flex-col justify-between border-l border-white/10 bg-obsidian p-6"
            >
              <div>
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div>
                    <p className="font-display text-2xl font-bold tracking-[0.14em] text-cream uppercase">
                      FOOD <span className="text-mafia-red">MAFIA</span>
                    </p>
                    <p className="text-[10px] tracking-[0.2em] text-gold uppercase">
                      {settings.parentBrand}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close mobile menu"
                    className="flex h-10 w-10 items-center justify-center border border-white/15 text-cream"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-8 flex flex-col gap-2">
                  {NAV_LINKS.map((link, idx) => (
                    <motion.div
                      key={link.href}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.04 * idx }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between border-b border-white/5 py-3.5 font-display text-2xl font-semibold tracking-wider text-cream uppercase transition-colors hover:text-flame"
                      >
                        <span>{link.label}</span>
                        <span className="text-xs text-cream/40">0{idx + 1}</span>
                      </Link>
                    </motion.div>
                  ))}
                  <Link
                    href="/#reserve"
                    onClick={() => setMobileOpen(false)}
                    className="mt-2 flex items-center justify-between border-b border-white/5 py-3.5 font-display text-2xl font-semibold tracking-wider text-gold uppercase"
                  >
                    <span>Reserve A Table</span>
                    <span className="text-xs text-gold/60">07</span>
                  </Link>
                </nav>
              </div>

              <div className="space-y-3 border-t border-white/10 pt-5">
                <p className="text-xs leading-relaxed text-cream/65">
                  {settings.address}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                    className="flex items-center justify-center gap-2 border border-white/15 bg-charcoal py-3 text-xs font-semibold tracking-wider text-cream uppercase"
                  >
                    <Phone className="h-3.5 w-3.5 text-flame" />
                    Call
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openDrawer();
                    }}
                    className="flex items-center justify-center gap-2 bg-mafia-red py-3 text-xs font-bold tracking-wider text-cream uppercase"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Cart ({itemCount})
                  </button>
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
