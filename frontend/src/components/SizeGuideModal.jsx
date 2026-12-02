import React, { useState, useEffect, useRef } from 'react';
import { X, Ruler, Scissors } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getSizeCharts, fallbackSizeCharts } from '../services/api';

const GARMENT_TYPE_ALIASES = {
  panjabi: ['katua'],
  polo: ['tshirt'],
  pants: ['jeans', 'cargo'],
  pant: ['jeans', 'cargo'],
  chino: ['jeans'],
  chinos: ['jeans'],
  trouser: ['jeans', 'cargo'],
  trousers: ['jeans', 'cargo'],
  pajamas: ['cargo', 'jeans'],
  pajama: ['cargo', 'jeans'],
  shirts: ['katua', 'tshirt'],
  shirt: ['katua', 'tshirt'],
  hoodie: ['tshirt', 'katua'],
  kurti: ['katua'],
  kaftan: ['katua'],
  fotua: ['fotua', 'katua']
};

function findMatchingChart(chartsList, garmentType) {
  if (!Array.isArray(chartsList) || chartsList.length === 0) return null;
  if (!garmentType || typeof garmentType !== 'string') return null;
  const needle = garmentType.trim().toLowerCase();
  if (!needle) return null;

  // 1. Exact match on garmentType, id, or chart-<type>
  const exact = chartsList.find((c) => {
    const gt = String(c.garmentType || '').trim().toLowerCase();
    const cid = String(c.id || '').trim().toLowerCase();
    return gt === needle || cid === needle || cid === `chart-${needle}`;
  });
  if (exact) return exact;

  // 2. Alias map match
  const aliases = GARMENT_TYPE_ALIASES[needle] || [];
  for (const alias of aliases) {
    const aliasMatch = chartsList.find((c) => {
      const gt = String(c.garmentType || '').trim().toLowerCase();
      const cid = String(c.id || '').trim().toLowerCase();
      return gt === alias || cid === alias || cid === `chart-${alias}`;
    });
    if (aliasMatch) return aliasMatch;
  }

  // 3. Substring match on garmentType or nameEn
  const partial = chartsList.find((c) => {
    const gt = String(c.garmentType || '').trim().toLowerCase();
    const nameEn = String(c.nameEn || '').trim().toLowerCase();
    return (gt && (gt.includes(needle) || needle.includes(gt))) || nameEn.includes(needle);
  });
  return partial || null;
}

