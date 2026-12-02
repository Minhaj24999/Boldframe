const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { requireAdmin } = require('../middleware/adminAuth');

const heroSlidesFilePath = path.join(__dirname, '../data/heroSlides.json');
const VALID_SLIDE_TYPES = ['promo', 'new', 'hot', 'custom'];

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function parseFiniteOrder(val) {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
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

function generateUniqueSlideId(slides) {
  let candidate;
  do {
    candidate = `slide-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  } while (slides.some(s => s.id === candidate));
  return candidate;
}

function readSlides() {
  if (!fs.existsSync(heroSlidesFilePath)) {
    fs.writeFileSync(heroSlidesFilePath, JSON.stringify([], null, 2));
    return [];
  }
  const parsed = JSON.parse(fs.readFileSync(heroSlidesFilePath, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

function sortSlides(slides) {
  return [...slides].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
}

function normalizeOrder(slides) {
  return sortSlides(slides).map((slide, index) => ({
    ...slide,
    order: index
  }));
}

function writeSlides(slides) {
  fs.writeFileSync(heroSlidesFilePath, JSON.stringify(slides, null, 2));
}

function strVal(val, fallback = '') {
  return val !== undefined && val !== null ? String(val) : fallback;
}

const publicRouter = express.Router();
const adminRouter = express.Router();

// GET /api/hero-slides
publicRouter.get('/', (req, res) => {
  try {
    let slides = sortSlides(readSlides());
    if (req.query.all !== 'true') {
      slides = slides.filter(s => s.isActive !== false);
    }
    res.json(slides);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve hero slides' });
  }
});

// GET /api/admin/hero-slides
adminRouter.get('/', requireAdmin, (req, res) => {
  try {
    const slides = sortSlides(readSlides());
    res.json(slides);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve admin hero slides' });
  }
});

// PATCH /api/admin/hero-slides/reorder (registered before /:id)
adminRouter.patch('/reorder', requireAdmin, (req, res) => {
  try {
    const { orderedIds } = req.body || {};
    if (!Array.isArray(orderedIds)) {
      return res.status(400).json({ error: 'orderedIds must be an array of slide IDs' });
    }

    const slides = readSlides();
    if (orderedIds.length !== slides.length) {
      return res.status(400).json({ error: 'orderedIds must contain the exact set of existing slide IDs' });
    }

    const slideMap = new Map(slides.map(s => [s.id, s]));
    const seen = new Set();
    const reordered = [];

    for (const id of orderedIds) {
      if (typeof id !== 'string' || !slideMap.has(id) || seen.has(id)) {
        return res.status(400).json({ error: 'orderedIds contains invalid, duplicate, or missing slide IDs' });
      }
      seen.add(id);
      reordered.push({ ...slideMap.get(id), order: reordered.length });
    }

    writeSlides(reordered);
    res.json({
      success: true,
      slides: reordered
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reorder hero slides' });
  }
});

// POST /api/admin/hero-slides
adminRouter.post('/', requireAdmin, (req, res) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }
    const body = req.body;
    const titleEn = body.titleEn !== undefined && body.titleEn !== null ? String(body.titleEn).trim() : '';
    const image = body.image !== undefined && body.image !== null ? String(body.image).trim() : '';

    if (!titleEn || !image) {
      return res.status(400).json({ error: 'titleEn and image are required' });
    }

    const slideType = body.slideType !== undefined && body.slideType !== null && String(body.slideType).trim() !== ''
      ? String(body.slideType).trim().toLowerCase()
      : 'custom';

    if (!VALID_SLIDE_TYPES.includes(slideType)) {
      return res.status(400).json({ error: `Invalid slideType. Must be one of: ${VALID_SLIDE_TYPES.join(', ')}` });
    }

    const slides = sortSlides(readSlides());
    let id;
    if (body.id !== undefined && body.id !== null && String(body.id).trim() !== '') {
      id = String(body.id).trim();
      if (slides.some(s => s.id === id)) {
        return res.status(409).json({ error: `Hero slide with id "${id}" already exists` });
      }
    } else {
      id = generateUniqueSlideId(slides);
    }

    const parsedOrder = Object.prototype.hasOwnProperty.call(body, 'order') ? parseFiniteOrder(body.order) : null;

    const newSlide = {
      id,
      order: parsedOrder !== null ? parsedOrder : slides.length,
      isActive: body.isActive !== undefined ? parseBooleanSafe(body.isActive) : true,
      slideType,
      tagEn: strVal(body.tagEn),
      tagBn: strVal(body.tagBn),
      titleEn,
      titleBn: strVal(body.titleBn, titleEn),
      descEn: strVal(body.descEn),
      descBn: strVal(body.descBn),
      offerBadgeEn: strVal(body.offerBadgeEn),
      offerBadgeBn: strVal(body.offerBadgeBn),
      offerDetailsEn: strVal(body.offerDetailsEn),
      offerDetailsBn: strVal(body.offerDetailsBn),
      promoCode: strVal(body.promoCode),
      spotlightProductId: strVal(body.spotlightProductId),
      spotlightLabelEn: strVal(body.spotlightLabelEn),
      spotlightLabelBn: strVal(body.spotlightLabelBn),
      ctaEn: strVal(body.ctaEn),
      ctaBn: strVal(body.ctaBn),
      ctaLink: strVal(body.ctaLink),
      ctaSecondaryEn: strVal(body.ctaSecondaryEn),
      ctaSecondaryBn: strVal(body.ctaSecondaryBn),
      ctaSecondaryLink: strVal(body.ctaSecondaryLink),
      image,
      bgGradient: strVal(body.bgGradient) || 'from-[#142b22] via-[#142b22] to-[#0c1c16]',
      accent: strVal(body.accent) || 'border-brand-terracotta'
    };

    const normalized = normalizeOrder([...slides, newSlide]);
    writeSlides(normalized);
    const savedSlide = normalized.find(s => s.id === id);

    res.status(201).json({
      success: true,
      slide: savedSlide,
      slides: normalized
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create hero slide' });
  }
});

// PUT /api/admin/hero-slides/:id
adminRouter.put('/:id', requireAdmin, (req, res) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }
    const slides = readSlides();
    const index = slides.findIndex(s => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Hero slide not found' });
    }

    const body = req.body;
    const existing = slides[index];

    if (Object.prototype.hasOwnProperty.call(body, 'titleEn')) {
      const nextTitle = body.titleEn !== null && body.titleEn !== undefined ? String(body.titleEn).trim() : '';
      if (!nextTitle) {
        return res.status(400).json({ error: 'titleEn cannot be empty' });
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'image')) {
      const nextImage = body.image !== null && body.image !== undefined ? String(body.image).trim() : '';
      if (!nextImage) {
        return res.status(400).json({ error: 'image cannot be empty' });
      }
    }

    let nextSlideType = existing.slideType || 'custom';
    if (Object.prototype.hasOwnProperty.call(body, 'slideType')) {
      nextSlideType = body.slideType !== null && body.slideType !== undefined ? String(body.slideType).trim().toLowerCase() : '';
      if (!VALID_SLIDE_TYPES.includes(nextSlideType)) {
        return res.status(400).json({ error: `Invalid slideType. Must be one of: ${VALID_SLIDE_TYPES.join(', ')}` });
      }
    }

    const stringFields = [
      'tagEn', 'tagBn', 'titleEn', 'titleBn', 'descEn', 'descBn',
      'offerBadgeEn', 'offerBadgeBn', 'offerDetailsEn', 'offerDetailsBn',
      'promoCode', 'spotlightProductId', 'spotlightLabelEn', 'spotlightLabelBn',
      'ctaEn', 'ctaBn', 'ctaLink', 'ctaSecondaryEn', 'ctaSecondaryBn',
      'ctaSecondaryLink', 'image', 'bgGradient', 'accent'
    ];

    const updated = { ...existing, slideType: nextSlideType };
    for (const field of stringFields) {
      if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
        updated[field] = field === 'titleEn' || field === 'image'
          ? String(body[field]).trim()
          : strVal(body[field]);
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'isActive')) {
      updated.isActive = parseBooleanSafe(body.isActive);
    }

    if (Object.prototype.hasOwnProperty.call(body, 'order')) {
      const parsedOrder = parseFiniteOrder(body.order);
      if (parsedOrder !== null) {
        updated.order = parsedOrder;
      }
    }

    slides[index] = updated;
    const normalized = normalizeOrder(slides);
    writeSlides(normalized);
    const savedSlide = normalized.find(s => s.id === existing.id);

    res.json({
      success: true,
      slide: savedSlide,
      slides: normalized
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update hero slide' });
  }
});

// DELETE /api/admin/hero-slides/:id
adminRouter.delete('/:id', requireAdmin, (req, res) => {
  try {
    const slides = readSlides();
    const index = slides.findIndex(s => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Hero slide not found' });
    }

    slides.splice(index, 1);
    const normalized = normalizeOrder(slides);
    writeSlides(normalized);

    res.json({
      success: true,
      slides: normalized
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete hero slide' });
  }
});

module.exports = {
  publicRouter,
  adminRouter
};
