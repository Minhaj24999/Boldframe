import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Package,
  Layers,
  Clock,
  Truck,
  DollarSign,
  LogOut,
  Store,
  RefreshCw,
  ShieldCheck,
  Image as ImageIcon,
  Ruler,
  AlertCircle,
  X
} from 'lucide-react';
import OrderManager from './OrderManager';
import ProductManager from './ProductManager';
import HeroSliderManager from './HeroSliderManager';
import SizeChartManager from './SizeChartManager';
import {
  getAdminOrders,
  getAdminProducts,
  getTaxonomy,
  getAdminHeroSlides,
  getSizeCharts,
  fallbackTaxonomy
} from '../../services/api';

export default function AdminDashboard({ onLogout, onGoToStore }) {
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'products' | 'hero-slides' | 'size-charts' | 'settings'
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [taxonomy, setTaxonomy] = useState(fallbackTaxonomy);
  const [heroSlides, setHeroSlides] = useState([]);
  const [sizeCharts, setSizeCharts] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedOnceRef = useRef(false);
  const [loadError, setLoadError] = useState('');
  const [authExpired, setAuthExpired] = useState(false);

  const loadData = useCallback(async () => {
    if (hasLoadedOnceRef.current) {
      setRefreshing(true);
    } else {
      setInitialLoading(true);
    }
    setLoadError('');
    setAuthExpired(false);

    try {
      const results = await Promise.allSettled([
        getAdminOrders(),
        getAdminProducts(),
        getTaxonomy(),
        getAdminHeroSlides(),
        getSizeCharts()
      ]);

      const [ordersRes, productsRes, taxonomyRes, slidesRes, chartsRes] = results;
      const errorMessages = [];
      let sessionProblem = false;

      const collectError = (label, reason) => {
        const msg = reason?.message || `Failed to load ${label}`;
        if (
          reason?.status === 401 ||
          reason?.status === 403 ||
          /unauthorized|forbidden|invalid admin token/i.test(msg)
        ) {
          sessionProblem = true;
        }
        errorMessages.push(`${label}: ${msg}`);
      };

      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value.orders || []);
      } else {
        collectError('Orders', ordersRes.reason);
      }

      if (productsRes.status === 'fulfilled') {
        setProducts(productsRes.value.products || []);
      } else {
        collectError('Products', productsRes.reason);
      }

      if (taxonomyRes.status === 'fulfilled' && taxonomyRes.value) {
        setTaxonomy(taxonomyRes.value);
      } else if (taxonomyRes.status === 'rejected') {
        collectError('Taxonomy', taxonomyRes.reason);
      }

      if (slidesRes.status === 'fulfilled') {
        setHeroSlides(Array.isArray(slidesRes.value) ? slidesRes.value : []);
      } else {
        collectError('Hero Slides', slidesRes.reason);
      }

      if (chartsRes.status === 'fulfilled') {
        setSizeCharts(Array.isArray(chartsRes.value) ? chartsRes.value : []);
      } else if (chartsRes.status === 'rejected') {
        collectError('Size Charts', chartsRes.reason);
      }

      if (errorMessages.length > 0) {
        setAuthExpired(sessionProblem);
        setLoadError(
          sessionProblem
            ? 'Your admin session is missing or expired. Please sign in again.'
            : errorMessages.join(' | ')
        );
      }
    } finally {
      hasLoadedOnceRef.current = true;
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    if (!refreshing) {
      loadData();
    }
  };

  // Metrics
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
  const inCourierOrders = orders.filter((o) => o.status === 'In Courier').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((acc, curr) => acc + (curr.total || 0), 0);

  const tabs = [
    { key: 'orders', label: `Customer Orders (${orders.length})`, icon: Package },
    { key: 'products', label: `Product Inventory & Sizes (${products.length})`, icon: Layers },
    { key: 'hero-slides', label: `Hero Slider (${heroSlides.length})`, icon: ImageIcon },
    { key: 'size-charts', label: `Size Charts (${sizeCharts.length})`, icon: Ruler },
    { key: 'settings', label: 'Store Settings & Delivery', icon: ShieldCheck }
  ];

  return (
    <div className="min-h-screen bg-brand-offwhite text-brand-charcoal flex flex-col font-sans">
      {/* Admin Navbar */}
      <header className="bg-brand-navy text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="logo-mark">
              <span className="logo-frame">B</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-white tracking-tight font-sans">
                  BOLD<span className="text-brand-terracotta">FRAME</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-brand-terracotta/20 text-brand-terracotta text-[10px] font-bold uppercase border border-brand-terracotta/30">
                  ADMIN PORTAL
                </span>
              </div>
              <p className="text-[10px] text-gray-300">triplem.999r@gmail.com</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh Data"
              data-testid="admin-refresh-btn"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer disabled:opacity-70 flex items-center gap-1.5"
              title={refreshing ? 'Refreshing...' : 'Refresh Data'}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing && (
                <span className="hidden sm:inline text-[10px] font-semibold">Syncing...</span>
              )}
            </button>

            <button
              type="button"
              onClick={onGoToStore}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Store className="w-3.5 h-3.5 text-brand-terracotta" />
              <span className="hidden sm:inline">View Storefront</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-xl bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-6">
        {/* Load Error / Auth Banner */}
        {loadError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{loadError}</span>
            </div>
            <div className="flex items-center gap-2">
              {authExpired && onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                >
                  Sign In Again
                </button>
              )}
              <button
                type="button"
                onClick={() => setLoadError('')}
                className="text-red-600 hover:text-red-800 cursor-pointer"
                aria-label="Dismiss alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Metric Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-subtle flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                Total Orders
              </span>
              <span className="text-xl sm:text-2xl font-display font-extrabold text-brand-navy">
                {totalOrders}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-navy flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-subtle flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 block">
                Pending Orders
              </span>
              <span className="text-xl sm:text-2xl font-display font-extrabold text-amber-600">
                {pendingOrders}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-subtle flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 block">
                In Courier
              </span>
              <span className="text-xl sm:text-2xl font-display font-extrabold text-emerald-600">
                {inCourierOrders}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-subtle flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-terracotta block">
                Total Revenue
              </span>
              <span className="text-xl sm:text-2xl font-display font-extrabold text-brand-navy">
                ৳ {totalRevenue.toLocaleString()}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-brand-terracotta flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex flex-wrap items-center gap-2 border-b border-brand-border pb-3"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`admin-tab-${tab.key}`}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-brand-navy text-white shadow-subtle'
                    : 'bg-white text-brand-charcoal hover:bg-gray-100 border border-brand-border'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {initialLoading ? (
          <div className="p-12 text-center text-xs text-gray-500">
            Loading admin management data...
          </div>
        ) : (
          <>
            {activeTab === 'orders' && (
              <OrderManager orders={orders} onOrderUpdated={loadData} />
            )}

            {activeTab === 'products' && (
              <ProductManager
                products={products}
                taxonomy={taxonomy}
                onProductsChanged={loadData}
                onTaxonomyChanged={(nextTax) => {
                  if (nextTax) setTaxonomy(nextTax);
                }}
              />
            )}

            {activeTab === 'hero-slides' && (
              <HeroSliderManager
                slides={heroSlides}
                products={products}
                taxonomy={taxonomy}
                onSlidesChanged={(nextSlides) => {
                  if (Array.isArray(nextSlides)) {
                    setHeroSlides(nextSlides);
                  } else {
                    loadData();
                  }
                }}
              />
            )}

            {activeTab === 'size-charts' && (
              <SizeChartManager
                charts={sizeCharts}
                taxonomy={taxonomy}
                onChartsChanged={(nextCharts) => {
                  if (Array.isArray(nextCharts)) {
                    setSizeCharts(nextCharts);
                  } else {
                    loadData();
                  }
                }}
              />
            )}

            {activeTab === 'settings' && (
              <div className="bg-white rounded-2xl border border-brand-border p-6 space-y-6 max-w-2xl shadow-subtle">
                <div>
                  <h3 className="text-base font-bold text-brand-navy">Store Operational Settings</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Configured customer contact points and delivery fee structures.
                  </p>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-1">
                    <span className="text-gray-500 font-semibold block text-[10px] uppercase">
                      Official Customer Hotline / WhatsApp
                    </span>
                    <p className="font-mono font-bold text-base text-brand-navy">
                      +880 1936-743699
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-1">
                    <span className="text-gray-500 font-semibold block text-[10px] uppercase">
                      Display Hub &amp; Pickup Location
                    </span>
                    <p className="font-semibold text-brand-navy">Adabor, Dhaka-1207, Bangladesh</p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-2">
                    <span className="text-gray-500 font-semibold block text-[10px] uppercase">
                      Delivery Rate Rules
                    </span>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 bg-white rounded-lg border border-gray-200">
                        <span className="text-gray-500 block text-[10px]">Inside Dhaka</span>
                        <span className="font-bold text-brand-navy">৳ ৮০</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-gray-200">
                        <span className="text-gray-500 block text-[10px]">Sub-Dhaka (4 Areas)</span>
                        <span className="font-bold text-brand-navy">৳ ১০০</span>
                      </div>
                      <div className="p-2 bg-white rounded-lg border border-gray-200">
                        <span className="text-gray-500 block text-[10px]">Outside Dhaka</span>
                        <span className="font-bold text-brand-navy">৳ ১৩০</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
