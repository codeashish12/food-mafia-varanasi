import React from "react";
import Link from "next/link";
import { Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";

export function Footer({ settings }: { settings: RestaurantSettings }) {
  return (
    <footer className="border-t border-white/10 bg-obsidian pb-24 pt-16 text-cream md:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <p className="font-display text-3xl font-extrabold tracking-[0.14em] uppercase">
              FOOD <span className="text-mafia-red">MAFIA</span>
            </p>
            <p className="mt-1 text-xs font-semibold tracking-[0.22em] text-gold uppercase">
              {settings.parentBrand}
            </p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/70">
              A local {settings.businessType.toLowerCase()} in Sigra, Varanasi
              offering {settings.services.join(", ")}. Bold flavours and
              satisfying food moments near Vidyapeeth Road.
            </p>
            <p className="mt-6 font-editorial text-lg italic text-gold">
              Stay Hungry. Stay Mafia.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-bold tracking-[0.2em] text-cream/50 uppercase">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
              <li>
                <Link href="/#home" className="hover:text-flame">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/#menu" className="hover:text-flame">
                  Our Menu
                </Link>
              </li>
              <li>
                <Link href="/#favourites" className="hover:text-flame">
                  Mafia Favourites
                </Link>
              </li>
              <li>
                <Link href="/#about" className="hover:text-flame">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/#gallery" className="hover:text-flame">
                  Gallery
                </Link>
              </li>
              <li>
                <Link href="/#reviews" className="hover:text-flame">
                  Reviews
                </Link>
              </li>
              <li>
                <Link href="/#reserve" className="hover:text-flame">
                  Table Reservation
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Verified Hours */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold tracking-[0.2em] text-cream/50 uppercase">
              Location & Hours
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-cream/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-flame" />
                <span>
                  {settings.address}
                  <span className="mt-1 block text-xs text-gold/90">
                    Plus Code: {settings.mapsPlusCode}
                  </span>
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-flame" />
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                  className="hover:text-flame"
                >
                  {settings.phone}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-1 h-4 w-4 shrink-0 text-flame" />
                <span>
                  {settings.hoursVerified && settings.openingTime
                    ? `${settings.openingTime} – ${settings.closingTime}`
                    : settings.hoursNote}
                </span>
              </li>
            </ul>
          </div>

          {/* Policies & Channels */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold tracking-[0.2em] text-cream/50 uppercase">
              Connect & Policies
            </h3>
            <div className="mt-4 space-y-2.5 text-sm text-cream/80">
              {settings.instagramVerified && settings.instagramUrl && (
                <div>
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-flame"
                  >
                    Instagram →
                  </a>
                </div>
              )}
              {settings.swiggyVerified && settings.swiggyUrl && (
                <div>
                  <a
                    href={settings.swiggyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-flame"
                  >
                    Order on Swiggy →
                  </a>
                </div>
              )}
              {!settings.instagramVerified && !settings.swiggyVerified && (
                <p className="text-xs text-cream/50">
                  Official social & delivery partner links appear once verified
                  by management.
                </p>
              )}

              <div className="pt-3 space-y-2 border-t border-white/10">
                <div>
                  <Link href="/privacy" className="text-xs hover:text-flame">
                    Privacy Policy
                  </Link>
                </div>
                <div>
                  <Link href="/terms" className="text-xs hover:text-flame">
                    Terms & Conditions
                  </Link>
                </div>
                <div>
                  <Link
                    href="/cancellation-policy"
                    className="text-xs hover:text-flame"
                  >
                    Ordering & Cancellation Policy
                  </Link>
                </div>
                <div className="pt-1">
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 text-xs text-cream/55 hover:text-gold"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Staff Management Portal
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-xs text-cream/50 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {settings.restaurantName} (
            {settings.parentBrand}). Varanasi, Uttar Pradesh.
          </p>
          <p>Price Range: {settings.priceRange} • {settings.services.join(" • ")}</p>
        </div>
      </div>
    </footer>
  );
}
