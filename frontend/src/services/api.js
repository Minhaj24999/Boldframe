import {
  normalizeSizeType,
  inferSizeType,
  getChestMeasurement,
  getWaistMeasurement
} from '../utils/sizeRanges.js';

const API_BASE = '/api';

// Helper to get admin token automatically
function getAuthHeader(token) {
  const t = token || localStorage.getItem('boldframe_admin_token');
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

async function adminFetchJson(path, options = {}, fallbackError = 'Request failed') {
  const { method = 'GET', body, token } = options;
  const headers = {
    ...getAuthHeader(token),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
  };

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {})
  });

  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data.error || data.message || fallbackError);
    err.status = res.status;
    throw err;
  }
  return data;
}

function normalizeCategoryAlias(val) {
  const lower = String(val ?? '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

function sanitizeProductPayload(productData = {}) {
  const payload = { ...productData };

  // Avoid backend PUT rejecting empty `title` when `titleEn` is populated
  if (payload.title === '' && payload.titleEn) {
    delete payload.title;
  } else if (!payload.title && payload.titleEn) {
    payload.title = payload.titleEn;
  }

  if (payload.description === '' && payload.descriptionEn !== undefined) {
    delete payload.description;
  } else if (payload.description === undefined && payload.descriptionEn !== undefined) {
    payload.description = payload.descriptionEn;
  }

  if (!payload.fabricSpecs && payload.fabric) {
    payload.fabricSpecs = payload.fabric;
  }

  if (payload.sizeType !== undefined && payload.sizeType !== null && payload.sizeType !== '') {
    payload.sizeType = normalizeSizeType(payload.sizeType) || payload.sizeType;
  }

  return payload;
}

const chestToSizeMap = {
  '46': '3XL', '48': '3XL', '46-48': '3XL',
  '50': '4XL', '48-50': '4XL',
  '52': '5XL', '50-52': '5XL',
  '54': '6XL', '52-54': '6XL',
  '56': '7XL', '54-56': '7XL',
  '58': '8XL', '56-58': '8XL',
  '60': '9XL', '58-60': '9XL',
  '62': '10XL', '60-62': '10XL',
  '64': '11XL', '62-64': '11XL',
  '66': '12XL', '64-66': '12XL',
  '68': '13XL', '66-68': '13XL',
  '70': '14XL', '68-70': '14XL'
};

// Normalizer to guarantee consistent product schema in React
export function normalizeProduct(p) {
  if (!p) return null;

  let sizesList = [];
  if (Array.isArray(p.sizes)) {
    sizesList = p.sizes.map((s) => {
      if (typeof s === 'object' && s !== null) {
        const sizeCode = String(s.size ?? '').trim();
        const inStock =
          s.inStock !== undefined
            ? Boolean(s.inStock)
            : p.sizeStock && sizeCode in p.sizeStock
              ? p.sizeStock[sizeCode] !== false
              : true;
        return {
          size: sizeCode,
          inStock,
          chest: s.chest || getChestMeasurement(sizeCode),
          waist: s.waist || getWaistMeasurement(sizeCode)
        };
      }
      const sizeCode = String(s ?? '').trim();
      return {
        size: sizeCode,
        inStock: p.sizeStock && sizeCode in p.sizeStock ? p.sizeStock[sizeCode] !== false : true,
        chest: getChestMeasurement(sizeCode),
        waist: getWaistMeasurement(sizeCode)
      };
    });
  }

  const sizeStockMap =
    p.sizeStock && typeof p.sizeStock === 'object' ? { ...p.sizeStock } : {};
  for (const item of sizesList) {
    if (item.size) {
      sizeStockMap[item.size] = Boolean(item.inStock);
    }
  }

  const resolvedSizeType =
    normalizeSizeType(p.sizeType) || inferSizeType({ ...p, sizes: sizesList });
  const resolvedStartSize = p.startSize || sizesList[0]?.size || null;
  const resolvedEndSize = p.endSize || sizesList[sizesList.length - 1]?.size || null;

  const anyInStock = sizesList.length > 0 ? sizesList.some((s) => s.inStock) : true;
  const resolvedTitleEn = p.titleEn || p.title || 'Plus-Size Apparel';
  const resolvedTitleBn = p.titleBn || p.title || 'প্লাস-সাইজ পোশাক';
  const resolvedDescEn = p.descriptionEn !== undefined ? p.descriptionEn : (p.description || '');
  const resolvedDescBn = p.descriptionBn !== undefined ? p.descriptionBn : (p.description || '');
  const resolvedFabric = p.fabric || p.fabricSpecs || {
    material: '100% Combed Cotton',
    gsm: 220,
    shrinkage: 'Zero Shrinkage Pre-Washed'
  };

  return {
    ...p,
    title: p.title || resolvedTitleEn,
    titleEn: resolvedTitleEn,
    titleBn: resolvedTitleBn,
    description: p.description !== undefined ? p.description : resolvedDescEn,
    descriptionEn: resolvedDescEn,
    descriptionBn: resolvedDescBn,
    fabric: resolvedFabric,
    fabricSpecs: p.fabricSpecs || resolvedFabric,
    sizeType: resolvedSizeType,
    startSize: resolvedStartSize,
    endSize: resolvedEndSize,
    sizeStock: sizeStockMap,
    sizes: sizesList,
    inStock: p.inStock !== undefined ? p.inStock : anyInStock
  };
}

// Products
export async function getProducts(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, val]) => {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      searchParams.set(key, String(val));
    }
  });
  const query = searchParams.toString();

  try {
    const res = await fetch(`${API_BASE}/products${query ? `?${query}` : ''}`);
    if (!res.ok) throw new Error('Failed to fetch products');
    const data = await res.json();
    return Array.isArray(data) ? data.map(normalizeProduct) : [];
  } catch (err) {
    console.warn('API getProducts error, returning fallback dataset:', err);
    let filtered = [...fallbackProducts];

    if (params.category && params.category !== 'all') {
      const targetCat = normalizeCategoryAlias(params.category);
      filtered = filtered.filter((p) => normalizeCategoryAlias(p.category) === targetCat);
    }

    if (params.subCategory && params.subCategory !== 'all') {
      const targetSub = String(params.subCategory).trim().toLowerCase();
      filtered = filtered.filter(
        (p) => String(p.subCategory || '').trim().toLowerCase() === targetSub
      );
    }

    if (params.season && params.season !== 'all') {
      const targetSeason = String(params.season).trim().toLowerCase();
      filtered = filtered.filter(
        (p) => String(p.season || '').trim().toLowerCase() === targetSeason
      );
    }

    if (String(params.isFeatured) === 'true') {
      filtered = filtered.filter((p) => p.isFeatured === true);
    }

    if (String(params.isNew) === 'true') {
      filtered = filtered.filter((p) => p.isNew === true);
    }

    if (String(params.isOffer) === 'true') {
      filtered = filtered.filter((p) => p.isOffer === true);
    }

    if (params.size) {
      const targetSize = String(params.size).trim().toUpperCase();
      filtered = filtered.filter(
        (p) =>
          Array.isArray(p.sizes) &&
          p.sizes.includes(targetSize) &&
          (p.sizeStock ? p.sizeStock[targetSize] !== false : true)
      );
    }

    if (params.chestSize) {
      const cleanChest = String(params.chestSize).replace(/"/g, '').trim();
      const mappedSize = chestToSizeMap[cleanChest] || cleanChest.toUpperCase();
      filtered = filtered.filter(
        (p) =>
          Array.isArray(p.sizes) &&
          p.sizes.includes(mappedSize) &&
          (p.sizeStock ? p.sizeStock[mappedSize] !== false : true)
      );
    }

    if (params.search) {
      const q = String(params.search).toLowerCase().trim();
      filtered = filtered.filter(
        (p) =>
          (p.title || '').toLowerCase().includes(q) ||
          (p.titleEn || '').toLowerCase().includes(q) ||
          (p.titleBn || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.subCategory || '').toLowerCase().includes(q)
      );
    }

    return filtered.map(normalizeProduct);
  }
}

