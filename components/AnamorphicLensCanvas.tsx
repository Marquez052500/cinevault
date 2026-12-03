"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Sparkles } from "@react-three/drei";
import * as THREE from "three";

function AnamorphicLensRig() {
  const rigRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const apertureRingRef = useRef<THREE.Mesh>(null);
  const coreGlowRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();

    // Seguimiento magnético suave al cursor en espacio 3D
    if (rigRef.current) {
      const targetX = state.pointer.x * 0.45;
      const targetY = state.pointer.y * 0.35;
      rigRef.current.rotation.y = THREE.MathUtils.lerp(
        rigRef.current.rotation.y,
        targetX - 0.25,
        0.06,
      );
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        -targetY + 0.12,
        0.06,
      );
    }

    // Rotación mecánica de los anillos de enfoque y diafragma
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * 0.18;
    }
    if (apertureRingRef.current) {
      apertureRingRef.current.rotation.z -= delta * 0.28;
    }
    if (coreGlowRef.current) {
      const pulse = 1 + Math.sin(t * 2.2) * 0.06;
      coreGlowRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <Float speed={1.6} rotationIntensity={0.2} floatIntensity={0.35}>
      <group ref={rigRef} position={[-0.6, 0.1, 0]}>
        {/* 1. Cristal óptico principal con refracción e iridiscencia Teal/Amber */}
        <mesh>
          <sphereGeometry args={[1.45, 64, 64]} />
          <meshPhysicalMaterial
            color="#0ea5e9"
            transmission={0.92}
            opacity={1}
            transparent
            roughness={0.05}
            metalness={0.05}
            ior={1.54}
            thickness={1.4}
            iridescence={1}
            iridescenceIOR={1.35}
            iridescenceThicknessRange={[180, 560]}
            clearcoat={1}
            clearcoatRoughness={0.04}
          />
        </mesh>

        {/* 2. Barril metálico exterior de la lente */}
        <mesh ref={outerRingRef}>
          <torusGeometry args={[1.62, 0.065, 24, 96]} />
          <meshStandardMaterial
            color="#18181b"
            metalness={0.92}
            roughness={0.22}
          />
        </mesh>

        {/* 3. Anillo de calibración cian */}
        <mesh position={[0, 0, 0.12]}>
          <torusGeometry args={[1.52, 0.014, 16, 96]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>

        {/* 4. Anillo interior de diafragma mecánico */}
        <mesh ref={apertureRingRef} position={[0, 0, 0.18]}>
          <ringGeometry args={[0.85, 1.38, 9]} />
          <meshStandardMaterial
            color="#09090b"
            metalness={0.85}
            roughness={0.3}
            wireframe
          />
        </mesh>

        {/* 5. Destello anamórfico horizontal (Flare de lente Panavision) */}
        <mesh ref={coreGlowRef} position={[0, 0, 0.25]}>
          <planeGeometry args={[4.8, 0.035]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.65}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* 6. Núcleo cálido de lámpara de xenón ámbar */}
        <mesh position={[0, 0, -0.3]}>
          <circleGeometry args={[0.75, 48]} />
          <meshBasicMaterial
            color="#f59e0b"
            transparent
            opacity={0.22}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    </Float>
  );
}

export default function AnamorphicLensCanvas() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[5]">
      <Canvas
        camera={{ position: [0, 0, 5.2], fov: 42 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight
          position={[5, 5, 5]}
          intensity={2.4}
          color="#22d3ee"
        />
        <directionalLight
          position={[-5, -3, 4]}
          intensity={2.2}
          color="#f59e0b"
        />
        <pointLight position={[0, 0, 3]} intensity={1.8} color="#fb7185" />

        <AnamorphicLensRig />

        <Sparkles
          count={55}
          scale={[10, 6, 4]}
          size={1.8}
          speed={0.35}
          opacity={0.45}
          color="#fde68a"
        />
      </Canvas>
    </div>
  );
}
