"use client";
import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useCallback,
  useRef,
} from "react";
export type CartItem = {
  id: number;
  name: string;
  size: string;
  price: string;
  quantity: number;
  image: string;
};
type CartContextType = {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: number, size: string) => void;
  clearCart: () => void;
};
const CartContext = createContext<CartContextType | undefined>(undefined);
let saveTimeout: NodeJS.Timeout | null = null;
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const isProcessingRef = useRef<Set<string>>(new Set());
  const lastSaveRef = useRef<string>("");
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("s4s-cart");
      if (savedCart) {
        const parsedCart = JSON.parse(savedCart);
        setItems(parsedCart);
        lastSaveRef.current = savedCart;
      }
    } catch (error) {
      console.error("Error loading cart:", error);
    } finally {
      setIsHydrated(true);
    }
  }, []);
  const debouncedSave = useCallback((cartItems: CartItem[]) => {
    const cartString = JSON.stringify(cartItems);
    if (cartString === lastSaveRef.current) return;
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      try {
        localStorage.setItem("s4s-cart", cartString);
        lastSaveRef.current = cartString;
      } catch (error) {
        console.error("Error saving cart:", error);
      }
    }, 500);
  }, []);
  useEffect(() => {
    if (isHydrated) {
      debouncedSave(items);
    }
  }, [items, isHydrated, debouncedSave]);
  const addItem = useCallback((item: CartItem) => {
    const itemKey = `${item.id}-${item.size}`;
    if (isProcessingRef.current.has(itemKey)) return;
    isProcessingRef.current.add(itemKey);
    setItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.id === item.id && i.size === item.size
      );
      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + item.quantity,
        };
        return updated;
      }
      return [...prev, item];
    });
    setTimeout(() => {
      isProcessingRef.current.delete(itemKey);
    }, 1000);
  }, []);
  const removeItem = useCallback((id: number, size: string) => {
    setItems((prev) => prev.filter((i) => !(i.id === id && i.size === size)));
  }, []);
  const clearCart = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem("s4s-cart");
      lastSaveRef.current = "";
    } catch (error) {
      console.error("Error clearing cart:", error);
    }
  }, []);
  if (!isHydrated) {
    return null;
  }
  return (
    <CartContext.Provider value={{ items, addItem, removeItem, clearCart }}>
      {children}
    </CartContext.Provider>
  );
}
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}