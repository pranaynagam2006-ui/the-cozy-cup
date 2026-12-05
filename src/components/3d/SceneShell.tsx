"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { Coffee } from "lucide-react";
import { ErrorBoundary } from "react-error-boundary";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void): () => void {
  const mediaQuery = window.matchMedia(reducedMotionQuery);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
}

function getMotionPreference(): boolean {
  return window.matchMedia(reducedMotionQuery).matches;
}

function SceneFallback({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="img"
      aria-label="Interactive 3D preview unavailable"
      className={`relative w-full overflow-hidden rounded-3xl border border-stone-800 bg-[radial-gradient(ellipse_at_55%_45%,rgba(180,83,9,0.2),transparent_60%),linear-gradient(145deg,#29211b,#0c0a09)] shadow-2xl ${
        compact ? "h-[340px] sm:h-[420px]" : "h-[460px] sm:h-[560px]"
      }`}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full border border-amber-700/40 bg-stone-950/70 text-amber-400">
          <Coffee className="h-9 w-9" aria-hidden="true" />
        </div>
        <div className="max-w-xs px-6">
          <p className="font-serif text-lg font-semibold text-stone-100">
            3D preview unavailable
          </p>
          <p className="mt-1 text-sm text-stone-400">
            The rest of the site remains available without WebGL.
          </p>
        </div>
      </div>
    </div>
  );
}

const Hero3DCanvas = dynamic(() => import("./Hero3DCanvas"), {
  ssr: false,
  loading: () => <SceneFallback />,
});

export function SceneShell({ compact = false }: { compact?: boolean }) {
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    getMotionPreference,
    () => true,
  );

  return (
    <ErrorBoundary fallback={<SceneFallback compact={compact} />}>
      <Hero3DCanvas compact={compact} reducedMotion={reducedMotion} />
    </ErrorBoundary>
  );
}
