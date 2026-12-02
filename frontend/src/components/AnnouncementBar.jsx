import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

export default function AnnouncementBar({ onOpenProfile, onOpenSignIn }) {
  const { lang, toggleLanguage } = useLanguage();
  const { user, openAuthModal, logout } = useAuth();

  const handleProfileClick = (e) => {
    if (e) e.preventDefault();
    if (onOpenProfile) {
      onOpenProfile();
    } else {
      openAuthModal(user ? 'profile' : 'signup');
    }
  };

  const handleSignInClick = (e) => {
    if (e) e.preventDefault();
    if (user) {
      logout();
    } else if (onOpenSignIn) {
      onOpenSignIn();
    } else {
      openAuthModal('signin');
    }
  };

  return (
    <div className="top-bar">
      <div className="container top-bar-inner">
        <div className="top-left">
          <a href="tel:+8801938743699" className="top-item top-hotline-item">
            <svg className="icon icon-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
            </svg>
            <span>{lang === 'en' ? 'Hotline:' : 'হটলাইন:'} <strong>+880 1938-743699</strong></span>
          </a>
          <span className="divider">|</span>
          <div className="top-item top-exchange-item">
            <svg className="icon icon-green" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
              <path d="M16 16h5v5"/>
            </svg>
            <span>{lang === 'en' ? '7-Day Free Doorstep Size Exchange' : '৭ দিনের ফ্রি সাইজ এক্সচেঞ্জ'}</span>
          </div>
        </div>

        <div className="top-right">
          {user ? (
            <>
              <a href="#profile" className="top-item top-auth-item" onClick={handleProfileClick}>
                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
                <span>{user.name || (lang === 'en' ? 'My Profile' : 'প্রোফাইল')}</span>
              </a>
              <span className="slash top-auth-item">/</span>
              <a href="#logout" className="top-item top-auth-item" onClick={handleSignInClick}>
                <span>{lang === 'en' ? 'Sign Out' : 'লগআউট'}</span>
              </a>
            </>
          ) : (
            <>
              <a href="#signin" className="top-item top-auth-item" onClick={handleSignInClick}>
                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                  <polyline points="10 17 15 12 10 7"/>
                  <line x1="15" y1="12" x2="3" y2="12"/>
                </svg>
                <span>{lang === 'en' ? 'Sign In' : 'লগইন'}</span>
              </a>
              <span className="slash top-auth-item">/</span>
              <a href="#register" className="top-item top-auth-item" onClick={handleProfileClick}>
                {lang === 'en' ? 'Create Profile' : 'প্রোফাইল তৈরি'}
              </a>
            </>
          )}
          <button className="lang-btn" type="button" onClick={toggleLanguage} aria-label="Toggle language">
            <svg className="icon icon-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="2" y1="12" x2="22" y2="12"/>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            <span>{lang === 'en' ? 'বাংলা' : 'English'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