export async function getProductById(id) {
  try {
    const res = await fetch(`${API_BASE}/products/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error('Product not found');
    const data = await res.json();
    return normalizeProduct(data);
  } catch (err) {
    console.warn('API getProductById error, using fallback:', err);
    const needle = String(id ?? '').trim().toLowerCase();
    const found = fallbackProducts.find(
      (p) => String(p.id).toLowerCase() === needle || String(p.sku).toLowerCase() === needle
    );
    return found ? normalizeProduct(found) : null;
  }
}

// 64 Districts
export async function getDistricts() {
  try {
    const res = await fetch(`${API_BASE}/districts`);
    if (!res.ok) throw new Error('Failed to fetch districts');
    return await res.json();
  } catch (err) {
    console.warn('API getDistricts error, using fallback:', err);
    return fallbackDistricts;
  }
}

// Orders
export async function createOrder(orderData) {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderData)
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data.error || 'Failed to place order');
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function trackOrder(query) {
  const res = await fetch(`${API_BASE}/orders/track/${encodeURIComponent(query)}`);
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data.error || 'No matching order found');
    err.status = res.status;
    throw err;
  }
  return data;
}

// Settings
export async function getSettings() {
  try {
    const res = await fetch(`${API_BASE}/settings`);
    if (!res.ok) throw new Error('Failed to fetch settings');
    return await res.json();
  } catch (err) {
    console.warn('API getSettings error, using fallback:', err);
    return {
      storeName: 'BoldFrame',
      hotline: '+8801936743699',
      whatsapp: '+8801936743699',
      email: 'triplem.999r@gmail.com',
      address: 'Adabor, Dhaka-1207, Bangladesh'
    };
  }
}

// R1: Dynamic Taxonomy
export async function getTaxonomy() {
  try {
    const res = await fetch(`${API_BASE}/taxonomy`);
    if (!res.ok) throw new Error('Failed to fetch taxonomy');
    const data = await res.json();
    return {
      categories: Array.isArray(data.categories) ? data.categories : [...fallbackTaxonomy.categories],
      subCategories: Array.isArray(data.subCategories) ? data.subCategories : [...fallbackTaxonomy.subCategories],
      seasons: Array.isArray(data.seasons) ? data.seasons : [...fallbackTaxonomy.seasons]
    };
  } catch (err) {
    console.warn('API getTaxonomy error, using fallback:', err);
    return {
      categories: fallbackTaxonomy.categories.map((c) => ({ ...c })),
      subCategories: fallbackTaxonomy.subCategories.map((s) => ({ ...s })),
      seasons: fallbackTaxonomy.seasons.map((s) => ({ ...s }))
    };
  }
}

export async function addTaxonomyItem(payload, token) {
  return adminFetchJson(
    '/admin/taxonomy',
    { method: 'POST', body: payload, token },
    'Failed to add taxonomy option'
  );
}

export async function deleteTaxonomyItem(type, value, token) {
  return adminFetchJson(
    `/admin/taxonomy/${encodeURIComponent(type)}/${encodeURIComponent(value)}`,
    { method: 'DELETE', token },
    'Failed to delete taxonomy option'
  );
}

// R3: Hero Slider
export async function getHeroSlides(options = {}) {
  const all = Boolean(options?.all);
  try {
    const res = await fetch(`${API_BASE}/hero-slides${all ? '?all=true' : ''}`);
    if (!res.ok) throw new Error('Failed to fetch hero slides');
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('API getHeroSlides error, using fallback:', err);
    const list = fallbackHeroSlides.map((s) => ({ ...s }));
    return all ? list : list.filter((s) => s.isActive !== false);
  }
}

export async function getAdminHeroSlides(token) {
  const data = await adminFetchJson(
    '/admin/hero-slides',
    { token },
    'Failed to fetch hero slides'
  );
  return Array.isArray(data) ? data : (data.slides || []);
}

export async function createHeroSlide(slide, token) {
  return adminFetchJson(
    '/admin/hero-slides',
    { method: 'POST', body: slide, token },
    'Failed to create hero slide'
  );
}

export async function updateHeroSlide(id, slide, token) {
  return adminFetchJson(
    `/admin/hero-slides/${encodeURIComponent(id)}`,
    { method: 'PUT', body: slide, token },
    'Failed to update hero slide'
  );
}

export async function deleteHeroSlide(id, token) {
  return adminFetchJson(
    `/admin/hero-slides/${encodeURIComponent(id)}`,
    { method: 'DELETE', token },
    'Failed to delete hero slide'
  );
}

export async function reorderHeroSlides(orderedIds, token) {
  return adminFetchJson(
    '/admin/hero-slides/reorder',
    { method: 'PATCH', body: { orderedIds }, token },
    'Failed to reorder hero slides'
  );
}

// R4: Garment Size Charts
export async function getSizeCharts() {
  try {
    const res = await fetch(`${API_BASE}/size-charts`);
    if (!res.ok) throw new Error('Failed to fetch size charts');
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('API getSizeCharts error, using fallback:', err);
    return fallbackSizeCharts.map((c) => ({
      ...c,
      columns: c.columns.map((col) => ({ ...col })),
      rows: c.rows.map((row) => ({ ...row }))
    }));
  }
}

export async function getSizeChartById(id) {
  try {
    const res = await fetch(`${API_BASE}/size-charts/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error('Size chart not found');
    return await res.json();
  } catch (err) {
    console.warn('API getSizeChartById error, using fallback:', err);
    const needle = String(id ?? '').trim().toLowerCase();
    const found = fallbackSizeCharts.find(
      (c) => String(c.id).toLowerCase() === needle || String(c.garmentType).toLowerCase() === needle
    );
    return found ? { ...found } : null;
  }
}

export async function createSizeChart(chart, token) {
  return adminFetchJson(
    '/admin/size-charts',
    { method: 'POST', body: chart, token },
    'Failed to create size chart'
  );
}

export async function updateSizeChart(id, chart, token) {
  return adminFetchJson(
    `/admin/size-charts/${encodeURIComponent(id)}`,
    { method: 'PUT', body: chart, token },
    'Failed to update size chart'
  );
}

export async function deleteSizeChart(id, token) {
  return adminFetchJson(
    `/admin/size-charts/${encodeURIComponent(id)}`,
    { method: 'DELETE', token },
    'Failed to delete size chart'
  );
}

// Admin APIs
export async function adminLogin(email, password) {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data.error || 'Login failed');
    err.status = res.status;
    throw err;
  }
  return {
    token: data.token,
    admin: { email: data.email }
  };
}

