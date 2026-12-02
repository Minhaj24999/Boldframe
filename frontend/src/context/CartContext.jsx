import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext();

function normalizeCartItem(item) {
  if (!item || typeof item !== 'object') return null;
  const resolvedSize = item.selectedSize || item.size || '';
  const resolvedProductId = item.productId || item.id || '';
  const resolvedTitleEn = item.titleEn || item.title || 'Plus-Size Apparel';
  const resolvedTitleBn = item.titleBn || resolvedTitleEn;
  const qty = Number(item.quantity);
  const price = Number(item.price);
  if (!resolvedProductId || !Number.isFinite(qty) || qty <= 0) return null;

  return {
    ...item,
    id: item.id || `${resolvedProductId}-${resolvedSize}`,
    productId: resolvedProductId,
    title: item.title || resolvedTitleEn,
    titleEn: resolvedTitleEn,
    titleBn: resolvedTitleBn,
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    size: resolvedSize,
    selectedSize: resolvedSize,
    quantity: Math.floor(qty)
  };
}

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('boldframe_cart');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeCartItem).filter(Boolean) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('boldframe_cart', JSON.stringify(cart));
    } catch (e) {
      console.error('Failed to save cart to localStorage', e);
    }
  }, [cart]);

  const addToCart = (product, size, quantity = 1) => {
    if (!product || !size) return;
    const cartItemId = `${product.id}-${size}`;
    const addQty = Number.isFinite(Number(quantity)) && Number(quantity) > 0 ? Math.floor(Number(quantity)) : 1;
    const resolvedTitleEn = product.titleEn || product.title || 'Plus-Size Apparel';
    const resolvedTitleBn = product.titleBn || resolvedTitleEn;

    setCart(prev => {
      const existing = prev.find(item => item.id === cartItemId);
      if (existing) {
        return prev.map(item => 
          item.id === cartItemId 
            ? { ...item, quantity: item.quantity + addQty }
            : item
        );
      }
      return [...prev, {
        id: cartItemId,
        productId: product.id,
        sku: product.sku,
        title: product.title || resolvedTitleEn,
        titleEn: resolvedTitleEn,
        titleBn: resolvedTitleBn,
        image: product.image,
        price: Number(product.price) || 0,
        size,
        selectedSize: size,
        quantity: addQty
      }];
    });

    setIsCartOpen(true);
  };

  const matchesItem = (item, idOrCartId, size) => {
    if (item.id === idOrCartId) return true;
    if (size !== undefined && item.productId === idOrCartId && (item.selectedSize || item.size) === size) {
      return true;
    }
    return false;
  };

  const removeFromCart = (cartItemIdOrProductId, size) => {
    setCart(prev => prev.filter(item => !matchesItem(item, cartItemIdOrProductId, size)));
  };

  const updateQuantity = (cartItemIdOrProductId, sizeOrQuantity, maybeQuantity) => {
    const isThreeArg = maybeQuantity !== undefined;
    const size = isThreeArg ? sizeOrQuantity : undefined;
    const rawQty = isThreeArg ? maybeQuantity : sizeOrQuantity;
    const nextQty = Number(rawQty);

    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      removeFromCart(cartItemIdOrProductId, size);
      return;
    }

    const cleanQty = Math.floor(nextQty);
    setCart(prev => prev.map(item =>
      matchesItem(item, cartItemIdOrProductId, size) ? { ...item, quantity: cleanQty } : item
    ));
  };

  const clearCart = () => {
    setCart([]);
  };

  const subtotal = cart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.quantity) || 0)), 0);
  const cartCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  return (
    <CartContext.Provider value={{
      cart,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      isCartOpen,
      setIsCartOpen,
      subtotal,
      cartCount,
      totalItems: cartCount
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
