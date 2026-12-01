"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Layers, Rotate3D, X } from "lucide-react";
import type { Dish3DType } from "@/components/three/Dish360Viewer";
import { ThreeErrorBoundary } from "@/components/three/ThreeErrorBoundary";
import { useDeviceCapabilities } from "@/lib/webgl-support";

const Dish360Viewer = dynamic(
  () => import("@/components/three/Dish360Viewer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-xs tracking-widest text-cream/60 uppercase">
        Loading 360° Studio...
      </div>
    ),
  }
);

export interface Dish360PreviewTarget {
  title: string;
  subtitle: string;
  dishType: Dish3DType;
  fallbackImage: string;
}

export function Dish360Modal({
  target,
  onClose,
}: {
  target: Dish360PreviewTarget | null;
  onClose: () => void;
}) {
  const [exploded, setExploded] = useState(false);
  const { webglSupported } = useDeviceCapabilities();

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl border border-white/15 bg-obsidian text-cream shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-flame uppercase">
                  <Rotate3D className="h-3.5 w-3.5" /> Interactive 360° Model
                </p>
                <h3 className="mt-0.5 font-display text-2xl font-extrabold uppercase sm:text-3xl">
                  {target.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close 360 degree preview"
                className="flex h-10 w-10 items-center justify-center border border-white/15 text-cream/80 hover:border-flame hover:text-cream"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 3D Canvas Viewport */}
            <div className="relative h-[380px] w-full bg-[radial-gradient(circle_at_center,rgba(200,16,46,0.16),#080808_72%)] sm:h-[440px]">
              {webglSupported ? (
                <ThreeErrorBoundary
                  fallback={
                    <div className="relative h-full w-full">
                      <Image
                        src={target.fallbackImage}
                        alt={target.title}
                        fill
                        className="object-cover"
                      />
                    </div>
                  }
                >
                  <Dish360Viewer
                    dishType={target.dishType}
                    exploded={exploded}
                  />
                </ThreeErrorBoundary>
              ) : (
                <div className="relative h-full w-full">
                  <Image
                    src={target.fallbackImage}
                    alt={target.title}
                    fill
                    className="object-cover"
                  />
                </div>
              )}

              <div className="pointer-events-none absolute bottom-4 left-4 border border-white/15 bg-obsidian/80 px-3 py-1.5 text-[11px] text-cream/75 backdrop-blur-sm">
                Drag to rotate 360° • Scroll / Pinch to zoom
              </div>

              {target.dishType === "burger" && (
                <button
                  type="button"
                  onClick={() => setExploded((v) => !v)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-2 border border-flame/50 bg-obsidian/85 px-4 py-2 text-xs font-bold tracking-wider text-cream uppercase backdrop-blur-sm hover:bg-mafia-red"
                >
                  <Layers className="h-3.5 w-3.5 text-flame" />
                  <span>{exploded ? "Reassemble Burger" : "Explode Layers"}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4 text-xs text-cream/65">
              <span>{target.subtitle}</span>
              <span>Interactive 3D culinary representation</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
