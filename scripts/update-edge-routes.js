const fs = require('fs');
const path = require('path');

const edgeRoutePath = path.join(__dirname, '../frontend/functions/api/[[route]].js');

const edgeRouteContent = `// Cloudflare Pages Function: /api/* handler for BoldFrame
// Hardened Security: Cryptographic HMAC tokens, Rate Limiting, Input Sanitization, PII Protection, BFLA Defense
import productsData from '../data/products.json';
import districtsData from '../data/districts.json';
import settingsData from '../data/settings.json';
import taxonomyData from '../data/taxonomy.json';
import heroSlidesData from '../data/heroSlides.json';
import sizeChartsData from '../data/sizeCharts.json';

// In-memory runtime state for Cloudflare Worker instance
let products = [...productsData];
let taxonomy = JSON.parse(JSON.stringify(taxonomyData));
let heroSlides = JSON.parse(JSON.stringify(heroSlidesData));
let sizeCharts = JSON.parse(JSON.stringify(sizeChartsData));
let orders = [];
let users = [];

const DEFAULT_ADMIN_EMAIL = 'admin@boldframe.local';

function getAdminConfig(env = {}) {
  return {
    adminEmail: env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL,
    adminPass: env.ADMIN_PASSWORD || '',
    hmacSecret: env.HMAC_SECRET || 'ephemeral_fallback_secret_set_env_in_prod'
  };
}

// Active in-memory session token store: token -> expiry timestamp
const adminSessions = new Map();
const rateLimitMap = new Map();

// Size range constants & helpers
const LETTER_SIZES = ['3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL'];
const NUMERIC_SIZES = ['44', '46', '48', '50', '52', '54', '56', '58', '60', '62', '64', '66'];

function normalizeSizeType(sizeType) {
  if (!sizeType || String(sizeType).trim() === '') return null;
  const s = String(sizeType).trim().toLowerCase();
  if (s === 'numeric' || s === 'waist') return 'numeric';
  if (s === 'letter' || s === 'chest') return 'letter';
  return null;
}

function normalizeSizeToken(raw, scale) {
  const trimmed = String(raw).trim();
  if (scale === 'letter') return trimmed.toUpperCase();
  if (scale === 'numeric') return trimmed;
  const upper = trimmed.toUpperCase();
  return LETTER_SIZES.includes(upper) ? upper : trimmed;
}

function resolveProductSizes({ sizeType, startSize, endSize, sizes } = {}) {
  const explicitScale = normalizeSizeType(sizeType);
  const hasStart = startSize !== undefined && startSize !== null && String(startSize).trim() !== '';
  const hasEnd = endSize !== undefined && endSize !== null && String(endSize).trim() !== '';

  if (hasStart || hasEnd) {
    if (!hasStart || !hasEnd) {
      throw new Error('Both startSize and endSize are required when specifying a size range');
    }
    let scale = explicitScale;
    if (!scale) {
      const startUpper = String(startSize).trim().toUpperCase();
      const startTrim = String(startSize).trim();
      if (LETTER_SIZES.includes(startUpper)) scale = 'letter';
      else if (NUMERIC_SIZES.includes(startTrim)) scale = 'numeric';
      else throw new Error(\`Invalid startSize "\${startSize}"\`);
    }
    const list = scale === 'numeric' ? NUMERIC_SIZES : LETTER_SIZES;
    const normStart = normalizeSizeToken(startSize, scale);
    const normEnd = normalizeSizeToken(endSize, scale);
    const startIdx = list.indexOf(normStart);
    const endIdx = list.indexOf(normEnd);
    if (startIdx === -1 || endIdx === -1) {
      throw new Error(\`startSize (\${startSize}) and endSize (\${endSize}) must both belong to \${scale} scale\`);
    }
    if (startIdx > endIdx) {
      throw new Error(\`startSize (\${normStart}) cannot exceed endSize (\${normEnd})\`);
    }
    return {
      sizeType: scale,
      startSize: normStart,
      endSize: normEnd,
      sizes: list.slice(startIdx, endIdx + 1),
      stockOverrides: null
    };
  }

  if (Array.isArray(sizes) && sizes.length > 0) {
    const extracted = [];
    const stockOverrides = {};
    for (const entry of sizes) {
      if (typeof entry === 'string' || typeof entry === 'number') {
        const token = normalizeSizeToken(entry);
        if (token && !extracted.includes(token)) extracted.push(token);
      } else if (entry && typeof entry === 'object' && entry.size !== undefined) {
        const token = normalizeSizeToken(entry.size);
        if (token) {
          if (!extracted.includes(token)) extracted.push(token);
          if (entry.inStock !== undefined) stockOverrides[token] = Boolean(entry.inStock);
        }
      }
    }
    if (extracted.length > 0) {
      const allNumeric = extracted.every(s => NUMERIC_SIZES.includes(s));
      const inferredScale = explicitScale || (allNumeric ? 'numeric' : 'letter');
      return {
        sizeType: inferredScale,
        startSize: extracted[0],
        endSize: extracted[extracted.length - 1],
        sizes: extracted,
        stockOverrides
      };
    }
  }

  return {
    sizeType: 'letter',
    startSize: '3XL',
    endSize: '14XL',
    sizes: [...LETTER_SIZES],
    stockOverrides: null
  };
}

// Taxonomy helpers
function slugify(input) {
  return String(input || '')
    .trim()
    .replace(/['’\`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeCategoryAlias(val) {
  const cleaned = String(val || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned === 'men' || cleaned === "men's" || cleaned === 'mens') return 'mens';
  if (cleaned === 'women' || cleaned === "women's" || cleaned === 'womens') return 'womens';
  return cleaned;
}

function toTitleCase(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function ensureTaxonomyEntries({ category, subCategory, season } = {}) {
  const normCategory = category ? normalizeCategoryAlias(slugify(category) || category) : '';
  if (normCategory && !taxonomy.categories.some(c => c.value === normCategory)) {
    const label = toTitleCase(normCategory);
    taxonomy.categories.push({ value: normCategory, labelEn: label, labelBn: label });
  }
  const normSubCategory = subCategory ? (slugify(subCategory) || String(subCategory).trim().toLowerCase()) : '';
  if (normSubCategory && !taxonomy.subCategories.some(s => s.value === normSubCategory)) {
    const label = toTitleCase(normSubCategory);
    const entry = { value: normSubCategory, labelEn: label, labelBn: label };
    if (normCategory) entry.category = normCategory;
    taxonomy.subCategories.push(entry);
  }
  const normSeason = season ? (slugify(season) || String(season).trim().toLowerCase()) : '';
  if (normSeason && !taxonomy.seasons.some(s => s.value === normSeason)) {
    const label = toTitleCase(normSeason);
    taxonomy.seasons.push({ value: normSeason, labelEn: label, labelBn: label });
  }
}

// HTTP Security Headers
function json(data, status = 200, customHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      ...customHeaders
    }
  });
}

// In-Memory Sliding Window Rate Limiter
function checkRateLimit(key, maxLimit, windowMs) {
  const now = Date.now();
  const record = rateLimitMap.get(key) || { count: 0, resetTime: now + windowMs };

  if (now > record.resetTime) {
    record.count = 1;
    record.resetTime = now + windowMs;
    rateLimitMap.set(key, record);
    return true;
  }

  record.count += 1;
  rateLimitMap.set(key, record);
  return record.count <= maxLimit;
}

function resetRateLimit(key) {
  rateLimitMap.delete(key);
}

function getClientIp(request) {
  return request.headers.get('cf-connecting-ip') || 
         request.headers.get('x-real-ip') || 
         request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
         'unknown_ip';
}

function generateSecureToken(prefix = 'bf_') {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
  return \`\${prefix}\${hex}\`;
}

async function createSignedToken(payload, hmacSecret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  const sigHex = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
  return \`\${payload}.\${sigHex}\`;
}

async function verifySignedToken(token, hmacSecret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sigHex] = parts;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  const expectedSigHex = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');

  if (sigHex !== expectedSigHex) return null;

  try {
    const data = JSON.parse(atob(payload));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

async function verifyAdminRequest(request, adminConfig) {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;

  const payload = await verifySignedToken(token, adminConfig.hmacSecret);
  if (payload && payload.role === 'admin' && payload.email === adminConfig.adminEmail.toLowerCase()) {
    return true;
  }

  const expiry = adminSessions.get(token);
  if (expiry && Date.now() <= expiry) {
    return true;
  }

  return false;
}

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const data = enc.encode(\`\${salt}:\${password}:boldframe_security_salt_2026\`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function sanitizeText(str, maxLength = 200) {
  if (!str || typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

function sanitizeUser(u) {
  const { passwordHash, salt, ...safeUser } = u;
  return safeUser;
}

function getDistrictDeliveryFee(districtName) {
  if (!districtName) return 80;
  const q = districtName.toString().toLowerCase().trim();
  if (q === 'inside_dhaka' || q === 'dhaka' || q === 'ঢাকা') return 80;
  if (q === 'sub_dhaka' || q === 'সাব-ঢাকা') return 100;
  if (q === 'outside_dhaka' || q === 'ঢাকার বাইরে') return 130;

  const found = districtsData.find(d => 
    d.name.toLowerCase() === q ||
    d.nameEn.toLowerCase() === q ||
    d.nameBn.trim() === districtName.toString().trim()
  );
  return found ? found.deliveryFee : 130;
}

export async function onRequest(context) {
  const { request, env } = context;
  const adminConfig = getAdminConfig(env);
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/^\\/api/, '');
  const method = request.method.toUpperCase();
  const clientIp = getClientIp(request);

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY'
      }
    });
  }

  // Health check
  if (pathname === '/health' || pathname === '') {
    return json({
      status: 'ok',
      store: 'BoldFrame Plus-Size E-Commerce API (Cloudflare Pages Functions)',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  }

  // GET /api/districts
  if (pathname === '/districts' && method === 'GET') {
    return json(districtsData);
  }

  // GET /api/settings
  if (pathname === '/settings' && method === 'GET') {
    return json(settingsData);
  }

  // GET /api/taxonomy
  if (pathname === '/taxonomy' && method === 'GET') {
    return json(taxonomy);
  }

  // GET /api/hero-slides
  if (pathname === '/hero-slides' && method === 'GET') {
    const showAll = url.searchParams.get('all') === 'true';
    let list = [...heroSlides].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    if (!showAll) {
      list = list.filter(s => s.isActive !== false);
    }
    return json(list);
  }

  // GET /api/size-charts
  if (pathname === '/size-charts' && method === 'GET') {
    const list = [...sizeCharts].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    return json(list);
  }

  // GET /api/size-charts/:id
  const sizeChartMatch = pathname.match(/^\\/size-charts\\/([^/]+)$/);
  if (sizeChartMatch && method === 'GET') {
    const idOrType = decodeURIComponent(sizeChartMatch[1]).trim().toLowerCase();
    const found = sizeCharts.find(c => 
      c.id.toLowerCase() === idOrType || 
      (c.garmentType && c.garmentType.toLowerCase() === idOrType)
    );
    if (!found) return json({ error: 'Size chart not found' }, 404);
    return json(found);
  }

  // GET /api/products
  if (pathname === '/products' && method === 'GET') {
    const category = url.searchParams.get('category');
    const subCategory = url.searchParams.get('subCategory');
    const season = url.searchParams.get('season');
    const search = url.searchParams.get('search');
    const chestSize = url.searchParams.get('chestSize');

    let result = [...products];

    if (category && category !== 'all') {
      const targetCat = normalizeCategoryAlias(category);
      result = result.filter(p => normalizeCategoryAlias(p.category) === targetCat);
    }
    if (subCategory && subCategory !== 'all') {
      const targetSub = subCategory.toLowerCase().trim();
      result = result.filter(p => String(p.subCategory || '').toLowerCase().trim() === targetSub);
    }
    if (season && season !== 'all') {
      const targetSeason = season.toLowerCase().trim();
      result = result.filter(p => String(p.season || '').toLowerCase().trim() === targetSeason);
    }
    if (search) {
      const q = sanitizeText(search.toLowerCase(), 50);
      result = result.filter(p => 
        (p.title || '').toLowerCase().includes(q) ||
        (p.titleBn || '').includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.subCategory || '').toLowerCase().includes(q)
      );
    }
    if (chestSize) {
      result = result.filter(p => {
        if (!p.sizes) return false;
        if (Array.isArray(p.sizes)) {
          return p.sizes.some(s => {
            const sizeStr = typeof s === 'object' ? s.size : s;
            return sizeStr === chestSize;
          });
        }
        return false;
      });
    }

    return json(result);
  }

  // GET /api/products/:id
  const productMatch = pathname.match(/^\\/products\\/([^/]+)$/);
  if (productMatch && method === 'GET') {
    const id = productMatch[1];
    const found = products.find(p => p.id === id || p.sku === id);
    if (!found) return json({ error: 'Product not found' }, 404);
    return json(found);
  }

  // POST /api/orders
  if (pathname === '/orders' && method === 'POST') {
    if (!checkRateLimit(\`order_\${clientIp}\`, 15, 10 * 60 * 1000)) {
      return json({ error: 'Too many orders placed from this network. Please wait a few minutes before trying again.' }, 429);
    }

    try {
      const body = await request.json();
      const customerName = sanitizeText(body.customerName || (body.customer && body.customer.name) || body.name || '', 100);
      const rawPhone = sanitizeText(body.phone || (body.customer && body.customer.phone) || '', 20);
      const district = sanitizeText(body.district || (body.customer && body.customer.district) || 'Dhaka', 50);
      const address = sanitizeText(body.fullAddress || body.address || (body.customer && body.customer.address) || '', 300);
      const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
      const paymentMethod = sanitizeText(body.paymentMethod || 'cod', 20).toLowerCase();
      const trxId = sanitizeText(body.trxId || (body.paymentDetails && body.paymentDetails.trxId) || '', 50).toUpperCase();
      const senderPhone = sanitizeText(body.senderPhone || (body.paymentDetails && body.paymentDetails.senderNumber) || '', 20);
      const heightNote = sanitizeText(body.customHeight || (body.customer && body.customer.heightNote) || '', 200);
      const isGift = Boolean(body.isGift);

      if (!customerName || !rawPhone || !address || !items || !items.length) {
        return json({ error: 'Please provide all required fields (Name, Phone, Address, Items)' }, 400);
      }

      const cleanPhone = rawPhone.replace(/\\D/g, '');
      if (cleanPhone.length < 11 || cleanPhone.length > 14) {
        return json({ error: 'Please provide a valid 11-digit Bangladeshi mobile number' }, 400);
      }

      if ((paymentMethod === 'bkash' || paymentMethod === 'nagad') && !trxId) {
        return json({ error: 'Transaction ID (TrxID) is required for bKash/Nagad payments' }, 400);
      }

      const subtotal = items.reduce((sum, item) => {
        const itemPrice = Math.max(0, Number(item.price) || 0);
        const itemQty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
        return sum + (itemPrice * itemQty);
      }, 0);

      const deliveryFee = getDistrictDeliveryFee(district);
      const totalAmount = subtotal + deliveryFee;
      const orderId = \`BF-ORD-\${Math.floor(1000 + Math.random() * 9000)}\`;

      const newOrder = {
        id: orderId,
        createdAt: new Date().toISOString(),
        customerName,
        phone: cleanPhone,
        district,
        fullAddress: address,
        customer: {
          name: customerName,
          phone: cleanPhone,
          district,
          address,
          heightNote
        },
        items,
        subtotal,
        deliveryFee,
        shippingFee: deliveryFee,
        total: totalAmount,
        totalAmount,
        paymentMethod,
        paymentDetails: (paymentMethod === 'bkash' || paymentMethod === 'nagad') ? {
          senderNumber: senderPhone,
          trxId
        } : null,
        trxId,
        senderPhone,
        status: 'Pending',
        isGift,
        giftDetails: isGift ? {
          recipientName: sanitizeText(body.recipientName || (body.giftDetails && body.giftDetails.recipientName) || '', 100),
          message: sanitizeText(body.giftMessage || (body.giftDetails && body.giftDetails.message) || '', 200)
        } : null,
        customHeight: heightNote
      };

      orders.unshift(newOrder);

      return json({
        success: true,
        orderId,
        message: 'Order placed successfully! We will contact you shortly to confirm your delivery.',
        messageBn: 'আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে! ডেলিভারি নিশ্চিত করতে শীঘ্রই আমরা আপনার সাথে যোগাযোগ করব।',
        order: newOrder
      }, 201);
    } catch (err) {
      return json({ error: 'Failed to process order' }, 500);
    }
  }

  // GET /api/orders/track/:query
  const trackMatch = pathname.match(/^\\/orders\\/track\\/([^/]+)$/);
  if (trackMatch && method === 'GET') {
    if (!checkRateLimit(\`track_\${clientIp}\`, 30, 60 * 1000)) {
      return json({ error: 'Too many tracking requests. Please slow down.' }, 429);
    }

    const rawQuery = decodeURIComponent(trackMatch[1]).trim();
    if (rawQuery.length < 8) {
      return json({ error: 'Tracking query too short. Please provide a full Order ID or 11-digit phone number.' }, 400);
    }

    const q = rawQuery.toLowerCase();
    const cleanPhone = rawQuery.replace(/\\D/g, '');

    const matching = orders.filter(o => {
      if (o.id && o.id.toLowerCase() === q) return true;
      if (cleanPhone.length >= 11 && (o.phone === cleanPhone || o.customer?.phone === cleanPhone)) return true;
      return false;
    });

    if (!matching.length) {
      return json({ error: 'No order found with the provided Order ID or Phone number' }, 404);
    }

    const sanitizedOrders = matching.map(o => ({
      id: o.id,
      status: o.status || 'Pending',
      createdAt: o.createdAt,
      district: o.district || o.customer?.district || 'Dhaka',
      deliveryFee: o.deliveryFee,
      totalAmount: o.totalAmount || o.total,
      total: o.totalAmount || o.total,
      paymentMethod: o.paymentMethod || 'cod',
      itemsCount: (o.items || []).length,
      items: (o.items || []).map(item => ({
        id: item.id || item.productId,
        titleEn: item.titleEn || item.title || 'Apparel Item',
        titleBn: item.titleBn || 'পোশাক',
        price: item.price,
        quantity: item.quantity,
        selectedSize: item.selectedSize || item.size || ''
      }))
    }));

    return json({
      order: sanitizedOrders[0],
      orders: sanitizedOrders
    });
  }

  // Customer Auth APIs
  // POST /api/auth/register
  if (pathname === '/auth/register' && method === 'POST') {
    if (!checkRateLimit(\`auth_reg_\${clientIp}\`, 15, 5 * 60 * 1000)) {
      return json({ error: 'Too many registration requests. Please wait a few minutes.' }, 429);
    }

    try {
      const body = await request.json();
      const name = sanitizeText(body.name, 80);
      const emailOrPhone = sanitizeText(body.emailOrPhone, 100);
      const password = body.password || '';

      if (!name || !emailOrPhone) {
        return json({ error: 'Name and email or phone are required' }, 400);
      }
      if (!password || password.length < 6) {
        return json({ error: 'Password must be at least 6 characters' }, 400);
      }

      const isEmail = emailOrPhone.includes('@');
      const cleanEmail = isEmail ? emailOrPhone.toLowerCase() : '';
      const cleanPhone = isEmail ? '' : emailOrPhone.replace(/\\D/g, '');

      const existing = users.find(u => 
        (cleanEmail && u.email === cleanEmail) || 
        (cleanPhone && u.phone === cleanPhone)
      );

      if (existing) {
        return json({ error: 'An account with this email or mobile number already exists' }, 409);
      }

      const salt = generateSecureToken('slt_');
      const passwordHash = await hashPassword(password, salt);

      const newUser = {
        id: \`usr_\${Date.now()}_\${Math.floor(Math.random() * 1000)}\`,
        name,
        emailOrPhone,
        email: cleanEmail,
        phone: cleanPhone,
        provider: 'credentials',
        passwordHash,
        salt,
        district: 'Dhaka',
        address: '',
        createdAt: new Date().toISOString()
      };

      users.push(newUser);

      const tokenPayload = btoa(JSON.stringify({
        id: newUser.id,
        role: 'customer',
        email: newUser.email,
        phone: newUser.phone,
        exp: Date.now() + (30 * 24 * 60 * 60 * 1000)
      }));
      const token = await createSignedToken(tokenPayload);

      return json({ success: true, user: sanitizeUser(newUser), token }, 201);
    } catch (e) {
      return json({ error: 'Failed to register account' }, 500);
    }
  }

  // POST /api/auth/login
  if (pathname === '/auth/login' && method === 'POST') {
    if (!checkRateLimit(\`auth_login_\${clientIp}\`, 15, 5 * 60 * 1000)) {
      return json({ error: 'Too many login attempts. Please wait a few minutes.' }, 429);
    }

    try {
      const body = await request.json();
      const emailOrPhone = sanitizeText(body.emailOrPhone, 100);
      const password = body.password || '';

      if (!emailOrPhone || !password) {
        return json({ error: 'Email/Phone and password are required' }, 400);
      }

      const cleanQuery = emailOrPhone.toLowerCase();
      const cleanPhone = emailOrPhone.replace(/\\D/g, '');

      const found = users.find(u => 
        (u.email && u.email === cleanQuery) || 
        (u.phone && cleanPhone && u.phone === cleanPhone) ||
        (u.emailOrPhone && u.emailOrPhone.toLowerCase() === cleanQuery)
      );

      if (!found) {
        return json({ error: 'Invalid email/phone or password' }, 401);
      }

      const calculatedHash = await hashPassword(password, found.salt);
      if (calculatedHash !== found.passwordHash) {
        return json({ error: 'Invalid email/phone or password' }, 401);
      }

      const tokenPayload = btoa(JSON.stringify({
        id: found.id,
        role: 'customer',
        email: found.email,
        phone: found.phone,
        exp: Date.now() + (30 * 24 * 60 * 60 * 1000)
      }));
      const token = await createSignedToken(tokenPayload);

      return json({ success: true, user: sanitizeUser(found), token });
    } catch (e) {
      return json({ error: 'Failed to sign in' }, 500);
    }
  }

  // POST /api/auth/social
  if (pathname === '/auth/social' && method === 'POST') {
    if (!checkRateLimit(\`auth_social_\${clientIp}\`, 20, 5 * 60 * 1000)) {
      return json({ error: 'Too many social auth requests. Please wait a moment.' }, 429);
    }

    try {
      const body = await request.json();
      const provider = sanitizeText(body.provider || 'social', 20);
      const name = sanitizeText(body.name || (provider === 'google' ? 'Google User' : 'Facebook User'), 80);
      const email = sanitizeText(body.email || '', 100).toLowerCase();
      const phone = sanitizeText(body.phone || '', 20).replace(/\\D/g, '');
      const avatar = body.avatar ? sanitizeText(body.avatar, 300) : null;
      const district = sanitizeText(body.district || 'Dhaka', 50);
      const address = sanitizeText(body.address || '', 300);

      const existingUser = email ? users.find(u => u.email === email) : null;
      if (existingUser) {
        if (name) existingUser.name = name;
        if (provider) existingUser.provider = provider;
        if (avatar) existingUser.avatar = avatar;
        if (district) existingUser.district = district;
        if (address) existingUser.address = address;

        const tokenPayload = btoa(JSON.stringify({
          id: existingUser.id,
          role: 'customer',
          email: existingUser.email,
          provider,
          exp: Date.now() + (30 * 24 * 60 * 60 * 1000)
        }));
        const token = await createSignedToken(tokenPayload);

        return json({ success: true, user: sanitizeUser(existingUser), token });
      }

      const socialUser = {
        id: \`usr_\${provider}_\${Date.now()}_\${Math.floor(Math.random() * 1000)}\`,
        name,
        email,
        phone,
        avatar,
        provider,
        district,
        address,
        createdAt: new Date().toISOString()
      };
      users.push(socialUser);

      const tokenPayload = btoa(JSON.stringify({
        id: socialUser.id,
        role: 'customer',
        email: socialUser.email,
        provider,
        exp: Date.now() + (30 * 24 * 60 * 60 * 1000)
      }));
      const token = await createSignedToken(tokenPayload);

      return json({ success: true, user: sanitizeUser(socialUser), token });
    } catch (e) {
      return json({ error: 'Failed social authentication' }, 500);
    }
  }

  // Admin APIs
  // POST /api/admin/login
  if (pathname === '/admin/login' && method === 'POST') {
    if (!checkRateLimit(\`admin_login_\${clientIp}\`, 5, 15 * 60 * 1000)) {
      return json({ error: 'Too many failed login attempts. Account temporarily locked for 15 minutes.' }, 429);
    }

    try {
      const body = await request.json();
      const { email, password } = body;

      if (!adminConfig.adminPass || email?.trim().toLowerCase() !== adminConfig.adminEmail.toLowerCase() || password !== adminConfig.adminPass) {
        return json({ error: 'Invalid admin credentials' }, 401);
      }

      resetRateLimit(\`admin_login_\${clientIp}\`);

      const tokenPayload = btoa(JSON.stringify({
        role: 'admin',
        email: adminConfig.adminEmail.toLowerCase(),
        exp: Date.now() + (24 * 60 * 60 * 1000)
      }));
      const token = await createSignedToken(tokenPayload, adminConfig.hmacSecret);

      adminSessions.set(token, Date.now() + (24 * 60 * 60 * 1000));

      return json({
        success: true,
        token,
        email: adminConfig.adminEmail,
        message: 'Welcome to BoldFrame Admin Dashboard'
      });
    } catch (e) {
      return json({ error: 'Invalid admin login request' }, 400);
    }
  }

  // Admin-only endpoints guard
  if (pathname.startsWith('/admin')) {
    const isAdmin = await verifyAdminRequest(request, adminConfig);
    if (!isAdmin) {
      return json({ error: 'Unauthorized: Admin authentication token required' }, 401);
    }

    // GET /api/admin/orders
    if (pathname === '/admin/orders' && method === 'GET') {
      return json(orders);
    }

    // PATCH /api/admin/orders/:id/status
    const adminOrderStatusMatch = pathname.match(/^\\/admin\\/orders\\/([^/]+)\\/status$/);
    if (adminOrderStatusMatch && method === 'PATCH') {
      const orderId = adminOrderStatusMatch[1];
      const body = await request.json();
      const order = orders.find(o => o.id === orderId);
      if (!order) return json({ error: 'Order not found' }, 404);

      const validStatuses = ['Pending', 'Confirmed', 'In Courier', 'Delivered', 'Cancelled'];
      if (body.status && !validStatuses.includes(body.status)) {
        return json({ error: \`Invalid status. Must be one of: \${validStatuses.join(', ')}\` }, 400);
      }

      order.status = body.status;
      order.updatedAt = new Date().toISOString();
      return json({ success: true, order });
    }

    // POST /api/admin/taxonomy
    if (pathname === '/admin/taxonomy' && method === 'POST') {
      try {
        const body = await request.json();
        const { type, value, labelEn, labelBn, category } = body || {};
        if (!type || !['categories', 'subCategories', 'seasons'].includes(type)) {
          return json({ error: 'Valid type is required: categories, subCategories, or seasons' }, 400);
        }
        const cleanVal = slugify(value || labelEn);
        if (!cleanVal) return json({ error: 'Value or labelEn is required' }, 400);

        const list = taxonomy[type];
        if (list.some(item => item.value === cleanVal)) {
          return json({ error: \`Item "\${cleanVal}" already exists in \${type}\` }, 409);
        }

        const newItem = {
          value: cleanVal,
          labelEn: labelEn || toTitleCase(cleanVal),
          labelBn: labelBn || labelEn || toTitleCase(cleanVal)
        };
        if (type === 'subCategories' && category) {
          newItem.category = normalizeCategoryAlias(category);
        }

        list.push(newItem);
        return json({ success: true, item: newItem, taxonomy }, 201);
      } catch (err) {
        return json({ error: 'Failed to add taxonomy entry' }, 500);
      }
    }

    // DELETE /api/admin/taxonomy/:type/:value
    const taxDelMatch = pathname.match(/^\\/admin\\/taxonomy\\/([^/]+)\\/([^/]+)$/);
    if (taxDelMatch && method === 'DELETE') {
      const [, type, rawVal] = taxDelMatch;
      if (!taxonomy[type]) return json({ error: 'Invalid taxonomy type' }, 400);
      const val = decodeURIComponent(rawVal).toLowerCase();
      const idx = taxonomy[type].findIndex(item => item.value.toLowerCase() === val);
      if (idx === -1) return json({ error: 'Taxonomy entry not found' }, 404);

      taxonomy[type].splice(idx, 1);
      return json({ success: true, message: 'Taxonomy entry removed', taxonomy });
    }

    // GET /api/admin/hero-slides
    if (pathname === '/admin/hero-slides' && method === 'GET') {
      const list = [...heroSlides].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
      return json(list);
    }

    // PATCH /api/admin/hero-slides/reorder
    if (pathname === '/admin/hero-slides/reorder' && method === 'PATCH') {
      try {
        const body = await request.json();
        const { orderedIds } = body || {};
        if (!Array.isArray(orderedIds)) {
          return json({ error: 'orderedIds must be an array of slide IDs' }, 400);
        }
        const slideMap = new Map(heroSlides.map(s => [s.id, s]));
        const reordered = [];
        for (const id of orderedIds) {
          if (!slideMap.has(id)) return json({ error: \`Invalid slide ID "\${id}"\` }, 400);
          reordered.push({ ...slideMap.get(id), order: reordered.length });
        }
        heroSlides = reordered;
        return json({ success: true, slides: heroSlides });
      } catch (e) {
        return json({ error: 'Failed to reorder hero slides' }, 500);
      }
    }

    // POST /api/admin/hero-slides
    if (pathname === '/admin/hero-slides' && method === 'POST') {
      try {
        const slideData = await request.json();
        const id = slideData.id || \`slide-\${Date.now()}\`;
        const newSlide = {
          ...slideData,
          id,
          order: heroSlides.length,
          isActive: slideData.isActive !== false
        };
        heroSlides.push(newSlide);
        return json({ success: true, slide: newSlide }, 201);
      } catch (e) {
        return json({ error: 'Failed to create hero slide' }, 500);
      }
    }

    // PUT /api/admin/hero-slides/:id
    const heroPutMatch = pathname.match(/^\\/admin\\/hero-slides\\/([^/]+)$/);
    if (heroPutMatch && method === 'PUT') {
      const slideId = heroPutMatch[1];
      const idx = heroSlides.findIndex(s => s.id === slideId);
      if (idx === -1) return json({ error: 'Hero slide not found' }, 404);
      const updates = await request.json();
      heroSlides[idx] = { ...heroSlides[idx], ...updates, id: slideId };
      return json({ success: true, slide: heroSlides[idx] });
    }

    // DELETE /api/admin/hero-slides/:id
    const heroDelMatch = pathname.match(/^\\/admin\\/hero-slides\\/([^/]+)$/);
    if (heroDelMatch && method === 'DELETE') {
      const slideId = heroDelMatch[1];
      const idx = heroSlides.findIndex(s => s.id === slideId);
      if (idx === -1) return json({ error: 'Hero slide not found' }, 404);
      heroSlides.splice(idx, 1);
      heroSlides.forEach((s, i) => { s.order = i; });
      return json({ success: true, message: 'Hero slide deleted' });
    }

    // GET /api/admin/size-charts
    if (pathname === '/admin/size-charts' && method === 'GET') {
      const list = [...sizeCharts].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
      return json(list);
    }

    // GET /api/admin/size-charts/:id
    const chartAdminGetMatch = pathname.match(/^\\/admin\\/size-charts\\/([^/]+)$/);
    if (chartAdminGetMatch && method === 'GET') {
      const idOrType = decodeURIComponent(chartAdminGetMatch[1]).trim().toLowerCase();
      const found = sizeCharts.find(c => 
        c.id.toLowerCase() === idOrType || 
        (c.garmentType && c.garmentType.toLowerCase() === idOrType)
      );
      if (!found) return json({ error: 'Size chart not found' }, 404);
      return json(found);
    }

    // GET /api/admin/products
    if (pathname === '/admin/products' && method === 'GET') {
      return json(products);
    }

    // POST /api/admin/size-charts
    if (pathname === '/admin/size-charts' && method === 'POST') {
      try {
        const chartData = await request.json();
        const garmentType = chartData.garmentType || 'custom';
        const id = chartData.id || \`chart-\${slugify(garmentType) || Date.now()}\`;
        if (sizeCharts.some(c => c.id === id || c.garmentType === garmentType)) {
          return json({ error: 'A size chart for this garment type already exists' }, 409);
        }
        const newChart = {
          ...chartData,
          id,
          garmentType,
          order: sizeCharts.length
        };
        sizeCharts.push(newChart);
        return json({ success: true, chart: newChart }, 201);
      } catch (e) {
        return json({ error: 'Failed to create size chart' }, 500);
      }
    }

    // PUT /api/admin/size-charts/:id
    const chartPutMatch = pathname.match(/^\\/admin\\/size-charts\\/([^/]+)$/);
    if (chartPutMatch && method === 'PUT') {
      const chartId = chartPutMatch[1];
      const idx = sizeCharts.findIndex(c => c.id === chartId || c.garmentType === chartId);
      if (idx === -1) return json({ error: 'Size chart not found' }, 404);
      const updates = await request.json();
      sizeCharts[idx] = { ...sizeCharts[idx], ...updates, id: chartId };
      return json({ success: true, chart: sizeCharts[idx] });
    }

    // DELETE /api/admin/size-charts/:id
    const chartDelMatch = pathname.match(/^\\/admin\\/size-charts\\/([^/]+)$/);
    if (chartDelMatch && method === 'DELETE') {
      const chartId = chartDelMatch[1];
      const idx = sizeCharts.findIndex(c => c.id === chartId || c.garmentType === chartId);
      if (idx === -1) return json({ error: 'Size chart not found' }, 404);
      sizeCharts.splice(idx, 1);
      sizeCharts.forEach((c, i) => { c.order = i; });
      return json({ success: true, message: 'Size chart deleted' });
    }

    // POST /api/admin/products
    if (pathname === '/admin/products' && method === 'POST') {
      try {
        const body = await request.json();
        const {
          title, titleEn, titleBn, sku, category, subCategory, season,
          price, originalPrice, sizeType, startSize, endSize, sizes,
          sizeStock: explicitStock, fabricSpecs, fabric, image, images,
          isFeatured, isNew, isOffer, badge, description, descriptionEn, descriptionBn
        } = body || {};

        const finalTitle = String(title || titleEn || '').trim();
        const numPrice = Number(price);
        const normCat = category ? normalizeCategoryAlias(slugify(category) || category) : '';

        if (!finalTitle || isNaN(numPrice) || numPrice < 0 || !normCat) {
          return json({ error: 'Title, valid price, and category are required' }, 400);
        }

        let resolvedSizes;
        try {
          resolvedSizes = resolveProductSizes({ sizeType, startSize, endSize, sizes });
        } catch (e) {
          return json({ error: e.message }, 400);
        }

        const initialStock = {};
        for (const s of resolvedSizes.sizes) {
          if (explicitStock && typeof explicitStock === 'object' && s in explicitStock) {
            initialStock[s] = Boolean(explicitStock[s]);
          } else if (resolvedSizes.stockOverrides && s in resolvedSizes.stockOverrides) {
            initialStock[s] = Boolean(resolvedSizes.stockOverrides[s]);
          } else {
            initialStock[s] = true;
          }
        }

        const id = \`prod_\${Date.now()}\`;
        const finalSku = sku || \`BF-KT-\${Math.floor(100 + Math.random() * 900)}\`;

        const newProd = {
          id,
          sku: finalSku,
          title: finalTitle,
          titleEn: titleEn || finalTitle,
          titleBn: titleBn || finalTitle,
          category: normCat,
          subCategory: subCategory ? (slugify(subCategory) || String(subCategory).trim().toLowerCase()) : 'katua',
          season: season ? (slugify(season) || String(season).trim().toLowerCase()) : 'summer',
          price: numPrice,
          originalPrice: originalPrice ? Number(originalPrice) : numPrice,
          sizeType: resolvedSizes.sizeType,
          startSize: resolvedSizes.startSize,
          endSize: resolvedSizes.endSize,
          sizes: resolvedSizes.sizes,
          sizeStock: initialStock,
          fabricSpecs: fabricSpecs || fabric || { material: '100% Combed Cotton', gsm: 220, shrinkage: 'Pre-Washed' },
          image: image || (Array.isArray(images) && images[0]) || '/images/products/bf-katua-01.jpg',
          images: Array.isArray(images) && images.length ? images : [image || '/images/products/bf-katua-01.jpg'],
          isFeatured: Boolean(isFeatured),
          isNew: isNew !== undefined ? Boolean(isNew) : true,
          isOffer: Boolean(isOffer),
          badge: badge || '',
          description: description || descriptionEn || '',
          descriptionEn: descriptionEn || description || '',
          descriptionBn: descriptionBn || description || '',
          createdAt: new Date().toISOString()
        };

        products.unshift(newProd);
        ensureTaxonomyEntries({ category: normCat, subCategory: newProd.subCategory, season: newProd.season });

        return json({ success: true, product: newProd }, 201);
      } catch (e) {
        return json({ error: 'Failed to create product' }, 500);
      }
    }

    // PUT /api/admin/products/:id
    const prodPutMatch = pathname.match(/^\\/admin\\/products\\/([^/]+)$/);
    if (prodPutMatch && method === 'PUT') {
      try {
        const prodId = prodPutMatch[1];
        const idx = products.findIndex(p => p.id === prodId || p.sku === prodId);
        if (idx === -1) return json({ error: 'Product not found' }, 404);

        const body = await request.json();
        const current = products[idx];

        let resolvedSizes = null;
        if (body.startSize || body.endSize || body.sizes || body.sizeType) {
          try {
            resolvedSizes = resolveProductSizes({
              sizeType: body.sizeType || current.sizeType,
              startSize: body.startSize,
              endSize: body.endSize,
              sizes: body.sizes || current.sizes
            });
          } catch (e) {
            return json({ error: e.message }, 400);
          }
        }

        const normCat = body.category ? normalizeCategoryAlias(slugify(body.category) || body.category) : current.category;

        products[idx] = {
          ...current,
          ...body,
          category: normCat,
          id: current.id,
          sku: body.sku || current.sku,
          price: body.price !== undefined ? Number(body.price) : current.price,
          originalPrice: body.originalPrice !== undefined ? Number(body.originalPrice) : current.originalPrice,
          ...(resolvedSizes ? {
            sizeType: resolvedSizes.sizeType,
            startSize: resolvedSizes.startSize,
            endSize: resolvedSizes.endSize,
            sizes: resolvedSizes.sizes
          } : {})
        };

        ensureTaxonomyEntries({
          category: normCat,
          subCategory: products[idx].subCategory,
          season: products[idx].season
        });

        return json({ success: true, product: products[idx] });
      } catch (e) {
        return json({ error: 'Failed to update product' }, 500);
      }
    }

    // DELETE /api/admin/products/:id
    const prodDelMatch = pathname.match(/^\\/admin\\/products\\/([^/]+)$/);
    if (prodDelMatch && method === 'DELETE') {
      const prodId = prodDelMatch[1];
      const idx = products.findIndex(p => p.id === prodId || p.sku === prodId);
      if (idx === -1) return json({ error: 'Product not found' }, 404);
      products.splice(idx, 1);
      return json({ success: true, message: 'Product deleted' });
    }

    // PATCH /api/admin/products/:id/stock
    const stockMatch = pathname.match(/^\\/admin\\/products\\/([^/]+)\\/stock$/);
    if (stockMatch && method === 'PATCH') {
      const prodId = stockMatch[1];
      const body = await request.json();
      const prod = products.find(p => p.id === prodId || p.sku === prodId);
      if (!prod) return json({ error: 'Product not found' }, 404);

      if (!prod.sizeStock) prod.sizeStock = {};
      prod.sizeStock[body.size] = Boolean(body.inStock);
      if (Array.isArray(prod.sizes)) {
        prod.sizes = prod.sizes.map(s => {
          if (typeof s === 'object' && s.size === body.size) {
            return { ...s, inStock: Boolean(body.inStock) };
          }
          return s;
        });
      }
      return json({ success: true, product: prod });
    }
  }

  return json({ error: \`Not found: \${method} \${pathname}\` }, 404);
}
`;

fs.writeFileSync(edgeRoutePath, edgeRouteContent, 'utf8');
console.log('Successfully updated frontend/functions/api/[[route]].js');
