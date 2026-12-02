const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { requireAdmin, issueAdminToken, ADMIN_EMAIL, ADMIN_PASS } = require('../middleware/adminAuth');
const { normalizeCategoryAlias, slugify, ensureTaxonomyEntries } = require('./taxonomy');
const { LETTER_SIZES, NUMERIC_SIZES, normalizeSizeType, resolveProductSizes } = require('../utils/sizeRanges');

const DEFAULT_LETTER_MODEL_NOTE = 'Tailored relaxed cut for 46"–70" chest, size 6XL shown';
const DEFAULT_LETTER_MODEL_NOTE_BN = '৪৬"–৭০" চেস্টের জন্য আরামদায়ক কাটিং, ৬XL সাইজ দেখানো হয়েছে';
const AUTO_NUMERIC_MODEL_NOTE_RE = /^Tailored relaxed waist fit \(\d+"–\d+"\), size \d+ shown$/;
const AUTO_NUMERIC_MODEL_NOTE_BN_RE = /^\d+"–\d+" কোমরের জন্য আরামদায়ক কাটিং, সাইজ \d+ দেখানো হয়েছে$/;

function buildDefaultModelNotes(resolved) {
  const fallbackSize = resolved.sizeType === 'numeric' ? '52' : '6XL';
  const sampleSize = resolved.sizes[Math.floor(resolved.sizes.length / 2)] || resolved.startSize || fallbackSize;
  if (resolved.sizeType === 'numeric') {
    return {
      modelNote: `Tailored relaxed waist fit (${resolved.startSize}"–${resolved.endSize}"), size ${sampleSize} shown`,
      modelNoteBn: `${resolved.startSize}"–${resolved.endSize}" কোমরের জন্য আরামদায়ক কাটিং, সাইজ ${sampleSize} দেখানো হয়েছে`
    };
  }
  return {
    modelNote: DEFAULT_LETTER_MODEL_NOTE,
    modelNoteBn: DEFAULT_LETTER_MODEL_NOTE_BN
  };
}

