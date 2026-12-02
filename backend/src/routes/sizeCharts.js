const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { requireAdmin } = require('../middleware/adminAuth');
const { slugify } = require('./taxonomy');

const sizeChartsFilePath = path.join(__dirname, '../data/sizeCharts.json');
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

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

function readCharts() {
  if (!fs.existsSync(sizeChartsFilePath)) {
    fs.writeFileSync(sizeChartsFilePath, JSON.stringify([], null, 2));
    return [];
  }
  const parsed = JSON.parse(fs.readFileSync(sizeChartsFilePath, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

function sortCharts(charts) {
  return [...charts].sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
}

function normalizeChartOrder(charts) {
  return sortCharts(charts).map((chart, index) => ({
    ...chart,
    order: index
  }));
}

function writeCharts(charts) {
  fs.writeFileSync(sizeChartsFilePath, JSON.stringify(charts, null, 2));
}

function validateAndNormalizeColumns(columns) {
  if (!Array.isArray(columns) || columns.length === 0) {
    return { error: 'columns must be a non-empty array' };
  }
  const seenKeys = new Set();
  const normalized = [];
  for (const col of columns) {
    if (!col || typeof col !== 'object') {
      return { error: 'Each column must be an object with key and labelEn' };
    }
    const key = col.key !== undefined && col.key !== null ? String(col.key).trim() : '';
    const labelEn = col.labelEn !== undefined && col.labelEn !== null ? String(col.labelEn).trim() : '';
    if (!key || !labelEn) {
      return { error: 'Each column must have a non-empty key and labelEn' };
    }
    if (FORBIDDEN_KEYS.has(key)) {
      return { error: `Invalid column key "${key}"` };
    }
    if (seenKeys.has(key)) {
      return { error: `Duplicate column key "${key}"` };
    }
    seenKeys.add(key);
    const labelBn = col.labelBn !== undefined && col.labelBn !== null && String(col.labelBn).trim() !== ''
      ? String(col.labelBn).trim()
      : labelEn;
    normalized.push({ key, labelEn, labelBn });
  }
  return { columns: normalized };
}

function validateAndNormalizeRows(rows, columns) {
  if (!Array.isArray(rows)) {
    return { error: 'rows must be an array' };
  }
  const colKeys = columns.map(c => c.key).filter(k => !FORBIDDEN_KEYS.has(k));
  const normalized = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      return { error: 'Each row must be an object mapping column keys to measurement values' };
    }
    const cleanRow = {};
    for (const key of colKeys) {
      cleanRow[key] = row[key] !== undefined && row[key] !== null ? String(row[key]) : '';
    }
    for (const [k, v] of Object.entries(row)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      if (!Object.prototype.hasOwnProperty.call(cleanRow, k)) {
        cleanRow[k] = v !== undefined && v !== null ? String(v) : '';
      }
    }
    normalized.push(cleanRow);
  }
  return { rows: normalized };
}

function findChartIndex(charts, idOrType) {
  const raw = String(idOrType || '').trim();
  const lower = raw.toLowerCase();
  return charts.findIndex(
    c => c.id === raw || (c.garmentType && c.garmentType.toLowerCase() === lower)
  );
}

const publicRouter = express.Router();
const adminRouter = express.Router();

// GET /api/size-charts
publicRouter.get('/', (req, res) => {
  try {
    const charts = sortCharts(readCharts());
    res.json(charts);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve size charts' });
  }
});

// GET /api/size-charts/:id
publicRouter.get('/:id', (req, res) => {
  try {
    const charts = readCharts();
    const index = findChartIndex(charts, req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Size chart not found' });
    }
    res.json(charts[index]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve size chart' });
  }
});

// POST /api/admin/size-charts
adminRouter.post('/', requireAdmin, (req, res) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }
    const body = req.body;
    const nameEn = body.nameEn !== undefined && body.nameEn !== null ? String(body.nameEn).trim() : '';
    if (!nameEn) {
      return res.status(400).json({ error: 'nameEn is required' });
    }

    const garmentType = slugify(body.garmentType || nameEn);
    if (!garmentType) {
      return res.status(400).json({ error: 'A valid alphanumeric garmentType or nameEn is required' });
    }

    const charts = sortCharts(readCharts());
    if (charts.some(c => c.garmentType && c.garmentType.toLowerCase() === garmentType)) {
      return res.status(409).json({ error: `Size chart for garmentType "${garmentType}" already exists` });
    }

    const colResult = validateAndNormalizeColumns(body.columns);
    if (colResult.error) {
      return res.status(400).json({ error: colResult.error });
    }

    const rowResult = validateAndNormalizeRows(body.rows, colResult.columns);
    if (rowResult.error) {
      return res.status(400).json({ error: rowResult.error });
    }

    let id = body.id !== undefined && body.id !== null && String(body.id).trim() !== ''
      ? String(body.id).trim()
      : `chart-${garmentType}`;
    while (charts.some(c => c.id === id)) {
      id = `chart-${garmentType}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const parsedOrder = Object.prototype.hasOwnProperty.call(body, 'order') ? parseFiniteOrder(body.order) : null;

    const newChart = {
      id,
      garmentType,
      nameEn,
      nameBn: body.nameBn !== undefined && body.nameBn !== null && String(body.nameBn).trim() !== ''
        ? String(body.nameBn).trim()
        : nameEn,
      unit: body.unit !== undefined && body.unit !== null && String(body.unit).trim() !== ''
        ? String(body.unit).trim()
        : 'inches',
      noteEn: body.noteEn !== undefined && body.noteEn !== null ? String(body.noteEn) : 'All measurements in inches (±0.5" tolerance)',
      noteBn: body.noteBn !== undefined && body.noteBn !== null ? String(body.noteBn) : 'সকল মাপ ইঞ্চিতে প্রদত্ত (±০.৫" পর্যন্ত স্বাভাবিক পার্থক্য হতে পারে)',
      order: parsedOrder !== null ? parsedOrder : charts.length,
      columns: colResult.columns,
      rows: rowResult.rows
    };

    const sorted = sortCharts([...charts, newChart]);
    writeCharts(sorted);

    res.status(201).json({
      success: true,
      chart: newChart,
      charts: sorted
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create size chart' });
  }
});

// PUT /api/admin/size-charts/:id
adminRouter.put('/:id', requireAdmin, (req, res) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }
    const charts = readCharts();
    const index = findChartIndex(charts, req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Size chart not found' });
    }

    const existing = charts[index];
    const body = req.body;

    let nextNameEn = existing.nameEn;
    if (Object.prototype.hasOwnProperty.call(body, 'nameEn')) {
      nextNameEn = body.nameEn !== undefined && body.nameEn !== null ? String(body.nameEn).trim() : '';
      if (!nextNameEn) {
        return res.status(400).json({ error: 'nameEn cannot be empty' });
      }
    }

    let nextGarmentType = existing.garmentType;
    if (Object.prototype.hasOwnProperty.call(body, 'garmentType')) {
      nextGarmentType = slugify(body.garmentType);
      if (!nextGarmentType) {
        return res.status(400).json({ error: 'garmentType cannot be empty' });
      }
      const conflict = charts.some(
        (c, i) => i !== index && c.garmentType && c.garmentType.toLowerCase() === nextGarmentType
      );
      if (conflict) {
        return res.status(409).json({ error: `Size chart for garmentType "${nextGarmentType}" already exists` });
      }
    }

    let nextColumns = existing.columns;
    if (Object.prototype.hasOwnProperty.call(body, 'columns')) {
      const colResult = validateAndNormalizeColumns(body.columns);
      if (colResult.error) {
        return res.status(400).json({ error: colResult.error });
      }
      nextColumns = colResult.columns;
    }

    let nextRows = existing.rows;
    if (Object.prototype.hasOwnProperty.call(body, 'rows')) {
      const rowResult = validateAndNormalizeRows(body.rows, nextColumns);
      if (rowResult.error) {
        return res.status(400).json({ error: rowResult.error });
      }
      nextRows = rowResult.rows;
    }

    const updated = {
      ...existing,
      garmentType: nextGarmentType,
      nameEn: nextNameEn,
      nameBn: Object.prototype.hasOwnProperty.call(body, 'nameBn') && body.nameBn !== undefined && body.nameBn !== null
        ? String(body.nameBn).trim()
        : existing.nameBn,
      unit: Object.prototype.hasOwnProperty.call(body, 'unit') && body.unit !== undefined && body.unit !== null
        ? String(body.unit).trim()
        : existing.unit,
      noteEn: Object.prototype.hasOwnProperty.call(body, 'noteEn') && body.noteEn !== undefined && body.noteEn !== null
        ? String(body.noteEn)
        : existing.noteEn,
      noteBn: Object.prototype.hasOwnProperty.call(body, 'noteBn') && body.noteBn !== undefined && body.noteBn !== null
        ? String(body.noteBn)
        : existing.noteBn,
      order: (() => {
        if (!Object.prototype.hasOwnProperty.call(body, 'order')) return existing.order;
        const parsedOrder = parseFiniteOrder(body.order);
        return parsedOrder !== null ? parsedOrder : existing.order;
      })(),
      columns: nextColumns,
      rows: nextRows
    };

    charts[index] = updated;
    const sorted = sortCharts(charts);
    writeCharts(sorted);

    res.json({
      success: true,
      chart: updated,
      charts: sorted
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update size chart' });
  }
});

// DELETE /api/admin/size-charts/:id
adminRouter.delete('/:id', requireAdmin, (req, res) => {
  try {
    const charts = readCharts();
    const index = findChartIndex(charts, req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Size chart not found' });
    }

    charts.splice(index, 1);
    const normalized = normalizeChartOrder(charts);
    writeCharts(normalized);

    res.json({
      success: true,
      charts: normalized
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete size chart' });
  }
});

module.exports = {
  publicRouter,
  adminRouter
};
