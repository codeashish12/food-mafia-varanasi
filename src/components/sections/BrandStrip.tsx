import React from "react";

const STRIP_TEXT =
  "BOLD FLAVOURS • GOOD FOOD • GREAT MOOD • FOOD MAFIA • VARANASI • ";

export function BrandStrip() {
  return (
    <div
      id="brand-strip"
      className="group relative w-full overflow-x-clip border-y border-white/10 bg-charcoal py-4"
    >
      <div className="flex w-max animate-marquee whitespace-nowrap group-hover:[animation-play-state:paused]">
        {[0, 1, 2, 3].map((idx) => (
          <span
            key={idx}
            aria-hidden={idx > 0}
            className="font-display text-lg font-bold tracking-[0.28em] text-cream/85 uppercase sm:text-xl"
          >
            <span className="mx-3">{STRIP_TEXT}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
