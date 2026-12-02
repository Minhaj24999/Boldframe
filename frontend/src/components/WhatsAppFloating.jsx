import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function WhatsAppFloating() {
  const { lang } = useLanguage();
  const [showTooltip, setShowTooltip] = useState(true);

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2 group">
      
      {/* Tooltip callout (hidden on small mobile to avoid obstructing hero/buttons) */}
      {showTooltip && (
        <div className="hidden sm:flex bg-brand-navy text-white text-xs py-1.5 px-3 rounded-xl shadow-lg border border-white/20 items-center gap-2 animate-bounce-gentle">
          <span className="text-[11px] font-semibold">
            {lang === 'en' ? 'Need size help? Chat with us' : 'সাইজ নিয়ে কথা বলতে নক দিন'}
          </span>
          <button 
            onClick={() => setShowTooltip(false)}
            className="text-gray-400 hover:text-white p-0.5 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Floating CTA Button */}
      <a
        href="https://wa.me/8801936743699?text=Hello%20BoldFrame,%20I%20have%20a%20question%20about%20your%20plus-size%20collection."
        target="_blank"
        rel="noreferrer"
        className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-xl hover:shadow-emerald-600/30 transition-all cursor-pointer transform hover:scale-105 active:scale-95 border-2 border-white"
        aria-label="Chat on WhatsApp"
        title="WhatsApp Support: +880 1938-743699"
      >
        <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
      </a>
    </div>
  );
}
