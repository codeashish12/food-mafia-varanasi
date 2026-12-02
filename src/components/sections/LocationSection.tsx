import React from "react";
import Image from "next/image";
import {
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Utensils,
} from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";
import { formatTime12h } from "@/lib/utils";

export function LocationSection({
  settings,
}: {
  settings: RestaurantSettings;
}) {
  const embedApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
  const placeId = settings.googlePlaceId || process.env.GOOGLE_PLACE_ID || "";

  // Official Google Maps Embed API when API key is configured; otherwise verified Plus Code embed
  const mapSrc = embedApiKey
    ? placeId
      ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(
          embedApiKey
        )}&q=place_id:${encodeURIComponent(placeId)}`
      : `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(
          embedApiKey
        )}&q=${encodeURIComponent("8XCQ+H4 Varanasi")}`
    : `https://maps.google.com/maps?q=${encodeURIComponent(
        "8XCQ+H4 Varanasi, Vidyapeeth Road, Sigra"
      )}&t=&z=16&ie=UTF8&iwloc=&output=embed`;

  const directionsUrl =
    "https://www.google.com/maps/dir/?api=1&destination=8XCQ%2BH4+Varanasi";
  const openInMapsUrl =
    "https://www.google.com/maps/search/?api=1&query=Food+Mafia+Pihu+Foods+Sigra+Varanasi";

  return (
    <section
      id="contact"
      className="relative border-t border-white/10 bg-obsidian py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Sigra, Varanasi • Plus Code {settings.mapsPlusCode}
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl lg:text-7xl">
              YOUR NEXT <span className="text-mafia-red">FOOD STOP.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm text-cream/65">
            Visit Food Mafia on Vidyapeeth Road in Chhittupura, Sigra. Verify
            directions directly using Plus Code 8XCQ+H4 Varanasi before travel.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Interactive Google Map + Exterior Preview */}
          <div className="space-y-4 lg:col-span-7">
            <div className="relative min-h-[400px] overflow-hidden border border-white/15 bg-charcoal">
              <iframe
                title="Food Mafia Sigra Varanasi — Interactive Google Map"
                src={mapSrc}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="h-[400px] w-full border-0"
              />
              <div className="pointer-events-none absolute left-4 top-4 border border-white/20 bg-obsidian/85 px-3 py-1.5 text-[11px] font-bold tracking-wider text-gold uppercase backdrop-blur-sm">
                <MapPin className="mr-1.5 inline h-3.5 w-3.5 text-mafia-red" />
                {settings.mapsPlusCode} • Sigra
              </div>
            </div>

            {/* Restaurant Exterior / Space Thumbnail */}
            <div className="grid items-center gap-4 border border-white/10 bg-charcoal p-4 sm:grid-cols-12">
              <div className="relative aspect-[16/10] overflow-hidden border border-white/10 bg-obsidian sm:col-span-5">
                <Image
                  src={
                    settings.exteriorImageUrl ||
                    "/images/restaurant-interior.jpg"
                  }
                  alt="Food Mafia Sigra Varanasi space concept"
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, 240px"
                  className="object-cover"
                />
              </div>
              <div className="sm:col-span-7">
                <p className="text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
                  Sigra Outlet Visual
                </p>
                <p className="mt-1 font-display text-2xl font-bold uppercase text-cream">
                  Vidyapeeth Road, Chhittupura
                </p>
                <p className="mt-1 text-xs leading-relaxed text-cream/65">
                  Chhittupura, Vidyapeeth Road — dine-in seating, drive-through
                  pickup, and local Varanasi dispatch from Sigra.
                </p>
              </div>
            </div>
          </div>

          {/* Prominent Location Card */}
          <div className="flex flex-col justify-between border border-white/15 bg-charcoal p-6 sm:p-8 lg:col-span-5">
            <div className="space-y-6">
              <div>
                <span className="text-[11px] font-bold tracking-[0.22em] text-gold uppercase">
                  {settings.parentBrand}
                </span>
                <h3 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-cream uppercase">
                  {settings.restaurantName}
                </h3>
              </div>

              <div className="space-y-4 border-y border-white/10 py-5 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                  <div>
                    <p className="font-semibold text-cream">Verified Address</p>
                    <p className="mt-0.5 leading-relaxed text-cream/75">
                      {settings.address}
                    </p>
                    <p className="mt-1 text-xs font-medium text-gold">
                      Plus Code: {settings.mapsPlusCode}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                  <div>
                    <p className="font-semibold text-cream">Operating Hours</p>
                    <p className="mt-0.5 text-cream/75">
                      {settings.hoursVerified && settings.openingTime
                        ? `Open Daily: ${formatTime12h(
                            settings.openingTime
                          )} – ${formatTime12h(settings.closingTime)}`
                        : settings.hoursNote}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Utensils className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                  <div>
                    <p className="font-semibold text-cream">Services</p>
                    <p className="mt-0.5 text-cream/75">
                      {settings.services.join(" • ")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                  <div>
                    <p className="font-semibold text-cream">Contact</p>
                    <a
                      href="tel:+916387318802"
                      className="mt-0.5 inline-block text-cream/85 hover:text-flame"
                    >
                      {settings.phone}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <a
                  href="tel:+916387318802"
                  className="flex items-center justify-center gap-2 bg-mafia-red px-4 py-3.5 text-xs font-bold tracking-wider text-cream uppercase transition-colors hover:bg-flame"
                >
                  <Phone className="h-4 w-4" />
                  Call Now
                </a>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 border border-gold/40 bg-obsidian px-4 py-3.5 text-xs font-bold tracking-wider text-gold uppercase transition-colors hover:bg-gold hover:text-obsidian"
                >
                  <Navigation className="h-4 w-4" />
                  Get Directions
                </a>
              </div>

              <a
                href={openInMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 border border-white/20 bg-obsidian px-4 py-3 text-xs font-bold tracking-wider text-cream uppercase transition-colors hover:border-flame"
              >
                <ExternalLink className="h-3.5 w-3.5 text-flame" />
                Open in Google Maps
              </a>

              {settings.whatsappConfirmed && (
                <a
                  href={`https://wa.me/${settings.whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-xs font-bold tracking-wider text-emerald-300 uppercase transition-colors hover:bg-emerald-900/50"
                >
                  <MessageSquare className="h-4 w-4" />
                  Message on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
