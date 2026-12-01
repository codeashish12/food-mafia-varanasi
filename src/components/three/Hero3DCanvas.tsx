"use client";

import React, { useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  PerformanceMonitor,
} from "@react-three/drei";
import { BurgerModel3D } from "@/components/three/BurgerModel3D";
import { QualityTier } from "@/lib/webgl-support";

interface Hero3DCanvasProps {
  explosionRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  qualityTier: QualityTier;
}

export default function Hero3DCanvas({
  explosionRef,
  mouseRef,
  qualityTier,
}: Hero3DCanvasProps) {
  const [dpr, setDpr] = useState<[number, number]>(
    qualityTier === "high" ? [1, 1.75] : [1, 1.15]
  );

  return (
    <Canvas
      shadows
      dpr={dpr}
      camera={{ position: [0, 0.45, 6.1], fov: 38 }}
      gl={{
        antialias: qualityTier !== "lite",
        alpha: true,
        powerPreference: "high-performance",
      }}
      className="h-full w-full"
    >
      <PerformanceMonitor
        onDecline={() => setDpr([1, 1])}
        onIncline={() =>
          setDpr(qualityTier === "high" ? [1, 1.75] : [1, 1.2])
        }
      />

      {/* Cinematic Black & Deep Red Studio Lighting */}
      <ambientLight intensity={0.42} color="#F5EBDD" />
      <spotLight
        position={[4.5, 6.5, 5.5]}
        angle={0.48}
        penumbra={0.8}
        intensity={95}
        color="#FFF1DC"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      {/* Blood Red Rim Light */}
      <pointLight position={[-4.5, 1.8, -3.5]} intensity={42} color="#C8102E" />
      {/* Flame Orange Under-Glow */}
      <pointLight position={[2.8, -2.4, 2.2]} intensity={24} color="#FF6B00" />

      <Environment resolution={128}>
        <Lightformer
          intensity={2.2}
          color="#FFF2DC"
          position={[4, 5, 4]}
          scale={[6, 6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          intensity={1.8}
          color="#C8102E"
          position={[-5, 2, -3]}
          scale={[5, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          intensity={1.2}
          color="#FF6B00"
          position={[0, -4, 2]}
          scale={[6, 3, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      <BurgerModel3D
        explosionRef={explosionRef}
        mouseRef={mouseRef}
        autoRotateSpeed={0.28}
        scale={1.06}
      />

      <ContactShadows
        position={[0, -2.05, 0]}
        opacity={0.65}
        scale={8}
        blur={2.4}
        far={4.5}
        color="#000000"
      />
    </Canvas>
  );
}
