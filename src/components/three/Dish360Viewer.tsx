"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import { BurgerModel3D } from "@/components/three/BurgerModel3D";
import {
  createPattyTexture,
  createRotiTexture,
} from "@/components/three/procedural-textures";

export type Dish3DType =
  | "burger"
  | "kadhai-paneer"
  | "hakka-noodles"
  | "tawa-roti";

function KadhaiPaneerModel() {
  const groupRef = useRef<THREE.Group>(null);
  const pattyTex = useMemo(() => createPattyTexture(), []);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.04;
    }
  });

  const paneerCubes: [number, number, number, number][] = [
    [-0.45, 0.16, 0.15, 0.3],
    [0.35, 0.18, 0.35, 0.9],
    [0.05, 0.2, -0.35, 0.45],
    [-0.25, 0.15, -0.45, 1.2],
    [0.52, 0.15, -0.15, 0.6],
    [0.0, 0.22, 0.08, 0.15],
  ];

  return (
    <group ref={groupRef}>
      {/* Hammered Iron Kadhai Bowl */}
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[1.55, 42, 24, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.46]} />
        <meshStandardMaterial color="#231B1A" roughness={0.45} metalness={0.78} side={THREE.DoubleSide} />
      </mesh>
      {/* Brass Rim Handles */}
      <mesh position={[-1.62, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.22, 0.05, 12, 24, Math.PI]} />
        <meshStandardMaterial color="#C88A3B" roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh position={[1.62, 0.02, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <torusGeometry args={[0.22, 0.05, 12, 24, Math.PI]} />
        <meshStandardMaterial color="#C88A3B" roughness={0.3} metalness={0.85} />
      </mesh>
      {/* Rich Masala Gravy */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.45, 42]} />
        <meshStandardMaterial color="#B53312" roughness={0.2} metalness={0.05} />
      </mesh>
      {/* Seared Paneer Cubes */}
      {paneerCubes.map(([x, y, z, rot], idx) => (
        <mesh key={idx} position={[x, y, z]} rotation={[0.2, rot, 0.1]} castShadow>
          <boxGeometry args={[0.36, 0.28, 0.34]} />
          <meshStandardMaterial color="#F2DFB6" map={pattyTex} roughness={0.55} />
        </mesh>
      ))}
      {/* Charred Bell Pepper Strips */}
      <mesh position={[-0.5, 0.12, -0.1]} rotation={[0.2, 0.8, 0.1]} castShadow>
        <boxGeometry args={[0.48, 0.08, 0.14]} />
        <meshStandardMaterial color="#388E3C" roughness={0.35} />
      </mesh>
      <mesh position={[0.28, 0.14, 0.08]} rotation={[-0.1, -0.5, 0.2]} castShadow>
        <boxGeometry args={[0.46, 0.08, 0.13]} />
        <meshStandardMaterial color="#D32F2F" roughness={0.35} />
      </mesh>
    </group>
  );
}

