import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  id: string; // Unique cart item ID (includes variants/addons)
  menuItemId: string;
  name: string;
  pricePaise: number;
  quantity: number;
  imageUrl: string;
  variantId?: string;
  variantLabel?: string;
  addonIds?: string[];
  addons: Array<{ name: string; pricePaise: number }>;
}

interface CartStore {
  items: CartItem[];
  isOpen: boolean;
  orderType: "PICKUP" | "LOCAL_DELIVERY";
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (item: Omit<CartItem, "id">) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  clearCart: () => void;
  setOrderType: (type: "PICKUP" | "LOCAL_DELIVERY") => void;
  getSubtotalPaise: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      orderType: "PICKUP",

      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

      addItem: (newItem) => {
        const addonKey = [...(newItem.addonIds ?? [])].sort().join("-");
        const uniqueId = `${newItem.menuItemId}_${newItem.variantId || "default"}_${addonKey}`;

        set((state) => {
          const existingIndex = state.items.findIndex((item) => item.id === uniqueId);
          if (existingIndex > -1) {
            const updatedItems = [...state.items];
            updatedItems[existingIndex].quantity += newItem.quantity;
            return { items: updatedItems, isOpen: true };
          }
          return {
            items: [...state.items, { ...newItem, id: uniqueId }],
            isOpen: true,
          };
        });
      },

      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),

      updateQuantity: (id, delta) =>
        set((state) => ({
          items: state.items
            .map((item) => {
              if (item.id === id) {
                const newQty = item.quantity + delta;
                return newQty > 0 ? { ...item, quantity: newQty } : null;
              }
              return item;
            })
            .filter(Boolean) as CartItem[],
        })),

      clearCart: () => set({ items: [] }),

      setOrderType: (type) => set({ orderType: type }),

      getSubtotalPaise: () => {
        const { items } = get();
        return items.reduce((total, item) => {
          const addonsTotal = item.addons.reduce((sum, a) => sum + a.pricePaise, 0);
          return total + (item.pricePaise + addonsTotal) * item.quantity;
        }, 0);
      },

      getItemCount: () => {
        const { items } = get();
        return items.reduce((sum, item) => sum + item.quantity, 0);
      },
    }),
    {
      name: "cozy_cup_cart_storage_v1",
    }
  )
);
