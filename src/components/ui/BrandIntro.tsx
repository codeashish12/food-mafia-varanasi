"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useDeviceCapabilities } from "@/lib/webgl-support";

const STORAGE_KEY = "fm_brand_intro_seen_v1";

export function BrandIntro() {
  const { ready, prefersReducedMotion } = useDeviceCapabilities();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!ready || prefersReducedMotion) return;
    try {
      const seen = sessionStorage.getItem(STORAGE_KEY);
      if (seen) return;
      sessionStorage.setItem(STORAGE_KEY, "1");
      setVisible(true);
      const timer = setTimeout(() => setVisible(false), 1550);
      return () => clearTimeout(timer);
    } catch {
      return;
    }
  }, [ready, prefersReducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: "easeOut" } }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-obsidian px-4 text-center"
        >
          {/* Subtle Mafia Red Light Sweep */}
          <motion.div
            initial={{ x: "-100%", opacity: 0.3 }}
            animate={{ x: "120%", opacity: 0.8 }}
            transition={{ duration: 1.1, ease: "easeInOut" }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-mafia-red/25 to-transparent blur-2xl"
          />

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="font-editorial text-xs italic tracking-[0.22em] text-gold uppercase sm:text-sm"
          >
            A Unit Of Pihu Foods • Varanasi
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, letterSpacing: "0.28em", scale: 0.96 }}
            animate={{ opacity: 1, letterSpacing: "0.14em", scale: 1 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mt-3 font-display text-6xl font-extrabold text-cream uppercase sm:text-7xl md:text-8xl"
          >
            FOOD <span className="text-mafia-red">MAFIA</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.45 }}
            className="mt-4 text-xs font-bold tracking-[0.34em] text-flame uppercase sm:text-sm"
          >
            THE MAFIA OF FLAVOUR.
          </motion.p>

          <button
            type="button"
            onClick={() => setVisible(false)}
            className="mt-8 border border-white/15 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.2em] text-cream/55 uppercase hover:border-cream/40 hover:text-cream"
          >
            Skip Intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
