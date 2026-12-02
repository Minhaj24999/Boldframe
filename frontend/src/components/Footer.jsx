import React from 'react';
import { 
  Phone, 
  MapPin, 
  Clock, 
  Mail, 
  ShieldCheck, 
  RefreshCw, 
  Truck, 
  Lock,
  Scissors,
  Ruler
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer({ onOpenSizeGuide, onOpenTrackOrder, onOpenAdmin }) {
  const { lang, t } = useLanguage();

  return (
    <footer className="bg-brand-navy text-gray-300 text-xs border-t border-brand-navy-light/40">
      
      {/* Upper Footer: 4-Column Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          
          {/* Column 1: Brand Bio */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="logo-mark">
                <span className="logo-frame">B</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg text-white tracking-tight font-sans">
                    BOLD<span className="text-brand-terracotta">FRAME</span>
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold font-sans rounded bg-brand-terracotta/20 text-brand-terracotta border border-brand-terracotta/30 tracking-wide uppercase">
                    3XL to 14XL
                  </span>
                </div>
                <span className="text-[8.5px] font-bold tracking-[1.5px] text-gray-400 uppercase block">
                  TAILORED PLUS-SIZE
                </span>
              </div>
            </div>

            <p className="text-gray-300 leading-relaxed text-xs">
              {lang === 'en'
                ? 'Dedicated authentic plus-size fashion in Bangladesh. Precision-graded chest 46" to 70" (3XL–14XL) with zero shrinkage combed cotton.'
                : 'বাংলাদেশে বড় বডি ও ভুড়ির মানুষের জন্য বিশেষভাবে তৈরি আসল প্লাস-সাইজ পোশাক। ৪৬" থেকে ৭০" চেস্টে ১০০% আরাম ও পারফেক্ট ফিটিং।'}
            </p>

            <div className="pt-2 text-[11px] text-gray-400 space-y-1">
              <p className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lang === 'en' ? 'Nationwide Cash on Delivery (64 Districts)' : 'সারাদেশে ক্যাশ অন ডেলিভারি (৬৪ জেলা)'}</span>
              </p>
              <p className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{lang === 'en' ? '7-Day Free Size Exchange Guarantee' : '৭ দিনের ফ্রি সাইজ এক্সচেঞ্জ সুবিধা'}</span>
              </p>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider font-display">
              {lang === 'en' ? 'Customer Care' : 'গ্রাহক সেবা'}
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={onOpenSizeGuide}
                  className="hover:text-brand-terracotta transition-colors flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <Ruler className="w-3.5 h-3.5 text-brand-terracotta shrink-0" />
                  <span>{lang === 'en' ? 'Measurement Size Guide (3XL–14XL & 44–66)' : 'সাইজ মেজারমেন্ট গাইড'}</span>
                </button>
              </li>
              <li>
                <button
                  onClick={onOpenTrackOrder}
                  className="hover:text-brand-terracotta transition-colors flex items-center gap-1.5 cursor-pointer text-left"
                >
                  <Truck className="w-3.5 h-3.5 text-brand-terracotta" />
                  <span>{lang === 'en' ? 'Track My Parcel Status' : 'অর্ডার ট্র্যাকিং'}</span>
                </button>
              </li>
              <li>
                <a
                  href="#custom-fit-section"
                  className="hover:text-brand-terracotta transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5 text-brand-terracotta" />
                  <span>{lang === 'en' ? '60"–70" Custom Alteration Service' : '৬০"-৭০" কাস্টম অল্টারেশন'}</span>
                </a>
              </li>
              <li>
                <a
                  href="https://wa.me/8801936743699"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-brand-terracotta transition-colors"
                >
                  {lang === 'en' ? 'Size Consultation on WhatsApp' : 'হোয়াটসঅ্যাপে সাইজ পরামর্শ'}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Contact & Display Hub */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider font-display">
              {lang === 'en' ? 'Hub & Contact' : 'হটলাইন ও ঠিকানা'}
            </h3>
            <div className="space-y-2.5">
              <a
                href="tel:+8801936743699"
                className="flex items-start gap-2 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 text-brand-terracotta shrink-0 mt-0.5" />
                <div>
                  <span className="font-mono font-bold text-white block">+880 1936-743699</span>
                  <span className="text-[11px] text-gray-400">10:00 AM – 10:00 PM (Daily)</span>
                </div>
              </a>

              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand-terracotta shrink-0 mt-0.5" />
                <div>
                  <span className="text-white font-medium block">Display Hub & Studio</span>
                  <span className="text-gray-400 text-[11px]">Adabor, Dhaka-1207, Bangladesh</span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Mail className="w-4 h-4 text-brand-terracotta shrink-0 mt-0.5" />
                <span className="text-gray-400 text-[11px]">triplem.999r@gmail.com</span>
              </div>
            </div>
          </div>

          {/* Column 4: Delivery Fees & Payment Methods */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider font-display">
              {lang === 'en' ? 'Delivery & Payments' : 'ডেলিভারি চার্জ ও পেমেন্ট'}
            </h3>
            
            {/* Delivery fee breakdown */}
            <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span>{lang === 'en' ? 'Inside Dhaka:' : 'ঢাকার ভেতর:'}</span>
                <span className="font-bold text-white">৳ ৮০</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'en' ? 'Sub-Dhaka (Gazipur/Narayanganj):' : 'সাব-ঢাকা (গাজীপুর/নারায়ণগঞ্জ):'}</span>
                <span className="font-bold text-white">৳ ১০০</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'en' ? 'Outside Dhaka (Nationwide):' : 'ঢাকার বাইরে (সারাদেশ):'}</span>
                <span className="font-bold text-white">৳ ১৩০</span>
              </div>
            </div>

            {/* Courier badges */}
            <div className="pt-1">
              <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1.5">
                {lang === 'en' ? 'Delivery Partners' : 'কুরিয়ার পার্টনার'}
              </span>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-gray-300">
                <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10">Steadfast</span>
                <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10">Pathao</span>
                <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10">RedX</span>
                <span className="bg-white/10 px-2 py-0.5 rounded border border-white/10">eCourier</span>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Bottom Bar: Copyright & Admin Portal Link */}
      <div className="bg-brand-navy-light/30 border-t border-brand-navy-light/40 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-gray-400">
          <div>
            © {new Date().getFullYear()} BoldFrame (বোল্ড ফ্রেম). All rights reserved. Authentic Plus-Size Fashion in Bangladesh.
          </div>

          <div className="flex items-center gap-4">
            <span className="text-gray-500">Adabor, Dhaka-1207</span>
            <span>•</span>
            {/* Restricted Admin Access Link */}
            <button
              onClick={onOpenAdmin}
              className="hover:text-brand-terracotta text-gray-400 flex items-center gap-1 transition-colors cursor-pointer"
              title="Authorized Store Administrator Login"
            >
              <Lock className="w-3 h-3" />
              <span>Admin Portal</span>
            </button>
          </div>
        </div>
      </div>

    </footer>
  );
}
