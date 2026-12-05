"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, ContactShadows, Float } from "@react-three/drei";
import {
  Suspense,
  useRef,
  useState,
  useMemo,
  useEffect,
  lazy,
} from "react";
import * as THREE from "three";

const CoffeeCup = lazy(() =>
  import("./models/CoffeeCup").then((module) => ({ default: module.Model })),
);
const BeanBag = lazy(() =>
  import("./models/BeanBag").then((module) => ({ default: module.Model })),
);
const Croissant = lazy(() =>
  import("./models/Croissant").then((module) => ({ default: module.Model })),
);
const CafeSpace = lazy(() =>
  import("./models/CafeSpace").then((module) => ({ default: module.Model })),
);

type ActiveModel = "cup" | "bean-bag" | "croissant" | "cafe";

interface Hero3DCanvasProps {
  compact?: boolean;
  reducedMotion: boolean;
}

// Floating coffee-bean forms provide a restrained illustrative detail.
function FloatingBeans() {
  const groupRef = useRef<THREE.Group>(null);

  const beans = useMemo(() => {
    return Array.from({ length: 14 }).map((_, i) => {
      const angle = (i / 14) * Math.PI * 2;
      const radius = 1.35 + Math.random() * 0.8;
      return {
        x: Math.cos(angle) * radius + (Math.random() - 0.5) * 0.4,
        y: (Math.random() - 0.5) * 1.8 + 0.1,
        z: Math.sin(angle) * radius + (Math.random() - 0.5) * 0.4,
        scale: 0.075 + Math.random() * 0.035,
      };
    });
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.22;
    }
  });

  return (
    <group ref={groupRef}>
      {beans.map((b, idx) => (
        <group key={idx} position={[b.x, b.y, b.z]} scale={b.scale}>
          <mesh castShadow>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial
              color="#2a160c"
              roughness={0.4}
              metalness={0.12}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Small steam forms animate only when the cup model is selected.
function SteamWisps() {
  const steamRef = useRef<THREE.Group>(null);

  const motes = useMemo(() => {
    return Array.from({ length: 12 }).map(() => ({
      x: (Math.random() - 0.5) * 0.35,
      y: 0.4 + Math.random() * 0.8,
      z: (Math.random() - 0.5) * 0.35,
      speed: 0.2 + Math.random() * 0.3,
      scale: 0.04 + Math.random() * 0.05,
    }));
  }, []);

  useFrame((_, delta) => {
    if (steamRef.current) {
      steamRef.current.children.forEach((child, i) => {
        child.position.y += delta * motes[i].speed;
        if (child.position.y > 1.3) {
          child.position.y = 0.4;
        }
      });
    }
  });

  return (
    <group ref={steamRef} position={[0, 0.45, 0]}>
      {motes.map((m, idx) => (
        <mesh key={idx} position={[m.x, m.y, m.z]} scale={m.scale}>
          <sphereGeometry args={[1, 12, 12]} />
          <meshBasicMaterial
            color="#fef3c7"
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function ModelCamera({ activeModel }: { activeModel: ActiveModel }) {
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    if (activeModel === "cafe") {
      camera.position.set(0, 3.2, 8);
      camera.lookAt(0, 0.1, 0);
    } else {
      camera.position.set(0, 1.4, 3.4);
      camera.lookAt(0, 0, 0);
    }
    camera.updateProjectionMatrix();
  }, [activeModel, camera]);

  return null;
}

function ModelLoadingFallback({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (!reducedMotion && ref.current) ref.current.rotation.z += delta * 0.8;
  });
  return (
    <mesh ref={ref}>
      <torusGeometry args={[0.22, 0.025, 8, 32]} />
      <meshBasicMaterial color="#d97706" />
    </mesh>
  );
}

export default function Hero3DCanvas({
  compact = false,
  reducedMotion,
}: Hero3DCanvasProps) {
  const [activeModel, setActiveModel] = useState<ActiveModel>("cup");
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { rootMargin: "120px" },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Interactive 3D preview. Menu, reservation, and cafe details are also available on this page."
      className={`relative w-full rounded-3xl border border-stone-800/90 bg-gradient-to-b from-stone-900/90 via-stone-950 to-stone-950 shadow-2xl overflow-hidden flex flex-col items-center justify-center ${
        compact ? "h-[340px] sm:h-[420px]" : "h-[460px] sm:h-[560px]"
      }`}
    >
      {/* Warm ambient accent */}
      <div className="absolute w-88 h-88 rounded-full bg-amber-600/12 blur-3xl pointer-events-none" />

      {/* Model Selection Tabs */}
      <div className="absolute top-4 z-10 flex flex-wrap gap-1.5 p-1.5 rounded-full bg-stone-950/85 border border-stone-800/90 backdrop-blur-md shadow-lg">
        <button
          onClick={() => setActiveModel("cup")}
          className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-200 ${
            activeModel === "cup"
              ? "bg-gradient-to-r from-amber-600 to-amber-500 text-stone-950 font-bold shadow-md shadow-amber-600/30"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          Cup model
        </button>
        <button
          onClick={() => setActiveModel("bean-bag")}
          className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-200 ${
            activeModel === "bean-bag"
              ? "bg-gradient-to-r from-amber-600 to-amber-500 text-stone-950 font-bold shadow-md shadow-amber-600/30"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          Bag model
        </button>
        <button
          onClick={() => setActiveModel("croissant")}
          className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-200 ${
            activeModel === "croissant"
              ? "bg-gradient-to-r from-amber-600 to-amber-500 text-stone-950 font-bold shadow-md shadow-amber-600/30"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          Pastry model
        </button>
        <button
          onClick={() => setActiveModel("cafe")}
          className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-200 ${
            activeModel === "cafe"
              ? "bg-gradient-to-r from-amber-600 to-amber-500 text-stone-950 font-bold shadow-md shadow-amber-600/30"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          Cafe scene
        </button>
      </div>

      {/* R3F WebGL Canvas */}
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.4, 3.4], fov: 42 }}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        frameloop={isVisible && !reducedMotion ? "always" : "demand"}
        gl={{ powerPreference: "low-power", antialias: false }}
      >
        {/* Warm key lighting */}
        <ambientLight intensity={0.95} color="#ffe8d1" />
        <directionalLight position={[4, 7, 3]} intensity={2.2} color="#ffd4a3" castShadow />
        <directionalLight position={[-4, 2, -2]} intensity={0.5} color="#5ea3e6" />
        <pointLight position={[0, -0.6, 0]} intensity={0.9} color="#d97706" />
        <ModelCamera activeModel={activeModel} />

        <Suspense fallback={<ModelLoadingFallback reducedMotion={reducedMotion} />}>
          {/* Floating beans & rising steam when inspecting the signature cup */}
          {!reducedMotion && activeModel === "cup" && (
            <>
              <FloatingBeans />
              <SteamWisps />
            </>
          )}

          {activeModel !== "cafe" ? (
            <Float
              speed={reducedMotion ? 0 : 2.2}
              rotationIntensity={reducedMotion ? 0 : 0.25}
              floatIntensity={reducedMotion ? 0 : 0.35}
            >
              {activeModel === "cup" && (
                <group position={[0, -0.35, 0]} scale={1.45}>
                  <CoffeeCup />
                </group>
              )}
              {activeModel === "bean-bag" && (
                <group position={[0, -0.65, 0]} scale={1.25}>
                  <BeanBag />
                </group>
              )}
              {activeModel === "croissant" && (
                <group position={[0, 0.05, 0]} scale={2.4}>
                  <Croissant />
                </group>
              )}
            </Float>
          ) : (
            <group position={[0, -1.05, 0]} scale={0.62}>
              <CafeSpace />
            </group>
          )}

          {activeModel !== "cafe" && (
            <ContactShadows
              position={[0, -0.9, 0]}
              opacity={0.7}
              scale={5.5}
              blur={2.5}
              far={3.5}
              color="#050302"
            />
          )}
        </Suspense>

        {/* Orbit Controls (Zoom disabled so page scrolling is never trapped) */}
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={!reducedMotion}
          autoRotateSpeed={1.0}
          minPolarAngle={Math.PI / 3.8}
          maxPolarAngle={Math.PI / 2.05}
        />
      </Canvas>

      <div aria-live="polite" className="absolute bottom-4 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-950/75 border border-stone-800 text-[11px] text-stone-300 backdrop-blur-md select-none">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        {activeModel === "cafe"
          ? "Illustrative cafe environment · not the Cozy Cup interior"
          : "Interactive 3D illustration · drag to inspect"}
      </div>
    </div>
  );
}