function isOppositeAutoModelNote(existingNote, nextScale) {
  const trimmed = existingNote ? String(existingNote).trim() : '';
  if (!trimmed) return true;
  if (nextScale === 'numeric') {
    return trimmed === DEFAULT_LETTER_MODEL_NOTE || (/chest\s+\d+"/i.test(trimmed) && /\bsize\s+\S+\s+shown\b/i.test(trimmed));
  }
  return AUTO_NUMERIC_MODEL_NOTE_RE.test(trimmed) || (/waist\s+\d+"/i.test(trimmed) && /\bsize\s+\d+\s+shown\b/i.test(trimmed));
}

function isOppositeAutoModelNoteBn(existingNoteBn, nextScale) {
  const trimmed = existingNoteBn ? String(existingNoteBn).trim() : '';
  if (!trimmed) return true;
  if (nextScale === 'numeric') {
    return trimmed === DEFAULT_LETTER_MODEL_NOTE_BN || (/চেস্ট\s+[০-৯0-9]+"/.test(trimmed) && /প্রদর্শিত/.test(trimmed));
  }
  return AUTO_NUMERIC_MODEL_NOTE_BN_RE.test(trimmed) || (/কোমর\s+[০-৯0-9]+"/.test(trimmed) && /প্রদর্শিত/.test(trimmed));
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_SETTINGS_KEYS = new Set([
  'storeName',
  'tagline',
  'taglineBn',
  'hotline',
  'whatsapp',
  'email',
  'address',
  'addressBn',
  'bkashNumber',
  'nagadNumber',
  'deliveryFees',
  'freeShippingEnabled'
]);

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function parseBooleanSafe(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (s === 'false' || s === '0' || s === '') return false;
    if (s === 'true' || s === '1') return true;
  }
  return Boolean(val);
}

function parseFiniteNonNegNumber(val) {
  if (typeof val === 'boolean' || val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  return null;
}

function generateUniqueProductId(products, prefix) {
  let candidate;
  do {
    candidate = `bf-${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  } while (products.some(p => p.id === candidate));
  return candidate;
}

const productsFilePath = path.join(__dirname, '../data/products.json');
const ordersFilePath = path.join(__dirname, '../data/orders.json');
const settingsFilePath = path.join(__dirname, '../data/settings.json');

const loginAttempts = new Map();

function checkLoginLimit(ip) {
  const now = Date.now();
  const record = loginAttempts.get(ip) || { count: 0, resetTime: now + 15 * 60 * 1000 };
  if (now > record.resetTime) {
    record.count = 0;
    record.resetTime = now + 15 * 60 * 1000;
  }
  record.count += 1;
  loginAttempts.set(ip, record);
  return record.count <= 5;
}

function resetLoginLimit(ip) {
  loginAttempts.delete(ip);
}

function readJSON(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// POST /api/admin/login
router.post('/login', (req, res) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  if (!checkLoginLimit(clientIp)) {
    return res.status(429).json({ error: 'Too many failed login attempts. Temporarily locked for 15 minutes.' });
  }

  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ error: 'Email and password must be non-empty strings' });
  }

  if (email.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    return res.status(401).json({ error: 'Unauthorized: This email is not registered as store administrator' });
  }

  if (!ADMIN_PASS || password !== ADMIN_PASS) {
    return res.status(401).json({ error: 'Invalid admin password' });
  }

  resetLoginLimit(clientIp);

  // Generate HMAC-SHA256 signed session token
  const token = issueAdminToken(ADMIN_EMAIL);
  res.json({
    success: true,
    token,
    email: ADMIN_EMAIL,
    message: 'Welcome to BoldFrame Admin Dashboard'
  });
});

// GET /api/admin/orders
router.get('/orders', requireAdmin, (req, res) => {
  const orders = readJSON(ordersFilePath);
  res.json(orders);
});

// PATCH /api/admin/orders/:id/status
router.patch('/orders/:id/status', requireAdmin, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  const { status } = req.body;
  const validStatuses = ['Pending', 'Confirmed', 'In Courier', 'Delivered', 'Cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  const orders = readJSON(ordersFilePath);
  const orderIndex = orders.findIndex(o => o.id === req.params.id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  orders[orderIndex].status = status;
  orders[orderIndex].updatedAt = new Date().toISOString();
  writeJSON(ordersFilePath, orders);

  res.json({
    success: true,
    order: orders[orderIndex],
    message: `Order status updated to ${status}`
  });
});

// POST /api/admin/products
router.post('/products', requireAdmin, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  const body = req.body;
  const {
    title,
    titleEn,
    titleBn,
    sku,
    category,
    subCategory,
    season,
    price,
    originalPrice,
    sizeType,
    startSize,
    endSize,
    sizes,
    sizeStock: explicitSizeStock,
    fabricSpecs,
    fabric,
    image,
    images,
    isFeatured,
    featured,
    isNew,
    isOffer,
    badge,
    description,
    descriptionEn,
    descriptionBn,
    modelNote,
    modelNoteBn
  } = body;

  const finalTitle = String(title || titleEn || '').trim();
  const numericPrice = parseFiniteNonNegNumber(price);
  const rawCategory = category !== undefined && category !== null ? String(category).trim() : '';
  const catSlug = rawCategory ? slugify(rawCategory) : '';
  if (rawCategory && !catSlug) {
    return res.status(400).json({ error: 'Category must contain alphanumeric characters' });
  }
  const normCategory = catSlug ? normalizeCategoryAlias(catSlug) : '';

  if (!finalTitle || numericPrice === null || !normCategory) {
    return res.status(400).json({ error: 'Title, valid non-negative price, and category are required' });
  }

  let finalOriginalPrice = Math.round(numericPrice * 1.15);
  if (originalPrice !== undefined && originalPrice !== null && String(originalPrice).trim() !== '') {
    const parsedOrig = parseFiniteNonNegNumber(originalPrice);
    if (parsedOrig === null) {
      return res.status(400).json({ error: 'originalPrice must be a valid non-negative number' });
    }
    finalOriginalPrice = parsedOrig;
  }

  let resolved;
  try {
    resolved = resolveProductSizes({ sizeType, startSize, endSize, sizes });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }

  const hasSubCategory = subCategory !== undefined && subCategory !== null && String(subCategory).trim() !== '';
  let normSubCategory = 'apparel';
  if (hasSubCategory) {
    normSubCategory = slugify(subCategory);
    if (!normSubCategory) {
      return res.status(400).json({ error: 'subCategory must contain alphanumeric characters' });
    }
  }

  const hasSeason = season !== undefined && season !== null && String(season).trim() !== '';
  let normSeason = 'summer';
  if (hasSeason) {
    normSeason = slugify(season);
    if (!normSeason) {
      return res.status(400).json({ error: 'season must contain alphanumeric characters' });
    }
  }

  const sizeStock = {};
  resolved.sizes.forEach((s) => {
    if (explicitSizeStock && explicitSizeStock[s] !== undefined) {
      sizeStock[s] = parseBooleanSafe(explicitSizeStock[s]);
    } else if (resolved.stockOverrides && resolved.stockOverrides[s] !== undefined) {
      sizeStock[s] = parseBooleanSafe(resolved.stockOverrides[s]);
    } else {
      sizeStock[s] = true;
    }
  });

  const products = readJSON(productsFilePath);
  const id = generateUniqueProductId(products, normSubCategory || normCategory);
  const finalSku = sku ? String(sku).trim() : `BF-${(hasSubCategory ? normSubCategory : 'PR').toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const finalDescription = description !== undefined ? description : descriptionEn;
  const finalFabricSpecs = fabricSpecs || fabric || {
    gsm: '190 GSM',
    material: '100% Combed Cotton',
    weave: 'Breathable Weave',
    shrinkage: 'Zero Shrinkage'
  };

  const { modelNote: defaultModelNote, modelNoteBn: defaultModelNoteBn } = buildDefaultModelNotes(resolved);

  const newProduct = {
    id,
    sku: finalSku,
    title: finalTitle,
    titleBn: titleBn ? String(titleBn).trim() : finalTitle,
    category: normCategory,
    subCategory: normSubCategory,
    season: normSeason,
    isFeatured: isFeatured !== undefined ? parseBooleanSafe(isFeatured) : parseBooleanSafe(featured),
    isNew: isNew !== undefined ? parseBooleanSafe(isNew) : true,
    isOffer: isOffer !== undefined ? parseBooleanSafe(isOffer) : false,
    ...(badge !== undefined ? { badge: String(badge) } : {}),
    price: numericPrice,
    originalPrice: finalOriginalPrice,
    sizeType: resolved.sizeType,
    startSize: resolved.startSize,
    endSize: resolved.endSize,
    sizes: resolved.sizes,
    sizeStock,
    fabricSpecs: finalFabricSpecs,
    modelNote: modelNote && String(modelNote).trim() ? String(modelNote).trim() : defaultModelNote,
    modelNoteBn: modelNoteBn && String(modelNoteBn).trim() ? String(modelNoteBn).trim() : defaultModelNoteBn,
    description: finalDescription !== undefined ? String(finalDescription) : 'Engineered specifically for plus-size comfort.',
    descriptionBn: descriptionBn !== undefined ? String(descriptionBn) : 'প্লাস-সাইজ শরীরের আরামদায়ক গঠনের জন্য বিশেষ কাটিং।',
    image: image || '/images/products/bf-katua-01.jpg',
    ...(Array.isArray(images) ? { images } : {})
  };

  products.unshift(newProduct);
  writeJSON(productsFilePath, products);

  ensureTaxonomyEntries({
    category: normCategory,
    subCategory: hasSubCategory ? normSubCategory : '',
    season: hasSeason ? normSeason : ''
  });

  res.status(201).json({
    success: true,
    product: newProduct,
    message: 'Product added successfully'
  });
});

// PUT /api/admin/products/:id
router.put('/products/:id', requireAdmin, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  const products = readJSON(productsFilePath);
  const productIndex = products.findIndex(p => p.id === req.params.id || p.sku === req.params.id);
  if (productIndex === -1) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const existing = products[productIndex];
  const body = req.body;
  const updated = { ...existing };

  if (Object.prototype.hasOwnProperty.call(body, 'title') || Object.prototype.hasOwnProperty.call(body, 'titleEn')) {
    const nextTitle = String(body.title ?? body.titleEn ?? '').trim();
    if (!nextTitle) {
      return res.status(400).json({ error: 'Title cannot be empty' });
    }
    updated.title = nextTitle;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'titleBn') && body.titleBn !== undefined) {
    updated.titleBn = String(body.titleBn).trim();
  }

  if (Object.prototype.hasOwnProperty.call(body, 'sku') && body.sku !== undefined) {
    updated.sku = String(body.sku).trim();
  }

  if (Object.prototype.hasOwnProperty.call(body, 'price') && body.price !== undefined) {
    const numericPrice = parseFiniteNonNegNumber(body.price);
    if (numericPrice === null) {
      return res.status(400).json({ error: 'Price must be a valid non-negative number' });
    }
    updated.price = numericPrice;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'originalPrice') && body.originalPrice !== undefined && body.originalPrice !== null && String(body.originalPrice).trim() !== '') {
    const numericOriginal = parseFiniteNonNegNumber(body.originalPrice);
    if (numericOriginal === null) {
      return res.status(400).json({ error: 'originalPrice must be a valid non-negative number' });
    }
    updated.originalPrice = numericOriginal;
  }

  const hasCategory = Object.prototype.hasOwnProperty.call(body, 'category') && body.category !== undefined;
  if (hasCategory) {
    const rawCat = String(body.category || '').trim();
    const catSlug = rawCat ? slugify(rawCat) : '';
    if (!catSlug) {
      return res.status(400).json({ error: 'Category must contain alphanumeric characters' });
    }
    updated.category = normalizeCategoryAlias(catSlug);
  }

  const hasSubCategory = Object.prototype.hasOwnProperty.call(body, 'subCategory') && body.subCategory !== undefined && String(body.subCategory).trim() !== '';
  if (hasSubCategory) {
    const subSlug = slugify(body.subCategory);
    if (!subSlug) {
      return res.status(400).json({ error: 'subCategory must contain alphanumeric characters' });
    }
    updated.subCategory = subSlug;
  }

  const hasSeason = Object.prototype.hasOwnProperty.call(body, 'season') && body.season !== undefined && String(body.season).trim() !== '';
  if (hasSeason) {
    const seasonSlug = slugify(body.season);
    if (!seasonSlug) {
      return res.status(400).json({ error: 'season must contain alphanumeric characters' });
    }
    updated.season = seasonSlug;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'isFeatured') || Object.prototype.hasOwnProperty.call(body, 'featured')) {
    updated.isFeatured = body.isFeatured !== undefined ? parseBooleanSafe(body.isFeatured) : parseBooleanSafe(body.featured);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'isNew') && body.isNew !== undefined) {
    updated.isNew = parseBooleanSafe(body.isNew);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'isOffer') && body.isOffer !== undefined) {
    updated.isOffer = parseBooleanSafe(body.isOffer);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'badge') && body.badge !== undefined) {
    updated.badge = String(body.badge);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'fabricSpecs') || Object.prototype.hasOwnProperty.call(body, 'fabric')) {
    updated.fabricSpecs = body.fabricSpecs || body.fabric;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'description') || Object.prototype.hasOwnProperty.call(body, 'descriptionEn')) {
    updated.description = String(body.description ?? body.descriptionEn ?? '');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'descriptionBn') && body.descriptionBn !== undefined) {
    updated.descriptionBn = String(body.descriptionBn);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'modelNote') && body.modelNote !== undefined) {
    updated.modelNote = String(body.modelNote);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'modelNoteBn') && body.modelNoteBn !== undefined) {
    updated.modelNoteBn = String(body.modelNoteBn);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'image') && body.image !== undefined) {
    updated.image = String(body.image);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'images') && Array.isArray(body.images)) {
    updated.images = body.images;
  }

  const existingSizes = Array.isArray(existing.sizes) ? existing.sizes : [];
  const existingScale = existing.sizeType
    ? (existing.sizeType === 'numeric' || existing.sizeType === 'waist' ? 'numeric' : 'letter')
    : (existingSizes.length > 0 && existingSizes.every(s => NUMERIC_SIZES.includes(String(s))) ? 'numeric' : 'letter');

  const hasExplicitBoundsOrSizes =
    (body.startSize !== undefined && body.startSize !== null && String(body.startSize).trim() !== '') ||
    (body.endSize !== undefined && body.endSize !== null && String(body.endSize).trim() !== '') ||
    (Array.isArray(body.sizes) && body.sizes.length > 0);

  let requestedScale = null;
  if (body.sizeType !== undefined) {
    try {
      requestedScale = normalizeSizeType(body.sizeType);
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message });
    }
  }

  const preserveSameScaleRange =
    body.sizeType !== undefined &&
    !hasExplicitBoundsOrSizes &&
    body.sizes === undefined &&
    (requestedScale === null || requestedScale === existingScale);

  const hasSizeRangeUpdate =
    !preserveSameScaleRange &&
    (body.sizeType !== undefined ||
      body.startSize !== undefined ||
      body.endSize !== undefined ||
      body.sizes !== undefined);

  if (hasSizeRangeUpdate) {
    let resolved;
    try {
      resolved = resolveProductSizes({
        sizeType: body.sizeType,
        startSize: body.startSize,
        endSize: body.endSize,
        sizes: body.sizes
      });
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message });
    }

    const mergedStock = {};
    for (const s of resolved.sizes) {
      if (body.sizeStock && body.sizeStock[s] !== undefined) {
        mergedStock[s] = parseBooleanSafe(body.sizeStock[s]);
      } else if (resolved.stockOverrides && resolved.stockOverrides[s] !== undefined) {
        mergedStock[s] = parseBooleanSafe(resolved.stockOverrides[s]);
      } else if (existing.sizeStock && existing.sizeStock[s] !== undefined) {
        mergedStock[s] = parseBooleanSafe(existing.sizeStock[s]);
      } else {
        mergedStock[s] = true;
      }
    }

    updated.sizeType = resolved.sizeType;
    updated.startSize = resolved.startSize;
    updated.endSize = resolved.endSize;
    updated.sizes = resolved.sizes;
    updated.sizeStock = mergedStock;

    const nextDefaults = buildDefaultModelNotes(resolved);
    if (resolved.sizeType !== existingScale) {
      if (body.modelNote === undefined && isOppositeAutoModelNote(existing.modelNote, resolved.sizeType)) {
        updated.modelNote = nextDefaults.modelNote;
      }
      if (body.modelNoteBn === undefined && isOppositeAutoModelNoteBn(existing.modelNoteBn, resolved.sizeType)) {
        updated.modelNoteBn = nextDefaults.modelNoteBn;
      }
    } else if (resolved.sizeType === 'numeric') {
      if (body.modelNote === undefined && AUTO_NUMERIC_MODEL_NOTE_RE.test(String(existing.modelNote || '').trim())) {
        updated.modelNote = nextDefaults.modelNote;
      }
      if (body.modelNoteBn === undefined && AUTO_NUMERIC_MODEL_NOTE_BN_RE.test(String(existing.modelNoteBn || '').trim())) {
        updated.modelNoteBn = nextDefaults.modelNoteBn;
      }
    }
  } else if (body.sizeStock && isPlainObject(body.sizeStock)) {
    const allowedSizes = existingSizes;
    const nextStock = { ...(existing.sizeStock || {}) };
    for (const s of allowedSizes) {
      if (Object.prototype.hasOwnProperty.call(body.sizeStock, s)) {
        nextStock[s] = parseBooleanSafe(body.sizeStock[s]);
      }
    }
    updated.sizeStock = nextStock;
  }

  products[productIndex] = updated;
  writeJSON(productsFilePath, products);

  if (hasCategory || hasSubCategory || hasSeason) {
    ensureTaxonomyEntries({
      category: hasCategory ? updated.category : '',
      subCategory: hasSubCategory ? updated.subCategory : '',
      season: hasSeason ? updated.season : ''
    });
  }

  res.json({
    success: true,
    product: updated,
    message: 'Product updated successfully'
  });
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', requireAdmin, (req, res) => {
  let products = readJSON(productsFilePath);
  const initialLength = products.length;
  products = products.filter(p => p.id !== req.params.id && p.sku !== req.params.id);

  if (products.length === initialLength) {
    return res.status(404).json({ error: 'Product not found' });
  }

  writeJSON(productsFilePath, products);
  res.json({ success: true, message: 'Product deleted successfully' });
});

