"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Instagram,
  MapPin,
  MessageSquare,
  Share2,
  Utensils,
} from "lucide-react";
import { RestaurantSettings } from "@/types/restaurant";
import { useToast } from "@/components/providers/ToastProvider";

export function SocialSection({ settings }: { settings: RestaurantSettings }) {
  const { pushToast } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://food-mafia-varanasi.vercel.app";

  const shareLinks = [
    {
      key: "order",
      label: "Order Online",
      url: `${origin}/menu?utm_source=social&utm_medium=share`,
    },
    {
      key: "menu",
      label: "Explore Menu",
      url: `${origin}/#menu`,
    },
    {
      key: "catering",
      label: "Catering Services",
      url: `${origin}/catering?utm_source=social&utm_medium=share`,
    },
    {
      key: "directions",
      label: "Get Directions",
      url: "https://www.google.com/maps/dir/?api=1&destination=8XCQ%2BH4+Varanasi",
    },
  ];

  const handleCopy = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
      pushToast({ type: "info", title: "Shareable Link Copied" });
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="social"
      className="relative border-t border-white/10 bg-charcoal/40 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-editorial text-sm italic text-gold">
              Verified Platforms &amp; Shareable Links
            </p>
            <h2 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-cream uppercase sm:text-5xl">
              CONNECT WITH <span className="text-mafia-red">FOOD MAFIA</span>
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-cream/65">
            Connect directly with our verified Sigra, Varanasi listings, live
            Google Maps location, and restaurant phone desk below.
          </p>
        </div>

        {/* Verified Platforms Grid */}
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {/* Swiggy Verified Listing */}
          {settings.swiggyVerified && settings.swiggyUrl && (
            <a
              href={settings.swiggyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between border border-flame/40 bg-obsidian p-6 transition-colors hover:border-flame"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-[0.2em] text-flame uppercase">
                    Verified Listing
                  </span>
                  <ExternalLink className="h-4 w-4 text-cream/50 group-hover:text-flame" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold uppercase text-cream">
                  Swiggy Sigra
                </h3>
                <p className="mt-1 text-xs text-cream/65">
                  Food Mafia (Units Of Pihu Foods) • ID rest1046425
                </p>
              </div>
              <span className="mt-5 text-xs font-bold tracking-wider text-flame uppercase">
                View Swiggy Menu →
              </span>
            </a>
          )}

          {/* Google Maps / Business Profile */}
          <a
            href={
              settings.googleReviewUrl ||
              "https://www.google.com/maps/search/?api=1&query=Food+Mafia+Pihu+Foods+Sigra+Varanasi"
            }
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between border border-gold/35 bg-obsidian p-6 transition-colors hover:border-gold"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
                  Verified Location
                </span>
                <MapPin className="h-4 w-4 text-gold" />
              </div>
              <h3 className="mt-3 font-display text-2xl font-bold uppercase text-cream">
                Google Maps
              </h3>
              <p className="mt-1 text-xs text-cream/65">
                Plus Code: {settings.mapsPlusCode} • Sigra, Varanasi
              </p>
            </div>
            <span className="mt-5 text-xs font-bold tracking-wider text-gold uppercase">
              Open Google Profile →
            </span>
          </a>

          {/* Instagram (Verified only) */}
          {settings.instagramVerified && settings.instagramUrl && (
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between border border-white/15 bg-obsidian p-6 transition-colors hover:border-flame"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
                    Verified Social
                  </span>
                  <Instagram className="h-4 w-4 text-flame" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold uppercase text-cream">
                  Instagram
                </h3>
                <p className="mt-1 text-xs text-cream/65">
                  Official Food Mafia Varanasi updates &amp; dishes.
                </p>
              </div>
              <span className="mt-5 text-xs font-bold tracking-wider text-flame uppercase">
                Follow Us →
              </span>
            </a>
          )}

          {/* Direct Order Desk / Verified WhatsApp */}
          {settings.whatsappConfirmed ? (
            <a
              href={`https://wa.me/${settings.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between border border-emerald-500/40 bg-obsidian p-6 transition-colors hover:border-emerald-400"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-[0.2em] text-emerald-400 uppercase">
                    Verified WhatsApp
                  </span>
                  <MessageSquare className="h-4 w-4 text-emerald-400" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold uppercase text-cream">
                  WhatsApp Desk
                </h3>
                <p className="mt-1 text-xs text-cream/65">{settings.phone}</p>
              </div>
              <span className="mt-5 text-xs font-bold tracking-wider text-emerald-400 uppercase">
                Message Now →
              </span>
            </a>
          ) : (
            <div className="flex flex-col justify-between border border-white/10 bg-obsidian/60 p-6">
              <div>
                <span className="text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
                  Direct Order Desk
                </span>
                <h3 className="mt-3 font-display text-2xl font-bold uppercase text-cream">
                  {settings.phone}
                </h3>
                <p className="mt-1 text-xs text-cream/60">
                  Call our Sigra kitchen desk directly for takeaways, table
                  enquiries, or catering support.
                </p>
              </div>
              <a
                href={`tel:${settings.phone.replace(/\s+/g, "")}`}
                className="mt-5 text-xs font-bold tracking-wider text-flame uppercase"
              >
                Call Directly →
              </a>
            </div>
          )}
        </div>

        {/* Shareable Quick Links Bar */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-obsidian p-5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-cream/75 uppercase">
            <Share2 className="h-4 w-4 text-gold" />
            <span>Share Food Mafia Links:</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {shareLinks.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleCopy(item.key, item.url)}
                className="inline-flex items-center gap-1.5 border border-white/15 bg-charcoal px-3.5 py-2 text-xs font-semibold text-cream/85 hover:border-gold"
              >
                <Utensils className="h-3 w-3 text-flame" />
                <span>{item.label}</span>
                {copiedKey === item.key ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3 text-cream/45" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
