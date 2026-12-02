import React from 'react';
import { Eye, Zap } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { fallbackTaxonomy } from '../services/api';
import { getProductSizeRangeLabel } from '../utils/sizeRanges';

function normalizeCategoryAlias(val) {
  const lower = String(val ?? '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

export default function ProductCard({
  product,
  taxonomy = fallbackTaxonomy,
  onQuickOrder,
  onViewDetails
}) {
  const { lang } = useLanguage();

  const isOutOfStock = !product.inStock;
  const discountPercent =
    product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  const activeTaxonomy = taxonomy?.categories?.length ? taxonomy : fallbackTaxonomy;
  const catMatch = (activeTaxonomy.categories || []).find(
    (c) => normalizeCategoryAlias(c.value) === normalizeCategoryAlias(product.category)
  );
  const categoryLabel = catMatch
    ? (lang === 'en' ? catMatch.labelEn : (catMatch.labelBn || catMatch.labelEn))
    : (product.category || '');

  const subMatch = (activeTaxonomy.subCategories || []).find(
    (s) => String(s.value).toLowerCase() === String(product.subCategory || '').toLowerCase()
  );
  const subCategoryLabel = subMatch
    ? (lang === 'en' ? subMatch.labelEn : (subMatch.labelBn || subMatch.labelEn))
    : (product.subCategory || '');

  const rawGsm = product.fabric?.gsm;
  const gsmText = rawGsm
    ? (/gsm/i.test(String(rawGsm)) ? String(rawGsm) : `${rawGsm} GSM`)
    : '100% Cotton';

  const sizeRangeLabel = getProductSizeRangeLabel(product);

  return (
    <div className="group bg-white rounded-2xl overflow-hidden border border-brand-border hover:border-brand-navy/30 transition-all duration-300 hover:shadow-xl flex flex-col h-full relative">
      {/* Top Image Container */}
      <div
        className="relative aspect-[4/5] w-full bg-brand-offwhite-muted overflow-hidden cursor-pointer"
        onClick={() => onViewDetails(product)}
      >
        <img
          src={product.image}
          alt={product.titleEn}
          className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
          <span className="px-2 py-0.5 rounded-md bg-brand-navy/90 backdrop-blur-sm text-white font-mono text-[10px] font-bold tracking-wider shadow-subtle">
            SKU: {product.sku}
          </span>

          {discountPercent > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-brand-terracotta text-white text-[10px] font-bold tracking-wide shadow-subtle">
              {discountPercent}% {lang === 'en' ? 'OFF' : 'ছাড়'}
            </span>
          )}
        </div>

        {/* Out of Stock Overlay */}
        {isOutOfStock && (
          <div className="absolute inset-0 bg-brand-charcoal/70 backdrop-blur-sm flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-red-600 text-white font-bold text-xs tracking-wider uppercase">
              {lang === 'en' ? 'Out of Stock' : 'স্টক শেষ'}
            </span>
          </div>
        )}

        {/* Quick View Hover Button */}
        <div className="absolute inset-x-3 bottom-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 hidden sm:flex gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(product);
            }}
            className="flex-1 py-2 rounded-xl bg-white/95 hover:bg-white text-brand-navy font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-brand-terracotta" />
            <span>{lang === 'en' ? 'View Details' : 'বিস্তারিত দেখুন'}</span>
          </button>
        </div>
      </div>

      {/* Product Content */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Category & Fabric hint */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-brand-charcoal-light mb-1.5">
            <span className="font-semibold text-brand-terracotta uppercase tracking-wider truncate">
              {categoryLabel}
              {subCategoryLabel ? ` • ${subCategoryLabel}` : ''}
            </span>
            <span className="shrink-0">{gsmText}</span>
          </div>

          {/* Title */}
          <h3
            onClick={() => onViewDetails(product)}
            className="font-bold text-sm md:text-base text-brand-navy hover:text-brand-terracotta transition-colors line-clamp-1 cursor-pointer"
            title={lang === 'en' ? product.titleEn : product.titleBn}
          >
            {lang === 'en' ? product.titleEn : product.titleBn}
          </h3>

          {/* Available Sizes preview */}
          <div className="mt-2 flex flex-wrap gap-1 items-center">
            {sizeRangeLabel && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-navy/10 text-brand-navy border border-brand-navy/20">
                {sizeRangeLabel}
              </span>
            )}
            {product.sizes &&
              product.sizes.slice(0, 4).map((s, idx) => {
                const sizeCode = typeof s === 'object' && s !== null ? s.size : s;
                return (
                  <span
                    key={`${sizeCode}-${idx}`}
                    className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-brand-offwhite-muted text-brand-charcoal border border-brand-border"
                  >
                    {sizeCode}
                  </span>
                );
              })}
            {product.sizes && product.sizes.length > 4 && (
              <span className="text-[10px] text-brand-charcoal-light font-bold">
                +{product.sizes.length - 4} {lang === 'en' ? 'more' : 'আরো'}
              </span>
            )}
          </div>
        </div>

        {/* Price & CTA */}
        <div className="mt-4 pt-3 border-t border-brand-border">
          <div className="flex items-baseline justify-between mb-3">
            <div className="flex items-baseline gap-2">
              <span className="text-base md:text-lg font-extrabold text-brand-navy">
                ৳ {product.price.toLocaleString()}
              </span>
              {product.originalPrice > product.price && (
                <span className="text-xs text-gray-400 line-through">
                  ৳ {product.originalPrice.toLocaleString()}
                </span>
              )}
            </div>
            <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              {lang === 'en' ? 'COD Available' : 'ক্যাশ অন ডেলিভারি'}
            </span>
          </div>

          {/* Buttons: Quick Order & Details */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onViewDetails(product)}
              className="py-2.5 px-3 rounded-xl border border-brand-navy text-brand-navy hover:bg-brand-navy hover:text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>{lang === 'en' ? 'Details' : 'বিস্তারিত'}</span>
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onQuickOrder(product)}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm ${
                isOutOfStock
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-brand-terracotta hover:bg-brand-terracotta-dark text-white shadow-brand-terracotta/20'
              }`}
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{lang === 'en' ? 'Order Now' : 'অর্ডার করুন'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
