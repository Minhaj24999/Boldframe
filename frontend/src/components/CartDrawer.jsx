import React from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, Truck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useCart } from '../context/CartContext';

export default function CartDrawer({ isOpen, onClose, onProceedToCheckout }) {
  const { lang, t } = useLanguage();
  const { cart, removeFromCart, updateQuantity, subtotal, totalItems } = useCart();

  if (!isOpen) return null;

  const handleCheckout = () => {
    onClose();
    onProceedToCheckout();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-brand-charcoal/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Slide-out drawer */}
      <div className="relative w-full max-w-md bg-white text-brand-charcoal h-full shadow-2xl flex flex-col z-10 animate-fade-in border-l border-brand-border">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-brand-navy text-white flex items-center justify-between border-b border-brand-navy-light">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-brand-terracotta" />
            <h2 className="font-display font-bold text-base sm:text-lg">
              {lang === 'en' ? 'Your Shopping Bag' : 'আপনার শপিং ব্যাগ'}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-brand-terracotta text-white font-bold text-xs">
              {totalItems}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close cart"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-16 h-16 rounded-full bg-brand-offwhite flex items-center justify-center text-gray-400">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-brand-navy text-base">
                {lang === 'en' ? 'Your bag is empty' : 'আপনার ব্যাগ বর্তমানে খালি'}
              </h3>
              <p className="text-xs text-brand-charcoal-muted max-w-xs">
                {lang === 'en' 
                  ? 'Explore our authentic 3XL–14XL plus-size collection and select your exact measurements.' 
                  : 'আমাদের প্রিমিয়াম ৩XL–১৪XL কালেকশন থেকে আপনার মাপের পোশাক বাছাই করুন।'}
              </p>
              <button
                onClick={onClose}
                className="mt-2 px-5 py-2.5 rounded-xl bg-brand-navy text-white font-semibold text-xs cursor-pointer hover:bg-brand-navy-light transition-colors"
              >
                {lang === 'en' ? 'Start Shopping' : 'কেনাকাটা শুরু করুন'}
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const displayTitle = lang === 'en'
                ? (item.titleEn || item.title)
                : (item.titleBn || item.titleEn || item.title);
              const displaySize = item.selectedSize || item.size;
              return (
              <div 
                key={item.id || `${item.productId}-${displaySize}`}
                className="flex gap-3 p-3 rounded-2xl bg-brand-offwhite border border-brand-border/80 hover:border-brand-navy/30 transition-all"
              >
                <img
                  src={item.image}
                  alt={item.titleEn || item.title}
                  className="w-20 h-24 object-cover object-top rounded-xl bg-white border border-brand-border/60 shrink-0"
                />

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="font-bold text-xs sm:text-sm text-brand-navy line-clamp-1">
                        {displayTitle}
                      </h4>
                      <button
                        onClick={() => removeFromCart(item.id, displaySize)}
                        className="text-gray-400 hover:text-red-600 p-1 cursor-pointer transition-colors"
                        title={lang === 'en' ? 'Remove item' : 'মুছে ফেলুন'}
                        aria-label={lang === 'en' ? 'Remove item' : 'মুছে ফেলুন'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-[11px]">
                      <span className="font-mono text-gray-500">SKU: {item.sku}</span>
                      <span>•</span>
                      <span className="font-bold text-brand-terracotta bg-white px-1.5 py-0.5 rounded border border-brand-border">
                        {displaySize}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-brand-border/60">
                    {/* Quantity controls */}
                    <div className="flex items-center border border-brand-border rounded-lg bg-white">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="w-6 h-6 flex items-center justify-center text-xs font-bold text-brand-navy hover:bg-gray-100 rounded-l-lg cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-7 text-center font-bold text-xs text-brand-navy">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="w-6 h-6 flex items-center justify-center text-xs font-bold text-brand-navy hover:bg-gray-100 rounded-r-lg cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    {/* Line total */}
                    <span className="font-extrabold text-sm text-brand-navy">
                      ৳ {((Number(item.price) || 0) * (Number(item.quantity) || 0)).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {/* Footer Summary & Checkout Button */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 bg-brand-offwhite border-t border-brand-border space-y-3">
            {/* Delivery fee info */}
            <div className="flex items-center gap-2 text-[11px] text-brand-charcoal-muted bg-white p-2.5 rounded-xl border border-brand-border/70">
              <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {lang === 'en' 
                  ? 'Delivery: Inside Dhaka ৳80 • Sub-Dhaka ৳100 • Outside ৳130' 
                  : 'ডেলিভারি: ঢাকার ভেতর ৮০৳ • সাব-ঢাকা ১০০৳ • বাইরে ১৩০৳'}
              </span>
            </div>

            {/* Subtotal */}
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-brand-charcoal">
                {lang === 'en' ? 'Subtotal:' : 'উপমোট:'}
              </span>
              <span className="font-extrabold text-lg text-brand-navy">
                ৳ {subtotal.toLocaleString()}
              </span>
            </div>

            {/* Checkout Button */}
            <button
              onClick={handleCheckout}
              className="w-full py-3.5 px-4 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-hover text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-brand-terracotta/25 transition-all cursor-pointer active:scale-95"
            >
              <span>{lang === 'en' ? 'Proceed to 1-Page Checkout' : '১-পেজ চেকআউট করুন'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