// PATCH /api/admin/products/:id/stock
router.patch('/products/:id/stock', requireAdmin, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  const { size, inStock } = req.body;
  if (!size) {
    return res.status(400).json({ error: 'Size is required' });
  }

  const products = readJSON(productsFilePath);
  const productIndex = products.findIndex(p => p.id === req.params.id || p.sku === req.params.id);
  if (productIndex === -1) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const product = products[productIndex];
  const rawSize = String(size).trim();
  const targetSize = LETTER_SIZES.includes(rawSize.toUpperCase()) ? rawSize.toUpperCase() : rawSize;

  if (!Array.isArray(product.sizes) || !product.sizes.includes(targetSize)) {
    return res.status(400).json({
      error: `Size ${targetSize} is outside this product's allowed size range (${(product.sizes || []).join(', ')})`
    });
  }

  if (!product.sizeStock) {
    product.sizeStock = {};
  }

  const nextInStock = parseBooleanSafe(inStock);
  product.sizeStock[targetSize] = nextInStock;
  writeJSON(productsFilePath, products);

  res.json({
    success: true,
    product,
    message: `Size ${targetSize} stock updated to ${nextInStock ? 'In Stock' : 'Out of Stock'}`
  });
});

// GET /api/admin/settings
router.get('/settings', requireAdmin, (req, res) => {
  const settings = readJSON(settingsFilePath);
  res.json(settings);
});

