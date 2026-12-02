import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Tag,
  Flame,
  ExternalLink
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getHeroSlides, fallbackHeroSlides } from '../services/api';

const FALLBACK_IMAGE = '/images/hero/hero-slide-1.jpg';

const SLIDE_TYPE_BADGES = {
  promo: {
    labelEn: 'OFFER / PROMO',
    labelBn: 'বিশেষ অফার',
    className: 'bg-brand-terracotta text-white border-brand-terracotta-light/50',
    Icon: Tag
  },
  new: {
    labelEn: 'NEW ARRIVAL',
    labelBn: 'নতুন কালেকশন',
    className: 'bg-emerald-600 text-white border-emerald-400/50',
    Icon: Sparkles
  },
  hot: {
    labelEn: 'HOT SPOTLIGHT',
    labelBn: 'হট স্পটলাইট',
    className: 'bg-amber-500 text-brand-navy border-amber-300',
    Icon: Flame
  }
};

export default function HeroSlider({
  isActive = true,
  refreshKey = 0,
  products = [],
  onShopBySize,
  onExploreCategory,
  onOpenSizeGuide,
  onOpenProduct
}) {
  const { lang } = useLanguage();
  const [slides, setSlides] = useState(() =>
    [...fallbackHeroSlides]
      .filter((s) => s.isActive !== false)
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
  );
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (!isActive) return;
    let isMounted = true;
    getHeroSlides()
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          const sorted = [...data]
            .filter((s) => s && s.isActive !== false)
            .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
          setSlides(sorted);
        }
      })
      .catch((err) => {
        console.warn('API getHeroSlides error, keeping defaults:', err);
      });
    return () => {
      isMounted = false;
    };
  }, [isActive, refreshKey]);

  // Clamp currentSlide when slides.length changes
  useEffect(() => {
    if (slides.length === 0) {
      if (currentSlide !== 0) setCurrentSlide(0);
    } else if (currentSlide >= slides.length) {
      setCurrentSlide(0);
    }
  }, [slides.length, currentSlide]);

  // Auto-scroll every 5.5 seconds when multiple slides exist
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const prevSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const nextSlide = () => {
    if (slides.length <= 1) return;
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const executeCtaLink = (rawLink, fallbackAction) => {
    const link = String(rawLink || '').trim();
    if (!link) {
      fallbackAction?.();
      return;
    }

    if (/^https?:\/\//i.test(link)) {
      window.open(link, '_blank', 'noopener,noreferrer');
      return;
    }

    if (/^(tel:|mailto:)/i.test(link)) {
      window.location.href = link;
      return;
    }

    const normalized = link.startsWith('/#') ? link.slice(1) : link;
    const [hashPart, queryPart = ''] = normalized.split('?');

    if (hashPart === '#size-guide') {
      const sgParams = new URLSearchParams(queryPart);
      const garmentType = sgParams.get('garmentType') || null;
      onOpenSizeGuide?.(garmentType);
      return;
    }

    if (hashPart === '#size-filter-section' || hashPart === '#find-size') {
      onShopBySize?.();
      return;
    }

    if (queryPart) {
      const params = new URLSearchParams(queryPart);
      const hasFilterParams =
        params.has('category') ||
        params.has('subCategory') ||
        params.has('season') ||
        params.has('isNew') ||
        params.has('isOffer');
      if (hasFilterParams || hashPart.includes('featured-showcase')) {
        onExploreCategory?.({
          category: params.get('category') || 'all',
          subCategory: params.get('subCategory') || null,
          season: params.get('season') || null,
          isNew: params.get('isNew') === 'true',
          isOffer: params.get('isOffer') === 'true'
        });
        return;
      }
    }

    if (hashPart === '#featured-showcase-section' || hashPart === '#shirts') {
      onExploreCategory?.({ category: 'all', subCategory: null, season: null });
      return;
    }

    if (normalized.startsWith('#')) {
      const targetId = hashPart.slice(1);
      const el = targetId ? document.getElementById(targetId) : null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    fallbackAction?.();
  };

  // Empty-state safe banner when all slides are hidden or deleted
  if (slides.length === 0) {
    return (
      <div className="relative overflow-hidden bg-gradient-to-r from-[#142b22] via-[#142b22] to-[#0c1c16] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-amber-300">
            <Sparkles className="w-3.5 h-3.5 text-brand-terracotta" />
            <span>3XL–14XL &amp; Waist 44–66</span>
          </span>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-extrabold text-white">
            {lang === 'en'
              ? 'BoldFrame Authentic Plus-Size Storefront'
              : 'বোল্ড ফ্রেম — আসল প্লাস-সাইজ কালেকশন'}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onShopBySize?.()}
              className="px-5 py-2.5 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>{lang === 'en' ? 'Find Your Size' : 'আপনার সাইজ খুঁজুন'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onExploreCategory?.({ category: 'all', subCategory: null, season: null })
              }
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'Explore Collection' : 'সব কালেকশন দেখুন'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const safeIndex = currentSlide % slides.length;
  const slide = slides[safeIndex] || slides[0];
  const bgGradient = slide.bgGradient || 'from-[#142b22] via-[#142b22] to-[#0c1c16]';
  const accentClass = slide.accent || 'border-white/10';

  const typeMeta = SLIDE_TYPE_BADGES[String(slide.slideType || '').toLowerCase()] || null;
  const offerBadge =
    lang === 'en' ? slide.offerBadgeEn : slide.offerBadgeBn || slide.offerBadgeEn;
  const offerDetails =
    lang === 'en' ? slide.offerDetailsEn : slide.offerDetailsBn || slide.offerDetailsEn;
  const promoCode = slide.promoCode ? String(slide.promoCode).trim() : '';

  const hasSecondaryCta = Boolean(
    (slide.ctaSecondaryEn && String(slide.ctaSecondaryEn).trim()) ||
      (slide.ctaSecondaryBn && String(slide.ctaSecondaryBn).trim()) ||
      (slide.ctaSecondaryLink && String(slide.ctaSecondaryLink).trim())
  );

  const spotlightId = slide.spotlightProductId ? String(slide.spotlightProductId).trim() : '';
  const spotlightProduct = spotlightId
    ? products.find(
        (p) =>
          String(p.id) === spotlightId ||
          String(p.sku || '').toLowerCase() === spotlightId.toLowerCase()
      )
    : null;
  const spotlightText =
    lang === 'en'
      ? slide.spotlightLabelEn ||
        slide.spotlight ||
        'Chest 46"–70" • Sizes 3XL–14XL • Relaxed Cut'
      : slide.spotlightLabelBn ||
        slide.spotlightLabelEn ||
        slide.spotlight ||
        'চেস্ট ৪৬"–৭০" • সাইজ ৩XL–১৪XL • রিল্যাক্সড কমফোর্ট কাট';

  const handlePrimaryCta = () => {
    executeCtaLink(slide.ctaLink, () => onShopBySize?.());
  };

  const handleSecondaryCta = () => {
    executeCtaLink(slide.ctaSecondaryLink, () =>
      onExploreCategory?.({ category: 'all', subCategory: null, season: 'summer' })
    );
  };

  return (
    <div className="relative overflow-hidden bg-[#142b22] text-white">
      <div className={`transition-all duration-700 bg-gradient-to-r ${bgGradient}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 md:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
            {/* Left Column: Headline and Call-to-Actions */}
            <div className="lg:col-span-7 space-y-3 sm:space-y-4 md:space-y-5 text-center lg:text-left z-10">
              {/* Type, Tag & Offer Badges */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
                {typeMeta && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full border text-[10px] sm:text-xs font-extrabold tracking-wider uppercase ${typeMeta.className}`}
                  >
                    <typeMeta.Icon className="w-3 h-3" />
                    <span>{lang === 'en' ? typeMeta.labelEn : typeMeta.labelBn}</span>
                  </span>
                )}

                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-[11px] sm:text-xs font-semibold tracking-wider text-amber-300">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-brand-terracotta animate-pulse" />
                  <span>
                    {lang === 'en'
                      ? slide.tagEn || slide.badge || 'AUTHENTIC PLUS-SIZE FASHION (3XL–14XL)'
                      : slide.tagBn || slide.tagEn || slide.badge || 'আসল প্লাস-সাইজ পোশাক (৩XL–১৪XL)'}
                  </span>
                </div>

                {offerBadge && (
                  <span className="inline-flex items-center px-2.5 py-0.5 sm:py-1 rounded-full bg-brand-terracotta text-white text-[11px] sm:text-xs font-extrabold shadow-subtle">
                    {offerBadge}
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-5xl font-display font-extrabold tracking-tight leading-tight text-white drop-shadow-sm">
                {lang === 'en'
                  ? slide.titleEn || slide.title
                  : slide.titleBn || slide.titleEn || slide.title}
              </h1>

              {/* Description */}
              <p className="text-xs sm:text-sm md:text-base lg:text-lg text-gray-200 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal line-clamp-3 sm:line-clamp-none">
                {lang === 'en'
                  ? slide.descEn || slide.description
                  : slide.descBn || slide.descEn || slide.description}
              </p>

              {/* Promo Details & Code Strip */}
              {(offerDetails || promoCode) && (
                <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2.5 px-3.5 py-2 rounded-xl bg-white/10 border border-amber-400/30 text-xs">
                  {offerDetails && <span className="text-amber-200 font-medium">{offerDetails}</span>}
                  {promoCode && (
                    <span className="px-2 py-0.5 rounded bg-amber-400 text-brand-navy font-mono font-extrabold tracking-wider">
                      CODE: {promoCode}
                    </span>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-1 sm:pt-2 flex flex-row items-center justify-center lg:justify-start gap-2.5 sm:gap-4">
                <button
                  type="button"
                  onClick={handlePrimaryCta}
                  className="flex-1 sm:flex-initial px-4 sm:px-6 py-2.5 sm:py-3.5 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold text-xs sm:text-sm md:text-base shadow-lg shadow-brand-terracotta/25 flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer active:scale-95"
                >
                  <span>
                    {lang === 'en'
                      ? slide.ctaEn || 'Find Your Size'
                      : slide.ctaBn || slide.ctaEn || 'আপনার সাইজ খুঁজুন'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                {hasSecondaryCta && (
                  <button
                    type="button"
                    onClick={handleSecondaryCta}
                    className="flex-1 sm:flex-initial px-3 sm:px-6 py-2.5 sm:py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm md:text-base border border-white/25 flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer"
                  >
                    <span>
                      {lang === 'en'
                        ? slide.ctaSecondaryEn || 'Explore'
                        : slide.ctaSecondaryBn || slide.ctaSecondaryEn || 'দেখুন'}
                    </span>
                  </button>
                )}
              </div>

              {/* Guarantee Mini-Row */}
              <div className="pt-1 sm:pt-2 flex items-center justify-center lg:justify-start gap-4 sm:gap-6 text-[11px] sm:text-xs text-gray-300">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
                  <span>{lang === 'en' ? 'Quality Inspected' : '১০০% কোয়ালিটি চেকড'}</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-amber-300">3XL–14XL</span>
                  <span>{lang === 'en' ? 'Chest 46"–70"' : 'চেস্ট ৪৬"–৭০"'}</span>
                </div>
              </div>
            </div>

            {/* Right Column: Hero Visual Showcase */}
            <div className="lg:col-span-5 relative flex justify-center items-center mt-2 lg:mt-0">
              <div
                className={`relative w-full max-w-xs sm:max-w-sm md:max-w-md aspect-[16/10] sm:aspect-[4/5] rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl border-2 ${accentClass} group`}
              >
                <img
                  key={`${slide.id || ''}-${slide.image || ''}-${safeIndex}`}
                  src={slide.image || FALLBACK_IMAGE}
                  alt={slide.titleEn || 'BoldFrame Plus Size Collection'}
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  loading="eager"
                />

                {/* Floating Sizing / Product Spotlight Card */}
                {spotlightId && onOpenProduct ? (
                  <button
                    type="button"
                    onClick={() => onOpenProduct(spotlightProduct || spotlightId)}
                    className="w-[calc(100%-1.25rem)] sm:w-[calc(100%-2rem)] text-left absolute bottom-2.5 sm:bottom-4 left-2.5 sm:left-4 bg-[#142b22]/90 hover:bg-[#142b22] backdrop-blur-md p-2.5 sm:p-3.5 rounded-lg sm:rounded-xl border border-white/25 text-white shadow-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-[11px] text-amber-300 uppercase tracking-wider font-semibold">
                          {lang === 'en' ? 'Product Spotlight' : 'স্পটলাইট প্রোডাক্ট'}
                        </p>
                        <p className="text-[11px] sm:text-xs font-bold text-white truncate">
                          {spotlightText}
                        </p>
                        {spotlightProduct && (
                          <p className="text-[10px] sm:text-[11px] text-gray-200 truncate mt-0.5">
                            {lang === 'en' ? spotlightProduct.titleEn : spotlightProduct.titleBn} • ৳{' '}
                            {spotlightProduct.price?.toLocaleString()}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-brand-terracotta text-white font-extrabold text-[10px] sm:text-xs shrink-0">
                        <span>{lang === 'en' ? 'View' : 'দেখুন'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="absolute bottom-2.5 sm:bottom-4 left-2.5 sm:left-4 right-2.5 sm:right-4 bg-[#142b22]/90 backdrop-blur-md p-2.5 sm:p-3.5 rounded-lg sm:rounded-xl border border-white/20 text-white shadow-xl">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] sm:text-[11px] text-gray-300 uppercase tracking-wider font-semibold">
                          {lang === 'en' ? 'Garment Fit & Cut' : 'গার্মেন্ট কাটিং ও মাপ'}
                        </p>
                        <p className="text-[11px] sm:text-xs font-bold text-white">
                          {spotlightText}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-brand-terracotta text-white font-extrabold text-[10px] sm:text-xs shrink-0">
                        BF REAL
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slider Controls: Previous / Next buttons */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={prevSlide}
            className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors cursor-pointer border border-white/20"
            aria-label="Previous Slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={nextSlide}
            className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors cursor-pointer border border-white/20"
            aria-label="Next Slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Slider Dots */}
      {slides.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
          {slides.map((s, idx) => (
            <button
              key={s.id || idx}
              type="button"
              onClick={() => setCurrentSlide(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                safeIndex === idx ? 'w-8 bg-brand-terracotta' : 'w-2 bg-white/40 hover:bg-white/60'
              }`}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
