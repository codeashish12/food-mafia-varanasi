"use client";

import { useEffect, useState } from "react";

export type QualityTier = "high" | "balanced" | "lite";

export interface DeviceCapabilities {
  ready: boolean;
  webglSupported: boolean;
  prefersReducedMotion: boolean;
  isLowEnd: boolean;
  canRender3D: boolean;
  qualityTier: QualityTier;
}

export const DRACO_DECODER_PATH =
  "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function useDeviceCapabilities(): DeviceCapabilities {
  const [caps, setCaps] = useState<DeviceCapabilities>({
    ready: false,
    webglSupported: true,
    prefersReducedMotion: false,
    isLowEnd: false,
    canRender3D: true,
    qualityTier: "high",
  });

  useEffect(() => {
    const webglSupported = detectWebGL();
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const prefersReducedMotion = motionQuery.matches;

    const cores = navigator.hardwareConcurrency ?? 4;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
    const isNarrowMobile = window.innerWidth < 640;
    const isLowEnd = cores <= 2 || mem <= 2;

    const qualityTier: QualityTier =
      !webglSupported || prefersReducedMotion || isLowEnd
        ? "lite"
        : isNarrowMobile || cores <= 4
        ? "balanced"
        : "high";

    setCaps({
      ready: true,
      webglSupported,
      prefersReducedMotion,
      isLowEnd,
      canRender3D: webglSupported && !prefersReducedMotion,
      qualityTier,
    });

    const onMotionChange = (e: MediaQueryListEvent) => {
      setCaps((prev) => ({
        ...prev,
        prefersReducedMotion: e.matches,
        canRender3D: prev.webglSupported && !e.matches,
        qualityTier: e.matches ? "lite" : prev.qualityTier,
      }));
    };

    motionQuery.addEventListener("change", onMotionChange);
    return () => motionQuery.removeEventListener("change", onMotionChange);
  }, []);

  return caps;
}