function HakkaNoodlesModel() {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.3) * 0.04;
    }
  });

  const coils = [0, 0.45, 0.9, 1.35, 1.8, 2.25];

  return (
    <group ref={groupRef}>
      {/* Matte Black Ceramic Bowl */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[1.55, 0.95, 0.95, 42, 1, true]} />
        <meshStandardMaterial color="#18181B" roughness={0.62} metalness={0.18} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.95, 36]} />
        <meshStandardMaterial color="#121215" roughness={0.7} />
      </mesh>
      {/* Wok-Tossed Noodle Mound */}
      <mesh position={[0, 0.05, 0]} scale={[1.25, 0.55, 1.25]} castShadow>
        <sphereGeometry args={[0.95, 28, 18]} />
        <meshStandardMaterial color="#DFA64B" roughness={0.45} />
      </mesh>
      {/* Glossy Noodle Swirls */}
      {coils.map((angle, i) => (
        <mesh
          key={i}
          position={[Math.cos(angle) * 0.25, 0.34 + (i % 2) * 0.06, Math.sin(angle) * 0.25]}
          rotation={[Math.PI / 2 + 0.15 * (i % 3), angle, 0.2]}
          castShadow
        >
          <torusGeometry args={[0.58 - i * 0.04, 0.055, 8, 28]} />
          <meshStandardMaterial color="#EBB85B" roughness={0.32} />
        </mesh>
      ))}
      {/* Bell Pepper Juliennes */}
      <mesh position={[-0.25, 0.52, 0.25]} rotation={[0.4, 0.5, 0.2]}>
        <boxGeometry args={[0.55, 0.045, 0.055]} />
        <meshStandardMaterial color="#4CAF50" roughness={0.35} />
      </mesh>
      <mesh position={[0.25, 0.54, -0.2]} rotation={[-0.3, -0.4, 0.15]}>
        <boxGeometry args={[0.52, 0.045, 0.055]} />
        <meshStandardMaterial color="#E53935" roughness={0.35} />
      </mesh>
      {/* Wooden Chopsticks */}
      <mesh position={[0.75, 0.65, 0.1]} rotation={[0.15, 0.2, -0.42]} castShadow>
        <cylinderGeometry args={[0.025, 0.04, 2.5, 10]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.55} />
      </mesh>
      <mesh position={[0.85, 0.58, 0.22]} rotation={[0.12, 0.18, -0.36]} castShadow>
        <cylinderGeometry args={[0.025, 0.04, 2.5, 10]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.55} />
      </mesh>
    </group>
  );
}

function TawaRotiModel() {
  const groupRef = useRef<THREE.Group>(null);
  const rotiTex = useMemo(() => createRotiTexture(), []);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.3) * 0.04;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Dark Stoneware Platter */}
      <mesh position={[0, -0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.45, 0.16, 48]} />
        <meshStandardMaterial color="#1C1C20" roughness={0.72} metalness={0.12} />
      </mesh>
      {/* Stacked Blistered Tawa Rotis */}
      {[0, 1, 2, 3].map((idx) => (
        <mesh
          key={idx}
          position={[idx * 0.03 - 0.04, -0.18 + idx * 0.085, (idx % 2) * 0.03]}
          rotation={[0, idx * 0.45, (idx % 2 === 0 ? 1 : -1) * 0.02]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[1.25 - idx * 0.03, 1.25 - idx * 0.03, 0.055, 42]} />
          <meshStandardMaterial map={rotiTex} roughness={0.62} />
        </mesh>
      ))}
    </group>
  );
}

export default function Dish360Viewer({
  dishType,
  exploded,
}: {
  dishType: Dish3DType;
  exploded: boolean;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 1.6, 5.2], fov: 38 }}
      gl={{ antialias: true, alpha: true }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.48} color="#F5EBDD" />
      <spotLight
        position={[4, 6, 4]}
        intensity={85}
        angle={0.5}
        penumbra={0.8}
        color="#FFF0D8"
        castShadow
      />
      <pointLight position={[-4, 2, -3]} intensity={32} color="#C8102E" />
      <pointLight position={[2.5, -2, 3]} intensity={18} color="#FF6B00" />

      <Environment resolution={128}>
        <Lightformer
          intensity={2}
          color="#FFF2DC"
          position={[4, 4, 4]}
          scale={[5, 5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          intensity={1.5}
          color="#C8102E"
          position={[-4, 2, -2]}
          scale={[4, 4, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      {dishType === "burger" && (
        <BurgerModel3D
          explosionStatic={exploded ? 0.92 : 0}
          autoRotateSpeed={0.18}
          scale={0.95}
        />
      )}
      {dishType === "kadhai-paneer" && <KadhaiPaneerModel />}
      {dishType === "hakka-noodles" && <HakkaNoodlesModel />}
      {dishType === "tawa-roti" && <TawaRotiModel />}

      <ContactShadows
        position={[0, -1.65, 0]}
        opacity={0.6}
        scale={7}
        blur={2.2}
        far={4}
        color="#000000"
      />

      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={3.2}
        maxDistance={7.5}
        autoRotate
        autoRotateSpeed={1.2}
      />
    </Canvas>
  );
}
