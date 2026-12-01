"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[75vh] flex-col items-center justify-center bg-obsidian px-4 pt-24 text-center text-cream">
      <p className="text-xs font-bold tracking-[0.2em] text-mafia-red uppercase">
        Something Went Wrong
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold uppercase">
        Temporary Kitchen Hiccup
      </h1>
      <p className="mt-3 max-w-md text-sm text-cream/70">
        {error.message || "An unexpected error occurred while loading this page."}
      </p>
      <div className="mt-6 flex gap-4">
        <button
          type="button"
          onClick={reset}
          className="bg-mafia-red px-6 py-3 text-xs font-bold tracking-wider uppercase hover:bg-flame"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="border border-white/20 px-6 py-3 text-xs font-bold tracking-wider uppercase hover:border-gold"
        >
          Return Home
        </Link>
      </div>
    </main>
  );
}
