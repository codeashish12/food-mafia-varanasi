"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  createBunCrownTexture,
  createLettuceTexture,
  createPattyTexture,
  createSoftParticleTexture,
  createTomatoTexture,
} from "@/components/three/procedural-textures";

interface BurgerModel3DProps {
  explosionRef?: React.MutableRefObject<number>;
  explosionStatic?: number;
  mouseRef?: React.MutableRefObject<{ x: number; y: number }>;
  autoRotateSpeed?: number;
  scale?: number;
}

export function BurgerModel3D({
  explosionRef,
  explosionStatic = 0,
  mouseRef,
  autoRotateSpeed = 0.25,
  scale = 1,
}: BurgerModel3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const topBunRef = useRef<THREE.Group>(null);
  const cheeseRef = useRef<THREE.Mesh>(null);
  const tomatoGroupRef = useRef<THREE.Group>(null);
  const lettuceRef = useRef<THREE.Mesh>(null);
  const pattyGroupRef = useRef<THREE.Group>(null);
  const bottomBunRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const textures = useMemo(() => {
    return {
      bun: createBunCrownTexture(),
      patty: createPattyTexture(),
      lettuce: createLettuceTexture(),
      tomato: createTomatoTexture(),
      particle: createSoftParticleTexture(),
    };
  }, []);

  // Custom draped melted cheese geometry
  const cheeseGeometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(2.38, 0.085, 2.38, 16, 1, 16);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const cornerDist = Math.max(0, Math.hypot(x, z) - 1.05);
      const wave = Math.sin(x * 2.5) * Math.cos(z * 2.5) * 0.02;
      pos.setY(i, y - cornerDist * cornerDist * 0.26 + wave);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Custom ruffled crisp lettuce geometry
  const lettuceGeometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(1.58, 1.52, 0.07, 56, 1, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const radius = Math.hypot(x, z);
      const angle = Math.atan2(z, x);
      const ruffle =
        radius > 0.75
          ? Math.sin(angle * 11) * 0.095 * ((radius - 0.75) / 0.85) +
            Math.cos(angle * 7) * 0.04
          : 0;
      pos.setY(i, y + ruffle);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Sesame seeds placed organically across the brioche crown
  const sesameSeeds = useMemo(() => {
    const seeds: {
      pos: [number, number, number];
      rot: [number, number, number];
    }[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const count = 42;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const phi = Math.acos(1 - t * 0.58); // upper dome only
      const theta = goldenAngle * i;
      const r = 1.41;
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.cos(phi) * 0.72 + 0.02;
      const z = r * Math.sin(phi) * Math.sin(theta);
      seeds.push({
        pos: [x, y, z],
        rot: [phi * 0.85, theta, (i % 5) * 0.4],
      });
    }
    return seeds;
  }, []);

  // Steam & spice particle positions
  const particleData = useMemo(() => {
    const count = 48;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = 0.45 + Math.random() * 1.45;
      positions[i * 3] = Math.cos(angle) * rad;
      positions[i * 3 + 1] = -0.7 + Math.random() * 2.8;
      positions[i * 3 + 2] = Math.sin(angle) * rad;
      speeds[i] = 0.18 + Math.random() * 0.32;
    }
    return { count, positions, speeds };
  }, []);

  useFrame((state, delta) => {
    const exp = explosionRef ? explosionRef.current : explosionStatic;
    const t = state.clock.getElapsedTime();

    if (rootRef.current) {
      const mx = mouseRef ? mouseRef.current.x : 0;
      const my = mouseRef ? mouseRef.current.y : 0;

      rootRef.current.rotation.y += delta * autoRotateSpeed;
      rootRef.current.rotation.x = THREE.MathUtils.damp(
        rootRef.current.rotation.x,
        0.14 + my * 0.24,
        5,
        delta
      );
      rootRef.current.rotation.z = THREE.MathUtils.damp(
        rootRef.current.rotation.z,
        -mx * 0.18,
        5,
        delta
      );
      rootRef.current.position.y = Math.sin(t * 1.4) * 0.06;
    }

    // Smooth exploded-layer vertical choreography
    if (topBunRef.current) {
      topBunRef.current.position.y = THREE.MathUtils.damp(
        topBunRef.current.position.y,
        0.48 + exp * 1.38,
        7,
        delta
      );
      topBunRef.current.rotation.z = THREE.MathUtils.damp(
        topBunRef.current.rotation.z,
        exp * 0.06,
        6,
        delta
      );
    }

    if (cheeseRef.current) {
      cheeseRef.current.position.y = THREE.MathUtils.damp(
        cheeseRef.current.position.y,
        0.28 + exp * 0.72,
        7,
        delta
      );
      cheeseRef.current.rotation.y = THREE.MathUtils.damp(
        cheeseRef.current.rotation.y,
        0.35 + exp * 0.25,
        6,
        delta
      );
    }

    if (tomatoGroupRef.current) {
      tomatoGroupRef.current.position.y = THREE.MathUtils.damp(
        tomatoGroupRef.current.position.y,
        0.19 + exp * 0.34,
        7,
        delta
      );
    }

    if (lettuceRef.current) {
      lettuceRef.current.position.y = THREE.MathUtils.damp(
        lettuceRef.current.position.y,
        0.09 - exp * 0.04,
        7,
        delta
      );
      lettuceRef.current.rotation.z = THREE.MathUtils.damp(
        lettuceRef.current.rotation.z,
        -exp * 0.04,
        6,
        delta
      );
    }

    if (pattyGroupRef.current) {
      pattyGroupRef.current.position.y = THREE.MathUtils.damp(
        pattyGroupRef.current.position.y,
        -0.16 - exp * 0.56,
        7,
        delta
      );
    }

    if (bottomBunRef.current) {
      bottomBunRef.current.position.y = THREE.MathUtils.damp(
        bottomBunRef.current.position.y,
        -0.52 - exp * 1.05,
        7,
        delta
      );
    }

    // Animate upward steam & spice particles
    if (particlesRef.current) {
      const posAttr = particlesRef.current.geometry.attributes
        .position as THREE.BufferAttribute;
      for (let i = 0; i < particleData.count; i++) {
        let y = posAttr.getY(i) + delta * particleData.speeds[i];
        if (y > 2.2) y = -0.8;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      particlesRef.current.rotation.y = t * 0.08;
    }
  });

  return (
    <group ref={rootRef} scale={scale}>
      {/* 1. Top Sesame Brioche Bun */}
      <group ref={topBunRef} position={[0, 0.48, 0]}>
        <mesh castShadow receiveShadow scale={[1, 0.72, 1]}>
          <sphereGeometry args={[1.42, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial
            map={textures.bun}
            roughness={0.34}
            metalness={0.04}
          />
        </mesh>
        {/* Flat toasted underside of crown */}
        <mesh receiveShadow rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <circleGeometry args={[1.41, 48]} />
          <meshStandardMaterial color="#DFAB68" roughness={0.75} />
        </mesh>
        {/* Sesame Seeds */}
        {sesameSeeds.map((seed, idx) => (
          <mesh
            key={idx}
            position={seed.pos}
            rotation={seed.rot}
            scale={[0.045, 0.02, 0.075]}
            castShadow
          >
            <sphereGeometry args={[1, 8, 8]} />
            <meshStandardMaterial color="#FFF3D6" roughness={0.45} />
          </mesh>
        ))}
      </group>

      {/* 2. Melted Aged Cheddar */}
      <mesh
        ref={cheeseRef}
        geometry={cheeseGeometry}
        position={[0, 0.28, 0]}
        rotation={[0, 0.35, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#F7A71B"
          roughness={0.22}
          metalness={0.05}
        />
      </mesh>

      {/* 3. Twin Heirloom Tomato Slices */}
      <group ref={tomatoGroupRef} position={[0, 0.19, 0]}>
        <mesh position={[-0.36, 0.01, 0.18]} rotation={[0.03, 0, 0.04]} castShadow>
          <cylinderGeometry args={[0.92, 0.92, 0.1, 36]} />
          <meshStandardMaterial
            map={textures.tomato}
            roughness={0.18}
            metalness={0.04}
          />
        </mesh>
        <mesh position={[0.38, -0.01, -0.18]} rotation={[-0.03, 0.6, -0.03]} castShadow>
          <cylinderGeometry args={[0.9, 0.9, 0.1, 36]} />
          <meshStandardMaterial
            map={textures.tomato}
            roughness={0.18}
            metalness={0.04}
          />
        </mesh>
      </group>

      {/* 4. Crisp Ruffled Lettuce */}
      <mesh
        ref={lettuceRef}
        geometry={lettuceGeometry}
        position={[0, 0.09, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.lettuce}
          roughness={0.42}
          metalness={0.02}
        />
      </mesh>

      {/* 5. Flame-Seared Double Herb Patty + Caramelized Onion Rings */}
      <group ref={pattyGroupRef} position={[0, -0.16, 0]}>
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.38, 1.42, 0.28, 48]} />
          <meshStandardMaterial
            map={textures.patty}
            roughness={0.78}
            metalness={0.06}
          />
        </mesh>
        <mesh position={[0, -0.16, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.4, 1.43, 0.25, 48]} />
          <meshStandardMaterial
            map={textures.patty}
            roughness={0.82}
            metalness={0.05}
          />
        </mesh>
        {/* Onion Ring Accents */}
        <mesh
          position={[0.35, 0.23, 0.2]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <torusGeometry args={[0.45, 0.045, 10, 28]} />
          <meshStandardMaterial color="#DFC4DC" roughness={0.35} />
        </mesh>
        <mesh
          position={[-0.38, 0.23, -0.22]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <torusGeometry args={[0.42, 0.04, 10, 28]} />
          <meshStandardMaterial color="#DFC4DC" roughness={0.35} />
        </mesh>
      </group>

      {/* 6. Toasted Bottom Heel Bun */}
      <mesh
        ref={bottomBunRef}
        position={[0, -0.52, 0]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[1.41, 1.24, 0.38, 48]} />
        <meshStandardMaterial
          map={textures.bun}
          roughness={0.55}
          metalness={0.02}
        />
      </mesh>

      {/* 7. Subtle Steam & Spice Particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particleData.positions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          map={textures.particle}
          size={0.14}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
