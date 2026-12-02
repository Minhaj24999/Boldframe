import React, { useState, useEffect } from 'react';
import { 
  X, 
  ChevronDown, 
  ChevronRight, 
  Sparkles, 
  Flame, 
  Layers, 
  Sun, 
  Snowflake, 
  Scissors, 
  Ruler, 
  PhoneCall, 
  Shirt, 
  Compass,
  User,
  LogIn,
  LogOut
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getTaxonomy, fallbackTaxonomy } from '../services/api';

function normalizeCategoryAlias(val) {
  const lower = String(val ?? '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

export default function CategoryDrawer({ 
  isOpen, 
  onClose, 
  taxonomy: taxonomyProp,
  onSelectCategory,
  onOpenSizeGuide,
  onScrollToCustomFit,
  onOpenProfile
}) {
  const { lang, t } = useLanguage();
  const { user, openAuthModal } = useAuth();
  const [expandedCats, setExpandedCats] = useState({ mens: true });
  const [localTaxonomy, setLocalTaxonomy] = useState(fallbackTaxonomy);

  useEffect(() => {
    if (taxonomyProp?.categories?.length) return;
    let isMounted = true;
    getTaxonomy()
      .then((data) => {
        if (isMounted && data) {
          setLocalTaxonomy(data);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, [taxonomyProp, isOpen]);

  if (!isOpen) return null;

  const activeTaxonomy = taxonomyProp?.categories?.length ? taxonomyProp : localTaxonomy;
  const categories = Array.isArray(activeTaxonomy.categories) ? activeTaxonomy.categories : [];
  const subCategories = Array.isArray(activeTaxonomy.subCategories) ? activeTaxonomy.subCategories : [];
  const seasons = Array.isArray(activeTaxonomy.seasons) ? activeTaxonomy.seasons : [];

  const knownCatValues = new Set(categories.map((c) => normalizeCategoryAlias(c.value)));
  const unscopedSubCategories = subCategories.filter(
    (sub) => !sub.category || !knownCatValues.has(normalizeCategoryAlias(sub.category))
  );

  const getLabel = (item) =>
    (lang === 'en' ? item?.labelEn : (item?.labelBn || item?.labelEn)) || item?.value || '';

  const toggleCat = (catValue) => {
    setExpandedCats((prev) => ({ ...prev, [catValue]: !prev[catValue] }));
  };

  const handleCategoryClick = (filterOrCategory, subCategory = null, season = null) => {
    if (filterOrCategory && typeof filterOrCategory === 'object') {
      onSelectCategory({
        category: filterOrCategory.category || 'all',
        subCategory: filterOrCategory.subCategory || null,
        season: filterOrCategory.season || null,
        isNew: Boolean(filterOrCategory.isNew),
        isOffer: Boolean(filterOrCategory.isOffer)
      });
    } else {
      onSelectCategory({
        category: filterOrCategory || 'all',
        subCategory,
        season,
        isNew: false,
        isOffer: false
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-brand-charcoal/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer content */}
      <div className="relative w-full max-w-sm sm:max-w-md bg-brand-offwhite text-brand-charcoal h-full shadow-2xl flex flex-col z-10 animate-fade-in border-r border-brand-border">
        {/* Drawer Header */}
        <div className="p-4 bg-brand-navy text-brand-offwhite flex items-center justify-between border-b border-brand-navy-light">
          <div className="flex items-center gap-3">
            <div className="logo-mark">
              <span className="logo-frame">B</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-white tracking-tight font-sans">
                  BOLD<span className="text-brand-terracotta">FRAME</span>
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold font-sans rounded bg-brand-terracotta/20 text-brand-terracotta border border-brand-terracotta/30 tracking-wide">
                  {t('sizeRangeBadge')}
                </span>
              </div>
              <p className="text-[11px] text-gray-300 mt-0.5">
                {lang === 'en' ? 'Tailored Plus-Size (3XL–14XL)' : 'টেইলর্ড প্লাস-সাইজ (৩XL–১৪XL)'}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Categories List (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {/* Customer Account / Profile Option */}
          <div className="p-3 mb-3 bg-white rounded-xl border border-brand-border/80 flex items-center justify-between shadow-subtle">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-brand-navy/10 flex items-center justify-center text-brand-navy">
                <User className="w-4 h-4 text-brand-navy" />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-brand-navy">
                  {user ? user.name : (lang === 'en' ? 'Customer Profile' : 'কাস্টমার প্রোফাইল')}
                </p>
                <p className="text-[10px] text-gray-500">
                  {user ? (user.email || user.phone) : (lang === 'en' ? 'Sign in or create profile' : 'লগইন বা সাইন আপ করুন')}
                </p>
              </div>
            </div>
            {user ? (
              <button
                onClick={() => {
                  onClose();
                  if (onOpenProfile) onOpenProfile();
                  else openAuthModal('profile');
                }}
                className="text-[11px] font-semibold text-brand-navy bg-brand-offwhite hover:bg-gray-200 px-2.5 py-1 rounded-lg border border-brand-border cursor-pointer transition-colors"
              >
                {t('myProfile')}
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    onClose();
                    openAuthModal('signin');
                  }}
                  className="text-[11px] font-semibold text-brand-navy bg-brand-offwhite hover:bg-gray-200 px-2.5 py-1 rounded-lg border border-brand-border cursor-pointer transition-colors"
                >
                  {t('signIn')}
                </button>
                <button
                  onClick={() => {
                    onClose();
                    openAuthModal('signup');
                  }}
                  className="text-[11px] font-semibold text-white bg-brand-navy hover:bg-brand-navy-light px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                >
                  {t('createProfile')}
                </button>
              </div>
            )}
          </div>

          {/* Prominent Official Size Chart Button for Mobile */}
          <button
            onClick={() => {
              onClose();
              if (onOpenSizeGuide) onOpenSizeGuide();
            }}
            className="w-full mb-3 p-3 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-left transition-all flex items-center justify-between shadow-subtle cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-brand-terracotta text-white flex items-center justify-center shadow-subtle group-hover:scale-105 transition-transform shrink-0">
                <Ruler className="w-5 h-5" />
              </span>
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-brand-navy">
                    {lang === 'en' ? 'Official Size Chart' : 'অফিসিয়াল সাইজ চার্ট'}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-terracotta text-white">
                    3XL–14XL
                  </span>
                </div>
                <p className="text-[11px] text-gray-600 mt-1">
                  {lang === 'en' ? 'Chest 46"–70" • Waist 44"–66"' : 'চেস্ট ৪৬"–৭০" • কোমর ৪৪"–৬৬"'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-brand-terracotta group-hover:translate-x-1 transition-transform shrink-0" />
          </button>

          {/* 1. New Arrivals */}
          <button
            onClick={() => handleCategoryClick({ category: 'all', subCategory: null, season: null, isNew: true, isOffer: false })}
            className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white active:bg-brand-offwhite-muted text-left font-medium transition-colors border border-transparent hover:border-brand-border cursor-pointer group"
          >
            <div className="flex items-center gap-3 text-brand-navy font-semibold text-sm">
              <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <span>{t('newArrivals')}</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-terracotta text-white uppercase tracking-wider">
              NEW
            </span>
          </button>

          {/* 2. Special Offers */}
          <button
            onClick={() => handleCategoryClick({ category: 'all', subCategory: null, season: null, isNew: false, isOffer: true })}
            className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white active:bg-brand-offwhite-muted text-left font-medium transition-colors border border-transparent hover:border-brand-border cursor-pointer group"
          >
            <div className="flex items-center gap-3 text-brand-terracotta font-semibold text-sm">
              <span className="w-8 h-8 rounded-lg bg-orange-100 text-brand-terracotta flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </span>
              <span>{t('specialOffers')}</span>
            </div>
            <span className="text-xs text-brand-terracotta font-bold">10-20% OFF</span>
          </button>

          {/* 3. All Products */}
          <button
            onClick={() => handleCategoryClick({ category: 'all', subCategory: null, season: null, isNew: false, isOffer: false })}
            className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white active:bg-brand-offwhite-muted text-left font-medium transition-colors border border-transparent hover:border-brand-border cursor-pointer group"
          >
            <div className="flex items-center gap-3 text-brand-navy font-semibold text-sm">
              <span className="w-8 h-8 rounded-lg bg-blue-100 text-brand-navy flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </span>
              <span>{t('allProducts')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-brand-navy transition-colors" />
          </button>

          <div className="my-2 border-t border-brand-border" />

          {/* 4. Dynamic Categories & Matched Sub-Categories */}
          <div className="space-y-2">
            {categories.map((cat) => {
              const normCat = normalizeCategoryAlias(cat.value);
              const isExpanded = Boolean(expandedCats[cat.value]);
              const matchedSubs = subCategories.filter(
                (sub) => normalizeCategoryAlias(sub.category) === normCat
              );
              const isWomens = normCat === 'womens';

              return (
                <div key={cat.value} className="rounded-xl border border-brand-border overflow-hidden bg-white/60">
                  <button
                    onClick={() => toggleCat(cat.value)}
                    className="w-full flex items-center justify-between p-3 bg-brand-offwhite-muted/50 hover:bg-brand-offwhite-muted font-bold text-brand-navy text-sm transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {isWomens ? (
                        <Compass className="w-4 h-4 text-pink-600" />
                      ) : (
                        <Shirt className="w-4 h-4 text-brand-navy" />
                      )}
                      <span>{getLabel(cat)}</span>
                    </div>
                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>

                  {isExpanded && (
                    <div className="p-2.5 bg-white space-y-1 text-xs text-gray-700">
                      <button
                        onClick={() => handleCategoryClick(cat.value, null, null)}
                        className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-brand-offwhite font-semibold text-brand-navy flex items-center justify-between cursor-pointer"
                      >
                        <span>
                          {lang === 'en' ? `All ${getLabel(cat)}` : `সকল ${getLabel(cat)}`}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                      </button>

                      {matchedSubs.map((sub) => (
                        <button
                          key={sub.value}
                          onClick={() => handleCategoryClick(cat.value, sub.value, null)}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-brand-offwhite hover:text-brand-terracotta transition-colors flex items-center justify-between cursor-pointer"
                        >
                          <span>• {getLabel(sub)}</span>
                          <ChevronRight className="w-3 h-3 text-gray-300" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 5. Unscoped / Cross-Category Garment Sub-Categories */}
          {unscopedSubCategories.length > 0 && (
            <div className="rounded-xl border border-brand-border overflow-hidden bg-white/60 mt-2">
              <div className="p-2.5 bg-brand-offwhite-muted/50 font-bold text-brand-navy text-xs uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-brand-terracotta" />
                <span>{lang === 'en' ? 'Garment Types' : 'গার্মেন্ট ধরন'}</span>
              </div>
              <div className="p-2 space-y-1 bg-white">
                {unscopedSubCategories.map((sub) => (
                  <button
                    key={sub.value}
                    onClick={() => handleCategoryClick('all', sub.value, null)}
                    className="w-full text-left p-2 rounded-lg hover:bg-brand-offwhite hover:text-brand-terracotta transition-colors flex items-center justify-between text-xs font-semibold text-brand-charcoal cursor-pointer"
                  >
                    <span>• {getLabel(sub)}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 6. Dynamic Seasons */}
          {seasons.length > 0 && (
            <div className="rounded-xl border border-brand-border overflow-hidden bg-white/60 mt-2">
              <div className="p-2.5 bg-brand-offwhite-muted/50 font-bold text-brand-navy text-xs uppercase tracking-wider flex items-center gap-2">
                <Sun className="w-3.5 h-3.5 text-amber-600" />
                <span>{lang === 'en' ? 'Shop by Season' : 'সিজন অনুযায়ী দেখুন'}</span>
              </div>
              <div className="p-2 space-y-1 bg-white">
                {seasons.map((season) => {
                  const sVal = String(season.value || '').toLowerCase();
                  const SeasonIcon = sVal === 'winter' ? Snowflake : sVal === 'summer' ? Sun : Sparkles;
                  const iconColor = sVal === 'winter' ? 'text-sky-600' : sVal === 'summer' ? 'text-amber-600' : 'text-brand-terracotta';
                  return (
                    <button
                      key={season.value}
                      onClick={() => handleCategoryClick('all', null, season.value)}
                      className="w-full text-left p-2 rounded-lg hover:bg-brand-offwhite hover:text-brand-terracotta transition-colors flex items-center justify-between text-xs font-semibold text-brand-charcoal cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <SeasonIcon className={`w-3.5 h-3.5 ${iconColor}`} />
                        <span>{getLabel(season)}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="my-2 border-t border-brand-border" />

          {/* 6. Custom Fit & Alteration */}
          <button
            onClick={() => {
              onScrollToCustomFit();
              onClose();
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white text-left text-xs font-semibold text-brand-navy border border-brand-border/80 cursor-pointer bg-white/40"
          >
            <div className="flex items-center gap-2.5">
              <Scissors className="w-4 h-4 text-brand-terracotta" />
              <span>{t('customFit')} (60"–70")</span>
            </div>
            <span className="text-[10px] text-brand-terracotta font-bold">{t('freeTailoring')}</span>
          </button>

          {/* 7. Visual Size Guide */}
          <button
            onClick={() => {
              onOpenSizeGuide();
              onClose();
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white text-left text-xs font-semibold text-brand-navy border border-brand-border/80 cursor-pointer bg-white/40"
          >
            <div className="flex items-center gap-2.5">
              <Ruler className="w-4 h-4 text-green-700" />
              <span>{t('sizeGuide')}</span>
            </div>
            <span className="text-[10px] text-gray-500">{t('inches')}</span>
          </button>
        </div>

        {/* Drawer Footer Hotline */}
        <div className="p-4 bg-brand-offwhite-muted border-t border-brand-border">
          <p className="text-[11px] text-gray-600 mb-2 font-medium">{t('customerCare')}</p>
          <a
            href="tel:+8801936743699"
            className="flex items-center justify-center gap-2 bg-brand-navy hover:bg-brand-navy-dark text-white py-2.5 px-4 rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5 text-brand-terracotta" />
            <span>+880 1936-743699</span>
          </a>
        </div>
      </div>
    </div>
  );
}
