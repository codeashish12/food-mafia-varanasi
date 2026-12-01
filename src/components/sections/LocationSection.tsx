import React from "react";
import {
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
} from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";
import { formatTime12h } from "@/lib/utils";

export function LocationSection({
  settings,
}: {
  settings: RestaurantSettings;
}) {
  const mapQuery = encodeURIComponent(
    `${settings.restaurantName}, ${settings.address}`
  );
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${settings.mapsPlusCode} ${settings.address}`
  )}`;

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
            Find us on Vidyapeeth Road in Chhittupura, Sigra. Walk in for
            family dining, use drive-through pickup, or request no-contact
            delivery.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Dark Map Container */}
          <div className="relative min-h-[380px] overflow-hidden border border-white/15 bg-charcoal lg:col-span-7">
            <iframe
              title="Food Mafia Location Map — Sigra, Varanasi"
              src={`https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full min-h-[380px] w-full border-0 grayscale contrast-125 invert-[0.92] hue-rotate-180"
            />
            <div className="pointer-events-none absolute inset-0 border border-white/10" />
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
                    <p className="font-semibold text-cream">Address</p>
                    <p className="mt-0.5 leading-relaxed text-cream/75">
                      {settings.address}
                    </p>
                    <p className="mt-1 text-xs font-medium text-gold">
                      Google Maps Plus Code: {settings.mapsPlusCode}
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
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-flame" />
                  <div>
                    <p className="font-semibold text-cream">Phone</p>
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, "")}`}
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
                  href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                  className="flex items-center justify-center gap-2 bg-mafia-red px-4 py-3.5 text-xs font-bold tracking-wider text-cream uppercase transition-colors hover:bg-flame"
                >
                  <Phone className="h-4 w-4" />
                  Call Now
                </a>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 border border-white/20 bg-obsidian px-4 py-3.5 text-xs font-bold tracking-wider text-cream uppercase transition-colors hover:border-gold hover:text-gold"
                >
                  <Navigation className="h-4 w-4" />
                  Directions
                </a>
              </div>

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

              {(settings.instagramVerified || settings.swiggyVerified) && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {settings.instagramVerified && settings.instagramUrl && (
                    <a
                      href={settings.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cream/80 hover:text-flame"
                    >
                      Instagram <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {settings.swiggyVerified && settings.swiggyUrl && (
                    <a
                      href={settings.swiggyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cream/80 hover:text-flame"
                    >
                      Swiggy <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
