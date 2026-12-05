"use client";

import { useCustomizerStore } from "@/store/useCustomizerStore";
import { useCartStore } from "@/store/useCartStore";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, useGLTF } from "@react-three/drei";
import { Check, X } from "lucide-react";
import { ErrorBoundary } from "react-error-boundary";
import { Suspense } from "react";
import { useBusinessCurrency } from "./BusinessCurrencyProvider";
import { formatMoneyMinorUnits } from "@/lib/money";

function ProductModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene.clone(true)} />;
}

function ModelFallback() {
  return (
    <div className="flex h-full items-center justify-center p-8 text-center text-sm text-stone-400">
      This product&apos;s 3D model could not be loaded. Product options remain
      available.
    </div>
  );
}

export function CustomizerModal() {
  const {
    targetDrink,
    isModalOpen,
    closeCustomizer,
    selectedVariantId,
    selectedAddonIds,
    setVariant,
    toggleAddon,
    getCustomizedPricePaise,
  } = useCustomizerStore();
  const addItem = useCartStore((state) => state.addItem);
  const currency = useBusinessCurrency();

  if (!isModalOpen || !targetDrink) return null;

  const selectedVariant = targetDrink.variants.find(
    (variant) => variant.id === selectedVariantId,
  );
  const selectedAddons = targetDrink.addons.filter((addon) =>
    selectedAddonIds.includes(addon.id),
  );

  const handleAddToCart = () => {
    addItem({
      menuItemId: targetDrink.id,
      name: targetDrink.name,
      pricePaise:
        targetDrink.basePricePaise + (selectedVariant?.priceDelta ?? 0),
      imageUrl: targetDrink.imageUrl,
      variantId: selectedVariant?.id,
      variantLabel: selectedVariant?.label,
      addonIds: selectedAddons.map((addon) => addon.id),
      addons: selectedAddons.map(({ name, pricePaise }) => ({
        name,
        pricePaise,
      })),
      quantity: 1,
    });
    closeCustomizer();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        onClick={closeCustomizer}
        aria-label="Close product preview"
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-preview-title"
        className="relative grid max-h-[92svh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-3xl border border-stone-800 bg-stone-950 shadow-2xl md:grid-cols-2"
      >
        <div className="relative h-64 bg-stone-900 sm:h-80 md:h-full md:min-h-[520px]">
          <ErrorBoundary fallback={<ModelFallback />}>
            <Canvas
              dpr={[1, 1.5]}
              camera={{ position: [0, 0.4, 3], fov: 40 }}
              aria-label={`${targetDrink.name} 3D product model`}
            >
              <ambientLight intensity={1.3} />
              <directionalLight position={[3, 5, 2]} intensity={2} />
              <Suspense fallback={null}>
                <Bounds fit clip margin={1.2}>
                  <ProductModel url={targetDrink.modelGlbUrl} />
                </Bounds>
              </Suspense>
              <OrbitControls enableZoom={false} />
            </Canvas>
          </ErrorBoundary>
          <span className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-[10px] text-stone-400">
            3D product preview · drag to inspect
          </span>
        </div>

        <div className="flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">
                Product options
              </p>
              <h2
                id="product-preview-title"
                className="mt-1 font-serif text-2xl font-semibold text-stone-100"
              >
                {targetDrink.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeCustomizer}
              aria-label="Close product preview"
              className="rounded-full p-2 text-stone-400 hover:bg-stone-900 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {targetDrink.variants.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-stone-300">
                Available options
              </legend>
              <div className="space-y-2">
                {targetDrink.variants.map((variant) => (
                  <label
                    key={variant.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/50 px-3 py-3 text-xs text-stone-200"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="product-variant"
                        checked={selectedVariantId === variant.id}
                        onChange={() => setVariant(variant.id)}
                        className="accent-amber-500"
                      />
                      {variant.label}
                    </span>
                    <span className="text-stone-400">
                      {variant.priceDelta > 0
                        ? `+${formatMoneyMinorUnits(variant.priceDelta, currency)}`
                        : "Base"}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {targetDrink.addons.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-stone-300">
                Add-ons
              </legend>
              <div className="space-y-2">
                {targetDrink.addons.map((addon) => (
                  <label
                    key={addon.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-3 text-xs ${
                      addon.inStock
                        ? "cursor-pointer border-stone-800 bg-stone-900/50 text-stone-200"
                        : "cursor-not-allowed border-stone-900 text-stone-500"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedAddonIds.includes(addon.id)}
                        onChange={() => toggleAddon(addon.id)}
                        disabled={!addon.inStock}
                        className="accent-amber-500"
                      />
                      {addon.name}
                      {!addon.inStock && " · unavailable"}
                    </span>
                    <span className="text-stone-400">
                      +{formatMoneyMinorUnits(addon.pricePaise, currency)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {targetDrink.variants.length === 0 &&
            targetDrink.addons.length === 0 && (
              <p className="text-xs leading-6 text-stone-400">
                The cafe has not configured product options for this item yet.
              </p>
            )}

          <div className="mt-auto border-t border-stone-800 pt-4">
            <p className="text-[11px] leading-5 text-stone-500">
              Price is an estimate. The server verifies current prices and
              availability before checkout.
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="font-serif text-xl font-semibold text-amber-300">
                {formatMoneyMinorUnits(getCustomizedPricePaise(), currency)}
              </span>
              <button
                type="button"
                onClick={handleAddToCart}
                className="inline-flex items-center gap-2 rounded-full bg-amber-600 px-5 py-3 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-500"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Add to cart
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
