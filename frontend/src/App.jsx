import React, { useState, useEffect } from 'react';
import AnnouncementBar from './components/AnnouncementBar';
import Navbar from './components/Navbar';
import CategoryDrawer from './components/CategoryDrawer';
import HeroSlider from './components/HeroSlider';
import ChestSizeFilter from './components/ChestSizeFilter';
import FeaturedShowcase from './components/FeaturedShowcase';
import TrustBadges from './components/TrustBadges';
import CustomFitBanner from './components/CustomFitBanner';
import CustomerReviews from './components/CustomerReviews';
import Footer from './components/Footer';
import WhatsAppFloating from './components/WhatsAppFloating';

// Modals
import ProductModal from './components/ProductModal';
import SizeGuideModal from './components/SizeGuideModal';
import CartDrawer from './components/CartDrawer';
import CheckoutModal from './components/CheckoutModal';
import OrderTrackModal from './components/OrderTrackModal';
import AuthModal from './components/AuthModal';
import ProfileModal from './components/ProfileModal';

// Admin Components
import AdminLogin from './components/admin/AdminLogin';
import AdminDashboard from './components/admin/AdminDashboard';

import { getProducts, getTaxonomy, getProductById, fallbackTaxonomy } from './services/api';
import { useAuth } from './context/AuthContext';
import { useCart } from './context/CartContext';

const DEFAULT_FILTER = { category: 'all', subCategory: null, season: null, isNew: false, isOffer: false };

