"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import type { ItemFulfillmentMode } from "@prisma/client";
import { useToast } from "@/components/admin/ToastProvider";

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  brandName: string;
  categorySlug: string;
  variantLabel: string;
  sku: string;
  unitPriceBdt: number;
  imageUrl: string | null;
  itemFulfillmentMode: ItemFulfillmentMode;
  preBookEtaText: string | null;
  maxStockQty: number | null;
  quantity: number;
}

const STORAGE_KEY = "buynify:cart:v1";
const CART_EVENT = "buynify:cart-change";
const EMPTY_RAW = "[]";

function subscribeToCartStore(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CART_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CART_EVENT, callback);
  };
}

function getCartSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? EMPTY_RAW;
  } catch {
    return EMPTY_RAW;
  }
}

function getServerCartSnapshot(): string {
  return EMPTY_RAW;
}

function writeCartItems(nextItems: CartItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
    window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    // Ignore quota / private browsing errors
  }
}

function subscribeHydrated() {
  return () => {};
}

function parseCartItems(raw: string): CartItem[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is CartItem =>
        Boolean(x) &&
        typeof x.productId === "string" &&
        typeof x.variantId === "string" &&
        typeof x.quantity === "number" &&
        x.quantity > 0 &&
        typeof x.unitPriceBdt === "number"
    );
  } catch {
    return [];
  }
}

interface CartContextValue {
  items: CartItem[];
  inStockItems: CartItem[];
  preBookItems: CartItem[];
  itemCount: number;
  subtotal: number;
  hydrated: boolean;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const rawItems = useSyncExternalStore(
    subscribeToCartStore,
    getCartSnapshot,
    getServerCartSnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false
  );

  const items = useMemo(() => parseCartItems(rawItems), [rawItems]);
  const inStockItems = useMemo(
    () => items.filter((i) => i.itemFulfillmentMode === "IN_STOCK"),
    [items]
  );
  const preBookItems = useMemo(
    () => items.filter((i) => i.itemFulfillmentMode === "PRE_BOOK"),
    [items]
  );
  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );
  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPriceBdt * item.quantity, 0),
    [items]
  );

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">, qty = 1) => {
      const safeQty = Math.max(1, Math.floor(qty));
      const existingIndex = items.findIndex((x) => x.variantId === item.variantId);
      let next: CartItem[];

      if (existingIndex >= 0) {
        const existing = items[existingIndex];
        let nextQty = existing.quantity + safeQty;
        if (
          item.itemFulfillmentMode === "IN_STOCK" &&
          typeof item.maxStockQty === "number" &&
          item.maxStockQty > 0
        ) {
          nextQty = Math.min(nextQty, item.maxStockQty);
        }
        next = items.map((x, idx) =>
          idx === existingIndex ? { ...x, ...item, quantity: nextQty } : x
        );
      } else {
        let initialQty = safeQty;
        if (
          item.itemFulfillmentMode === "IN_STOCK" &&
          typeof item.maxStockQty === "number" &&
          item.maxStockQty > 0
        ) {
          initialQty = Math.min(initialQty, item.maxStockQty);
        }
        next = [...items, { ...item, quantity: initialQty }];
      }

      writeCartItems(next);
      showToast(
        item.itemFulfillmentMode === "PRE_BOOK"
          ? `Added ${item.name} (Pre-Book) to cart`
          : `Added ${item.name} to cart`,
        "success"
      );
    },
    [items, showToast]
  );

  const updateQuantity = useCallback(
    (variantId: string, quantity: number) => {
      const safeQty = Math.floor(quantity);
      if (safeQty <= 0) {
        writeCartItems(items.filter((x) => x.variantId !== variantId));
        return;
      }
      const next = items.map((x) => {
        if (x.variantId !== variantId) return x;
        let clamped = safeQty;
        if (
          x.itemFulfillmentMode === "IN_STOCK" &&
          typeof x.maxStockQty === "number" &&
          x.maxStockQty > 0
        ) {
          clamped = Math.min(clamped, x.maxStockQty);
        }
        return { ...x, quantity: clamped };
      });
      writeCartItems(next);
    },
    [items]
  );

  const removeItem = useCallback(
    (variantId: string) => {
      writeCartItems(items.filter((x) => x.variantId !== variantId));
    },
    [items]
  );

  const clearCart = useCallback(() => {
    writeCartItems([]);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      inStockItems,
      preBookItems,
      itemCount,
      subtotal,
      hydrated,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      inStockItems,
      preBookItems,
      itemCount,
      subtotal,
      hydrated,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
