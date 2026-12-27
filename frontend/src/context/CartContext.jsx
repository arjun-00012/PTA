import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { FREE_SHIPPING_THRESHOLD, FLAT_SHIPPING_FEE, getDefaultVariant } from '../lib/api';

const CART_STORAGE_KEY = 'pta_pickles_cart_v1';
const CartContext = createContext(null);

function makeItemKey(productId, variantId) {
  return `${productId}:${variantId ?? 'base'}`;
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = sessionStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    localStorage.removeItem(CART_STORAGE_KEY);
  }, [items]);

  const addItem = (product, variant = null, quantity = 1) => {
    const selectedVariant = variant || getDefaultVariant(product);

    const unitPrice = Number(selectedVariant?.price ?? product.price);
    const weight = selectedVariant?.label ?? product.weight ?? '250g';
    const key = makeItemKey(product.id, selectedVariant?.id);

    setItems((prev) => {
      const existing = prev.find((it) => it.key === key);
      if (existing) {
        return prev.map((it) =>
          it.key === key ? { ...it, quantity: Math.min(50, it.quantity + quantity) } : it
        );
      }
      return [
        ...prev,
        {
          key,
          product_id: product.id,
          variant_id: selectedVariant?.id ?? null,
          slug: product.slug,
          name: product.name,
          weight,
          unit_price: unitPrice,
          freeShipping: Boolean(product.free_shipping),
          image_url: product.image_url,
          quantity,
        },
      ];
    });
    setIsOpen(true);
  };

  const updateQuantity = (key, quantity) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((it) => it.key !== key));
      return;
    }
    setItems((prev) =>
      prev.map((it) => (it.key === key ? { ...it, quantity: Math.min(50, quantity) } : it))
    );
  };

  const removeItem = (key) => {
    setItems((prev) => prev.filter((it) => it.key !== key));
  };

  const clearCart = () => setItems([]);

  const summary = useMemo(() => {
    const itemCount = items.reduce((sum, it) => sum + it.quantity, 0);
    const subtotal = items.reduce((sum, it) => sum + it.unit_price * it.quantity, 0);
    const allFreeShipping = items.length > 0 && items.every((it) => Boolean(it.freeShipping));
    const shippingFee =
      subtotal === 0 || allFreeShipping
        ? 0
        : FREE_SHIPPING_THRESHOLD > 0 && subtotal >= FREE_SHIPPING_THRESHOLD
          ? 0
          : FLAT_SHIPPING_FEE;
    const total = subtotal + shippingFee;
    const remainingForFreeShipping =
      FREE_SHIPPING_THRESHOLD > 0 ? Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal) : 0;
    return { itemCount, subtotal, shippingFee, total, remainingForFreeShipping };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        ...summary,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
