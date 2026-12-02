import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Package, 
  LogOut, 
  CheckCircle2, 
  Clock, 
  Calendar,
  Save,
  ShoppingBag
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getDistricts } from '../services/api';

export default function ProfileModal({ isOpen, onClose, onBrowseProducts }) {
  const { lang, t } = useLanguage();
  const { user, logout, updateProfile, userOrders } = useAuth();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'orders'
  const [districts, setDistricts] = useState([]);
  const [district, setDistrict] = useState(user?.district || 'Dhaka');
  const [address, setAddress] = useState(user?.address || '');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      setDistrict(user.district || 'Dhaka');
      setAddress(user.address || '');
    }
  }, [user]);

  useEffect(() => {
    async function loadDistricts() {
      try {
        const list = await getDistricts();
        if (Array.isArray(list)) setDistricts(list);
      } catch (e) {
        // fallback
      }
    }
    loadDistricts();
  }, []);

  if (!isOpen || !user) return null;

  const handleSaveAddress = (e) => {
    e.preventDefault();
    updateProfile({ district, address });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleLogout = () => {
    logout();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-brand-navy text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-white/20 flex items-center justify-center text-white font-bold text-sm">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
              ) : (
                <span className="font-bold text-base text-white">
                  {user.name ? user.name.charAt(0).toUpperCase() : <User className="w-5 h-5 text-slate-300" />}
                </span>
              )}
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-white tracking-tight">
                {user.name}
              </h2>
              <span className="text-[11px] text-slate-300 font-medium">
                {user.email || user.phone}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-2">
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 py-3 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-brand-navy text-brand-navy'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <User className="w-4 h-4" />
            <span>{t('profileDetails')}</span>
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-2 py-3 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'border-brand-navy text-brand-navy'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>{t('ordersHistory')}</span>
            {userOrders.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700">
                {userOrders.length}
              </span>
            )}
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'profile' ? (
            <div className="space-y-5">
              
              {/* Account Overview Box */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{t('fullName')}</span>
                  <span className="font-semibold text-slate-800">{user.name}</span>
                </div>
                {user.email && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Email</span>
                    <span className="font-medium text-slate-800">{user.email}</span>
                  </div>
                )}
                {user.phone && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Mobile</span>
                    <span className="font-medium text-slate-800">{user.phone}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Sign-in Method</span>
                  <span className="capitalize px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 text-slate-700">
                    {user.provider || 'Standard'}
                  </span>
                </div>
              </div>

              {/* Default Delivery Address Form */}
              <form onSubmit={handleSaveAddress} className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <MapPin className="w-4 h-4 text-slate-600" />
                  <span>{t('savedAddress')}</span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {lang === 'en' ? 'District' : 'জেলা'}
                    </label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-brand-navy"
                    >
                      {districts.map((d) => (
                        <option key={d.id || d.name} value={d.name || d.nameEn}>
                          {lang === 'en' ? (d.nameEn || d.name) : (d.nameBn || d.name)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {lang === 'en' ? 'Street / Area Address' : 'রোড, বাসা, এলাকা'}
                    </label>
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={lang === 'en' ? 'House #, Road #, Thana' : 'বাড়ি নম্বর, রোড নম্বর, থানা'}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-brand-navy resize-none"
                    />
                  </div>
                </div>

                {saveSuccess && (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{lang === 'en' ? 'Address saved successfully' : 'ঠিকানা সংরক্ষণ করা হয়েছে'}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="py-2 px-4 rounded-lg bg-brand-navy hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{t('saveAddress')}</span>
                </button>
              </form>

            </div>
          ) : (
            /* Orders Tab */
            <div className="space-y-3">
              {userOrders.length === 0 ? (
                <div className="text-center py-8 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <Package className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    {t('noOrders')}
                  </p>
                  {onBrowseProducts && (
                    <button
                      onClick={() => {
                        onClose();
                        onBrowseProducts();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-brand-navy text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Browse Catalog' : 'পোশাক কালেকশন দেখুন'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {userOrders.map((ord, idx) => (
                    <div 
                      key={ord.id || ord.orderId || idx}
                      className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 hover:bg-white transition-all space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs border-b border-slate-200 pb-2">
                        <div className="font-bold text-slate-800">
                          {ord.id || ord.orderId}
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                          {ord.status || 'Pending'}
                        </span>
                      </div>
                      
                      <div className="text-xs text-slate-600 space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-500">{t('orderDate')}:</span>
                          <span>{ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : 'Recent'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{t('orderTotal')}:</span>
                          <span className="font-bold text-slate-900">৳{ord.total || ord.totalAmount}</span>
                        </div>
                        {ord.items && ord.items.length > 0 && (
                          <div className="text-[11px] text-slate-500 pt-1">
                            {ord.items.length} {lang === 'en' ? 'items' : 'টি প্রোডাক্ট'}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer with Sign Out */}
        <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-900 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('signOut')}</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
          >
            {lang === 'en' ? 'Close' : 'বন্ধ করুন'}
          </button>
        </div>

      </div>
    </div>
  );
}