export default function SizeGuideModal({ isOpen, onClose, initialGarmentType = null }) {
  const { lang } = useLanguage();
  const [charts, setCharts] = useState(() =>
    [...(fallbackSizeCharts || [])].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
  );
  const [activeTab, setActiveTab] = useState('katua');
  const userSelectedTabRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      userSelectedTabRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    userSelectedTabRef.current = false;
  }, [initialGarmentType]);

  // Fetch size charts on mount AND whenever isOpen becomes true
  useEffect(() => {
    let isMounted = true;
    getSizeCharts()
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          const sorted = [...data].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
          setCharts(sorted);
        }
      })
      .catch((err) => {
        console.warn('API getSizeCharts error, using fallback:', err);
      });
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Auto-select matching chart when initialGarmentType is supplied or charts update
  useEffect(() => {
    if (!isOpen || charts.length === 0) return;
    if (userSelectedTabRef.current) return;

    const matched = findMatchingChart(charts, initialGarmentType);
    if (matched) {
      setActiveTab(matched.garmentType || matched.id);
      return;
    }

    const currentValid = charts.some((c) => c.garmentType === activeTab || c.id === activeTab);
    if (!currentValid) {
      setActiveTab(charts[0].garmentType || charts[0].id);
    }
  }, [isOpen, charts, initialGarmentType, activeTab]);

  if (!isOpen) return null;

  const activeChart =
    charts.find((c) => c.garmentType === activeTab || c.id === activeTab) || charts[0] || null;
  const columns = Array.isArray(activeChart?.columns) ? activeChart.columns : [];
  const rows = Array.isArray(activeChart?.rows) ? activeChart.rows : [];
  const unitIsInches =
    String(activeChart?.unit || 'inches').trim().toLowerCase() === 'inches';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-brand-charcoal/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative bg-white w-full max-w-5xl rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92vh] border border-brand-border animate-fade-in">
        {/* Header */}
        <div className="p-4 sm:p-6 bg-brand-navy text-white flex items-center justify-between border-b border-brand-navy-light">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-terracotta flex items-center justify-center text-white">
              <Ruler className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-display font-bold">
                {lang === 'en'
                  ? activeChart?.nameEn
                    ? `BoldFrame Size Guide: ${activeChart.nameEn}`
                    : 'Official BoldFrame Size Guide (3XL–14XL)'
                  : activeChart?.nameBn
                    ? `বোল্ড ফ্রেম সাইজ চার্ট: ${activeChart.nameBn}`
                    : activeChart?.nameEn
                      ? `বোল্ড ফ্রেম সাইজ চার্ট: ${activeChart.nameEn}`
                      : 'বোল্ড ফ্রেম সাইজ চার্ট (৩XL–১৪XL)'}
              </h2>
              <p className="text-xs text-gray-300">
                {lang === 'en'
                  ? activeChart?.noteEn ||
                    `All measurements in ${activeChart?.unit || 'inches'}`
                  : activeChart?.noteBn ||
                    activeChart?.noteEn ||
                    'সকল মাপ নির্ধারিত এককে প্রদত্ত'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        {charts.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto p-3 sm:px-6 bg-brand-offwhite border-b border-brand-border scrollbar-thin">
            {charts.map((chart) => {
              const chartKey = chart.garmentType || chart.id;
              const isSelected = activeTab === chartKey || activeChart?.id === chart.id;
              const label =
                lang === 'en'
                  ? chart.nameEn || chart.garmentType
                  : chart.nameBn || chart.nameEn || chart.garmentType;

              return (
                <button
                  key={chart.id || chart.garmentType}
                  type="button"
                  onClick={() => {
                    userSelectedTabRef.current = true;
                    setActiveTab(chartKey);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-brand-navy text-white shadow-subtle'
                      : 'bg-white text-brand-charcoal hover:bg-gray-100 border border-brand-border'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {charts.length === 0 || !activeChart ? (
            <div className="rounded-xl border border-brand-border bg-brand-offwhite p-8 text-center text-sm text-brand-charcoal-light">
              {lang === 'en'
                ? 'No size charts are configured yet. Please check back soon or chat with our Master Tailor.'
                : 'এখনো কোনো সাইজ চার্ট যোগ করা হয়নি। অনুগ্রহ করে আমাদের টেইলারের সাথে যোগাযোগ করুন।'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-brand-border shadow-subtle">
              {columns.length === 0 ? (
                <div className="p-6 text-center text-xs text-brand-charcoal-light bg-white">
                  {lang === 'en'
                    ? 'No columns defined for this size chart.'
                    : 'এই সাইজ চার্টে কোনো কলাম পাওয়া যায়নি।'}
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-brand-navy text-white text-[11px] uppercase tracking-wider">
                      {columns.map((col, cIdx) => (
                        <th
                          key={col.key || cIdx}
                          className={`p-3 ${cIdx < columns.length - 1 ? 'border-r border-brand-navy-light' : ''}`}
                        >
                          {lang === 'en' ? col.labelEn : col.labelBn || col.labelEn}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border bg-white">
                    {rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={columns.length}
                          className="p-6 text-center text-xs text-brand-charcoal-light"
                        >
                          {lang === 'en'
                            ? 'No measurement rows added for this garment chart yet.'
                            : 'এই পোশাকের চার্টে এখনো কোনো মাপের সারি যোগ করা হয়নি।'}
                        </td>
                      </tr>
                    ) : (
                      rows.map((row, rIdx) => (
                        <tr
                          key={`${row?.size || row?.id || 'row'}-${rIdx}`}
                          className="hover:bg-brand-offwhite transition-colors"
                        >
                          {columns.map((col, cIdx) => {
                            const raw = row && col.key ? row[col.key] : undefined;
                            const isFirstCol = cIdx === 0;
                            const isMainMeasurement = cIdx === 1;

                            let displayVal =
                              raw !== undefined && raw !== null ? String(raw).trim() : '';
                            if (
                              displayVal &&
                              unitIsInches &&
                              !isFirstCol &&
                              /\d/.test(displayVal) &&
                              !displayVal.includes('"') &&
                              !displayVal.includes('–') &&
                              !displayVal.includes('-')
                            ) {
                              displayVal = `${displayVal}"`;
                            }

                            return (
                              <td
                                key={col.key || cIdx}
                                className={`p-3 ${
                                  isFirstCol
                                    ? 'font-bold text-brand-navy bg-brand-offwhite/50 border-r border-brand-border'
                                    : isMainMeasurement
                                      ? 'font-semibold text-brand-terracotta border-r border-brand-border'
                                      : cIdx < columns.length - 1
                                        ? 'border-r border-brand-border'
                                        : ''
                                }`}
                              >
                                {displayVal || '-'}
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* How to Measure Instructions Box */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-brand-offwhite border border-brand-border space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-brand-navy text-xs">
                <span className="w-5 h-5 rounded-full bg-brand-navy text-white flex items-center justify-center text-[10px]">
                  1
                </span>
                <span>{lang === 'en' ? 'Chest / Belly Measurement' : 'বুক ও পেটের সঠিক মাপ'}</span>
              </div>
              <p className="text-[11px] text-brand-charcoal-light leading-relaxed">
                {lang === 'en'
                  ? 'Wrap measuring tape around the fullest part of your chest or belly. Keep tape loose enough for 2 fingers to slip underneath.'
                  : 'আপনার বুক বা ভুড়ির সবচেয়ে চওড়া অংশে ফিতা দিয়ে গোল করে মাপুন। ফিতার নিচে ২ আঙুল সহজেই ঢুকতে পারে এমন আলগা রাখুন।'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-brand-offwhite border border-brand-border space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-brand-navy text-xs">
                <span className="w-5 h-5 rounded-full bg-brand-navy text-white flex items-center justify-center text-[10px]">
                  2
                </span>
                <span>{lang === 'en' ? 'Waist & Thigh Measurement' : 'কোমর ও থাই মাপ'}</span>
              </div>
              <p className="text-[11px] text-brand-charcoal-light leading-relaxed">
                {lang === 'en'
                  ? 'Measure waist exactly where you comfortably wear your pants. If you have heavy thighs, choose 1 size up for easy walking.'
                  : 'আপনি সচরাচর যেখানে প্যান্ট পরেন ঠিক সেখানে ফিতা ধরুন। ভারী উরুর ক্ষেত্রে থাই-এর মাপ দেখে এক সাইজ বড় নেওয়া উত্তম।'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-brand-offwhite border border-brand-border space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-brand-navy text-xs">
                <span className="w-5 h-5 rounded-full bg-brand-navy text-white flex items-center justify-center text-[10px]">
                  3
                </span>
                <span>{lang === 'en' ? 'Custom Length (60"–70")' : 'কাস্টম লেন্থ অল্টারেশন'}</span>
              </div>
              <p className="text-[11px] text-brand-charcoal-light leading-relaxed">
                {lang === 'en'
                  ? 'If your chest is 60"–70" and your height requires specific length adjustments, we tailor it free of charge.'
                  : '৬০"–৭০" চেস্টের পোশাকে লম্বা বা হাতা কমাতে চাইলে অর্ডারের নোটে লিখে দিন অথবা আমাদের হোয়াটসঅ্যাপে জানান।'}
              </p>
            </div>
          </div>

          {/* Footer Callout */}
          <div className="bg-brand-navy text-white p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Scissors className="w-5 h-5 text-brand-terracotta" />
              <span>
                {lang === 'en'
                  ? 'Confused about which size fits you? Talk directly with our Master Tailor.'
                  : 'কোন সাইজ আপনার পারফেক্ট হবে বুঝতে না পারলে আমাদের মাস্টার টেইলারের সাথে কথা বলুন।'}
              </span>
            </div>
            <a
              href="https://wa.me/8801936743699?text=Hello%20BoldFrame,%20I%20need%20help%20choosing%20my%20size."
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-lg bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold cursor-pointer shrink-0 transition-colors"
            >
              {lang === 'en' ? 'Chat on WhatsApp' : 'হোয়াটসঅ্যাপে হেল্প নিন'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
