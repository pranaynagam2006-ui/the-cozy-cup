"use client";

import { useEffect, useState } from "react";
import { useCartStore } from "@/store/useCartStore";
import { useCustomizerStore } from "@/store/useCustomizerStore";
import { Eye, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useBusinessCurrency } from "./BusinessCurrencyProvider";
import { formatMoneyMinorUnits } from "@/lib/money";

interface ApiMenuProduct {
  id: string;
  name: string;
  description: string;
  basePricePaise: number;
  imageUrl: string;
  modelGlbUrl: string | null;
  isVeg: boolean;
  inStock: boolean;
  isFeatured: boolean;
  variants: Array<{ id: string; label: string; priceDelta: number }>;
  allowedAddons: Array<{
    addon: {
      id: string;
      name: string;
      pricePaise: number;
      meshKey: string | null;
      inStock: boolean;
    };
  }>;
}

interface ApiMenuCategory {
  id: string;
  name: string;
  slug: string;
  items: ApiMenuProduct[];
}

export function MenuSection() {
  const [categories, setCategories] = useState<ApiMenuCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const addItem = useCartStore((state) => state.addItem);
  const openCustomizer = useCustomizerStore((state) => state.openCustomizer);
  const currency = useBusinessCurrency();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/menu", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Menu could not be loaded (HTTP ${response.status}).`);
        }
        return (await response.json()) as ApiMenuCategory[];
      })
      .then((data) => {
        setCategories(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(
          error instanceof Error ? error.message : "Menu could not be loaded.",
        );
      })
      .finally(() => setIsLoading(false));

    return () => controller.abort();
  }, []);

  const visibleCategories =
    selectedCategory === "all"
      ? categories
      : categories.filter((category) => category.slug === selectedCategory);
  const visibleProducts = visibleCategories.flatMap((category) => category.items);

  const handleQuickAdd = (product: ApiMenuProduct) => {
    addItem({
      menuItemId: product.id,
      name: product.name,
      pricePaise:
        product.basePricePaise + (product.variants[0]?.priceDelta ?? 0),
      imageUrl: product.imageUrl,
      variantId: product.variants[0]?.id,
      variantLabel: product.variants[0]?.label,
      addonIds: [],
      addons: [],
      quantity: 1,
    });
  };

  return (
    <section id="menu" className="scroll-mt-20 border-t border-stone-900 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Cafe menu
            </div>
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-stone-100 sm:text-4xl">
              Browse the menu
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-stone-400">
              Espresso favorites, familiar brews, and fresh bakes for the
              moments that call for something good.
            </p>
          </div>
          <Link
            href="/menu"
            className="text-sm text-amber-300 transition-colors hover:text-amber-200"
          >
            View full menu <span aria-hidden="true">→</span>
          </Link>
        </div>

        {categories.length > 0 && (
          <div className="mb-8 flex gap-2 overflow-x-auto pb-2">
            {[{ id: "all", name: "All" }, ...categories.map(({ slug, name }) => ({ id: slug, name }))].map(
              (category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  aria-pressed={selectedCategory === category.id}
                  className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                    selectedCategory === category.id
                      ? "border-amber-600 bg-amber-700/80 text-white"
                      : "border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-600 hover:text-stone-100"
                  }`}
                >
                  {category.name}
                </button>
              ),
            )}
          </div>
        )}

        {isLoading ? (
          <p className="rounded-2xl border border-stone-800 bg-stone-900/40 p-8 text-sm text-stone-400">
            Loading the cafe menu…
          </p>
        ) : loadError ? (
          <p role="status" className="rounded-2xl border border-amber-900/60 bg-stone-900/40 p-8 text-sm text-stone-300">
            {loadError} The catalog will appear when the API and database are
            configured.
          </p>
        ) : visibleProducts.length === 0 ? (
          <p className="rounded-2xl border border-stone-800 bg-stone-900/40 p-8 text-sm leading-6 text-stone-400">
            We&apos;re refreshing the menu. Please check back soon for the
            latest drinks and kitchen favorites.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => {
              const isCustomizable =
                product.variants.length > 0 || product.allowedAddons.length > 0;
              return (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-950/60 transition-colors hover:border-amber-800/60"
                >
                  <div
                    role={product.imageUrl ? "img" : undefined}
                    aria-label={product.imageUrl ? `${product.name} product image` : undefined}
                    className="relative h-52 bg-[radial-gradient(ellipse_at_55%_45%,rgba(180,83,9,0.2),transparent_60%),linear-gradient(145deg,#29211b,#0c0a09)] bg-cover bg-center"
                    style={
                      product.imageUrl
                        ? { backgroundImage: `url("${product.imageUrl.replaceAll('"', "%22")}")` }
                        : undefined
                    }
                  >
                    {product.isFeatured && (
                      <span className="absolute left-3 top-3 rounded-full border border-amber-700/50 bg-stone-950/90 px-3 py-1 text-[10px] uppercase tracking-wider text-amber-300">
                        Featured
                      </span>
                    )}
                    {product.modelGlbUrl && (
                      <span className="absolute right-3 top-3 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-stone-950">
                        3D model
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="font-serif text-lg font-semibold text-stone-100">
                        {product.name}
                      </h3>
                      <span className="shrink-0 text-sm font-semibold text-amber-300">
                        {formatMoneyMinorUnits(product.basePricePaise, currency)}
                      </span>
                    </div>
                    <p className="mt-2 min-h-10 text-xs leading-5 text-stone-400">
                      {product.description}
                    </p>
                    <div className="mt-5 flex gap-2">
                      <button
                        type="button"
                        disabled={!product.inStock}
                        onClick={() => handleQuickAdd(product)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-stone-700 px-3 py-2.5 text-xs font-semibold text-stone-100 transition-colors hover:border-amber-600 hover:bg-amber-700/20 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {product.inStock ? "Add to cart" : "Unavailable"}
                      </button>
                      {product.modelGlbUrl && (
                        <button
                          type="button"
                          aria-label={`Customize ${product.name} and view its 3D model`}
                          onClick={() =>
                            openCustomizer({
                              id: product.id,
                              name: product.name,
                              basePricePaise: product.basePricePaise,
                              imageUrl: product.imageUrl,
                              modelGlbUrl: product.modelGlbUrl!,
                              variants: product.variants,
                              addons: product.allowedAddons.map(({ addon }) => addon),
                            })
                          }
                          className="flex items-center gap-1.5 rounded-xl border border-amber-700/60 px-3 py-2.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-950/50"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                          3D
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