// PUT /api/admin/settings
router.put('/settings', requireAdmin, (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ error: 'Settings payload must be a JSON object' });
  }

  const currentSettings = readJSON(settingsFilePath);
  const updatedSettings = { ...currentSettings };

  for (const key of Object.keys(req.body)) {
    if (FORBIDDEN_KEYS.has(key) || !ALLOWED_SETTINGS_KEYS.has(key)) continue;
    const val = req.body[key];
    if (key === 'deliveryFees') {
      if (isPlainObject(val)) {
        const cleanFees = { ...(currentSettings.deliveryFees || {}) };
        for (const zoneKey of ['inside_dhaka', 'sub_dhaka', 'outside_dhaka']) {
          if (Object.prototype.hasOwnProperty.call(val, zoneKey)) {
            const feeNum = parseFiniteNonNegNumber(val[zoneKey]);
            if (feeNum === null) {
              return res.status(400).json({ error: `Invalid delivery fee for ${zoneKey}` });
            }
            cleanFees[zoneKey] = feeNum;
          }
        }
        updatedSettings.deliveryFees = cleanFees;
      } else {
        return res.status(400).json({ error: 'deliveryFees must be an object' });
      }
    } else if (key === 'freeShippingEnabled') {
      updatedSettings.freeShippingEnabled = parseBooleanSafe(val);
    } else if (typeof val === 'string' || typeof val === 'number') {
      updatedSettings[key] = String(val);
    }
  }

  writeJSON(settingsFilePath, updatedSettings);
  res.json({ success: true, settings: updatedSettings, message: 'Settings updated successfully' });
});

module.exports = router;
