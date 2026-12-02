import React from 'react';
import { Star, CheckCircle2, Quote } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function CustomerReviews() {
  const { lang } = useLanguage();

  const reviews = [
    {
      id: 1,
      name: "Md. Shakhawat Hossain",
      location: "Dhanmondi, Dhaka",
      sizeTagEn: "Chest 58\" • Ordered 9XL Katua",
      sizeTagBn: "চেস্ট ৫৮\" • ৯XL সাইজ কতুয়া",
      rating: 5,
      commentEn: "Finally a brand in BD that understands big bodies. Usually XXL from malls tears at the shoulders when I drive. BoldFrame's armhole is drafted with proper ease. 100% recommended.",
      commentBn: "অবশেষে বাংলাদেশে এমন একটা ব্র্যান্ড পেলাম যারা প্লাস সাইজের মানুষের আসল কষ্ট বুঝে। সাধারণ শোরুমের জামা পরলে বগল ও কাঁধে টান লাগত। বোল্ড ফ্রেমের কতুয়ার ফিটিং ও সুতি কাপড় অসাধারণ।"
    },
    {
      id: 2,
      name: "Imtiaz Karim",
      location: "Nasirabad, Chattogram",
      sizeTagEn: "Waist 52\" • Ordered Regular Jeans",
      sizeTagBn: "কোমর ৫২\" • রেগুলার জিন্স প্যান্ট",
      sizeMatch: "Perfect Rise & Thigh",
      rating: 5,
      commentEn: "Most brands that make 50+ waist pants keep the thigh too narrow or the rise too low. BoldFrame's regular jeans have ample thigh room and comfortable high-rise. Will order the chinos next.",
      commentBn: "বড় সাইজের জিন্স কিনতে গেলে সবচেয়ে বড় সমস্যা ছিল থাই টাইট হওয়া। বোল্ড ফ্রেমের জিন্সে থাইয়ে পর্যাপ্ত লুজ দেওয়া আছে, যার কারণে হাঁটাচলায় কোনো কষ্ট হয় না।"
    },
    {
      id: 3,
      name: "Nayeemur Rahman",
      location: "Sylhet Sadar",
      sizeTagEn: "Chest 64\" • Custom 12XL Panjabi",
      sizeTagBn: "চেস্ট ৬৪\" • ১২XL কাস্টম পাঞ্জাবি",
      rating: 5,
      commentEn: "I was worried about the garment being too long since I'm 5'8\" with a 64\" chest. Their team accommodated my custom length note during checkout free of charge. Received in 3 days via COD.",
      commentBn: "আমার হাইট ৫ ফুট ৮ ইঞ্চি কিন্তু চেস্ট ৬৪ ইঞ্চি হওয়ায় সবসময় জামা অনেক লম্বা হয়ে যেত। চেকআউটের নোটে বলায় তারা ফ্রিতে আমার মাপমতো লেন্থ কেটে দিয়েছে।"
    }
  ];

  return (
    <section className="py-12 md:py-16 bg-white border-b border-brand-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-terracotta/10 text-brand-terracotta text-xs font-bold uppercase tracking-wider mb-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'VERIFIED PLUS-SIZE FIT REVIEWS' : 'আসল কাস্টমারদের ফিটিং রিভিউ'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-brand-navy">
            {lang === 'en' ? 'Comfort That Speaks For Itself' : 'সন্তুষ্ট গ্রাহকদের বাস্তব অভিজ্ঞতা'}
          </h2>
          <p className="text-xs sm:text-sm text-brand-charcoal-muted mt-1.5">
            {lang === 'en'
              ? 'Real reviews from men and women across Bangladesh wearing our 3XL to 14XL garments.'
              : 'ঢাকা ও ৬৪ জেলার গ্রাহকরা যারা নিয়মিত বোল্ড ফ্রেমের ৩XL থেকে ১৪XL পোশাক ব্যবহার করছেন।'}
          </p>
        </div>

        {/* Reviews Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.map((r) => (
            <div 
              key={r.id}
              className="bg-brand-offwhite rounded-2xl p-6 border border-brand-border flex flex-col justify-between hover:shadow-md transition-shadow relative"
            >
              <div>
                {/* Rating Stars */}
                <div className="flex items-center gap-1 mb-3">
                  {[...Array(r.rating)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>

                {/* Comment */}
                <p className="text-xs sm:text-sm text-brand-charcoal leading-relaxed italic">
                  "{lang === 'en' ? r.commentEn : r.commentBn}"
                </p>
              </div>

              {/* Reviewer Details */}
              <div className="mt-6 pt-4 border-t border-brand-border/70">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm text-brand-navy">{r.name}</h4>
                    <span className="text-[11px] text-gray-500">{r.location}</span>
                  </div>
                  <span className="text-[10px] font-bold text-brand-navy bg-white px-2 py-1 rounded-md border border-brand-border font-mono">
                    {lang === 'en' ? r.sizeTagEn : r.sizeTagBn}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
