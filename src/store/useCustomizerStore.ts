import { create } from "zustand";

export interface ProductVariant {
  id: string;
  label: string;
  priceDelta: number;
}

export interface ProductAddon {
  id: string;
  name: string;
  pricePaise: number;
  meshKey: string | null;
  inStock: boolean;
}

export interface CustomizableProduct {
  id: string;
  name: string;
  basePricePaise: number;
  imageUrl: string;
  modelGlbUrl: string;
  variants: ProductVariant[];
  addons: ProductAddon[];
}

interface CustomizerState {
  isModalOpen: boolean;
  targetDrink: CustomizableProduct | null;
  selectedVariantId: string;
  selectedAddonIds: string[];
  openCustomizer: (product: CustomizableProduct) => void;
  closeCustomizer: () => void;
  setVariant: (variantId: string) => void;
  toggleAddon: (addonId: string) => void;
  getCustomizedPricePaise: () => number;
}

export const useCustomizerStore = create<CustomizerState>((set, get) => ({
  isModalOpen: false,
  targetDrink: null,
  selectedVariantId: "",
  selectedAddonIds: [],

  openCustomizer: (product) =>
    set({
      targetDrink: product,
      isModalOpen: true,
      selectedVariantId: product.variants[0]?.id ?? "",
      selectedAddonIds: [],
    }),
  closeCustomizer: () => set({ isModalOpen: false }),
  setVariant: (selectedVariantId) => set({ selectedVariantId }),
  toggleAddon: (addonId) =>
    set((state) => ({
      selectedAddonIds: state.selectedAddonIds.includes(addonId)
        ? state.selectedAddonIds.filter((id) => id !== addonId)
        : [...state.selectedAddonIds, addonId],
    })),

  getCustomizedPricePaise: () => {
    const { targetDrink, selectedVariantId, selectedAddonIds } = get();
    if (!targetDrink) return 0;
    const variantDelta =
      targetDrink.variants.find((variant) => variant.id === selectedVariantId)
        ?.priceDelta ?? 0;
    const addonsTotal = targetDrink.addons
      .filter((addon) => selectedAddonIds.includes(addon.id))
      .reduce((sum, addon) => sum + addon.pricePaise, 0);
    return targetDrink.basePricePaise + variantDelta + addonsTotal;
  },
}));
