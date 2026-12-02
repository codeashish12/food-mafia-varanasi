"use client";

import React, { useEffect, useState } from "react";
import Script from "next/script";
import { RestaurantSettings } from "@/types/restaurant";

const CONSENT_KEY = "fm_analytics_consent_v1";

export function AnalyticsConsent({
  settings,
}: {
  settings: RestaurantSettings;
}) {
  const [consent, setConsent] = useState<"granted" | "denied" | "unset">(
    "unset"
  );

  const hasTrackers = Boolean(
    settings.gaMeasurementId.trim() || settings.metaPixelId.trim()
  );

  useEffect(() => {
    if (!hasTrackers) return;
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (saved === "granted" || saved === "denied") setConsent(saved);
    } catch {
      // ignore
    }
  }, [hasTrackers]);

  if (!hasTrackers) return null;

  const choose = (val: "granted" | "denied") => {
    setConsent(val);
    try {
      localStorage.setItem(CONSENT_KEY, val);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {consent === "granted" && settings.gaMeasurementId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${settings.gaMeasurementId}`}
            strategy="afterInteractive"
          />
          <Script id="fm-ga-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${settings.gaMeasurementId}');`}
          </Script>
        </>
      )}

      {consent === "granted" && settings.metaPixelId && (
        <Script id="fm-meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '${settings.metaPixelId}');fbq('track', 'PageView');`}
        </Script>
      )}

      {consent === "unset" && (
        <div className="fixed bottom-20 left-4 z-30 max-w-xs border border-white/15 bg-charcoal/95 p-4 text-xs text-cream shadow-2xl backdrop-blur-md md:bottom-5">
          <p className="font-semibold text-cream">Analytics Preference</p>
          <p className="mt-1 leading-relaxed text-cream/70">
            Allow Food Mafia analytics cookies to help us improve local menu and
            delivery discovery?
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => choose("granted")}
              className="bg-mafia-red px-3 py-1.5 text-[10px] font-bold tracking-wider text-cream uppercase hover:bg-flame"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => choose("denied")}
              className="border border-white/20 px-3 py-1.5 text-[10px] font-bold tracking-wider text-cream/80 uppercase hover:text-cream"
            >
              Decline
            </button>
          </div>
        </div>
      )}
    </>
  );
}
