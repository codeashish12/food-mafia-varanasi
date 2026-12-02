"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CartItem, CustomizationOption, MenuItem } from "@/types/restaurant";

interface TableSession {
  tableNumber: string;
  tableToken: string;
  label?: string;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalInr: number;
  isDrawerOpen: boolean;
  tableSession: TableSession | null;
  setTableSession: (session: TableSession | null) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  addToCart: (
    item: MenuItem,
    quantity?: number,
    selectedOptions?: CustomizationOption[],
    specialInstructions?: string
  ) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "food_mafia_cart_v1";
const TABLE_STORAGE_KEY = "food_mafia_table_v1";

const CartContext = createContext<CartContextValue | null>(null);

function makeCartKey(
  menuItemId: string,
  options: CustomizationOption[],
  instructions?: string
): string {
  const optIds = options
    .map((o) => o.id)
    .sort()
    .join(",");
  const note = (instructions ?? "").trim().toLowerCase();
  return `${menuItemId}::${optIds}::${note}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [tableSession, setTableSessionState] = useState<TableSession | null>(
    null
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      const savedTable = sessionStorage.getItem(TABLE_STORAGE_KEY);
      if (savedTable) {
        setTableSessionState(JSON.parse(savedTable));
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore
    }
  }, [items, hydrated]);

  const setTableSession = useCallback((session: TableSession | null) => {
    setTableSessionState(session);
    try {
      if (session) {
        sessionStorage.setItem(TABLE_STORAGE_KEY, JSON.stringify(session));
      } else {
        sessionStorage.removeItem(TABLE_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  const addToCart = useCallback(
    (
      item: MenuItem,
      quantity = 1,
      selectedOptions: CustomizationOption[] = [],
      specialInstructions = ""
    ) => {
      const cartKey = makeCartKey(item.id, selectedOptions, specialInstructions);
      setItems((prev) => {
        const existingIndex = prev.findIndex((c) => c.cartKey === cartKey);
        if (existingIndex >= 0) {
          const next = [...prev];
          next[existingIndex] = {
            ...next[existingIndex],
            quantity: next[existingIndex].quantity + quantity,
          };
          return next;
        }
        return [
          ...prev,
          {
            cartKey,
            menuItemId: item.id,
            name: item.name,
            priceInr: item.priceInr,
            quantity,
            imageUrl: item.imageUrl,
            isVeg: item.isVeg,
            isDemo: item.isDemo,
            isVerified: item.isVerified,
            selectedOptions,
            specialInstructions: specialInstructions.trim() || undefined,
          },
        ];
      });
    },
    []
  );

  const updateQuantity = useCallback((cartKey: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) return prev.filter((item) => item.cartKey !== cartKey);
      return prev.map((item) =>
        item.cartKey === cartKey ? { ...item, quantity } : item
      );
    });
  }, []);

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotalInr = useMemo(
    () =>
      items.reduce((sum, item) => {
        const optDelta = item.selectedOptions.reduce(
          (acc, opt) => acc + opt.priceDeltaInr,
          0
        );
        return sum + (item.priceInr + optDelta) * item.quantity;
      }, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      itemCount,
      subtotalInr,
      isDrawerOpen,
      tableSession,
      setTableSession,
      openDrawer: () => setIsDrawerOpen(true),
      closeDrawer: () => setIsDrawerOpen(false),
      toggleDrawer: () => setIsDrawerOpen((v) => !v),
      addToCart,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      itemCount,
      subtotalInr,
      isDrawerOpen,
      tableSession,
      setTableSession,
      addToCart,
      updateQuantity,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
