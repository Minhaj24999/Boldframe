import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Ruler,
  ShoppingBag,
  Zap,
  Truck,
  ShieldCheck,
  AlertCircle,
  Scissors
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useCart } from '../context/CartContext';
import { fallbackTaxonomy } from '../services/api';
import {
  getProductSizeRangeLabel,
  getChestMeasurement,
  getWaistMeasurement,
  inferSizeType
} from '../utils/sizeRanges';

function normalizeCategoryAlias(val) {
  const lower = String(val ?? '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

export default function ProductModal({
  product,
  taxonomy = fallbackTaxonomy,
  isOpen,
  onClose,
  onQuickOrder,
  onOpenSizeGuide
}) {
  const { lang } = useLanguage();
  const { addToCart } = useCart();

  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedToast, setAddedToast] = useState(false);

  useEffect(() => {
    if (!isOpen || !product) return;
    const sizesArr = Array.isArray(product.sizes) ? product.sizes : [];
    const avail = sizesArr.find((s) =>
      typeof s === 'object' && s !== null ? s.inStock !== false : Boolean(s)
    );
    const first = sizesArr[0];
    const firstCode = avail
      ? (typeof avail === 'object' ? avail.size : avail)
      : (typeof first === 'object' && first !== null ? first.size : first);
    setSelectedSize(firstCode || product.startSize || '');
    setQuantity(1);
    setAddedToast(false);
  }, [product?.id, product, isOpen]);

  const { categoryLabel, subCategoryLabel, seasonLabel } = useMemo(() => {
    if (!product) return { categoryLabel: '', subCategoryLabel: '', seasonLabel: '' };
    const activeTax = taxonomy?.categories?.length ? taxonomy : fallbackTaxonomy;
    const catMatch = (activeTax.categories || []).find(
      (c) => normalizeCategoryAlias(c.value) === normalizeCategoryAlias(product.category)
    );
    const subMatch = (activeTax.subCategories || []).find(
      (s) => String(s.value).toLowerCase() === String(product.subCategory || '').toLowerCase()
    );
    const seasonMatch = (activeTax.seasons || []).find(
      (s) => String(s.value).toLowerCase() === String(product.season || '').toLowerCase()
    );
    const pickLabel = (m, raw) =>
      m ? (lang === 'en' ? m.labelEn : (m.labelBn || m.labelEn)) : (raw || '');
    return {
      categoryLabel: pickLabel(catMatch, product.category),
      subCategoryLabel: pickLabel(subMatch, product.subCategory),
      seasonLabel: pickLabel(seasonMatch, product.season)
    };
  }, [product, taxonomy, lang]);

  // All hooks strictly above this early return
  if (!isOpen || !product) return null;

  const sizeRangeLabel = getProductSizeRangeLabel(product);
  const isNumericScale = (product.sizeType || inferSizeType(product)) === 'numeric';

  const selectedSizeObj = product.sizes?.find(
    (s) => (typeof s === 'object' && s !== null ? s.size : s) === selectedSize
  );
  const isOutOfStock =
    !selectedSize ||
    (selectedSizeObj && typeof selectedSizeObj === 'object' && selectedSizeObj.inStock === false);

  const rawGsm = product.fabric?.gsm;
  const gsmText = rawGsm
    ? (/gsm/i.test(String(rawGsm)) ? String(rawGsm) : `${rawGsm} GSM`)
    : '220 GSM';

  const fitNoteText =
    lang === 'en'
      ? (product.modelNote ||
          (isNumericScale
            ? `Tailored Relaxed Cut: Waist sizes ${sizeRangeLabel || '44–66'} with comfortable stretch & zero-shrinkage drape.`
            : `Tailored Relaxed Cut: Sizes ${sizeRangeLabel || '3XL–14XL'} with comfortable zero-shrinkage drape.`))
      : (product.modelNoteBn ||
          (isNumericScale
            ? `টেইলরড রিল্যাক্সড কাট: কোমর সাইজ ${sizeRangeLabel || '44–66'} পর্যন্ত পারফেক্ট ড্রপ ও কমফোর্ট ফিট।`
            : `টেইলরড রিল্যাক্সড কাট: সাইজ ${sizeRangeLabel || '3XL–14XL'} পর্যন্ত পারফেক্ট ড্রপ ও কমফোর্ট ফিট।`));

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, selectedSize, quantity);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2200);
  };

  const handleOrderNow = () => {
    if (isOutOfStock) return;
    onClose();
    onQuickOrder(product, selectedSize, quantity);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-brand-charcoal/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative bg-white w-full max-w-4xl rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col md:flex-row max-h-[92vh] border border-brand-border animate-fade-in">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-brand-navy shadow-md flex items-center justify-center transition-all cursor-pointer border border-brand-border"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Column: Image & Model Visual Notes */}
        <div className="md:w-1/2 bg-brand-offwhite-muted flex flex-col justify-between p-4 sm:p-6 border-b md:border-b-0 md:border-r border-brand-border">
          <div className="relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-white shadow-inner border border-brand-border/60">
            <img
              src={product.image}
              alt={product.titleEn}
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute top-3 left-3 bg-brand-navy/90 text-white font-mono text-xs px-2.5 py-1 rounded-md font-bold shadow-subtle">
              SKU: {product.sku}
            </div>
          </div>

          {/* Garment Sizing & Fit Note */}
          <div className="mt-4 bg-brand-navy text-brand-offwhite p-3.5 rounded-xl text-xs space-y-1">
            <div className="flex items-center justify-between text-amber-300 font-semibold text-[11px] uppercase tracking-wide">
              <span>{lang === 'en' ? 'Size & Fit Reference' : 'সাইজ ও ফিটিং রেফারেন্স'}</span>
              <span className="bg-brand-terracotta text-white px-1.5 py-0.5 rounded text-[10px]">
                VERIFIED FIT
              </span>
            </div>
            <p className="font-medium text-white">{fitNoteText}</p>
          </div>
        </div>

        {/* Right Column: Specs, Sizing, Pricing & Actions */}
        <div className="md:w-1/2 p-5 sm:p-6 lg:p-7 overflow-y-auto space-y-5">
          {/* Header */}
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand-terracotta uppercase tracking-wider mb-1">
              <span>{categoryLabel}</span>
              {subCategoryLabel && (
                <>
                  <span>•</span>
                  <span className="text-brand-navy">{subCategoryLabel}</span>
                </>
              )}
              {seasonLabel && (
                <>
                  <span>•</span>
                  <span className="text-brand-charcoal-light capitalize">{seasonLabel}</span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold font-display text-brand-navy">
              {lang === 'en' ? product.titleEn : product.titleBn}
            </h1>
            <p className="text-xs text-brand-charcoal-light mt-1 leading-relaxed">
              {lang === 'en' ? product.descriptionEn : product.descriptionBn}
            </p>
          </div>

          {/* Pricing */}
          <div className="flex items-baseline gap-3 p-3 rounded-xl bg-brand-offwhite border border-brand-border">
            <span className="text-2xl font-extrabold text-brand-navy">
              ৳ {product.price.toLocaleString()}
            </span>
            {product.originalPrice > product.price && (
              <span className="text-sm text-gray-400 line-through">
                ৳ {product.originalPrice.toLocaleString()}
              </span>
            )}
            {product.originalPrice > product.price && (
              <span className="text-xs font-bold text-brand-terracotta bg-brand-terracotta/10 px-2 py-0.5 rounded-md">
                {Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}%{' '}
                {lang === 'en' ? 'OFF' : 'ছাড়'}
              </span>
            )}
          </div>

          {/* Sizing Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-brand-navy uppercase tracking-wider">
                {lang === 'en'
                  ? sizeRangeLabel
                    ? `Select Size (${sizeRangeLabel}):`
                    : 'Select Size:'
                  : sizeRangeLabel
                    ? `সাইজ নির্বাচন করুন (${sizeRangeLabel}):`
                    : 'সাইজ নির্বাচন করুন:'}
              </label>
              <button
                type="button"
                onClick={() => onOpenSizeGuide?.(product?.subCategory)}
                className="flex items-center gap-1 text-xs text-brand-terracotta hover:underline font-semibold cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'View Measurement Chart' : 'সাইজ চার্ট দেখুন'}</span>
              </button>
            </div>

            {/* Size Pills Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {product.sizes?.map((item) => {
                const sizeCode = typeof item === 'object' && item !== null ? item.size : item;
                const inStock =
                  typeof item === 'object' && item !== null ? item.inStock !== false : true;
                const isSelected = selectedSize === sizeCode;
                const chestVal = isNumericScale
                  ? null
                  : (typeof item === 'object' && item?.chest) || getChestMeasurement(sizeCode);
                const waistVal = isNumericScale
                  ? (typeof item === 'object' && item?.waist) || getWaistMeasurement(sizeCode)
                  : typeof item === 'object'
                    ? item?.waist
                    : null;

                return (
                  <button
                    key={sizeCode}
                    type="button"
                    disabled={!inStock}
                    onClick={() => setSelectedSize(sizeCode)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer relative ${
                      !inStock
                        ? 'bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed'
                        : isSelected
                          ? 'bg-brand-navy text-white border-brand-navy shadow-sm ring-2 ring-brand-terracotta/40'
                          : 'bg-white hover:bg-brand-offwhite text-brand-charcoal border-brand-border hover:border-brand-navy/40'
                    }`}
                  >
                    <div>{sizeCode}</div>
                    {chestVal && (
                      <div
                        className={`text-[10px] font-normal ${isSelected ? 'text-gray-200' : 'text-gray-500'}`}
                      >
                        {chestVal}
                      </div>
                    )}
                    {waistVal && (
                      <div
                        className={`text-[10px] font-normal ${isSelected ? 'text-gray-200' : 'text-gray-500'}`}
                      >
                        {waistVal}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Out of Stock Warning */}
            {isOutOfStock && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="w-4 h-4" />
                <span>
                  {lang === 'en'
                    ? 'This size is currently out of stock.'
                    : 'এই সাইজটি বর্তমানে শেষ হয়ে গেছে।'}
                </span>
              </div>
            )}
          </div>

          {/* Fabric Specifications */}
          <div className="p-3.5 rounded-xl bg-brand-offwhite-muted border border-brand-border space-y-2 text-xs">
            <h4 className="font-bold text-brand-navy flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>
                {lang === 'en' ? 'Fabric Transparency & Quality Guarantee' : 'ফ্যাব্রিক কোয়ালিটি নিশ্চয়তা'}
              </span>
            </h4>
            <div className="grid grid-cols-2 gap-2 text-brand-charcoal text-[11px]">
              <div>
                <span className="text-gray-500 block">{lang === 'en' ? 'Material:' : 'উপাদান:'}</span>
                <span className="font-semibold">
                  {product.fabric?.material || '100% Combed Cotton'}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">
                  {lang === 'en' ? 'Weight (GSM):' : 'জিএসএম (GSM):'}
                </span>
                <span className="font-semibold">{gsmText}</span>
              </div>
              <div>
                <span className="text-gray-500 block">
                  {lang === 'en' ? 'Shrinkage:' : 'শ্রিংকেজ:'}
                </span>
                <span className="font-semibold text-emerald-700">
                  {product.fabric?.shrinkage || 'Zero Shrinkage Pre-Washed'}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">
                  {lang === 'en' ? 'Stitching:' : 'সেলাই:'}
                </span>
                <span className="font-semibold">Reinforced Heavy Duty</span>
              </div>
            </div>
          </div>

          {/* Nationwide Delivery Fees Box */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-brand-navy">
              <Truck className="w-4 h-4 text-brand-terracotta" />
              <span>
                {lang === 'en' ? 'Delivery Fees (64 Districts)' : 'সারাদেশে ডেলিভারি চার্জ'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="p-2 rounded-lg bg-white border border-gray-200">
                <span className="block text-gray-500">
                  {lang === 'en' ? 'Inside Dhaka' : 'ঢাকার ভেতরে'}
                </span>
                <span className="font-bold text-brand-navy">৳ ৮০</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-gray-200">
                <span className="block text-gray-500">
                  {lang === 'en' ? 'Sub-Dhaka' : 'সাব-ঢাকা'}
                </span>
                <span className="font-bold text-brand-navy">৳ ১০০</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-gray-200">
                <span className="block text-gray-500">
                  {lang === 'en' ? 'Outside Dhaka' : 'ঢাকার বাইরে'}
                </span>
                <span className="font-bold text-brand-navy">৳ ১৩০</span>
              </div>
            </div>
            <p className="text-[10px] text-gray-500 italic text-center">
              {lang === 'en'
                ? 'Cash on Delivery available everywhere • 7-day size exchange'
                : 'ক্যাশ অন ডেলিভারি প্রযোজ্য • ৭ দিনের সাইজ এক্সচেঞ্জ সুবিধা'}
            </p>
          </div>

          {/* Quantity Selector & Action CTAs */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-brand-charcoal">
                {lang === 'en' ? 'Quantity:' : 'পরিমাণ:'}
              </span>
              <div className="flex items-center border border-brand-border rounded-xl bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-8 h-8 flex items-center justify-center font-bold text-brand-navy hover:bg-gray-100 rounded-l-xl cursor-pointer"
                >
                  -
                </button>
                <span className="w-10 text-center font-bold text-xs text-brand-navy">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-8 h-8 flex items-center justify-center font-bold text-brand-navy hover:bg-gray-100 rounded-r-xl cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Main Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  isOutOfStock
                    ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                    : 'bg-white hover:bg-brand-offwhite text-brand-navy border-brand-navy shadow-subtle'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {addedToast
                    ? lang === 'en'
                      ? 'Added to Bag!'
                      : 'ব্যাগে যোগ হয়েছে!'
                    : lang === 'en'
                      ? 'Add to Bag'
                      : 'ব্যাগে যোগ করুন'}
                </span>
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleOrderNow}
                className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95 ${
                  isOutOfStock
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-brand-terracotta hover:bg-brand-terracotta-dark shadow-brand-terracotta/25'
                }`}
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>
                  {lang === 'en'
                    ? 'Order Now (Cash on Delivery)'
                    : 'সরাসরি অর্ডার করুন (ক্যাশ অন ডেলিভারি)'}
                </span>
              </button>
            </div>

            {/* Custom Fit WhatsApp Support */}
            <div className="text-center pt-2">
              <a
                href={`https://wa.me/8801936743699?text=${encodeURIComponent(
                  `Hello BoldFrame, I need size assistance or custom alteration for ${product.titleEn} (SKU: ${product.sku}).`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-brand-forest hover:underline font-semibold cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>
                  {lang === 'en'
                    ? 'Need 60"-70" length alteration? Chat on WhatsApp'
                    : '৬০"-৭০" স্পেশাল লেন্থ কাস্টমাইজেশন দরকার? হোয়াটসঅ্যাপে বলুন'}
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
