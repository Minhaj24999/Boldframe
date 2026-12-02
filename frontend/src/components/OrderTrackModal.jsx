import React, { useState } from 'react';
import { 
  X, 
  Search, 
  Package, 
  Clock, 
  CheckCircle2, 
  Truck, 
  MapPin, 
  Phone, 
  MessageCircle,
  AlertCircle
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { trackOrder } from '../services/api';

export default function OrderTrackModal({ isOpen, onClose }) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError('');
    setOrder(null);
    setSearched(true);

    try {
      const data = await trackOrder(query.trim());
      if (data && data.order) {
        setOrder(data.order);
      } else {
        setError(
          lang === 'en'
            ? 'No order found with this Order ID or Phone number.'
            : 'এই অর্ডার আইডি বা ফোন নম্বরে কোনো অর্ডার পাওয়া যায়নি।'
        );
      }
    } catch (err) {
      console.error('Error tracking order:', err);
      setError(
        lang === 'en'
          ? 'Could not retrieve order details. Please check the ID or contact us on WhatsApp.'
          : 'অর্ডার তথ্য পাওয়া যায়নি। আইডি ঠিক আছে কিনা দেখুন বা হোয়াটসঅ্যাপে যোগাযোগ করুন।'
      );
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { key: 'Pending', labelEn: 'Order Received', labelBn: 'অর্ডার গৃহীত' },
    { key: 'Confirmed', labelEn: 'Size Confirmed', labelBn: 'সাইজ নিশ্চিত' },
    { key: 'In Courier', labelEn: 'Handed to Courier', labelBn: 'কুরিয়ারে প্রেরিত' },
    { key: 'Delivered', labelEn: 'Delivered', labelBn: 'ডেলিভার্ড' }
  ];

  const getStepIndex = (status) => {
    switch (status) {
      case 'Pending': return 0;
      case 'Confirmed': return 1;
      case 'In Courier': return 2;
      case 'Delivered': return 3;
      default: return 0;
    }
  };

  const currentStep = order ? getStepIndex(order.status) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-brand-charcoal/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative bg-white w-full max-w-xl rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col border border-brand-border animate-fade-in max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-brand-navy text-white flex items-center justify-between border-b border-brand-navy-light shrink-0">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-brand-terracotta" />
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg">
                {lang === 'en' ? 'Track Your Order' : 'অর্ডার ট্র্যাক করুন'}
              </h2>
              <p className="text-[11px] text-gray-300">
                {lang === 'en' ? 'Real-time delivery & dispatch status' : 'অর্ডারের বর্তমান অবস্থা ও ডেলিভারি আপডেট'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Search Form */}
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                required
                placeholder={lang === 'en' ? 'Enter Order ID (e.g. BF-ORD-1001) or Phone' : 'অর্ডার আইডি (যেমন BF-ORD-1001) বা ফোন দিন'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none uppercase font-mono"
              />
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-hover text-white font-bold text-xs shrink-0 transition-colors cursor-pointer disabled:bg-gray-300"
            >
              {loading ? (lang === 'en' ? 'Searching...' : 'খোঁজা হচ্ছে...') : (lang === 'en' ? 'Track' : 'ট্র্যাক')}
            </button>
          </form>

          {/* Error Message */}
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Result Card */}
          {order && (
            <div className="bg-brand-offwhite rounded-2xl p-4 sm:p-5 border border-brand-border space-y-4 animate-fade-in">
              
              {/* Order Meta Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-brand-border">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-extrabold text-brand-navy">
                      {order.id}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      order.status === 'Delivered' 
                        ? 'bg-emerald-100 text-emerald-800'
                        : order.status === 'Cancelled'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}>
                      {order.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-500">
                    {new Date(order.createdAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'bn-BD', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-xs text-gray-500 block">{lang === 'en' ? 'Payable Amount:' : 'মোট মূল্য:'}</span>
                  <span className="text-base font-extrabold text-brand-navy">
                    ৳ {(order.total ?? order.totalAmount ?? 0).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Progress Steps Timeline */}
              {order.status !== 'Cancelled' ? (
                <div className="py-2">
                  <div className="grid grid-cols-4 gap-1 relative">
                    {steps.map((st, i) => {
                      const isPastOrCurrent = i <= currentStep;
                      return (
                        <div key={st.key} className="flex flex-col items-center text-center">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all mb-1.5 ${
                            isPastOrCurrent
                              ? 'bg-brand-terracotta text-white shadow-xs ring-4 ring-brand-terracotta/20'
                              : 'bg-gray-200 text-gray-400'
                          }`}>
                            {isPastOrCurrent ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                          </div>
                          <span className={`text-[10px] font-semibold leading-tight ${
                            isPastOrCurrent ? 'text-brand-navy' : 'text-gray-400'
                          }`}>
                            {lang === 'en' ? st.labelEn : st.labelBn}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-medium">
                  {lang === 'en' ? 'This order was cancelled.' : 'এই অর্ডারটি বাতিল করা হয়েছে।'}
                </div>
              )}

              {/* Items List */}
              <div className="space-y-2 pt-2 border-t border-brand-border">
                <h4 className="text-xs font-bold text-brand-navy">
                  {lang === 'en' ? 'Purchased Items:' : 'অর্ডারের পণ্যসমূহ:'}
                </h4>
                {order.items?.map((it, idx) => {
                  const itemTitle = lang === 'en'
                    ? (it.titleEn || it.title || 'Apparel Item')
                    : (it.titleBn || it.titleEn || it.title || 'পোশাক');
                  const itemSize = it.selectedSize || it.size || '';
                  return (
                    <div key={idx} className="flex items-center justify-between text-xs bg-white p-2.5 rounded-xl border border-brand-border/60">
                      <div>
                        <p className="font-semibold text-brand-navy">{itemTitle}</p>
                        <p className="text-[10px] text-gray-500 font-mono">
                          {it.sku ? `SKU: ${it.sku} • ` : ''}
                          {lang === 'en' ? 'Size:' : 'সাইজ:'}{' '}
                          <span className="font-bold text-brand-terracotta">{itemSize || 'N/A'}</span> (x{it.quantity})
                        </p>
                      </div>
                      <span className="font-bold text-brand-navy">৳ {((Number(it.price) || 0) * (Number(it.quantity) || 1)).toLocaleString()}</span>
                    </div>
                  );
                })}
              </div>

              {/* Delivery Details */}
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                {order.customer?.name ? (
                  <div className="bg-white p-2.5 rounded-xl border border-brand-border/60">
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">{lang === 'en' ? 'Recipient' : 'প্রাপক'}</span>
                    <p className="font-semibold text-brand-navy">{order.customer.name}</p>
                    <p className="font-mono text-gray-600 text-[11px]">{order.customer.phone}</p>
                  </div>
                ) : (
                  <div className="bg-white p-2.5 rounded-xl border border-brand-border/60">
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">{lang === 'en' ? 'Payment & Delivery' : 'পেমেন্ট ও ডেলিভারি'}</span>
                    <p className="font-semibold text-brand-navy uppercase">{order.paymentMethod || 'COD'}</p>
                    <p className="text-gray-600 text-[11px]">
                      {lang === 'en' ? 'Delivery Fee:' : 'ডেলিভারি ফি:'} ৳ {order.deliveryFee ?? 80}
                    </p>
                  </div>
                )}
                <div className="bg-white p-2.5 rounded-xl border border-brand-border/60">
                  <span className="text-gray-500 block text-[10px] uppercase font-semibold">{lang === 'en' ? 'Destination' : 'ঠিকানা'}</span>
                  <p className="font-semibold text-brand-navy">{order.customer?.district || order.district || 'Dhaka'}</p>
                  {order.customer?.address ? (
                    <p className="text-gray-600 text-[11px] line-clamp-1">{order.customer.address}</p>
                  ) : (
                    <p className="text-gray-600 text-[11px]">
                      {order.itemsCount ?? (order.items?.length || 0)} {lang === 'en' ? 'item(s)' : 'টি পণ্য'}
                    </p>
                  )}
                </div>
              </div>

              {/* WhatsApp Support Button */}
              <a
                href={`https://wa.me/8801936743699?text=${encodeURIComponent(`Hello BoldFrame, I am inquiring about Order ID: ${order.id}.`)}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>{lang === 'en' ? 'Message Support for this Order' : 'এই অর্ডার নিয়ে হোয়াটসঅ্যাপে কথা বলুন'}</span>
              </a>

            </div>
          )}

          {/* Quick Help info */}
          {!order && !loading && (
            <div className="text-center p-4 text-xs text-gray-500">
              <p>
                {lang === 'en'
                  ? 'Need immediate assistance? Hotline: +880 1936-743699'
                  : 'জরুরি সহায়তার জন্য হটলাইনে কল করুন: +৮৮০ ১৯৩৬-৭৪৩৬৯৯'}
              </p>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
