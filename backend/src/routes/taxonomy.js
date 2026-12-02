const express = require('express');
const fs = require('fs');
const path = require('path');
const { requireAdmin } = require('../middleware/adminAuth');

const taxonomyFilePath = path.join(__dirname, '../data/taxonomy.json');

const DEFAULT_TAXONOMY = {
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

const VALID_TYPES = ['categories', 'subCategories', 'seasons'];

function slugify(input) {
  return String(input || '')
    .trim()
    .replace(/['’`]/g, '')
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

function readTaxonomy() {
  if (!fs.existsSync(taxonomyFilePath)) {
    fs.writeFileSync(taxonomyFilePath, JSON.stringify(DEFAULT_TAXONOMY, null, 2));
    return JSON.parse(JSON.stringify(DEFAULT_TAXONOMY));
  }
  const parsed = JSON.parse(fs.readFileSync(taxonomyFilePath, 'utf8'));
  return {
    categories: Array.isArray(parsed.categories) ? parsed.categories : [],
    subCategories: Array.isArray(parsed.subCategories) ? parsed.subCategories : [],
    seasons: Array.isArray(parsed.seasons) ? parsed.seasons : []
  };
}

function writeTaxonomy(data) {
  fs.writeFileSync(taxonomyFilePath, JSON.stringify(data, null, 2));
}

function ensureTaxonomyEntries({ category, subCategory, season } = {}) {
  const taxonomy = readTaxonomy();
  let modified = false;

  const normCategory = category ? normalizeCategoryAlias(slugify(category)) : '';
  if (normCategory && !taxonomy.categories.some(c => c.value === normCategory)) {
    const label = toTitleCase(normCategory);
    taxonomy.categories.push({
      value: normCategory,
      labelEn: label,
      labelBn: label
    });
    modified = true;
  }

  const normSubCategory = subCategory ? slugify(subCategory) : '';
  if (normSubCategory && !taxonomy.subCategories.some(s => s.value === normSubCategory)) {
    const label = toTitleCase(normSubCategory);
    const entry = {
      value: normSubCategory,
      labelEn: label,
      labelBn: label
    };
    if (normCategory) {
      entry.category = normCategory;
    }
    taxonomy.subCategories.push(entry);
    modified = true;
  }

  const normSeason = season ? slugify(season) : '';
  if (normSeason && !taxonomy.seasons.some(s => s.value === normSeason)) {
    const label = toTitleCase(normSeason);
    taxonomy.seasons.push({
      value: normSeason,
      labelEn: label,
      labelBn: label
    });
    modified = true;
  }

  if (modified) {
    writeTaxonomy(taxonomy);
  }
  return taxonomy;
}

const publicRouter = express.Router();
const adminRouter = express.Router();

// GET /api/taxonomy
publicRouter.get('/', (req, res) => {
  try {
    const taxonomy = readTaxonomy();
    res.json(taxonomy);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve taxonomy' });
  }
});

// POST /api/admin/taxonomy
adminRouter.post('/', requireAdmin, (req, res) => {
  try {
    const { type, labelEn, labelBn, value, category } = req.body || {};
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ error: `Invalid taxonomy type. Must be one of: ${VALID_TYPES.join(', ')}` });
    }

    const cleanLabelEn = labelEn !== undefined && labelEn !== null ? String(labelEn).trim() : '';
    if (!cleanLabelEn) {
      return res.status(400).json({ error: 'labelEn is required and cannot be empty' });
    }

    const rawSlug = value !== undefined && value !== null && String(value).trim() !== ''
      ? slugify(value)
      : slugify(cleanLabelEn);

    if (!rawSlug) {
      return res.status(400).json({ error: 'A valid alphanumeric slug value or labelEn is required' });
    }

    const finalValue = type === 'categories' ? normalizeCategoryAlias(rawSlug) : rawSlug;
    const taxonomy = readTaxonomy();

    if (taxonomy[type].some(item => item.value === finalValue)) {
      return res.status(409).json({ error: `Taxonomy entry "${finalValue}" already exists in ${type}` });
    }

    const cleanLabelBn = labelBn !== undefined && labelBn !== null && String(labelBn).trim() !== ''
      ? String(labelBn).trim()
      : cleanLabelEn;

    const item = {
      value: finalValue,
      labelEn: cleanLabelEn,
      labelBn: cleanLabelBn
    };

    if (type === 'subCategories' && category && String(category).trim() !== '') {
      const catSlug = slugify(category);
      if (catSlug) {
        item.category = normalizeCategoryAlias(catSlug);
      }
    }

    taxonomy[type].push(item);
    writeTaxonomy(taxonomy);

    res.status(201).json({
      success: true,
      item,
      taxonomy
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create taxonomy entry' });
  }
});

// DELETE /api/admin/taxonomy/:type/:value
adminRouter.delete('/:type/:value', requireAdmin, (req, res) => {
  try {
    const { type, value } = req.params;
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ error: `Invalid taxonomy type. Must be one of: ${VALID_TYPES.join(', ')}` });
    }

    const target = String(value || '').trim().toLowerCase();
    const taxonomy = readTaxonomy();
    const index = taxonomy[type].findIndex(item => String(item.value).toLowerCase() === target);

    if (index === -1) {
      return res.status(404).json({ error: `Taxonomy entry "${value}" not found in ${type}` });
    }

    taxonomy[type].splice(index, 1);
    writeTaxonomy(taxonomy);

    res.json({
      success: true,
      taxonomy
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete taxonomy entry' });
  }
});

module.exports = {
  publicRouter,
  adminRouter,
  normalizeCategoryAlias,
  slugify,
  ensureTaxonomyEntries,
  readTaxonomy
};
