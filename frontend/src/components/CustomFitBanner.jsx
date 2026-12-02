import React from 'react';
import { Scissors, MessageCircle, Ruler, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function CustomFitBanner({ onOpenSizeGuide }) {
  const { lang, t } = useLanguage();

  return (
    <section id="custom-fit-section" className="py-12 bg-gradient-to-br from-brand-navy via-slate-900 to-brand-navy text-white relative overflow-hidden">
      {/* Decorative background shapes */}
      <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-brand-terracotta/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-brand-navy-light/20 blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="bg-white/5 backdrop-blur-md rounded-3xl p-6 sm:p-8 lg:p-10 border border-white/10 shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-terracotta/20 border border-brand-terracotta/30 text-xs font-semibold text-amber-300">
                <Scissors className="w-3.5 h-3.5 text-brand-terracotta" />
                <span>{lang === 'en' ? 'CUSTOM FIT & ALTERATION SERVICE' : 'কাস্টম ফিটিং ও অল্টারেশন সার্ভিস'}</span>
              </div>

              <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-extrabold text-white leading-tight">
                {lang === 'en' 
                  ? 'Need Chest 60"–70" with Custom Length?' 
                  : 'বুকের মাপ ৬০" থেকে ৭০"? লম্বায় খাটো বা বড় করতে চান?'}
              </h2>

              <p className="text-sm md:text-base text-gray-200 leading-relaxed max-w-2xl">
                {lang === 'en'
                  ? 'Many brands make 60"+ clothes unnecessarily long. At BoldFrame, we tailor your sleeve length and garment height to your exact body measurements for free. Just drop a note during checkout or message our master tailor on WhatsApp.'
                  : 'সাধারণত বড় সাইজের পোশাক কিনতে গেলে লম্বা বা হাতা মাত্রাতিরিক্ত বড় হয়ে যায়। বোল্ড ফ্রেম-এ আপনার সঠিক হাইট অনুযায়ী শার্ট, কতুয়া বা ট্রাউজারের লম্বা সম্পূর্ণ বিনামূল্যে ঠিক করে দেওয়া হয়।'}
              </p>

              {/* Bullet Points */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-gray-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{lang === 'en' ? 'Free sleeve alterations' : 'হাতা ছোট বা বড় করার সুবিধা'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{lang === 'en' ? 'Custom garment length' : 'বডি লম্বা কাস্টমাইজেশন'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{lang === 'en' ? 'Extra loose thigh cut' : 'ভারী উরুর জন্য লুজ কাটিং'}</span>
                </div>
              </div>
            </div>

            {/* Right: CTA Card */}
            <div className="lg:col-span-4 flex flex-col gap-3 sm:flex-row lg:flex-col">
              <a
                href="https://wa.me/8801936743699?text=Hello%20BoldFrame,%20I%20would%20like%20to%20discuss%20a%20custom%20size%20order."
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-3.5 px-6 rounded-2xl bg-brand-forest hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer active:scale-95"
              >
                <MessageCircle className="w-5 h-5 fill-current" />
                <span>{lang === 'en' ? 'WhatsApp Master Tailor' : 'হোয়াটসঅ্যাপে মাস্টারের সাথে কথা বলুন'}</span>
              </a>

              <button
                type="button"
                onClick={onOpenSizeGuide}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm flex items-center justify-center gap-2 border border-white/20 transition-all cursor-pointer"
              >
                <Ruler className="w-4 h-4 text-amber-300" />
                <span>{lang === 'en' ? 'Check Size Table' : 'সাইজ টেবিল দেখুন'}</span>
              </button>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
