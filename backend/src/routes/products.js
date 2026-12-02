const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { normalizeCategoryAlias } = require('./taxonomy');

const productsFilePath = path.join(__dirname, '../data/products.json');

function readProducts() {
  const data = fs.readFileSync(productsFilePath, 'utf8');
  return JSON.parse(data);
}

// Map chest size query (e.g. "54", "54\"", "52-54", "6XL") to specific size code
const chestToSizeMap = {
  "46": "3XL", "48": "3XL", "46-48": "3XL",
  "50": "4XL", "48-50": "4XL",
  "52": "5XL", "50-52": "5XL",
  "54": "6XL", "52-54": "6XL",
  "56": "7XL", "54-56": "7XL",
  "58": "8XL", "56-58": "8XL",
  "60": "9XL", "58-60": "9XL",
  "62": "10XL", "60-62": "10XL",
  "64": "11XL", "62-64": "11XL",
  "66": "12XL", "64-66": "12XL",
  "68": "13XL", "66-68": "13XL",
  "70": "14XL", "68-70": "14XL"
};

// GET /api/products
router.get('/', (req, res) => {
  try {
    let products = readProducts();
    const { category, subCategory, season, size, chestSize, isFeatured, isNew, isOffer, search } = req.query;

    if (category && category !== 'all') {
      const targetCategory = normalizeCategoryAlias(category);
      products = products.filter(p => normalizeCategoryAlias(p.category) === targetCategory);
    }

    if (subCategory && subCategory !== 'all') {
      const targetSub = String(subCategory).trim().toLowerCase();
      products = products.filter(p => String(p.subCategory || '').trim().toLowerCase() === targetSub);
    }

    if (season && season !== 'all') {
      const targetSeason = String(season).trim().toLowerCase();
      products = products.filter(p => String(p.season || '').trim().toLowerCase() === targetSeason);
    }

    if (isFeatured === 'true') {
      products = products.filter(p => p.isFeatured === true);
    }

    if (isNew === 'true') {
      products = products.filter(p => p.isNew === true);
    }

    if (isOffer === 'true') {
      products = products.filter(p => p.isOffer === true);
    }

    // Filter by specific size (e.g. size=6XL)
    if (size) {
      const targetSize = String(size).trim().toUpperCase();
      products = products.filter(p => {
        return Array.isArray(p.sizes) && p.sizes.includes(targetSize) && (p.sizeStock ? p.sizeStock[targetSize] !== false : true);
      });
    }

    // Filter by chest measurement (e.g. chestSize=54)
    if (chestSize) {
      const cleanChest = String(chestSize).replace(/"/g, '').trim();
      const mappedSize = chestToSizeMap[cleanChest] || cleanChest.toUpperCase();
      products = products.filter(p => {
        return Array.isArray(p.sizes) && p.sizes.includes(mappedSize) && (p.sizeStock ? p.sizeStock[mappedSize] !== false : true);
      });
    }

    // Search keyword
    if (search) {
      const q = String(search).toLowerCase().trim();
      products = products.filter(p =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.titleBn || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.subCategory || '').toLowerCase().includes(q)
      );
    }

    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve products' });
  }
});

// GET /api/products/:id
router.get('/:id', (req, res) => {
  try {
    const products = readProducts();
    const product = products.find(
      p => p.id === req.params.id || (p.sku && p.sku.toLowerCase() === req.params.id.toLowerCase())
    );
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve product' });
  }
});

module.exports = router;
