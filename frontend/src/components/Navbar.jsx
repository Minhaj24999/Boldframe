import React from 'react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Navbar({ 
  onOpenDrawer, 
  onOpenCart, 
  onOpenSizeGuide, 
  onSearch,
  searchQuery,
  onResetHome,
  onOpenProfile,
  onOpenSignIn 
}) {
  const { totalItems } = useCart();
  const { user } = useAuth();
  const { t } = useLanguage();

  const handleSearchChange = (e) => {
    if (onSearch) {
      onSearch(e.target.value);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const el = document.getElementById('featured-showcase-section') || document.getElementById('shirts');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleBrandClick = (e) => {
    e.preventDefault();
    if (onResetHome) {
      onResetHome();
    }
  };

  const handleUserClick = (e) => {
    e.preventDefault();
    if (user) {
      if (onOpenProfile) onOpenProfile();
    } else {
      if (onOpenSignIn) onOpenSignIn();
    }
  };

  return (
    <header className="main-header">
      <div className="container header-inner">
        {/* Left: Hamburger menu + Brand Logo */}
        <div className="header-left">
          <button 
            className="menu-btn" 
            type="button" 
            aria-label="Open Categories Menu" 
            onClick={onOpenDrawer}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>

          <a href="#" className="brand-logo" onClick={handleBrandClick}>
            <div className="logo-mark">
              <span className="logo-frame">B</span>
            </div>
            <div className="logo-text">
              <div className="logo-title-row">
                <span className="logo-title">BOLD<span className="accent">FRAME</span></span>
                <span className="logo-badge-size">3XL–14XL</span>
              </div>
              <span className="logo-sub">{t('brandTagline')}</span>
            </div>
          </a>
        </div>

        {/* Search Box: Center on desktop, Row 2 on mobile */}
        <form className="search-box" action="#" onSubmit={handleSearchSubmit}>
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="search"
            placeholder={t('searchPlaceholder')}
            aria-label="Search products"
            value={searchQuery || ''}
            onChange={handleSearchChange}
          />
        </form>

        {/* Right Actions: Size Chart + Profile + Cart */}
        <div className="header-actions">
          <button 
            className="size-chart-btn" 
            type="button" 
            onClick={onOpenSizeGuide}
            title={t('sizeGuide')}
            aria-label="View Size Guide"
          >
            <svg className="icon icon-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/>
              <path d="m14.5 12.5 2-2"/>
              <path d="m11.5 9.5 2-2"/>
              <path d="m8.5 6.5 2-2"/>
              <path d="m17.5 15.5 2-2"/>
            </svg>
            <span className="btn-text">{t('sizeChart')}</span>
          </button>

          <button
            className="user-btn"
            type="button"
            onClick={handleUserClick}
            aria-label="Customer Profile or Sign In"
            title={user ? (user.name || t('myProfile')) : `${t('signIn')} / ${t('createProfile')}`}
          >
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span className="btn-text">{user ? (user.name?.split(' ')[0] || t('profile')) : t('signIn')}</span>
          </button>

          <button 
            className="cart-btn" 
            type="button" 
            onClick={onOpenCart}
            aria-label={`${t('cart')}, ${totalItems || 0} items`}
          >
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
              <line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
            <span className="btn-text">{t('cart')}</span>
            <span className="cart-badge">{totalItems ?? 0}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
