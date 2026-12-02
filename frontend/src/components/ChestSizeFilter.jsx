import React, { useState } from 'react';
import { Ruler, Check, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  LETTER_SIZES,
  NUMERIC_SIZES,
  getChestMeasurement,
  getWaistMeasurement
} from '../utils/sizeRanges';

export default function ChestSizeFilter({ 
  selectedSize, 
  onSelectSize, 
  onOpenSizeGuide 
}) {
  const { lang, t } = useLanguage();
  const [filterType, setFilterType] = useState('chest'); // 'chest' | 'waist'

  const chestSizes = [
    { label: 'All', sizeKey: null, chest: null },
    ...LETTER_SIZES.map((size) => ({
      label: size,
      sizeKey: size,
      chest: getChestMeasurement(size)
    }))
  ];

  const waistSizes = [
    { label: 'All', sizeKey: null, waist: null },
    ...NUMERIC_SIZES.map((size) => ({
      label: size,
      sizeKey: size,
      waist: getWaistMeasurement(size)
    }))
  ];

  const activeList = filterType === 'chest' ? chestSizes : waistSizes;

  return (
    <section className="bg-white py-6 md:py-8 border-b border-brand-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-terracotta" />
              <h2 className="text-lg md:text-xl font-display font-bold text-brand-navy">
                {lang === 'en' ? 'Shop by Exact Measurement' : 'নিজের মাপ অনুযায়ী পছন্দ করুন'}
              </h2>
            </div>
            <p className="text-xs md:text-sm text-brand-charcoal-light mt-0.5">
              {lang === 'en' 
                ? 'Select your chest or waist measurement to see items currently in stock.' 
                : 'আপনার চেস্ট বা কোমরের মাপ নির্বাচন করুন, সরাসরি ফিট প্রোডাক্ট দেখতে পাবেন।'}
            </p>
          </div>

          {/* Toggle Chest vs Waist & Size Guide */}
          <div className="flex items-center gap-2.5 self-stretch md:self-auto justify-between md:justify-end">
            <div className="flex items-center bg-brand-offwhite-muted p-1 rounded-xl border border-brand-border text-xs font-semibold">
              <button
                onClick={() => setFilterType('chest')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filterType === 'chest' 
                    ? 'bg-brand-navy text-white shadow-subtle' 
                    : 'text-brand-charcoal-light hover:text-brand-charcoal'
                }`}
              >
                {lang === 'en' ? 'Chest (50"–72")' : 'বুকের মাপ (৫০"–৭২")'}
              </button>
              <button
                onClick={() => setFilterType('waist')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filterType === 'waist' 
                    ? 'bg-brand-navy text-white shadow-subtle' 
                    : 'text-brand-charcoal-light hover:text-brand-charcoal'
                }`}
              >
                {lang === 'en' ? 'Waist (44"–66")' : 'কোমরের মাপ (৪৪"–৬৬")'}
              </button>
            </div>

            <button
              onClick={() => onOpenSizeGuide?.()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-brand-terracotta bg-brand-terracotta/10 hover:bg-brand-terracotta/20 border border-brand-terracotta/20 transition-colors cursor-pointer"
            >
              <Ruler className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('sizeGuide')}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Size Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {activeList.map((item, index) => {
            const isSelected = selectedSize === item.sizeKey;
            return (
              <button
                key={index}
                onClick={() => onSelectSize(isSelected ? null : item.sizeKey)}
                className={`shrink-0 flex flex-col items-center justify-center px-4 py-2.5 rounded-xl border transition-all cursor-pointer min-w-[76px] ${
                  isSelected
                    ? 'bg-brand-navy border-brand-navy text-white shadow-md ring-2 ring-brand-terracotta/40 scale-[1.02]'
                    : 'bg-brand-offwhite hover:bg-white border-brand-border text-brand-charcoal hover:border-brand-navy/30'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span className={`text-xs md:text-sm font-bold ${isSelected ? 'text-white' : 'text-brand-navy'}`}>
                    {item.label === 'All' ? (lang === 'en' ? 'All Sizes' : 'সব সাইজ') : item.label}
                  </span>
                  {isSelected && <Check className="w-3 h-3 text-brand-terracotta" />}
                </div>
                {(item.chest || item.waist) && (
                  <span className={`text-[10px] tracking-tight ${isSelected ? 'text-gray-300' : 'text-brand-charcoal-light'}`}>
                    {item.chest ? item.chest : item.waist}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Filter Notice & Reset */}
        {selectedSize && (
          <div className="mt-3 flex items-center justify-between bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <span className="font-semibold">
                {lang === 'en' ? 'Showing products matching size:' : 'নির্বাচিত মাপের ফিল্টার সক্রিয়:'}
              </span>
              <span className="px-2 py-0.5 rounded bg-brand-navy text-white font-bold text-[11px]">
                {selectedSize}
              </span>
            </div>
            <button
              onClick={() => onSelectSize(null)}
              className="flex items-center gap-1 font-semibold text-brand-terracotta hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Clear Filter' : 'ফিল্টার মুছুন'}</span>
            </button>
          </div>
        )}

      </div>
    </section>
  );
}
