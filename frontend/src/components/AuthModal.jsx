import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Mail, 
  Lock, 
  Phone, 
  CheckCircle2, 
  AlertCircle, 
  Eye, 
  EyeOff,
  LogIn,
  ArrowRight,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

export default function AuthModal({ isOpen, onClose, initialMode = 'signin' }) {
  const { lang, t } = useLanguage();
  const { 
    signupWithEmail, 
    loginWithEmail, 
    loginWithGoogle, 
    loginWithFacebook 
  } = useAuth();

  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup'
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Social overlay prompt states for Google / Facebook
  const [socialPrompt, setSocialPrompt] = useState(null); // 'google' | 'facebook' | null
  const [socialCustomName, setSocialCustomName] = useState('');
  const [socialCustomEmail, setSocialCustomEmail] = useState('');

  // Form Fields
  const [name, setName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Sync mode whenever initialMode or isOpen changes
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
      setSuccessMsg('');
      setSocialPrompt(null);
      setSocialCustomName('');
      setSocialCustomEmail('');
    }
  }, [isOpen, initialMode]);

  // Reset errors when mode changes manually via tabs
  const handleSwitchMode = (newMode) => {
    setMode(newMode);
    setError('');
    setSuccessMsg('');
    setSocialPrompt(null);
  };

  if (!isOpen) return null;

  // Handle Credentials Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (mode === 'signup') {
      if (!name.trim()) {
        setError(lang === 'en' ? 'Please enter your full name' : 'অনুগ্রহ করে আপনার পুরো নাম লিখুন');
        return;
      }
      if (!emailOrPhone.trim()) {
        setError(lang === 'en' ? 'Please enter your email or mobile number' : 'অনুগ্রহ করে ইমেইল বা মোবাইল নম্বর দিন');
        return;
      }
      if (!password || password.length < 6) {
        setError(lang === 'en' ? 'Password must be at least 6 characters' : 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
        return;
      }
      if (password !== confirmPassword) {
        setError(lang === 'en' ? 'Passwords do not match' : 'পাসওয়ার্ড দুটি মিলছে না');
        return;
      }

      setLoading(true);
      try {
        await signupWithEmail(name, emailOrPhone, password);
        setSuccessMsg(lang === 'en' ? 'Profile created successfully!' : 'প্রোফাইল সফলভাবে তৈরি হয়েছে!');
        setTimeout(() => {
          onClose();
        }, 700);
      } catch (err) {
        setError(err.message || (lang === 'en' ? 'Failed to create profile' : 'প্রোফাইল তৈরিতে সমস্যা হয়েছে'));
      } finally {
        setLoading(false);
      }
    } else {
      // Sign In
      if (!emailOrPhone.trim()) {
        setError(lang === 'en' ? 'Please enter your email or mobile number' : 'অনুগ্রহ করে ইমেইল বা মোবাইল নম্বর দিন');
        return;
      }
      if (!password) {
        setError(lang === 'en' ? 'Please enter your password' : 'অনুগ্রহ করে পাসওয়ার্ড দিন');
        return;
      }

      setLoading(true);
      try {
        await loginWithEmail(emailOrPhone, password);
        setSuccessMsg(lang === 'en' ? 'Signed in successfully!' : 'সফলভাবে সাইন ইন হয়েছে!');
        setTimeout(() => {
          onClose();
        }, 700);
      } catch (err) {
        setError(err.message || (lang === 'en' ? 'Failed to sign in' : 'সাইন ইন করতে সমস্যা হয়েছে'));
      } finally {
        setLoading(false);
      }
    }
  };

  // Open Google Dialog
  const handleGoogleClick = () => {
    setError('');
    setSuccessMsg('');
    setSocialPrompt('google');
    setSocialCustomName('');
    setSocialCustomEmail('');
  };

  // Open Facebook Dialog
  const handleFacebookClick = () => {
    setError('');
    setSuccessMsg('');
    setSocialPrompt('facebook');
    setSocialCustomName('');
    setSocialCustomEmail('');
  };

  // Execute Social Connect (handles both 1-click and custom input)
  const handleConfirmSocial = async (isQuickOneClick = false) => {
    setLoading(true);
    setError('');
    try {
      if (socialPrompt === 'google') {
        const inputName = socialCustomName.trim();
        const inputEmail = socialCustomEmail.trim();

        let finalName = inputName;
        let finalEmail = inputEmail;

        if (isQuickOneClick || (!inputName && !inputEmail)) {
          finalName = 'Google User';
          finalEmail = 'google.user@gmail.com';
        } else if (!finalName && finalEmail) {
          const prefix = finalEmail.split('@')[0];
          finalName = prefix.charAt(0).toUpperCase() + prefix.slice(1);
        } else if (!finalEmail) {
          finalEmail = `${finalName.toLowerCase().replace(/\s+/g, '')}@gmail.com`;
        }

        await loginWithGoogle({
          name: finalName,
          email: finalEmail,
          provider: 'google'
        });
      } else if (socialPrompt === 'facebook') {
        const inputName = socialCustomName.trim();
        const inputEmailOrPhone = socialCustomEmail.trim();

        let finalName = inputName;
        let finalPhone = '';
        let finalEmail = '';

        if (inputEmailOrPhone.includes('@')) {
          finalEmail = inputEmailOrPhone;
        } else if (inputEmailOrPhone) {
          finalPhone = inputEmailOrPhone;
        }

        if (isQuickOneClick || (!inputName && !inputEmailOrPhone)) {
          finalName = 'Facebook User';
          finalEmail = 'facebook.user@fb.com';
        } else if (!finalName && (finalEmail || finalPhone)) {
          finalName = finalEmail ? finalEmail.split('@')[0] : `FB User ${finalPhone.slice(-4)}`;
        }

        await loginWithFacebook({
          name: finalName,
          email: finalEmail,
          phone: finalPhone,
          provider: 'facebook'
        });
      }

      setSuccessMsg(
        mode === 'signup'
          ? (lang === 'en' ? 'Account created and authenticated!' : 'সফলভাবে অ্যাকাউন্ট তৈরি ও সাইন ইন সম্পন্ন হয়েছে!')
          : (lang === 'en' ? 'Signed in successfully!' : 'সফলভাবে সাইন ইন সম্পন্ন হয়েছে!')
      );

      setTimeout(() => {
        setSocialPrompt(null);
        onClose();
      }, 700);
    } catch (err) {
      setError(lang === 'en' ? 'Social authentication failed' : 'সোশ্যাল সাইন ইন ব্যর্থ হয়েছে');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        
        {/* Header Bar - Clean Normal Color */}
        <div className="flex items-center justify-between px-6 py-4 bg-brand-navy text-white">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-slate-300" />
            <h2 className="font-display font-bold text-base md:text-lg tracking-tight">
              {mode === 'signup' ? t('signUpTitle') : t('signInTitle')}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Social Authentication Dedicated Dialog (Google / Facebook) */}
        {socialPrompt ? (
          <div className="p-6 space-y-4">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center border border-slate-200 bg-slate-50 shadow-xs">
                {socialPrompt === 'google' ? (
                  <svg className="w-6 h-6" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                ) : (
                  <svg className="w-6 h-6 fill-[#1877F2]" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                )}
              </div>
              <h3 className="font-semibold text-slate-800 text-sm md:text-base">
                {socialPrompt === 'google' 
                  ? (lang === 'en' ? 'Continue with Google' : 'Google দিয়ে সাইন আপ / সাইন ইন')
                  : (lang === 'en' ? 'Continue with Facebook' : 'Facebook দিয়ে সাইন আপ / সাইন ইন')}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'en' 
                  ? 'Connect seamlessly to your BoldFrame profile' 
                  : 'বোল্ড ফ্রেম প্রোফাইলে ১-ক্লিকে যুক্ত হোন'}
              </p>
            </div>

            {/* Fast 1-Click Option */}
            <div className="pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleConfirmSocial(true)}
                className={`w-full py-2.5 px-4 rounded-xl text-xs md:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${
                  socialPrompt === 'google'
                    ? 'bg-slate-900 hover:bg-slate-800 text-white'
                    : 'bg-[#1877F2] hover:bg-[#166fe5] text-white'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>
                  {socialPrompt === 'google'
                    ? (lang === 'en' ? '1-Click Quick Connect with Google' : '১-ক্লিকে সরাসরি Google দিয়ে যুক্ত হন')
                    : (lang === 'en' ? '1-Click Quick Connect with Facebook' : '১-ক্লিকে সরাসরি Facebook দিয়ে যুক্ত হন')}
                </span>
              </button>
            </div>

            {/* Subtle Divider */}
            <div className="relative flex items-center justify-center py-1">
              <div className="border-t border-slate-200 w-full"></div>
              <span className="bg-white px-2.5 text-[11px] font-medium text-slate-400">
                {lang === 'en' ? 'or enter account details' : 'অথবা অ্যাকাউন্ট তথ্য দিন'}
              </span>
            </div>

            {/* Optional Custom Account Fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === 'en' ? 'Account Name' : 'আপনার নাম'}
                </label>
                <input
                  type="text"
                  value={socialCustomName}
                  onChange={(e) => setSocialCustomName(e.target.value)}
                  className="w-full px-3 py-2 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-brand-navy"
                  placeholder={lang === 'en' ? 'e.g. Shakil Ahmed' : 'যেমন: শাকিল আহমেদ'}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {socialPrompt === 'google' 
                    ? (lang === 'en' ? 'Google Email' : 'গুগল ইমেইল')
                    : (lang === 'en' ? 'Facebook Email or Mobile' : 'ফেসবুক ইমেইল বা মোবাইল')}
                </label>
                <input
                  type="text"
                  value={socialCustomEmail}
                  onChange={(e) => setSocialCustomEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-brand-navy"
                  placeholder={socialPrompt === 'google' ? 'yourname@gmail.com' : '017XXXXXXXX or email'}
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-1.5 p-2.5 rounded-lg bg-red-50 text-red-700 text-xs border border-red-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-1.5 p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSocialPrompt(null)}
                className="w-1/2 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Back' : 'পেছনে যান'}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleConfirmSocial(false)}
                className="w-1/2 py-2 text-xs font-semibold rounded-lg bg-brand-navy text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading 
                  ? (lang === 'en' ? 'Connecting...' : 'সংযোগ হচ্ছে...') 
                  : (lang === 'en' ? 'Continue' : 'চালিয়ে যান')}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6">
            
            {/* Mode Switch Tabs (Sign In / Sign Up) */}
            <div className="flex rounded-lg bg-slate-100 p-1 mb-5">
              <button
                type="button"
                onClick={() => handleSwitchMode('signin')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('signIn')}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('signup')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('signUp')}
              </button>
            </div>

            {/* In Sign Up Mode: Hero Google & Facebook Section */}
            {mode === 'signup' && (
              <div className="mb-5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-slate-600" />
                  <span>
                    {lang === 'en' 
                      ? 'Fast Sign Up with Facebook & Google' 
                      : 'ফেসবুক ও গুগল দিয়ে সরাসরি সাইন আপ করুন'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {lang === 'en'
                    ? 'Create your account instantly without memorizing another password.'
                    : 'কোনো পাসওয়ার্ড মনে রাখার ঝামেলা ছাড়াই ১-ক্লিকে আপনার প্রোফাইল তৈরি করুন।'}
                </p>

                {/* Prominent Google & Facebook Buttons */}
                <div className="space-y-2 pt-1">
                  {/* Google Button */}
                  <button
                    type="button"
                    onClick={handleGoogleClick}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs md:text-sm font-semibold transition-all shadow-xs cursor-pointer active:scale-[0.99]"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>{t('continueWithGoogle')}</span>
                  </button>

                  {/* Facebook Button */}
                  <button
                    type="button"
                    onClick={handleFacebookClick}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs md:text-sm font-semibold transition-all shadow-xs cursor-pointer active:scale-[0.99]"
                  >
                    <svg className="w-4 h-4 fill-[#1877F2] shrink-0" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                    <span>{t('continueWithFacebook')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* In Sign In Mode: Social Buttons */}
            {mode === 'signin' && (
              <div className="space-y-2.5 mb-5">
                <button
                  type="button"
                  onClick={handleGoogleClick}
                  className="w-full flex items-center justify-center gap-2.5 py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs md:text-sm font-semibold transition-all shadow-xs cursor-pointer active:scale-[0.99]"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                  <span>{t('continueWithGoogle')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleFacebookClick}
                  className="w-full flex items-center justify-center gap-2.5 py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs md:text-sm font-semibold transition-all shadow-xs cursor-pointer active:scale-[0.99]"
                >
                  <svg className="w-4 h-4 fill-[#1877F2] shrink-0" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  <span>{t('continueWithFacebook')}</span>
                </button>
              </div>
            )}

            {/* Divider */}
            <div className="relative flex items-center justify-center mb-5">
              <div className="border-t border-slate-200 w-full"></div>
              <span className="bg-white px-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider absolute">
                {mode === 'signup' 
                  ? (lang === 'en' ? 'Or create with Email / Phone' : 'অথবা ইমেইল বা ফোন দিয়ে')
                  : t('orWithEmail')}
              </span>
            </div>

            {/* Credentials Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              
              {/* Full Name (Sign Up only) */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('fullName')} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={lang === 'en' ? 'e.g. Tanvir Ahmed' : 'যেমন: তানভীর আহমেদ'}
                      className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-brand-navy transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* Email or Phone */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('emailOrPhone')} <span className="text-red-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={emailOrPhone}
                    onChange={(e) => setEmailOrPhone(e.target.value)}
                    placeholder={lang === 'en' ? '01XXXXXXXXX or email@gmail.com' : '০১৭XXXXXXXX অথবা ইমেইল'}
                    className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-brand-navy transition-colors"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('password')} <span className="text-red-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-9 py-2 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-brand-navy transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password (Sign Up only) */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('confirmPassword')} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-brand-navy transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* Error / Success Feedback */}
              {error && (
                <div className="flex items-center gap-1.5 p-2.5 rounded-lg bg-red-50 text-red-700 text-xs border border-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-1.5 p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs border border-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-brand-navy hover:bg-slate-800 text-white font-semibold text-xs md:text-sm transition-all shadow-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 mt-2"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {loading 
                    ? (lang === 'en' ? 'Processing...' : 'প্রক্রিয়াধীন...') 
                    : (mode === 'signup' ? t('createProfile') : t('signIn'))}
                </span>
              </button>
            </form>

            {/* Bottom Mode Toggle */}
            <div className="mt-5 text-center border-t border-slate-100 pt-3">
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={() => handleSwitchMode('signup')}
                  className="text-xs font-medium text-slate-600 hover:text-brand-navy transition-colors cursor-pointer"
                >
                  <span>{t('noAccount')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSwitchMode('signin')}
                  className="text-xs font-medium text-slate-600 hover:text-brand-navy transition-colors cursor-pointer"
                >
                  <span>{t('hasAccount')}</span>
                </button>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
}