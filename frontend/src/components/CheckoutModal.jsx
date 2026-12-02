import React, { useState, useEffect } from 'react';
import { 
  X, 
  CheckCircle2, 
  Truck, 
  ShieldCheck, 
  Copy, 
  MessageCircle, 
  Gift, 
  CreditCard, 
  MapPin, 
  User, 
  Phone, 
  Scissors,
  AlertCircle
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { createOrder, getDistricts } from '../services/api';

export default function CheckoutModal({ 
  isOpen, 
  onClose, 
  directItem = null 
}) {
  const { lang, t } = useLanguage();
  const { cart, subtotal, clearCart } = useCart();
  const { user, addOrderToUser } = useAuth();

  // If directItem is passed, use that; otherwise use cart
  const orderItems = directItem 
    ? [{
        productId: directItem.id,
        sku: directItem.sku,
        title: directItem.titleEn || directItem.title,
        titleEn: directItem.titleEn || directItem.title,
        titleBn: directItem.titleBn,
        size: directItem.selectedSize || '3XL',
        selectedSize: directItem.selectedSize || '3XL',
        quantity: directItem.quantity || 1,
        price: directItem.price,
        image: directItem.image
      }]
    : cart.map(item => ({
        productId: item.productId || item.id,
        sku: item.sku,
        title: item.titleEn || item.title,
        titleEn: item.titleEn || item.title,
        titleBn: item.titleBn,
        size: item.selectedSize || item.size,
        selectedSize: item.selectedSize || item.size,
        quantity: item.quantity,
        price: item.price,
        image: item.image
      }));

  const itemsSubtotal = directItem 
    ? (directItem.price * (directItem.quantity || 1))
    : subtotal;

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    district: 'Dhaka',
    address: '',
    heightNote: '',
    isGift: false,
    giftRecipientName: '',
    giftMessage: '',
    paymentMethod: 'cod', // 'cod' | 'bkash'
    senderNumber: '',
    trxId: ''
  });

  const [deliveryZone, setDeliveryZone] = useState('inside_dhaka'); // 'inside_dhaka' | 'sub_dhaka' | 'outside_dhaka'
  const [districts, setDistricts] = useState([]);
  const [shippingFee, setShippingFee] = useState(80);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  // Load districts
  useEffect(() => {
    async function loadDistricts() {
      try {
        const data = await getDistricts();
        if (Array.isArray(data) && data.length > 0) {
          setDistricts(data);
          const dhaka = data.find(d => (d.name === 'Dhaka' || d.nameEn === 'Dhaka'));
          if (dhaka) {
            setFormData(prev => ({ ...prev, district: dhaka.name || 'Dhaka' }));
            setShippingFee(dhaka.deliveryFee || 80);
            setDeliveryZone('inside_dhaka');
          }
        }
      } catch (err) {
        console.error('Error fetching districts:', err);
      }
    }
    loadDistricts();
  }, []);

  // Reset confirmation/error state each time modal opens so a 2nd order can be placed
  useEffect(() => {
    if (isOpen) {
      setCompletedOrder(null);
      setErrorMessage('');
      setCopiedId(false);
    }
  }, [isOpen]);

  // Pre-fill fields from authenticated customer profile
  useEffect(() => {
    if (user && isOpen) {
      setFormData(prev => ({
        ...prev,
        name: prev.name || user.name || '',
        phone: prev.phone || user.phone || '',
        district: user.district || prev.district || 'Dhaka',
        address: prev.address || user.address || ''
      }));
    }
  }, [user, isOpen]);

  if (!isOpen) return null;

  // Handle Delivery Zone Button Click
  const handleZoneSelect = (zone) => {
    setDeliveryZone(zone);
    if (zone === 'inside_dhaka') {
      setShippingFee(80);
      setFormData(prev => ({ ...prev, district: 'Dhaka' }));
    } else if (zone === 'sub_dhaka') {
      setShippingFee(100);
      setFormData(prev => ({ ...prev, district: 'Gazipur' }));
    } else {
      setShippingFee(130);
      setFormData(prev => ({ ...prev, district: 'Chattogram' }));
    }
  };

  // Handle District Dropdown Change
  const handleDistrictChange = (e) => {
    const selectedDistName = e.target.value;
    const found = districts.find(d => 
      (d.name && d.name.toLowerCase() === selectedDistName.toLowerCase()) ||
      (d.nameEn && d.nameEn.toLowerCase() === selectedDistName.toLowerCase()) ||
      (d.nameBn && d.nameBn === selectedDistName)
    );

    const fee = found ? found.deliveryFee : 130;
    setFormData(prev => ({ ...prev, district: selectedDistName }));
    setShippingFee(fee);

    if (fee === 80) {
      setDeliveryZone('inside_dhaka');
    } else if (fee === 100) {
      setDeliveryZone('sub_dhaka');
    } else {
      setDeliveryZone('outside_dhaka');
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const grandTotal = itemsSubtotal + shippingFee;

  // Submit Order
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Phone validation (11 digits BD phone)
    const phoneClean = formData.phone.trim().replace(/[-+ ]/g, '');
    if (!/^01[3-9]\d{8}$/.test(phoneClean) && !/^8801[3-9]\d{8}$/.test(phoneClean)) {
      setErrorMessage(
        lang === 'en' 
          ? 'Please enter a valid 11-digit Bangladeshi mobile number (e.g., 01712345678).' 
          : 'অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: ০১৭১২৩৪৫৬৭৮)।'
      );
      return;
    }

    // If bKash or Nagad, require TrxID and Sender Number
    if ((formData.paymentMethod === 'bkash' || formData.paymentMethod === 'nagad')) {
      if (!formData.senderNumber.trim() || !formData.trxId.trim()) {
        setErrorMessage(
          lang === 'en'
            ? 'Please enter your bKash/Nagad sender mobile number and Transaction ID (TrxID).'
            : 'অনুগ্রহ করে টাকা পাঠানোর নম্বর এবং ট্রানজেকশন আইডি (TrxID) প্রদান করুন।'
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      // Send both flat and nested schemas to guarantee 100% backend compatibility
      const orderPayload = {
        customerName: formData.name.trim(),
        name: formData.name.trim(),
        phone: phoneClean,
        district: formData.district,
        fullAddress: formData.address.trim(),
        address: formData.address.trim(),
        customHeight: formData.heightNote.trim(),
        customer: {
          name: formData.name.trim(),
          phone: phoneClean,
          district: formData.district,
          address: formData.address.trim(),
          heightNote: formData.heightNote.trim()
        },
        items: orderItems,
        subtotal: itemsSubtotal,
        deliveryFee: shippingFee,
        shippingFee: shippingFee,
        total: grandTotal,
        totalAmount: grandTotal,
        paymentMethod: formData.paymentMethod,
        paymentDetails: (formData.paymentMethod === 'bkash' || formData.paymentMethod === 'nagad') ? {
          senderNumber: formData.senderNumber.trim(),
          trxId: formData.trxId.trim().toUpperCase()
        } : null,
        trxId: formData.trxId.trim().toUpperCase(),
        senderPhone: formData.senderNumber.trim(),
        isGift: formData.isGift,
        giftDetails: formData.isGift ? {
          recipientName: formData.giftRecipientName.trim(),
          message: formData.giftMessage.trim()
        } : null,
        giftMessage: formData.giftMessage.trim(),
        recipientName: formData.giftRecipientName.trim()
      };

      const result = await createOrder(orderPayload);
      
      if (!directItem) {
        clearCart();
      }
      
      const savedOrder = result.order || {
        id: result.orderId || 'BF-ORD-SUCCESS',
        total: grandTotal,
        createdAt: new Date().toISOString(),
        items: orderItems,
        status: 'Pending'
      };

      setCompletedOrder(savedOrder);

      if (addOrderToUser) {
        addOrderToUser(savedOrder);
      }
    } catch (err) {
      console.error('Order submission failed:', err);
      setErrorMessage(
        err.message || (lang === 'en'
          ? 'Failed to place order. Please check your network and try again.'
          : 'অর্ডারটি গ্রহণ করা সম্ভব হয়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const copyOrderId = () => {
    if (completedOrder) {
      navigator.clipboard.writeText(completedOrder.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-brand-charcoal/70 backdrop-blur-xs transition-opacity"
        onClick={() => !submitting && onClose()}
      />

      {/* Main Dialog */}
      <div className="relative bg-white w-full max-w-3xl rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden z-10 max-h-[94vh] flex flex-col border border-brand-border animate-fade-in">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-brand-navy text-white flex items-center justify-between border-b border-brand-navy-light shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg">
                {completedOrder 
                  ? (lang === 'en' ? 'Order Confirmed!' : 'অর্ডার সফল হয়েছে!') 
                  : (lang === 'en' ? '1-Page Express Checkout' : '১-পেজ দ্রুত চেকআউট')}
              </h2>
              <p className="text-[11px] text-gray-300">
                {lang === 'en' ? 'Nationwide Cash on Delivery • 64 Districts' : 'সারাদেশে ক্যাশ অন ডেলিভারি • ৬৪ জেলায় হোম ডেলিভারি'}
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

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {completedOrder ? (
            /* SUCCESS CONFIRMATION SCREEN */
            <div className="py-6 text-center space-y-5 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl font-bold font-display text-brand-navy">
                  {lang === 'en' ? 'Thank You for Choosing BoldFrame!' : 'ধন্যবাদ! আপনার অর্ডারটি নিশ্চিত হয়েছে।'}
                </h3>
                <p className="text-xs sm:text-sm text-brand-charcoal-muted mt-1 max-w-md mx-auto">
                  {lang === 'en'
                    ? 'Our representative will call your number shortly to verify your measurements before dispatching.'
                    : 'আমাদের কাস্টমার প্রতিনিধি শীঘ্রই আপনার নম্বরে কল করে সাইজ ভেরিফাই করবেন।'}
                </p>
              </div>

              {/* Order ID Box */}
              <div className="bg-brand-offwhite p-4 rounded-2xl border border-brand-border inline-flex flex-col items-center gap-2 max-w-sm w-full mx-auto">
                <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                  {lang === 'en' ? 'Your Order ID' : 'আপনার অর্ডার আইডি'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-extrabold text-brand-navy">
                    {completedOrder.id}
                  </span>
                  <button
                    onClick={copyOrderId}
                    className="p-1.5 rounded-lg bg-white border border-gray-300 hover:bg-gray-100 text-brand-navy text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedId ? (lang === 'en' ? 'Copied' : 'কপি হয়েছে') : (lang === 'en' ? 'Copy' : 'কপি')}</span>
                  </button>
                </div>
                <div className="text-xs text-brand-charcoal font-medium">
                  {lang === 'en' ? 'Total Payable on Delivery:' : 'ডেলিভারির সময় প্রদেয় মোট মূল্য:'}{' '}
                  <span className="font-bold text-brand-terracotta">৳ {completedOrder.total?.toLocaleString()}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <a
                  href={`https://wa.me/8801936743699?text=${encodeURIComponent(`Hello BoldFrame, I placed Order ${completedOrder.id}. Please confirm my measurements.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>{lang === 'en' ? 'Confirm on WhatsApp' : 'হোয়াটসঅ্যাপে দ্রুত কনফার্ম করুন'}</span>
                </a>

                <button
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-brand-navy hover:bg-brand-navy-light text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Continue Shopping' : 'আরো কেনাকাটা করুন'}
                </button>
              </div>
            </div>
          ) : (
            /* CHECKOUT FORM */
            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Order Items Preview */}
              <div className="bg-brand-offwhite p-3.5 sm:p-4 rounded-2xl border border-brand-border space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-brand-navy">
                  <span>{lang === 'en' ? 'Order Items' : 'অর্ডারের পণ্যসমূহ'} ({orderItems.length})</span>
                  <span>৳ {itemsSubtotal.toLocaleString()}</span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-2 divide-y divide-brand-border/60 pr-1">
                  {orderItems.map((item, idx) => (
                    <div key={idx} className="pt-2 flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2">
                        <img src={item.image} alt="" className="w-9 h-11 object-cover rounded bg-white shrink-0" />
                        <div>
                          <p className="font-semibold text-brand-navy line-clamp-1">{item.title}</p>
                          <p className="text-[10px] text-gray-500 font-mono">
                            SKU: {item.sku} • {lang === 'en' ? 'Size:' : 'সাইজ:'} <span className="font-bold text-brand-terracotta">{item.size}</span> (x{item.quantity})
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-brand-navy shrink-0">
                        ৳ {(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Zone Selector (Inside Dhaka, Sub-Dhaka, Outside Dhaka) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-brand-navy uppercase tracking-wider flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-brand-terracotta" />
                  <span>{lang === 'en' ? '1. Select Delivery Area' : '১. ডেলিভারি এরিয়া নির্বাচন করুন'}</span>
                </label>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* Inside Dhaka: 80 */}
                  <button
                    type="button"
                    onClick={() => handleZoneSelect('inside_dhaka')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      deliveryZone === 'inside_dhaka'
                        ? 'bg-brand-navy text-white border-brand-navy ring-2 ring-brand-terracotta/40 shadow-sm'
                        : 'bg-brand-offwhite hover:bg-white border-brand-border text-brand-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-bold text-xs">
                        {lang === 'en' ? 'Inside Dhaka' : 'ঢাকার ভেতর'}
                      </span>
                      <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${
                        deliveryZone === 'inside_dhaka' ? 'bg-brand-terracotta text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        ৳ ৮০
                      </span>
                    </div>
                    <span className={`text-[11px] mt-1.5 ${deliveryZone === 'inside_dhaka' ? 'text-gray-300' : 'text-gray-500'}`}>
                      {lang === 'en' ? 'Dhaka City Corporation' : 'ঢাকা সিটি কর্পোরেশন এলাকা'}
                    </span>
                  </button>

                  {/* Sub-Dhaka: 100 */}
                  <button
                    type="button"
                    onClick={() => handleZoneSelect('sub_dhaka')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      deliveryZone === 'sub_dhaka'
                        ? 'bg-brand-navy text-white border-brand-navy ring-2 ring-brand-terracotta/40 shadow-sm'
                        : 'bg-brand-offwhite hover:bg-white border-brand-border text-brand-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-bold text-xs">
                        {lang === 'en' ? 'Sub-Dhaka' : 'সাব-ঢাকা'}
                      </span>
                      <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${
                        deliveryZone === 'sub_dhaka' ? 'bg-brand-terracotta text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        ৳ ১০০
                      </span>
                    </div>
                    <span className={`text-[11px] mt-1.5 ${deliveryZone === 'sub_dhaka' ? 'text-gray-300' : 'text-gray-500'}`}>
                      {lang === 'en' ? 'Gazipur, Savar, Narayanganj, Keraniganj' : 'গাজীপুর, সাভার, নারায়ণগঞ্জ, কেরানীগঞ্জ'}
                    </span>
                  </button>

                  {/* Outside Dhaka: 130 */}
                  <button
                    type="button"
                    onClick={() => handleZoneSelect('outside_dhaka')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      deliveryZone === 'outside_dhaka'
                        ? 'bg-brand-navy text-white border-brand-navy ring-2 ring-brand-terracotta/40 shadow-sm'
                        : 'bg-brand-offwhite hover:bg-white border-brand-border text-brand-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-bold text-xs">
                        {lang === 'en' ? 'Outside Dhaka' : 'ঢাকার বাইরে'}
                      </span>
                      <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${
                        deliveryZone === 'outside_dhaka' ? 'bg-brand-terracotta text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        ৳ ১৩০
                      </span>
                    </div>
                    <span className={`text-[11px] mt-1.5 ${deliveryZone === 'outside_dhaka' ? 'text-gray-300' : 'text-gray-500'}`}>
                      {lang === 'en' ? 'All other 59 districts in Bangladesh' : 'দেশের অন্য সকল জেলা (৬৪ জেলা)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Customer Details Form */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-brand-navy uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-4 h-4 text-brand-terracotta" />
                  <span>{lang === 'en' ? '2. Customer Information' : '২. কাস্টমার ও ডেলিভারি ঠিকানা'}</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-brand-charcoal mb-1">
                      {lang === 'en' ? 'Your Name *' : 'আপনার পুরো নাম *'}
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder={lang === 'en' ? 'e.g., Tanvir Ahmed' : 'যেমন: তানভীর আহমেদ'}
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-brand-charcoal mb-1">
                      {lang === 'en' ? 'Mobile Number (11 digits) *' : 'মোবাইল নম্বর (১১ ডিজিট) *'}
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="01XXXXXXXXX"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none transition-all font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* District Dropdown with full Bangla & English names */}
                  <div>
                    <label className="block text-[11px] font-semibold text-brand-charcoal mb-1">
                      {lang === 'en' ? 'District (64 Districts) *' : 'জেলা নির্বাচন করুন (৬৪ জেলা) *'}
                    </label>
                    <select
                      name="district"
                      value={formData.district}
                      onChange={handleDistrictChange}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none transition-all cursor-pointer font-medium"
                    >
                      {districts.map((d) => {
                        const distName = d.name || d.nameEn || 'Dhaka';
                        const distNameBn = d.nameBn || distName;
                        const feeTag = d.deliveryFee === 80 
                          ? (lang === 'en' ? 'Inside Dhaka - ৳80' : 'ঢাকার ভেতর - ৮০৳')
                          : d.deliveryFee === 100 
                            ? (lang === 'en' ? 'Sub-Dhaka - ৳100' : 'সাব-ঢাকা - ১০০৳')
                            : (lang === 'en' ? 'Outside Dhaka - ৳130' : 'ঢাকার বাইরে - ১৩০৳');

                        return (
                          <option key={d.id || distName} value={distName}>
                            {lang === 'en' ? `${distName} (${feeTag})` : `${distNameBn} (${feeTag})`}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-brand-charcoal mb-1">
                      {lang === 'en' ? 'Full Delivery Address *' : 'সম্পূর্ণ ঠিকানা (বাসা/রোড/থানা) *'}
                    </label>
                    <input
                      type="text"
                      name="address"
                      required
                      placeholder={lang === 'en' ? 'House #, Road #, Area' : 'বাসা নং, রোড নং, এলাকা/থানা'}
                      value={formData.address}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Optional Height & Sleeve Note for Plus Size */}
                <div>
                  <label className="block text-[11px] font-semibold text-brand-charcoal mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-brand-navy font-bold">
                      <Scissors className="w-3.5 h-3.5 text-brand-terracotta" />
                      {lang === 'en' ? 'Height / Custom Length Note (Optional)' : 'উচ্চতা ও বিশেষ অল্টারেশন নোট (ঐচ্ছিক)'}
                    </span>
                    <span className="text-[10px] text-gray-500">{lang === 'en' ? 'Free service' : 'ফ্রি সার্ভিস'}</span>
                  </label>
                  <input
                    type="text"
                    name="heightNote"
                    placeholder={lang === 'en' ? "e.g., Height 5'7\", shorten shirt length by 1 inch" : "যেমন: উচ্চতা ৫'৭\", শার্টের ঝুল ১ ইঞ্চি খাটো করবেন"}
                    value={formData.heightNote}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none transition-all"
                  />
                </div>

                {/* Send as a Gift Checkbox */}
                <div className="pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-brand-charcoal">
                    <input
                      type="checkbox"
                      name="isGift"
                      checked={formData.isGift}
                      onChange={handleInputChange}
                      className="w-4 h-4 rounded text-brand-navy focus:ring-brand-navy cursor-pointer"
                    />
                    <Gift className="w-3.5 h-3.5 text-brand-terracotta" />
                    <span>{lang === 'en' ? 'Send this order as a gift' : 'প্রিয়জনকে উপহার হিসেবে পাঠাতে চান?'}</span>
                  </label>

                  {formData.isGift && (
                    <div className="mt-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2 animate-fade-in text-xs">
                      <div>
                        <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                          {lang === 'en' ? "Recipient's Name" : 'উপহার প্রাপকের নাম'}
                        </label>
                        <input
                          type="text"
                          name="giftRecipientName"
                          placeholder={lang === 'en' ? 'Recipient Name' : 'প্রাপকের নাম'}
                          value={formData.giftRecipientName}
                          onChange={handleInputChange}
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-amber-300 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                          {lang === 'en' ? 'Custom Greeting Message' : 'শুভেচ্ছা বার্তা'}
                        </label>
                        <input
                          type="text"
                          name="giftMessage"
                          placeholder={lang === 'en' ? 'Happy Birthday Brother!' : 'শুভ জন্মদিন ভাইয়া!'}
                          value={formData.giftMessage}
                          onChange={handleInputChange}
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-amber-300 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

              </div>

              {/* Payment Method Selection */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-brand-navy uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-brand-terracotta" />
                  <span>{lang === 'en' ? '3. Payment Method' : '৩. মূল্য পরিশোধের মাধ্যম'}</span>
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  {/* Option 1: COD */}
                  <label className={`p-3.5 rounded-xl border flex flex-col justify-between cursor-pointer transition-all ${
                    formData.paymentMethod === 'cod'
                      ? 'border-brand-navy bg-brand-navy/5 ring-2 ring-brand-navy/30'
                      : 'border-brand-border bg-white hover:bg-brand-offwhite'
                  }`}>
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cod"
                        checked={formData.paymentMethod === 'cod'}
                        onChange={handleInputChange}
                        className="text-brand-navy"
                      />
                      <span className="font-bold text-xs text-brand-navy">
                        {lang === 'en' ? 'Cash on Delivery' : 'ক্যাশ অন ডেলিভারি'}
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-500 mt-1 pl-5">
                      {lang === 'en' ? 'Pay upon receiving' : 'পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন'}
                    </span>
                  </label>

                  {/* Option 2: bKash / Nagad */}
                  <label className={`p-3.5 rounded-xl border flex flex-col justify-between cursor-pointer transition-all ${
                    (formData.paymentMethod === 'bkash' || formData.paymentMethod === 'nagad')
                      ? 'border-brand-navy bg-brand-navy/5 ring-2 ring-brand-navy/30'
                      : 'border-brand-border bg-white hover:bg-brand-offwhite'
                  }`}>
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bkash"
                        checked={formData.paymentMethod === 'bkash' || formData.paymentMethod === 'nagad'}
                        onChange={handleInputChange}
                        className="text-brand-navy"
                      />
                      <span className="font-bold text-xs text-brand-navy">
                        {lang === 'en' ? 'bKash / Nagad' : 'বিকাশ / নগদ'}
                      </span>
                    </div>
                    <span className="text-[10px] text-pink-700 font-semibold mt-1 pl-5">
                      {lang === 'en' ? 'Send Money / Merchant' : 'সেন্ড মানি বা মার্চেন্ট পেমেন্ট'}
                    </span>
                  </label>
                </div>

                {/* If bKash or Nagad selected, show TrxID inputs */}
                {(formData.paymentMethod === 'bkash' || formData.paymentMethod === 'nagad') && (
                  <div className="p-3.5 rounded-xl bg-pink-50 border border-pink-200 text-xs space-y-3 animate-fade-in">
                    <div className="flex items-center justify-between text-pink-900 font-bold">
                      <span>{lang === 'en' ? 'bKash/Nagad Number:' : 'বিকাশ/নগদ নম্বর:'}</span>
                      <span className="font-mono text-sm bg-white px-2 py-0.5 rounded border border-pink-300">
                        +880 1936-743699
                      </span>
                    </div>
                    <p className="text-[11px] text-pink-800">
                      {lang === 'en'
                        ? 'Please Send Money ৳ ' + grandTotal.toLocaleString() + ' to the number above, then enter the sender number and Transaction ID below.'
                        : 'উপরের নম্বরে মোট ৳ ' + grandTotal.toLocaleString() + ' সেন্ড মানি করে নিচের বক্সে আপনার নম্বর এবং TrxID দিন।'}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-pink-900 mb-1">
                          {lang === 'en' ? 'Sender Mobile Number *' : 'যে নম্বর থেকে পাঠিয়েছেন *'}
                        </label>
                        <input
                          type="tel"
                          name="senderNumber"
                          required
                          placeholder="01XXXXXXXXX"
                          value={formData.senderNumber}
                          onChange={handleInputChange}
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-pink-300 focus:outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-pink-900 mb-1">
                          {lang === 'en' ? 'Transaction ID (TrxID) *' : 'ট্রানজেকশন আইডি (TrxID) *'}
                        </label>
                        <input
                          type="text"
                          name="trxId"
                          required
                          placeholder="e.g. BL9X72K0P"
                          value={formData.trxId}
                          onChange={handleInputChange}
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-pink-300 focus:outline-none font-mono uppercase"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Error Message */}
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs text-red-700 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{errorMessage}</span>
                </div>
              )}

              {/* Grand Total Summary & Submit */}
              <div className="pt-3 border-t border-brand-border space-y-3">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-brand-charcoal">
                    <span>{lang === 'en' ? 'Subtotal:' : 'পণ্যের মূল্য:'}</span>
                    <span className="font-semibold">৳ {itemsSubtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-brand-charcoal">
                    <span>
                      {lang === 'en' ? `Delivery Fee (${formData.district}):` : `ডেলিভারি চার্জ (${formData.district}):`}
                    </span>
                    <span className="font-semibold text-emerald-700">৳ {shippingFee}</span>
                  </div>
                  <div className="flex justify-between text-sm sm:text-base font-extrabold text-brand-navy pt-2 border-t border-brand-border/60">
                    <span>{lang === 'en' ? 'Grand Total Payable:' : 'সর্বমোট প্রদেয় মূল্য:'}</span>
                    <span className="text-brand-terracotta">৳ {grandTotal.toLocaleString()}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 px-4 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-hover text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-brand-terracotta/25 transition-all cursor-pointer active:scale-98 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {submitting 
                      ? (lang === 'en' ? 'Processing Order...' : 'অর্ডার গ্রহণ করা হচ্ছে...') 
                      : (lang === 'en' ? `Confirm Order (৳ ${grandTotal.toLocaleString()})` : `অর্ডার কনফার্ম করুন (৳ ${grandTotal.toLocaleString()})`)}
                  </span>
                </button>
              </div>

            </form>
          )}
        </div>

      </div>
    </div>
  );
}
