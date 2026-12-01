"use client";

import React, { useRef, useState } from "react";
import { useDeviceCapabilities } from "@/lib/webgl-support";

export function TiltCard3D({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const { prefersReducedMotion } = useDeviceCapabilities();

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7.5,
      ry: (px - 0.5) * 9,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const onMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{
        transform: `perspective(1050px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
        transition: tilt.active
          ? "transform 0.1s ease-out, box-shadow 0.2s ease"
          : "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease",
        boxShadow: tilt.active
          ? "0 28px 60px -18px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,107,0,0.22)"
          : "0 14px 34px -16px rgba(0,0,0,0.75)",
      }}
      className={`relative will-change-transform ${className}`}
    >
      {/* Subtle warm directional sheen following cursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        style={{
          opacity: tilt.active ? 0.45 : 0,
          background: `radial-gradient(circle 220px at ${tilt.gx}% ${tilt.gy}%, rgba(255, 107, 0, 0.14), transparent 70%)`,
        }}
      />
      {children}
    </div>
  );
}
