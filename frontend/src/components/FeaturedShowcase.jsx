import React, { useState } from 'react';
import { Sparkles, SlidersHorizontal, ArrowRight, Menu, X } from 'lucide-react';
import ProductCard from './ProductCard';
import { useLanguage } from '../context/LanguageContext';
import { fallbackTaxonomy } from '../services/api';

const EMPTY_FILTER = {
  category: 'all',
  subCategory: null,
  season: null,
  isNew: false,
  isOffer: false
};

function normalizeCategoryAlias(val) {
  const lower = String(val ?? '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

export default function FeaturedShowcase({
  products = [],
  taxonomy,
  onQuickOrder,
  onViewDetails,
  onOpenDrawer,
  activeFilter,
  onFilterChange,
  onResetFilters,
  selectedChestSize
}) {
  const { lang } = useLanguage();
  const [localFilter, setLocalFilter] = useState(EMPTY_FILTER);

  const activeTaxonomy = taxonomy?.categories?.length ? taxonomy : fallbackTaxonomy;
  const categories = Array.isArray(activeTaxonomy.categories) ? activeTaxonomy.categories : [];
  const subCategories = Array.isArray(activeTaxonomy.subCategories) ? activeTaxonomy.subCategories : [];
  const seasons = Array.isArray(activeTaxonomy.seasons) ? activeTaxonomy.seasons : [];

  const currentFilter = onFilterChange
    ? { ...EMPTY_FILTER, ...(activeFilter || {}) }
    : localFilter;

  const applyFilter = (next) => {
    const merged = { ...EMPTY_FILTER, ...(next || {}) };
    if (onFilterChange) {
      onFilterChange(merged);
    } else {
      setLocalFilter(merged);
    }
  };

  const handleReset = () => {
    if (onResetFilters) {
      onResetFilters();
    } else {
      setLocalFilter(EMPTY_FILTER);
    }
  };

  const getLabel = (item) =>
    (lang === 'en' ? item?.labelEn : (item?.labelBn || item?.labelEn)) || item?.value || '';

  const currentNormCat = normalizeCategoryAlias(currentFilter.category || 'all');
  const visibleSubCategories = subCategories.filter((sub) => {
    if (!currentNormCat || currentNormCat === 'all') return true;
    if (!sub.category) return true;
    if (normalizeCategoryAlias(sub.category) === currentNormCat) return true;
    if (
      currentFilter.subCategory &&
      String(sub.value).toLowerCase() === String(currentFilter.subCategory).toLowerCase()
    ) {
      return true;
    }
    return false;
  });

  // Client-side safety filter aligned with backend query semantics
  const filteredProducts = (products || []).filter((product) => {
    if (currentNormCat && currentNormCat !== 'all') {
      if (normalizeCategoryAlias(product.category) !== currentNormCat) return false;
    }

    if (currentFilter.subCategory) {
      if (
        String(product.subCategory || '').trim().toLowerCase() !==
        String(currentFilter.subCategory).trim().toLowerCase()
      ) {
        return false;
      }
    }

    if (currentFilter.season) {
      if (
        String(product.season || '').trim().toLowerCase() !==
        String(currentFilter.season).trim().toLowerCase()
      ) {
        return false;
      }
    }

    if (currentFilter.isNew && !product.isNew) return false;
    if (currentFilter.isOffer && !product.isOffer) return false;

    if (selectedChestSize) {
      const hasSize =
        Array.isArray(product.sizes) &&
        product.sizes.some((s) => {
          const code = typeof s === 'object' && s !== null ? s.size : s;
          const inStock = typeof s === 'object' && s !== null ? s.inStock !== false : true;
          return String(code) === String(selectedChestSize) && inStock;
        });
      if (!hasSize) return false;
    }

    return true;
  });

  const isAllActive =
    currentNormCat === 'all' &&
    !currentFilter.subCategory &&
    !currentFilter.season &&
    !currentFilter.isNew &&
    !currentFilter.isOffer;

  return (
    <section className="py-10 md:py-14 bg-brand-offwhite">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1 rounded-md bg-brand-terracotta/10 text-brand-terracotta">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-terracotta">
                {lang === 'en' ? 'CURATED SPOTLIGHT' : 'সেরা আকর্ষণীয় কালেকশন'}
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-display font-extrabold text-brand-navy">
              {lang === 'en' ? 'Featured Plus-Size Arrivals' : 'জনপ্রিয় প্লাস-সাইজ পোশাক'}
            </h2>
            <p className="text-xs md:text-sm text-brand-charcoal-light mt-1">
              {lang === 'en'
                ? 'Authentic 3XL–14XL & Waist 44–66 cuts tailored specifically for full-figured men & women.'
                : 'বড় বডি ও ভুড়ির নিখুঁত ফিটিংয়ের জন্য বিশেষভাবে তৈরি আসল প্লাস-সাইজ কালেকশন।'}
            </p>
          </div>

          {/* 3-Line Drawer Shortcut */}
          <button
            onClick={onOpenDrawer}
            className="self-start md:self-auto flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-brand-navy hover:text-white text-brand-navy font-semibold text-xs border border-brand-border hover:border-brand-navy transition-all cursor-pointer shadow-subtle group"
          >
            <Menu className="w-4 h-4 text-brand-terracotta group-hover:text-white" />
            <span>{lang === 'en' ? 'Explore All Categories' : 'ক্যাটাগরি অনুযায়ী দেখুন'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-white" />
          </button>
        </div>

        {/* Row 1: Primary Category & Season Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-2 scrollbar-thin">
          <button
            type="button"
            onClick={() => applyFilter(EMPTY_FILTER)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              isAllActive
                ? 'bg-brand-navy text-white shadow-sm'
                : 'bg-white text-brand-charcoal hover:bg-brand-offwhite-muted border border-brand-border'
            }`}
          >
            {lang === 'en' ? 'All Spotlight' : 'সব পোশাক'} ({filteredProducts.length})
          </button>

          {categories.map((cat) => {
            const isSelected =
              currentNormCat === normalizeCategoryAlias(cat.value) && !currentFilter.season;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() =>
                  applyFilter({
                    category: cat.value,
                    subCategory: null,
                    season: null,
                    isNew: false,
                    isOffer: false
                  })
                }
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-brand-navy text-white shadow-sm'
                    : 'bg-white text-brand-charcoal hover:bg-brand-offwhite-muted border border-brand-border'
                }`}
              >
                {getLabel(cat)}
              </button>
            );
          })}

          {seasons.map((season) => {
            const isSelected =
              String(currentFilter.season || '').toLowerCase() ===
              String(season.value || '').toLowerCase();
            return (
              <button
                key={season.value}
                type="button"
                onClick={() =>
                  applyFilter({
                    category: 'all',
                    subCategory: null,
                    season: isSelected ? null : season.value,
                    isNew: false,
                    isOffer: false
                  })
                }
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-brand-navy text-white shadow-sm'
                    : 'bg-white text-brand-charcoal hover:bg-brand-offwhite-muted border border-brand-border'
                }`}
              >
                {getLabel(season)}
              </button>
            );
          })}
        </div>

        {/* Row 2: Dynamic Sub-Category Chips + Active Special Filter Pills */}
        {(visibleSubCategories.length > 0 || currentFilter.isNew || currentFilter.isOffer) && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-5 scrollbar-thin">
            {currentFilter.isNew && (
              <button
                type="button"
                onClick={() => applyFilter({ ...currentFilter, isNew: false })}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shrink-0 cursor-pointer"
              >
                <span>{lang === 'en' ? 'New Arrivals' : 'নতুন কালেকশন'}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {currentFilter.isOffer && (
              <button
                type="button"
                onClick={() => applyFilter({ ...currentFilter, isOffer: false })}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-orange-100 text-brand-terracotta border border-orange-300 shrink-0 cursor-pointer"
              >
                <span>{lang === 'en' ? 'Special Offers' : 'বিশেষ অফার'}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {visibleSubCategories.map((sub) => {
              const isSelected =
                String(currentFilter.subCategory || '').toLowerCase() ===
                String(sub.value || '').toLowerCase();
              return (
                <button
                  key={sub.value}
                  type="button"
                  onClick={() =>
                    applyFilter({
                      ...currentFilter,
                      subCategory: isSelected ? null : sub.value
                    })
                  }
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-brand-terracotta text-white shadow-subtle'
                      : 'bg-white text-brand-charcoal-light hover:bg-brand-offwhite-muted border border-brand-border'
                  }`}
                >
                  {getLabel(sub)}
                </button>
              );
            })}
          </div>
        )}

        {/* Product Cards Grid */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                taxonomy={activeTaxonomy}
                onQuickOrder={onQuickOrder}
                onViewDetails={onViewDetails}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-10 text-center border border-brand-border">
            <SlidersHorizontal className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-brand-navy">
              {lang === 'en' ? 'No items found matching this filter' : 'এই ফিল্টারে কোনো পোশাক পাওয়া যায়নি'}
            </h3>
            <p className="text-xs text-brand-charcoal-light mt-1 max-w-sm mx-auto">
              {lang === 'en'
                ? 'Try selecting a different size or explore all categories from the top-left menu.'
                : 'অন্য সাইজ নির্বাচন করুন অথবা উপরের মেনু থেকে সকল ক্যাটাগরি ব্রাউজ করুন।'}
            </p>
            <button
              onClick={handleReset}
              className="mt-4 px-4 py-2 rounded-xl bg-brand-navy text-white font-semibold text-xs cursor-pointer"
            >
              {lang === 'en' ? 'Reset Filters' : 'ফিল্টার রিসেট করুন'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