function normalizeCategoryAlias(val) {
  const lower = String(val ?? '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

export default function App() {
  // Navigation & View State
  const [isAdminView, setIsAdminView] = useState(() => {
    return window.location.hash === '#admin' || window.location.pathname.startsWith('/admin');
  });
  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('boldframe_admin_user');
      const token = localStorage.getItem('boldframe_admin_token');
      return (saved && token) ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Storefront State
  const [products, setProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [taxonomy, setTaxonomy] = useState(fallbackTaxonomy);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(DEFAULT_FILTER);
  const [selectedChestSize, setSelectedChestSize] = useState(null);
  const [storeRefreshKey, setStoreRefreshKey] = useState(0);

  // Modals Visibility
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { isCartOpen, setIsCartOpen } = useCart();
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [sizeGuideGarmentType, setSizeGuideGarmentType] = useState(null);
  const [isTrackOrderOpen, setIsTrackOrderOpen] = useState(false);
  const [modalProduct, setModalProduct] = useState(null);
  const [checkoutDirectItem, setCheckoutDirectItem] = useState(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Customer Authentication Context
  const { 
    user, 
    isAuthModalOpen, 
    authModalMode, 
    openAuthModal, 
    closeAuthModal 
  } = useAuth();

  const openSizeGuide = (garmentType = null) => {
    setSizeGuideGarmentType(
      typeof garmentType === 'string' && garmentType.trim() ? garmentType.trim() : null
    );
    setIsSizeGuideOpen(true);
  };

  const closeSizeGuide = () => {
    setIsSizeGuideOpen(false);
    setSizeGuideGarmentType(null);
  };

  // Sync hash routing for /admin
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setIsAdminView(true);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Fetch taxonomy on mount and whenever returning to Storefront from Admin
  useEffect(() => {
    if (isAdminView) return;
    let isMounted = true;
    getTaxonomy()
      .then((data) => {
        if (isMounted && data) {
          setTaxonomy(data);
        }
      })
      .catch((err) => {
        console.error('Failed to load taxonomy:', err);
      });
    return () => { isMounted = false; };
  }, [isAdminView, storeRefreshKey]);

  // Fetch unfiltered products for HeroSlider spotlight lookup
  useEffect(() => {
    if (isAdminView) return;
    let isMounted = true;
    getProducts({})
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setAllProducts(data);
        }
      })
      .catch((err) => {
        console.error('Failed to load full product catalog:', err);
      });
    return () => { isMounted = false; };
  }, [isAdminView, storeRefreshKey]);

  // Fetch products whenever category, search, chest/waist size, or storefront refresh changes
  useEffect(() => {
    if (isAdminView) return;
    let isMounted = true;
    async function fetchProductsList() {
      setLoading(true);
      try {
        const params = {};
        if (activeCategory.category && activeCategory.category !== 'all') {
          params.category = activeCategory.category;
        }
        if (activeCategory.subCategory) {
          params.subCategory = activeCategory.subCategory;
        }
        if (activeCategory.season) {
          params.season = activeCategory.season;
        }
        if (activeCategory.isNew) {
          params.isNew = 'true';
        }
        if (activeCategory.isOffer) {
          params.isOffer = 'true';
        }
        if (searchQuery.trim()) {
          params.search = searchQuery.trim();
        }
        if (selectedChestSize) {
          params.size = selectedChestSize;
        }

        const data = await getProducts(params);
        if (isMounted) {
          setProducts(data);
        }
      } catch (err) {
        console.error('Failed to load products:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchProductsList();
    return () => { isMounted = false; };
  }, [activeCategory, searchQuery, selectedChestSize, isAdminView, storeRefreshKey]);

  // Actions
  const handleQuickOrder = (product, selectedSize = null, quantity = 1) => {
    if (!product) return;
    const sizesArr = Array.isArray(product.sizes) ? product.sizes : [];
    const getCode = (entry) => (typeof entry === 'object' && entry !== null ? entry.size : entry);
    const inStockEntry = sizesArr.find((s) =>
      typeof s === 'object' && s !== null ? s.inStock !== false : Boolean(s)
    );
    const chosenSize =
      selectedSize || getCode(inStockEntry) || getCode(sizesArr[0]) || product.startSize || '';
    if (!chosenSize) {
      setModalProduct(product);
      return;
    }
    setCheckoutDirectItem({
      ...product,
      selectedSize: chosenSize,
      quantity
    });
    setIsCheckoutOpen(true);
  };

  const handleOpenCheckoutFromCart = () => {
    setCheckoutDirectItem(null);
    setIsCheckoutOpen(true);
  };

  const handleShopBySizeScroll = () => {
    const el = document.getElementById('size-filter-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCategorySelectFromDrawer = (catObj) => {
    setActiveCategory({
      ...DEFAULT_FILTER,
      ...(catObj || {}),
      category: catObj?.category ? normalizeCategoryAlias(catObj.category) : 'all'
    });
    setSelectedChestSize(null);
    const el = document.getElementById('featured-showcase-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleExploreFromHero = (filterInput) => {
    let nextFilter = { ...DEFAULT_FILTER };
    if (filterInput && typeof filterInput === 'object') {
      nextFilter = {
        ...DEFAULT_FILTER,
        category: filterInput.category ? normalizeCategoryAlias(filterInput.category) : 'all',
        subCategory: filterInput.subCategory ? String(filterInput.subCategory).trim() : null,
        season: filterInput.season ? String(filterInput.season).trim() : null,
        isNew: Boolean(filterInput.isNew),
        isOffer: Boolean(filterInput.isOffer)
      };
    } else if (typeof filterInput === 'string' && filterInput.trim()) {
      const token = filterInput.trim().toLowerCase();
      if (token === 'all') {
        nextFilter = { ...DEFAULT_FILTER };
      } else if (
        taxonomy.seasons?.some((s) => String(s.value).toLowerCase() === token) ||
        token === 'summer' ||
        token === 'winter'
      ) {
        nextFilter = { ...DEFAULT_FILTER, season: token };
      } else if (token === 'shirts' || token === 'katua') {
        nextFilter = { ...DEFAULT_FILTER, category: 'mens', subCategory: token };
      } else if (taxonomy.subCategories?.some((s) => String(s.value).toLowerCase() === token)) {
        nextFilter = { ...DEFAULT_FILTER, subCategory: token };
      } else {
        nextFilter = { ...DEFAULT_FILTER, category: normalizeCategoryAlias(token) };
      }
    }
    setActiveCategory(nextFilter);
    setSelectedChestSize(null);
    const el = document.getElementById('featured-showcase-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenProductById = async (productOrId) => {
    if (!productOrId) return;
    if (typeof productOrId === 'object') {
      setModalProduct(productOrId);
      return;
    }
    const idStr = String(productOrId).trim();
    const localMatch = products.find(
      (p) => String(p.id) === idStr || String(p.sku || '').toLowerCase() === idStr.toLowerCase()
    );
    if (localMatch) {
      setModalProduct(localMatch);
      return;
    }
    try {
      const fetched = await getProductById(idStr);
      if (fetched) {
        setModalProduct(fetched);
      }
    } catch (err) {
      console.error('Failed to open spotlight product:', err);
    }
  };

  const handleFilterChange = (next) => {
    setActiveCategory({
      ...DEFAULT_FILTER,
      ...(next || {}),
      category: next?.category ? normalizeCategoryAlias(next.category) : 'all'
    });
  };

  const handleResetFilters = () => {
    setActiveCategory(DEFAULT_FILTER);
    setSelectedChestSize(null);
    setSearchQuery('');
  };

  const handleResetHome = () => {
    handleResetFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Admin View Handlers
  const handleAdminLoginSuccess = (user) => {
    setAdminUser(user);
    setIsAdminView(true);
    window.location.hash = '#admin';
  };

  const handleAdminLogout = () => {
    localStorage.removeItem('boldframe_admin_token');
    localStorage.removeItem('boldframe_admin_user');
    setAdminUser(null);
    setIsAdminView(false);
    setStoreRefreshKey((prev) => prev + 1);
    window.location.hash = '';
  };

  // If in Admin Portal Mode
  if (isAdminView) {
    if (!adminUser) {
      return (
        <AdminLogin 
          onLoginSuccess={handleAdminLoginSuccess} 
        />
      );
    }
    return (
      <AdminDashboard 
        onLogout={handleAdminLogout} 
        onGoToStore={() => {
          setIsAdminView(false);
          setStoreRefreshKey((prev) => prev + 1);
          window.location.hash = '';
        }} 
      />
    );
  }

  // Customer Storefront Mode
  return (
    <div className="min-h-screen bg-brand-offwhite text-brand-charcoal flex flex-col antialiased selection:bg-brand-terracotta selection:text-white">
      
      {/* 1. Top Announcement Bar */}
      <AnnouncementBar 
        onOpenProfile={() => {
          if (user) {
            setIsProfileOpen(true);
          } else {
            openAuthModal('signup');
          }
        }}
        onOpenSignIn={() => {
          if (user) {
            setIsProfileOpen(true);
          } else {
            openAuthModal('signin');
          }
        }}
      />

      {/* 2. Main Navigation Bar */}
      <Navbar 
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenSizeGuide={() => openSizeGuide(null)}
        onSearch={setSearchQuery}
        searchQuery={searchQuery}
        onResetHome={handleResetHome}
        onOpenProfile={() => {
          if (user) {
            setIsProfileOpen(true);
          } else {
            openAuthModal('signup');
          }
        }}
        onOpenSignIn={() => {
          if (user) {
            setIsProfileOpen(true);
          } else {
            openAuthModal('signin');
          }
        }}
      />

      {/* 3. Top-Left 3-Line Category Drawer */}
      <CategoryDrawer 
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        taxonomy={taxonomy}
        onSelectCategory={handleCategorySelectFromDrawer}
        onOpenSizeGuide={() => {
          setIsDrawerOpen(false);
          openSizeGuide(null);
        }}
        onScrollToCustomFit={() => {
          setIsDrawerOpen(false);
          const el = document.getElementById('custom-fit-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
        onOpenProfile={() => {
          setIsDrawerOpen(false);
          setIsProfileOpen(true);
        }}
      />

      {/* 4. Auto-Sliding Hero Carousel */}
      <HeroSlider 
        isActive={!isAdminView}
        refreshKey={storeRefreshKey}
        products={allProducts.length > 0 ? allProducts : products}
        onShopBySize={handleShopBySizeScroll}
        onExploreCategory={handleExploreFromHero}
        onOpenSizeGuide={(garmentType) => openSizeGuide(garmentType)}
        onOpenProduct={handleOpenProductById}
      />

      {/* 5. "Shop by Exact Measurement" Chest / Waist Filter (46"–70") */}
      <span id="find-size" className="block -mt-24 pt-24" />
      <div id="size-filter-section">
        <ChestSizeFilter 
          selectedSize={selectedChestSize}
          onSelectSize={setSelectedChestSize}
          onOpenSizeGuide={() => openSizeGuide(null)}
        />
      </div>

      {/* 6. Curated Product Showcase (Men & Women Spotlight) */}
      <span id="shirts" className="block -mt-24 pt-24" />
      <div id="featured-showcase-section">
        <FeaturedShowcase 
          products={products}
          taxonomy={taxonomy}
          onQuickOrder={handleQuickOrder}
          onViewDetails={(product) => setModalProduct(product)}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          activeFilter={activeCategory}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
          selectedChestSize={selectedChestSize}
        />
      </div>

      {/* 7. Four Value Guarantees (COD, 7-Day Exchange, Zero Shrinkage, Free Alterations) */}
      <TrustBadges />

      {/* 8. 60"–70" Chest Custom Fit & Alteration Banner */}
      <CustomFitBanner 
        onOpenSizeGuide={() => openSizeGuide(null)}
      />

      {/* 9. Verified Customer Reviews & Sizing Feedback */}
      <CustomerReviews />

      {/* 10. Store Footer */}
      <Footer 
        onOpenSizeGuide={() => openSizeGuide(null)}
        onOpenTrackOrder={() => setIsTrackOrderOpen(true)}
        onOpenAdmin={() => {
          setIsAdminView(true);
          window.location.hash = '#admin';
        }}
      />

      {/* 11. Floating WhatsApp Assistance Widget */}
      <WhatsAppFloating />

      {/* Modals */}
      {/* Product Details & Fabric Modal */}
      <ProductModal 
        product={modalProduct}
        taxonomy={taxonomy}
        isOpen={Boolean(modalProduct)}
        onClose={() => setModalProduct(null)}
        onQuickOrder={(prod, size, qty) => {
          setModalProduct(null);
          handleQuickOrder(prod, size, qty);
        }}
        onOpenSizeGuide={(garmentType) => openSizeGuide(garmentType)}
      />

      {/* Measurement Size Guide Modal (3XL to 14XL) */}
      <SizeGuideModal 
        isOpen={isSizeGuideOpen}
        onClose={closeSizeGuide}
        initialGarmentType={sizeGuideGarmentType}
      />

      {/* Cart Drawer */}
      <CartDrawer 
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onProceedToCheckout={handleOpenCheckoutFromCart}
      />

      {/* 1-Page Express Guest Checkout Modal */}
      <CheckoutModal 
        isOpen={isCheckoutOpen}
        onClose={() => {
          setIsCheckoutOpen(false);
          setCheckoutDirectItem(null);
        }}
        directItem={checkoutDirectItem}
      />

      {/* Order Tracking Modal */}
      <OrderTrackModal 
        isOpen={isTrackOrderOpen}
        onClose={() => setIsTrackOrderOpen(false)}
      />

      {/* Customer Authentication Modal (Sign In & Sign Up with Google / Facebook) */}
      <AuthModal 
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        onClose={closeAuthModal}
      />

      {/* Customer Profile & Order History Modal */}
      <ProfileModal 
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onBrowseProducts={() => {
          const el = document.getElementById('featured-showcase-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
      />

    </div>
  );
}
