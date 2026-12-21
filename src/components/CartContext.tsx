import React, { createContext, useContext, useState } from 'react';
import { calculateOrderSubtotal } from '../lib/domain';

export interface CartItem {
  bookId: number;
  slug: string;
  title: string;
  authorName: string;
  imprint: string;
  priceIdr: number;
  coverUrl: string | null;
  quantity: number;
  maxStock: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  updateQuantity: (bookId: number, quantity: number) => void;
  removeItem: (bookId: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalIdr: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const addItem = (item: Omit<CartItem, 'quantity'>, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((p) => p.bookId === item.bookId);
      if (existing) {
        return prev.map((p) =>
          p.bookId === item.bookId
            ? {
                ...p,
                quantity: Math.min(p.maxStock, p.quantity + qty),
              }
            : p,
        );
      }
      return [...prev, { ...item, quantity: Math.min(item.maxStock, qty) }];
    });
    setIsOpen(true);
  };

  const updateQuantity = (bookId: number, quantity: number) => {
    if (quantity <= 0) {
      removeItem(bookId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.bookId === bookId
          ? { ...item, quantity: Math.min(item.maxStock, quantity) }
          : item,
      ),
    );
  };

  const removeItem = (bookId: number) => {
    setItems((prev) => prev.filter((item) => item.bookId !== bookId));
  };

  const clearCart = () => setItems([]);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalIdr = calculateOrderSubtotal(
    items.map((i) => ({ unitPriceIdr: i.priceIdr, quantity: i.quantity })),
  );

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        setIsOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalCount,
        subtotalIdr,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