export async function getAdminOrders(token) {
  const data = await adminFetchJson(
    '/admin/orders',
    { token },
    'Failed to fetch admin orders'
  );
  return { orders: Array.isArray(data) ? data : (data.orders || []) };
}

export async function updateOrderStatus(orderId, status, token) {
  return adminFetchJson(
    `/admin/orders/${encodeURIComponent(orderId)}/status`,
    { method: 'PATCH', body: { status }, token },
    'Failed to update order status'
  );
}

export async function getAdminProducts() {
  try {
    const res = await fetch(`${API_BASE}/products`);
    if (!res.ok) {
      const data = await parseJsonSafe(res);
      const err = new Error(data.error || 'Failed to fetch products');
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    return { products: Array.isArray(data) ? data.map(normalizeProduct) : [] };
  } catch (err) {
    if (err?.status) throw err;
    console.warn('API getAdminProducts error, using fallback:', err);
    return { products: fallbackProducts.map(normalizeProduct) };
  }
}

export async function createProduct(productData, token) {
  const data = await adminFetchJson(
    '/admin/products',
    { method: 'POST', body: sanitizeProductPayload(productData), token },
    'Failed to create product'
  );
  return {
    ...data,
    product: data.product ? normalizeProduct(data.product) : data.product
  };
}

export async function updateProduct(productId, productData, token) {
  const data = await adminFetchJson(
    `/admin/products/${encodeURIComponent(productId)}`,
    { method: 'PUT', body: sanitizeProductPayload(productData), token },
    'Failed to update product'
  );
  return {
    ...data,
    product: data.product ? normalizeProduct(data.product) : data.product
  };
}

export async function deleteProduct(productId, token) {
  return adminFetchJson(
    `/admin/products/${encodeURIComponent(productId)}`,
    { method: 'DELETE', token },
    'Failed to delete product'
  );
}

export async function toggleSizeStock(productId, size, inStock, token) {
  const data = await adminFetchJson(
    `/admin/products/${encodeURIComponent(productId)}/stock`,
    { method: 'PATCH', body: { size, inStock }, token },
    'Failed to update stock'
  );
  return {
    ...data,
    product: data.product ? normalizeProduct(data.product) : data.product
  };
}

// Fallback Taxonomy
export const fallbackTaxonomy = {
  categories: [
    { value: 'mens', labelEn: "Men's Plus", labelBn: 'পুরুষদের কালেকশন' },
    { value: 'womens', labelEn: "Women's Plus", labelBn: 'মেয়েদের কালেকশন' }
  ],
  subCategories: [
    { value: 'katua', labelEn: 'Katua', labelBn: 'কতুয়া', category: 'mens' },
    { value: 'panjabi', labelEn: 'Panjabi', labelBn: 'পাঞ্জাবি', category: 'mens' },
    { value: 'tshirt', labelEn: 'T-Shirt', labelBn: 'টি-শার্ট', category: 'mens' },
    { value: 'polo', labelEn: 'Polo Shirt', labelBn: 'পোলো শার্ট', category: 'mens' },
    { value: 'shirts', labelEn: 'Casual Shirt', labelBn: 'ক্যাজুয়াল শার্ট', category: 'mens' },
    { value: 'hoodie', labelEn: 'Hoodie', labelBn: 'হুডি', category: 'mens' },
    { value: 'pants', labelEn: 'Pants / Jeans / Cargo', labelBn: 'প্যান্ট ও জিন্স', category: 'mens' },
    { value: 'pajamas', labelEn: 'Pajamas', labelBn: 'পায়জামা', category: 'mens' },
    { value: 'kurti', labelEn: 'Kurti', labelBn: 'কুর্তি', category: 'womens' },
    { value: 'kaftan', labelEn: 'Kaftan', labelBn: 'কাফতান', category: 'womens' }
  ],
  seasons: [
    { value: 'summer', labelEn: 'Summer', labelBn: 'সামার' },
    { value: 'winter', labelEn: 'Winter', labelBn: 'উইন্টার' }
  ]
};

// Fallback Hero Slides
export const fallbackHeroSlides = [
  {
    id: 'slide-1',
    order: 0,
    isActive: true,
    slideType: 'custom',
    tagEn: 'AUTHENTIC PLUS-SIZE FASHION (3XL–14XL)',
    tagBn: 'আসল প্লাস-সাইজ পোশাক (৩XL–১৪XL)',
    titleEn: 'Chest 46" to 70" — Style & Comfort in Your Exact Fit',
    titleBn: '৪৬" থেকে ৭০" চেস্ট — অবশেষে আপনার মাপের আসল আরাম ও স্টাইল',
    descEn: "No compromises. Specially drafted loose-fit armholes, breathable organic cotton, and zero-shrinkage tailoring crafted for Bangladesh's climate.",
    descBn: 'টাইট বা খাটো হওয়ার ভয় নেই। বড় বডি ও ভুড়ির জন্য বিশেষভাবে তৈরি আরামদায়ক কাটিং, ১০০% প্রিমিয়াম কম্বড কটন।',
    offerBadgeEn: '',
    offerBadgeBn: '',
    offerDetailsEn: '',
    offerDetailsBn: '',
    promoCode: '',
    spotlightProductId: '',
    spotlightLabelEn: '',
    spotlightLabelBn: '',
    ctaEn: 'Find Your Size',
    ctaBn: 'আপনার সাইজ খুঁজুন',
    ctaLink: '#size-filter-section',
    ctaSecondaryEn: 'Browse Summer Katua',
    ctaSecondaryBn: 'সামার কতুয়া দেখুন',
    ctaSecondaryLink: '#featured-showcase-section?category=mens&subCategory=katua&season=summer',
    image: '/images/hero/hero-slide-1.jpg',
    bgGradient: 'from-[#142b22] via-[#142b22] to-[#0c1c16]',
    accent: 'border-brand-terracotta'
  },
  {
    id: 'slide-2',
    order: 1,
    isActive: true,
    slideType: 'custom',
    tagEn: '100% COMBED COTTON (220 GSM)',
    tagBn: '১০০% প্রিমিয়াম কম্বড কটন (২২০ জিএসএম)',
    titleEn: 'Sweat-Resistant Breathable Fabrics for Heavy Builds',
    titleBn: 'গরমে অতিরিক্ত ঘাম ও অস্বস্তি দূর করতে খাঁটি সুতি ফ্যাব্রিক',
    descEn: 'Reinforced double-stitched seams designed for high mobility and lasting durability across all 3XL to 14XL sizes.',
    descBn: 'ডাবল-স্টিচ মজবুত সেলাই, ওয়াশের পর সাইজ ছোট না হওয়ার ১০০% কালার ও শ্রিংকেজ গ্যারান্টি।',
    offerBadgeEn: '',
    offerBadgeBn: '',
    offerDetailsEn: '',
    offerDetailsBn: '',
    promoCode: '',
    spotlightProductId: '',
    spotlightLabelEn: '',
    spotlightLabelBn: '',
    ctaEn: 'Shop Katua & Panjabi',
    ctaBn: 'কতুয়া ও পাঞ্জাবি দেখুন',
    ctaLink: '#featured-showcase-section?category=mens&subCategory=katua',
    ctaSecondaryEn: 'Size Guide',
    ctaSecondaryBn: 'সাইজ গাইড দেখুন',
    ctaSecondaryLink: '#size-guide',
    image: '/images/hero/hero-slide-2.jpg',
    bgGradient: 'from-[#0d1e17] via-[#142b22] to-[#18362b]',
    accent: 'border-amber-500'
  },
  {
    id: 'slide-3',
    order: 2,
    isActive: true,
    slideType: 'custom',
    tagEn: 'SAFE NATIONWIDE SHOPPING',
    tagBn: 'নিরাপদ কেনাকাটা সারাদেশে',
    titleEn: 'Cash on Delivery & 7-Day Hassle-Free Size Exchange',
    titleBn: 'সারাদেশে ক্যাশ অন ডেলিভারি ও ৭ দিনের ফ্রি সাইজ এক্সচেঞ্জ',
    descEn: 'Inspect before payment anywhere in Bangladesh. 60"–70" chest custom length alterations available on demand.',
    descBn: 'প্রডাক্ট হাতে পেয়ে দেখে মূল্য পরিশোধ করুন। সাইজে সামান্য এদিক-ওদিক হলে ৭ দিনের মধ্যে সহজে এক্সচেঞ্জ সুবিধা।',
    offerBadgeEn: '',
    offerBadgeBn: '',
    offerDetailsEn: '',
    offerDetailsBn: '',
    promoCode: '',
    spotlightProductId: '',
    spotlightLabelEn: '',
    spotlightLabelBn: '',
    ctaEn: 'View All Products',
    ctaBn: 'সব প্রডাক্ট দেখুন',
    ctaLink: '#featured-showcase-section',
    ctaSecondaryEn: 'WhatsApp Order',
    ctaSecondaryBn: 'হোয়াটসঅ্যাপে অর্ডার',
    ctaSecondaryLink: 'https://wa.me/8801936743699',
    image: '/images/hero/hero-slide-3.jpg',
    bgGradient: 'from-[#0a1712] via-[#142b22] to-[#0d1e17]',
    accent: 'border-emerald-500'
  }
];

// Fallback Size Charts
export const fallbackSizeCharts = [
  {
    id: 'chart-katua',
    garmentType: 'katua',
    nameEn: 'Katua & Panjabi (3XL–14XL)',
    nameBn: 'কতুয়া ও পাঞ্জাবি (৩XL–১৪XL)',
    unit: 'inches',
    noteEn: 'All measurements in inches (±0.5" tolerance)',
    noteBn: 'সকল মাপ ইঞ্চিতে প্রদত্ত (±০.৫" পর্যন্ত স্বাভাবিক পার্থক্য হতে পারে)',
    order: 0,
    columns: [
      { key: 'size', labelEn: 'Size', labelBn: 'সাইজ' },
      { key: 'chest', labelEn: 'Chest', labelBn: 'বুক (Chest)' },
      { key: 'hip', labelEn: 'Hip', labelBn: 'হিপ (Hip)' },
      { key: 'length', labelEn: 'Length', labelBn: 'লম্বা (Length)' },
      { key: 'shoulder', labelEn: 'Shoulder', labelBn: 'শোল্ডার' },
      { key: 'collar', labelEn: 'Collar', labelBn: 'কলার' },
      { key: 'sleeve', labelEn: 'Sleeve', labelBn: 'হাতা' },
      { key: 'cup', labelEn: 'Cup', labelBn: 'কাপ' }
    ],
    rows: [
      { size: '3XL', chest: '50', hip: '50', length: '31', shoulder: '19', collar: '17.5', sleeve: '26.5', cup: '10.5' },
      { size: '4XL', chest: '52', hip: '52', length: '31', shoulder: '19.5', collar: '18', sleeve: '26.5', cup: '10.5' },
      { size: '5XL', chest: '54', hip: '55', length: '32', shoulder: '20', collar: '18.5', sleeve: '27', cup: '11' },
      { size: '6XL', chest: '56', hip: '57', length: '32', shoulder: '20.5', collar: '19', sleeve: '27', cup: '11' },
      { size: '7XL', chest: '58', hip: '59', length: '32.5', shoulder: '21', collar: '19.5', sleeve: '27', cup: '11.5' },
      { size: '8XL', chest: '60', hip: '61', length: '32.5', shoulder: '21', collar: '20', sleeve: '27', cup: '11.5' },
      { size: '9XL', chest: '62', hip: '63', length: '33', shoulder: '21.5', collar: '20.5', sleeve: '27', cup: '12' },
      { size: '10XL', chest: '64', hip: '65', length: '33', shoulder: '22', collar: '21', sleeve: '27', cup: '12' },
      { size: '11XL', chest: '66', hip: '67', length: '33.5', shoulder: '22.5', collar: '21.5', sleeve: '27.5', cup: '12.5' },
      { size: '12XL', chest: '68', hip: '69', length: '34', shoulder: '23', collar: '22', sleeve: '27.5', cup: '12.5' },
      { size: '13XL', chest: '70', hip: '71', length: '34', shoulder: '23.5', collar: '22.5', sleeve: '28', cup: '13' },
      { size: '14XL', chest: '72', hip: '73', length: '34.5', shoulder: '24', collar: '23', sleeve: '28', cup: '13' }
    ]
  },
  {
    id: 'chart-jeans',
    garmentType: 'jeans',
    nameEn: 'Jeans & Chinos (Waist 44–66)',
    nameBn: 'জিন্স ও চিনোস (কোমর ৪৪–৬৬)',
    unit: 'inches',
    noteEn: 'All measurements in inches (±0.5" tolerance)',
    noteBn: 'সকল মাপ ইঞ্চিতে প্রদত্ত (±০.৫" পর্যন্ত স্বাভাবিক পার্থক্য হতে পারে)',
    order: 1,
    columns: [
      { key: 'size', labelEn: 'Waist Size', labelBn: 'কোমর সাইজ' },
      { key: 'waist', labelEn: 'Waist', labelBn: 'কোমর (Waist)' },
      { key: 'hip', labelEn: 'Hip', labelBn: 'হিপ (Hip)' },
      { key: 'length', labelEn: 'Length', labelBn: 'লম্বা (Length)' },
      { key: 'high', labelEn: 'High / Rise', labelBn: 'হাই (High)' },
      { key: 'legOpen', labelEn: 'Leg Open', labelBn: 'পায়ের মোহরী' },
      { key: 'thigh', labelEn: 'Thigh', labelBn: 'থাই (Thigh)' }
    ],
    rows: [
      { size: '44', waist: '44', hip: '48', length: '39.5', high: '29', legOpen: '14', thigh: '27' },
      { size: '46', waist: '46', hip: '50', length: '40', high: '31', legOpen: '16', thigh: '27' },
      { size: '48', waist: '48', hip: '52', length: '40.5', high: '31', legOpen: '16', thigh: '29' },
      { size: '50', waist: '50', hip: '54', length: '40.5', high: '32', legOpen: '16', thigh: '30' },
      { size: '52', waist: '52', hip: '57', length: '41', high: '33', legOpen: '17', thigh: '31' },
      { size: '54', waist: '54', hip: '58', length: '42.5', high: '35', legOpen: '17', thigh: '32' },
      { size: '56', waist: '56', hip: '59', length: '42', high: '35', legOpen: '18', thigh: '33' },
      { size: '58', waist: '58', hip: '61', length: '42', high: '36', legOpen: '18', thigh: '35' },
      { size: '60', waist: '60', hip: '63', length: '42.5', high: '37', legOpen: '18.5', thigh: '36' },
      { size: '62', waist: '62', hip: '65', length: '43', high: '37.5', legOpen: '19', thigh: '37' },
      { size: '64', waist: '64', hip: '67', length: '43', high: '38', legOpen: '19.5', thigh: '38' },
      { size: '66', waist: '66', hip: '69', length: '43.5', high: '38.5', legOpen: '20', thigh: '39' }
    ]
  },
  {
    id: 'chart-cargo',
    garmentType: 'cargo',
    nameEn: 'Cargo & Pajamas (Useable 44–66)',
    nameBn: 'কার্গো ও পায়জামা (৪৪–৬৬)',
    unit: 'inches',
    noteEn: 'All measurements in inches (±0.5" tolerance)',
    noteBn: 'সকল মাপ ইঞ্চিতে প্রদত্ত (±০.৫" পর্যন্ত স্বাভাবিক পার্থক্য হতে পারে)',
    order: 2,
    columns: [
      { key: 'size', labelEn: 'Size', labelBn: 'সাইজ' },
      { key: 'useableWaist', labelEn: 'Waist (Useable)', labelBn: 'কোমর (ব্যবহারযোগ্য)' },
      { key: 'length', labelEn: 'Length', labelBn: 'লম্বা (Length)' },
      { key: 'rise', labelEn: 'Rise / High', labelBn: 'হাই (High)' },
      { key: 'thigh', labelEn: 'Thigh', labelBn: 'থাই (Thigh)' }
    ],
    rows: [
      { size: '44', useableWaist: '44–46', length: '38', rise: '35', thigh: '31' },
      { size: '48', useableWaist: '48–50', length: '40', rise: '36', thigh: '32' },
      { size: '52', useableWaist: '52–54', length: '40', rise: '37', thigh: '33' },
      { size: '56', useableWaist: '56–58', length: '41', rise: '38', thigh: '34' },
      { size: '60', useableWaist: '60–62', length: '41', rise: '38', thigh: '35' },
      { size: '64', useableWaist: '64–66', length: '42', rise: '39', thigh: '36' }
    ]
  },
  {
    id: 'chart-tshirt',
    garmentType: 'tshirt',
    nameEn: 'T-Shirts & Polos (3XL–14XL)',
    nameBn: 'টি-শার্ট ও পোলো (৩XL–১৪XL)',
    unit: 'inches',
    noteEn: 'All measurements in inches (±0.5" tolerance)',
    noteBn: 'সকল মাপ ইঞ্চিতে প্রদত্ত (±০.৫" পর্যন্ত স্বাভাবিক পার্থক্য হতে পারে)',
    order: 3,
    columns: [
      { key: 'size', labelEn: 'Size', labelBn: 'সাইজ' },
      { key: 'chest', labelEn: 'Chest', labelBn: 'বুক (Chest)' },
      { key: 'length', labelEn: 'Length', labelBn: 'লম্বা (Length)' },
      { key: 'shoulder', labelEn: 'Shoulder', labelBn: 'শোল্ডার' },
      { key: 'sleeve', labelEn: 'Sleeve', labelBn: 'হাতা' }
    ],
    rows: [
      { size: '3XL', chest: '48', length: '31', shoulder: '20', sleeve: '9.5' },
      { size: '4XL', chest: '50', length: '31.5', shoulder: '20.5', sleeve: '9.5' },
      { size: '5XL', chest: '52', length: '32', shoulder: '21', sleeve: '10' },
      { size: '6XL', chest: '54', length: '32', shoulder: '21.5', sleeve: '10' },
      { size: '7XL', chest: '56', length: '32.5', shoulder: '22', sleeve: '10.5' },
      { size: '8XL', chest: '58', length: '32.5', shoulder: '22.5', sleeve: '10.5' },
      { size: '9XL', chest: '60', length: '33', shoulder: '23', sleeve: '11' },
      { size: '10XL', chest: '62', length: '33', shoulder: '23.5', sleeve: '11' },
      { size: '11XL', chest: '64', length: '33.5', shoulder: '24', sleeve: '11.5' },
      { size: '12XL', chest: '66', length: '34', shoulder: '24.5', sleeve: '11.5' },
      { size: '13XL', chest: '68', length: '34', shoulder: '25', sleeve: '12' },
      { size: '14XL', chest: '70', length: '34.5', shoulder: '25.5', sleeve: '12' }
    ]
  }
];

// Fallback Districts (64 districts)
export const fallbackDistricts = [
  { id: 1, nameEn: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: 80, zone: 'Inside Dhaka' },
  { id: 2, nameEn: 'Gazipur', nameBn: 'গাজীপুর', deliveryFee: 100, zone: 'Sub-Dhaka' },
  { id: 3, nameEn: 'Narayanganj', nameBn: 'নারায়ণগঞ্জ', deliveryFee: 100, zone: 'Sub-Dhaka' },
  { id: 4, nameEn: 'Chattogram', nameBn: 'চট্টগ্রাম', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 5, nameEn: 'Sylhet', nameBn: 'সিলেট', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 6, nameEn: 'Rajshahi', nameBn: 'রাজশাহী', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 7, nameEn: 'Khulna', nameBn: 'খুলনা', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 8, nameEn: 'Barishal', nameBn: 'বরিশাল', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 9, nameEn: 'Rangpur', nameBn: 'রংপুর', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 10, nameEn: 'Mymensingh', nameBn: 'ময়মনসিংহ', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 11, nameEn: 'Comilla', nameBn: 'কুমিল্লা', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 12, nameEn: 'Bogra', nameBn: 'বগুড়া', deliveryFee: 130, zone: 'Outside Dhaka' },
  { id: 13, nameEn: 'Jessore', nameBn: 'যশোর', deliveryFee: 130, zone: 'Outside Dhaka' }
];

// Fallback Products
export const fallbackProducts = [
  {
    id: 'bf-katua-01',
    sku: 'BF-KT-101',
    title: 'Royal Navy Blue Full Sleeve Katua',
    titleBn: 'রয়্যাল নেভি ব্লু ফুল স্লিভ কাটুয়া',
    category: 'mens',
    subCategory: 'katua',
    season: 'summer',
    isFeatured: true,
    isNew: true,
    isOffer: false,
    price: 1250,
    originalPrice: 1450,
    sizeType: 'letter',
    startSize: '3XL',
    endSize: '14XL',
    sizes: ['3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL'],
    sizeStock: { '3XL': true, '4XL': true, '5XL': true, '6XL': true, '7XL': true, '8XL': true, '9XL': true, '10XL': true, '11XL': false, '12XL': true, '13XL': false, '14XL': true },
    fabricSpecs: { gsm: 190, material: '100% Combed Slub Cotton', shrinkage: 'Pre-shrunk (Zero Shrinkage)' },
    modelNote: 'Tailored relaxed cut for 46"–70" chest, size 6XL shown',
    image: '/images/products/bf-katua-01.jpg'
  },
  {
    id: 'bf-katua-02',
    sku: 'BF-KT-102',
    title: 'Charcoal Black Traditional Cotton Katua',
    titleBn: 'চারকোল ব্ল্যাক ট্র্যাডিশনাল কটন কাটুয়া',
    category: 'mens',
    subCategory: 'katua',
    season: 'summer',
    isFeatured: true,
    isNew: false,
    isOffer: true,
    price: 1300,
    originalPrice: 1500,
    sizeType: 'letter',
    startSize: '3XL',
    endSize: '14XL',
    sizes: ['3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL'],
    sizeStock: { '3XL': true, '4XL': true, '5XL': true, '6XL': true, '7XL': true, '8XL': true, '9XL': true, '10XL': true, '11XL': true, '12XL': true, '13XL': true, '14XL': true },
    fabricSpecs: { gsm: 200, material: '100% Organic Cotton', shrinkage: 'Pre-shrunk (Zero Shrinkage)' },
    image: '/images/products/bf-katua-02.jpg'
  },
  {
    id: 'bf-pant-01',
    sku: 'BF-JN-701',
    title: 'Comfort Flex Deep Blue Stretch Denim Jeans',
    titleBn: 'কমফোর্ট ফ্লেক্স ডিপ ব্লু স্ট্রেচ ডেনিম জিন্স',
    category: 'mens',
    subCategory: 'pants',
    season: 'summer',
    isFeatured: true,
    isNew: false,
    isOffer: false,
    price: 1750,
    originalPrice: 1950,
    sizeType: 'numeric',
    startSize: '44',
    endSize: '66',
    sizes: ['44', '46', '48', '50', '52', '54', '56', '58', '60', '62', '64', '66'],
    sizeStock: { '44': true, '46': true, '48': true, '50': true, '52': true, '54': true, '56': true, '58': true, '60': true, '62': true, '64': true, '66': true },
    fabricSpecs: { gsm: 320, material: '98% Cotton Denim + 2% Spandex', shrinkage: 'Enzyme Washed' },
    image: '/images/products/bf-pant-01.jpg'
  },
  {
    id: 'bf-women-01',
    sku: 'BF-WK-901',
    title: 'Maroon Floral Printed Plus-Size Kurti',
    titleBn: 'মেরুন ফ্লোরাল প্রিন্টেড প্লাস-সাইজ কুর্তি',
    category: 'womens',
    subCategory: 'kurti',
    season: 'summer',
    isFeatured: true,
    isNew: true,
    isOffer: false,
    price: 1450,
    originalPrice: 1650,
    sizeType: 'letter',
    startSize: '3XL',
    endSize: '12XL',
    sizes: ['3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL', '11XL', '12XL'],
    sizeStock: { '3XL': true, '4XL': true, '5XL': true, '6XL': true, '7XL': true, '8XL': true, '9XL': true, '10XL': true, '11XL': true, '12XL': true },
    fabricSpecs: { gsm: 170, material: '100% Premium Modal Cotton', shrinkage: 'Zero Shrinkage' },
    image: '/images/products/bf-women-01.jpg'
  }
];
