import React from 'react';
import { Truck, RefreshCw, ShieldCheck, Scissors } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function TrustBadges() {
  const { lang } = useLanguage();

  const badges = [
    {
      icon: RefreshCw,
      color: "text-amber-600 bg-amber-50",
      titleEn: "7-Day Size Exchange",
      titleBn: "৭ দিনের ফ্রি সাইজ এক্সচেঞ্জ",
      descEn: "Size didn't fit? Exchange within 7 days hassle-free anywhere in BD.",
      descBn: "সাইজে না মিললে ৭ দিনের মধ্যে সহজে এক্সচেঞ্জ করার শতভাগ নিশ্চয়তা।"
    },
    {
      icon: Truck,
      color: "text-emerald-600 bg-emerald-50",
      titleEn: "Cash on Delivery",
      titleBn: "সারাদেশে ক্যাশ অন ডেলিভারি",
      descEn: "Inspect fabric quality before payment in 64 districts.",
      descBn: "পণ্য হাতে পেয়ে দেখে মূল্য পরিশোধ করুন ৬৪ জেলার যেকোনো প্রান্তে।"
    },
    {
      icon: ShieldCheck,
      color: "text-blue-600 bg-blue-50",
      titleEn: "Zero Shrinkage Guarantee",
      titleBn: "জিরো শ্রিংকেজ ১০০% গ্যারান্টি",
      descEn: "100% Combed Cotton, pre-washed so sizes never shrink after wash.",
      descBn: "১০০% প্রিমিয়াম সুতি ফেব্রিক, ধোয়ার পরেও মাপ ছোট হবে না।"
    },
    {
      icon: Scissors,
      color: "text-brand-terracotta bg-orange-50",
      titleEn: "Free Length Alterations",
      titleBn: "৬০\"-৭০\" চেস্টে ফ্রি অল্টারেশন",
      descEn: "Custom length & sleeve adjustments for 60\" to 70\" orders.",
      descBn: "বড় সাইজের পোশাকে আপনার উচ্চতা অনুযায়ী লেন্থ ঠিক করে দেওয়ার সুবিধা।"
    }
  ];

  return (
    <section className="bg-white py-10 border-y border-brand-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {badges.map((b, idx) => {
            const Icon = b.icon;
            return (
              <div 
                key={idx} 
                className="flex items-start gap-4 p-4 rounded-2xl bg-brand-offwhite border border-brand-border/70 hover:border-brand-navy/30 transition-all hover:shadow-xs"
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${b.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-brand-navy">
                    {lang === 'en' ? b.titleEn : b.titleBn}
                  </h3>
                  <p className="text-xs text-brand-charcoal-muted mt-1 leading-relaxed">
                    {lang === 'en' ? b.descEn : b.descBn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
