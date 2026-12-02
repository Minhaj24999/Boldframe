import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  X,
  Ruler,
  Save
} from 'lucide-react';
import {
  createSizeChart,
  updateSizeChart,
  deleteSizeChart
} from '../../services/api';
import { LETTER_SIZES, NUMERIC_SIZES } from '../../utils/sizeRanges.js';

function slugifyGarmentType(text) {
  return String(text || '')
    .trim()
    .replace(/['’`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

let nextColUid = 1;
function createColUid() {
  const id = `col_uid_${nextColUid}`;
  nextColUid += 1;
  return id;
}

function initFormColumns(rawColumns = []) {
  const usedRowKeys = new Set();
  return rawColumns.map((c, idx) => {
    const key = String(c.key || '');
    let rowKey = key.trim();
    if (!rowKey || usedRowKeys.has(rowKey)) {
      rowKey = `__col_${idx}_${createColUid()}`;
    }
    usedRowKeys.add(rowKey);
    return {
      uid: createColUid(),
      key,
      rowKey,
      labelEn: c.labelEn || '',
      labelBn: c.labelBn || ''
    };
  });
}

function reconcileColumnsAndRows(columns, rows) {
  const nextCols = columns.map((c) => ({ ...c }));
  let nextRows = rows.map((r) => ({ ...r }));
  let changed = true;

  while (changed) {
    changed = false;
    for (let i = 0; i < nextCols.length; i += 1) {
      const col = nextCols[i];
      const candidate = String(col.key || '').trim();
      if (!candidate || candidate === col.rowKey) continue;

      const collidesWithKey = nextCols.some(
        (other, j) => j !== i && String(other.key || '').trim() === candidate
      );
      const collidesWithRowKey = nextCols.some(
        (other, j) => j !== i && other.rowKey === candidate
      );
      if (collidesWithKey || collidesWithRowKey) continue;

      const oldRowKey = col.rowKey;
      nextRows = nextRows.map((row) => {
        const updatedRow = { ...row };
        const prevVal = oldRowKey in updatedRow ? updatedRow[oldRowKey] : '';
        if (oldRowKey in updatedRow) {
          delete updatedRow[oldRowKey];
        }
        updatedRow[candidate] = prevVal;
        return updatedRow;
      });
      nextCols[i] = { ...col, rowKey: candidate };
      changed = true;
    }
  }

  return { columns: nextCols, rows: nextRows };
}

function createDraftChart(nextOrder = 0) {
  return {
    id: null,
    garmentType: '',
    nameEn: '',
    nameBn: '',
    unit: 'inches',
    order: nextOrder,
    noteEn: 'All measurements in inches (±0.5" tolerance)',
    noteBn: 'সকল মাপ ইঞ্চিতে প্রদত্ত (±০.৫" পর্যন্ত স্বাভাবিক পার্থক্য হতে পারে)',
    columns: initFormColumns([
      { key: 'size', labelEn: 'Size', labelBn: 'সাইজ' },
      { key: 'chest', labelEn: 'Chest', labelBn: 'বুক (Chest)' },
      { key: 'length', labelEn: 'Length', labelBn: 'লম্বা (Length)' }
    ]),
    rows: [
      { size: '3XL', chest: '50', length: '31' },
      { size: '4XL', chest: '52', length: '31.5' }
    ]
  };
}

function cloneChartToForm(chart) {
  const columns = Array.isArray(chart.columns) ? initFormColumns(chart.columns) : [];
  const rows = Array.isArray(chart.rows)
    ? chart.rows.map((r) => {
        const copy = { ...r };
        for (const col of columns) {
          if (col.rowKey !== col.key && col.key && col.key in r && !(col.rowKey in copy)) {
            copy[col.rowKey] = r[col.key];
          }
        }
        return copy;
      })
    : [];

  return {
    id: chart.id,
    garmentType: chart.garmentType || '',
    nameEn: chart.nameEn || '',
    nameBn: chart.nameBn || '',
    unit: chart.unit || 'inches',
    order: chart.order ?? 0,
    noteEn: chart.noteEn || '',
    noteBn: chart.noteBn || '',
    columns,
    rows
  };
}

export default function SizeChartManager({
  charts = [],
  taxonomy = { subCategories: [] },
  onChartsChanged
}) {
  const sortedCharts = useMemo(
    () => [...charts].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [charts]
  );

  const [mode, setMode] = useState(() => (sortedCharts.length > 0 ? 'edit' : 'create')); // 'edit' | 'create'
  const [selectedId, setSelectedId] = useState(() => sortedCharts[0]?.id || null);
  const [form, setForm] = useState(() =>
    sortedCharts[0] ? cloneChartToForm(sortedCharts[0]) : createDraftChart(0)
  );
  const [garmentTypeManual, setGarmentTypeManual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [formError, setFormError] = useState('');
  const justCreatedIdRef = useRef(null);

  // Keep selected chart synchronized when charts list updates externally
  useEffect(() => {
    if (mode === 'edit') {
      const match = sortedCharts.find((c) => c.id === selectedId);
      if (match) {
        if (justCreatedIdRef.current === match.id) {
          justCreatedIdRef.current = null;
        }
        setForm(cloneChartToForm(match));
        return;
      }
      if (justCreatedIdRef.current && selectedId === justCreatedIdRef.current) {
        return;
      }
      const fallback = sortedCharts[0];
      if (fallback) {
        setSelectedId(fallback.id);
        setForm(cloneChartToForm(fallback));
      } else {
        setMode('create');
        setSelectedId(null);
        setForm(createDraftChart(0));
      }
    }
  }, [sortedCharts, mode, selectedId]);

  const handleSelectChart = (chart) => {
    setMode('edit');
    setSelectedId(chart.id);
    setForm(cloneChartToForm(chart));
    setGarmentTypeManual(true);
    setConfirmDelete(false);
    setFormError('');
  };

  const handleStartCreate = () => {
    setMode('create');
    setSelectedId(null);
    setForm(createDraftChart(sortedCharts.length));
    setGarmentTypeManual(false);
    setConfirmDelete(false);
    setFormError('');
  };

  const handleNameEnChange = (nextName) => {
    setForm((prev) => ({
      ...prev,
      nameEn: nextName,
      ...(mode === 'create' && !garmentTypeManual
        ? { garmentType: slugifyGarmentType(nextName) }
        : {})
    }));
  };

  const columnKeyErrors = useMemo(() => {
    const counts = new Map();
    for (const col of form.columns) {
      const k = String(col.key || '').trim();
      if (k) {
        counts.set(k, (counts.get(k) || 0) + 1);
      }
    }
    return form.columns.map((col) => {
      const k = String(col.key || '').trim();
      if (!k) return 'Column key is required.';
      if ((counts.get(k) || 0) > 1) return `Duplicate key "${k}" — must be unique.`;
      return '';
    });
  }, [form.columns]);

  const hasColumnKeyIssues = columnKeyErrors.some(Boolean);

  // Column Editor Actions
  const handleAddColumn = () => {
    let idx = form.columns.length + 1;
    let candidateKey = `col_${idx}`;
    const existingKeys = new Set(
      form.columns.flatMap((c) => [String(c.key || '').trim(), c.rowKey])
    );
    while (existingKeys.has(candidateKey)) {
      idx += 1;
      candidateKey = `col_${idx}`;
    }

    setForm((prev) => ({
      ...prev,
      columns: [
        ...prev.columns,
        {
          uid: createColUid(),
          key: candidateKey,
          rowKey: candidateKey,
          labelEn: `Column ${idx}`,
          labelBn: ''
        }
      ],
      rows: prev.rows.map((r) => ({ ...r, [candidateKey]: '' }))
    }));
  };

  const handleColumnChange = (colIdx, field, rawValue) => {
    setForm((prev) => {
      const nextCols = prev.columns.map((c) => ({ ...c }));
      const target = nextCols[colIdx];
      if (!target) return prev;

      if (field === 'key') {
        target.key = rawValue.replace(/\s+/g, '_');
        const reconciled = reconcileColumnsAndRows(nextCols, prev.rows);
        return { ...prev, columns: reconciled.columns, rows: reconciled.rows };
      }

      target[field] = rawValue;
      return { ...prev, columns: nextCols };
    });
  };

  const handleMoveColumn = (colIdx, direction) => {
    const targetIdx = colIdx + direction;
    if (targetIdx < 0 || targetIdx >= form.columns.length) return;
    setForm((prev) => {
      const nextCols = [...prev.columns];
      const [moved] = nextCols.splice(colIdx, 1);
      nextCols.splice(targetIdx, 0, moved);
      return { ...prev, columns: nextCols };
    });
  };

  const handleRemoveColumn = (colIdx) => {
    if (form.columns.length <= 1) return;
    setForm((prev) => {
      const removed = prev.columns[colIdx];
      const filteredCols = prev.columns.filter((_, idx) => idx !== colIdx);
      const filteredRows = prev.rows.map((row) => {
        const copy = { ...row };
        if (removed?.rowKey) {
          delete copy[removed.rowKey];
        }
        return copy;
      });
      const reconciled = reconcileColumnsAndRows(filteredCols, filteredRows);
      return { ...prev, columns: reconciled.columns, rows: reconciled.rows };
    });
  };

  // Row Matrix Actions
  const handleAddRow = () => {
    const blankRow = {};
    for (const col of form.columns) {
      blankRow[col.rowKey] = '';
    }
    setForm((prev) => ({
      ...prev,
      rows: [...prev.rows, blankRow]
    }));
  };

  const handleSeedRows = (sizes) => {
    const firstRowKey = form.columns[0]?.rowKey || 'size';
    const seededRows = sizes.map((sz) => {
      const row = {};
      for (const col of form.columns) {
        row[col.rowKey] = col.rowKey === firstRowKey ? sz : '';
      }
      return row;
    });
    setForm((prev) => ({ ...prev, rows: seededRows }));
  };

  const handleRowCellChange = (rowIdx, colRowKey, value) => {
    setForm((prev) => {
      const nextRows = prev.rows.map((r, idx) =>
        idx === rowIdx ? { ...r, [colRowKey]: value } : r
      );
      return { ...prev, rows: nextRows };
    });
  };

  const handleMoveRow = (rowIdx, direction) => {
    const targetIdx = rowIdx + direction;
    if (targetIdx < 0 || targetIdx >= form.rows.length) return;
    setForm((prev) => {
      const nextRows = [...prev.rows];
      const [moved] = nextRows.splice(rowIdx, 1);
      nextRows.splice(targetIdx, 0, moved);
      return { ...prev, rows: nextRows };
    });
  };

  const handleRemoveRow = (rowIdx) => {
    setForm((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, idx) => idx !== rowIdx)
    }));
  };

  const handleDeleteChart = async () => {
    if (!selectedId) return;
    setDeleting(true);
    setFeedback(null);
    setFormError('');
    try {
      const res = await deleteSizeChart(selectedId);
      setConfirmDelete(false);
      setFeedback({ type: 'success', message: `Deleted size chart "${form.nameEn}".` });
      if (onChartsChanged) {
        await onChartsChanged(res.charts);
      }
    } catch (err) {
      setFormError(err.message || 'Failed to delete size chart.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFeedback(null);

    const nameEn = form.nameEn.trim();
    if (!nameEn) {
      setFormError('Chart Name (English) is required.');
      return;
    }

    const garmentSlug = slugifyGarmentType(form.garmentType || nameEn);
    if (!garmentSlug) {
      setFormError('Garment Type slug must contain letters or numbers.');
      return;
    }

    if (!form.columns.length) {
      setFormError('At least one column is required.');
      return;
    }

    const seenKeys = new Set();
    const cleanedColumns = [];
    const columnRowKeys = [];
    for (let i = 0; i < form.columns.length; i += 1) {
      const col = form.columns[i];
      const key = String(col.key || '').trim();
      const labelEn = String(col.labelEn || '').trim();
      if (!key || !labelEn) {
        setFormError(`Column #${i + 1} must have both a non-empty key and English label.`);
        return;
      }
      if (seenKeys.has(key)) {
        setFormError(`Duplicate column key "${key}". Each column key must be unique.`);
        return;
      }
      seenKeys.add(key);
      cleanedColumns.push({
        key,
        labelEn,
        labelBn: String(col.labelBn || '').trim() || labelEn
      });
      columnRowKeys.push({ key, rowKey: col.rowKey || key });
    }

    const cleanedRows = form.rows.map((row) => {
      const out = {};
      for (const { key, rowKey } of columnRowKeys) {
        const val = row[rowKey];
        out[key] = val !== undefined && val !== null ? String(val) : '';
      }
      return out;
    });

    const payload = {
      garmentType: garmentSlug,
      nameEn,
      nameBn: form.nameBn.trim() || nameEn,
      unit: form.unit.trim() || 'inches',
      order: Number(form.order) || 0,
      noteEn: form.noteEn.trim(),
      noteBn: form.noteBn.trim(),
      columns: cleanedColumns,
      rows: cleanedRows
    };

    setSaving(true);
    try {
      let res;
      if (mode === 'create') {
        res = await createSizeChart(payload);
        if (res.chart?.id) {
          justCreatedIdRef.current = res.chart.id;
        }
        if (onChartsChanged) {
          await onChartsChanged(res.charts);
        }
        setMode('edit');
        if (res.chart?.id) {
          setSelectedId(res.chart.id);
        }
        setFeedback({ type: 'success', message: `Created size chart "${nameEn}".` });
      } else {
        res = await updateSizeChart(selectedId, payload);
        if (onChartsChanged) {
          await onChartsChanged(res.charts);
        }
        setFeedback({ type: 'success', message: `Saved changes to "${nameEn}".` });
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save size chart.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header + Chart Selector Pills */}
      <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-subtle space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-brand-navy">
              Custom Garment Size Charts Manager
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Define custom columns and measurement rows per garment type for the Storefront Size Guide.
            </p>
          </div>

          <button
            type="button"
            onClick={handleStartCreate}
            data-testid="new-size-chart-btn"
            className="px-4 py-2 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Size Chart</span>
          </button>
        </div>

        {/* Selector Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-brand-border">
          {sortedCharts.map((chart) => {
            const isSelected = mode === 'edit' && selectedId === chart.id;
            return (
              <button
                key={chart.id}
                type="button"
                onClick={() => handleSelectChart(chart)}
                data-testid={`size-chart-pill-${chart.garmentType}`}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-brand-navy text-white border-brand-navy shadow-subtle'
                    : 'bg-brand-offwhite text-brand-charcoal border-brand-border hover:bg-gray-100'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>{chart.nameEn}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-white text-gray-500'
                  }`}
                >
                  {chart.rows?.length || 0} rows
                </span>
              </button>
            );
          })}
          {mode === 'create' && (
            <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-terracotta/10 text-brand-terracotta border border-brand-terracotta/30">
              + New Chart Draft
            </span>
          )}
        </div>
      </div>

      {/* Chart Editor Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-brand-border p-5 shadow-subtle space-y-5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-3">
          <h3 className="font-display font-bold text-base text-brand-navy">
            {mode === 'create'
              ? 'Create New Garment Size Chart'
              : `Editing: ${form.nameEn || form.garmentType}`}
          </h3>

          {mode === 'edit' && selectedId && (
            <div>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  data-testid="delete-size-chart-btn"
                  className="px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Chart</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteChart}
                    data-testid="confirm-delete-size-chart-btn"
                    className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-xl border border-brand-border hover:bg-gray-100 font-semibold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="chart-name-en" className="block font-semibold mb-1">
              Chart Name (English) *
            </label>
            <input
              id="chart-name-en"
              type="text"
              required
              data-testid="size-chart-name-en"
              value={form.nameEn}
              onChange={(e) => handleNameEnChange(e.target.value)}
              placeholder="e.g. Fotua (3XL–14XL)"
              className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-semibold"
            />
          </div>

          <div>
            <label htmlFor="chart-name-bn" className="block font-semibold mb-1">
              Chart Name (Bengali)
            </label>
            <input
              id="chart-name-bn"
              type="text"
              data-testid="size-chart-name-bn"
              value={form.nameBn}
              onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
              placeholder="যেমন: ফতুয়া (৩XL–১৪XL)"
              className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
            />
          </div>

          <div>
            <label htmlFor="chart-garment-type" className="block font-semibold mb-1">
              Garment Type Key *
            </label>
            <input
              id="chart-garment-type"
              type="text"
              required
              list="garment-type-suggestions"
              data-testid="size-chart-garment-type"
              value={form.garmentType}
              onChange={(e) => {
                setGarmentTypeManual(true);
                setForm({ ...form, garmentType: e.target.value });
              }}
              placeholder="e.g. fotua"
              className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-mono"
            />
            <datalist id="garment-type-suggestions">
              {(taxonomy?.subCategories || []).map((sub) => (
                <option key={sub.value} value={sub.value}>
                  {sub.labelEn}
                </option>
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="chart-unit" className="block font-semibold mb-1">
                Unit
              </label>
              <select
                id="chart-unit"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-2.5 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
              >
                <option value="inches">inches</option>
                <option value="cm">cm</option>
              </select>
            </div>
            <div>
              <label htmlFor="chart-order" className="block font-semibold mb-1">
                Order
              </label>
              <input
                id="chart-order"
                type="number"
                min="0"
                value={form.order}
                onChange={(e) => setForm({ ...form, order: e.target.value })}
                className="w-full px-2.5 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-mono"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="chart-note-en" className="block font-semibold mb-1">
              Measurement Note (English)
            </label>
            <input
              id="chart-note-en"
              type="text"
              value={form.noteEn}
              onChange={(e) => setForm({ ...form, noteEn: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
            />
          </div>
          <div>
            <label htmlFor="chart-note-bn" className="block font-semibold mb-1">
              Measurement Note (Bengali)
            </label>
            <input
              id="chart-note-bn"
              type="text"
              value={form.noteBn}
              onChange={(e) => setForm({ ...form, noteBn: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
            />
          </div>
        </div>

        {/* Dynamic Column Editor */}
        <div className="p-4 rounded-xl bg-brand-offwhite border border-brand-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-brand-navy">Measurement Columns ({form.columns.length})</h4>
              <p className="text-[11px] text-gray-500">
                Add, rename, or reorder columns. Renaming a key automatically preserves row values.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddColumn}
              data-testid="add-chart-column-btn"
              className="px-3 py-1.5 rounded-lg bg-brand-navy hover:bg-brand-navy-light text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Column</span>
            </button>
          </div>

          <div className="space-y-2">
            {form.columns.map((col, idx) => (
              <div
                key={col.uid}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start bg-white p-2.5 rounded-xl border border-brand-border"
              >
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">
                    Key *
                  </label>
                  <input
                    type="text"
                    value={col.key}
                    onChange={(e) => handleColumnChange(idx, 'key', e.target.value)}
                    data-testid={`chart-col-key-${idx}`}
                    aria-invalid={Boolean(columnKeyErrors[idx])}
                    placeholder="e.g. chest"
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-[11px] ${
                      columnKeyErrors[idx]
                        ? 'bg-red-50 border-red-400 text-red-700'
                        : 'bg-brand-offwhite border-brand-border'
                    }`}
                  />
                  {columnKeyErrors[idx] && (
                    <p
                      role="alert"
                      data-testid={`chart-col-key-error-${idx}`}
                      className="text-[10px] text-red-600 font-semibold mt-0.5"
                    >
                      {columnKeyErrors[idx]}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">
                    Label (EN) *
                  </label>
                  <input
                    type="text"
                    value={col.labelEn}
                    onChange={(e) => handleColumnChange(idx, 'labelEn', e.target.value)}
                    data-testid={`chart-col-labelEn-${idx}`}
                    placeholder="e.g. Chest"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-brand-offwhite border border-brand-border text-[11px]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold text-gray-500 mb-0.5">
                    Label (BN)
                  </label>
                  <input
                    type="text"
                    value={col.labelBn}
                    onChange={(e) => handleColumnChange(idx, 'labelBn', e.target.value)}
                    placeholder="বুক"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-brand-offwhite border border-brand-border text-[11px]"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-1 pt-3 sm:pt-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveColumn(idx, -1)}
                    className="p-1.5 rounded-lg border border-brand-border hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                    title="Move Left"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === form.columns.length - 1}
                    onClick={() => handleMoveColumn(idx, 1)}
                    className="p-1.5 rounded-lg border border-brand-border hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                    title="Move Right"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={form.columns.length <= 1}
                    onClick={() => handleRemoveColumn(idx)}
                    data-testid={`remove-chart-col-${idx}`}
                    className="p-1.5 rounded-lg border border-brand-border hover:bg-red-50 text-gray-500 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                    title="Remove Column"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Row Matrix Editor */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-brand-navy">Measurement Rows ({form.rows.length})</h4>
              <p className="text-[11px] text-gray-500">
                Enter values for each size row matching the columns above.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {form.rows.length === 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSeedRows(LETTER_SIZES)}
                    className="px-2.5 py-1.5 rounded-lg border border-brand-border bg-brand-offwhite hover:bg-gray-100 font-semibold text-[11px] cursor-pointer"
                  >
                    Seed 3XL–14XL
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSeedRows(NUMERIC_SIZES)}
                    className="px-2.5 py-1.5 rounded-lg border border-brand-border bg-brand-offwhite hover:bg-gray-100 font-semibold text-[11px] cursor-pointer"
                  >
                    Seed 44–66
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleAddRow}
                data-testid="add-chart-row-btn"
                className="px-3 py-1.5 rounded-lg bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-brand-border">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-brand-navy text-white text-[11px]">
                  <th className="py-2.5 px-2.5 font-semibold w-10">#</th>
                  {form.columns.map((col) => (
                    <th key={col.uid} className="py-2.5 px-2.5 font-semibold whitespace-nowrap">
                      {col.labelEn || col.key}
                    </th>
                  ))}
                  <th className="py-2.5 px-2.5 font-semibold text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border text-xs">
                {form.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={form.columns.length + 2}
                      className="py-6 text-center text-gray-500"
                    >
                      No measurement rows yet. Click &ldquo;Add Row&rdquo; or seed a size scale.
                    </td>
                  </tr>
                ) : (
                  form.rows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="hover:bg-brand-offwhite/60">
                      <td className="py-2 px-2.5 font-mono text-[11px] text-gray-400">
                        {rowIdx + 1}
                      </td>
                      {form.columns.map((col) => (
                        <td key={col.uid} className="py-1.5 px-2 min-w-[90px]">
                          <input
                            type="text"
                            value={row[col.rowKey] ?? ''}
                            onChange={(e) =>
                              handleRowCellChange(rowIdx, col.rowKey, e.target.value)
                            }
                            data-testid={`chart-cell-${rowIdx}-${col.key || col.rowKey}`}
                            className="w-full px-2 py-1 rounded-lg bg-brand-offwhite border border-brand-border font-mono text-[11px]"
                          />
                        </td>
                      ))}
                      <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={rowIdx === 0}
                            onClick={() => handleMoveRow(rowIdx, -1)}
                            className="p-1 rounded border border-brand-border hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                            title="Move Row Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={rowIdx === form.rows.length - 1}
                            onClick={() => handleMoveRow(rowIdx, 1)}
                            className="p-1 rounded border border-brand-border hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
                            title="Move Row Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(rowIdx)}
                            data-testid={`remove-chart-row-${rowIdx}`}
                            className="p-1 rounded border border-brand-border hover:bg-red-50 text-gray-500 hover:text-red-600 cursor-pointer"
                            title="Delete Row"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-3 border-t border-brand-border flex items-center justify-end gap-2">
          <button
            type="submit"
            disabled={saving || hasColumnKeyIssues}
            data-testid="save-size-chart-btn"
            className="px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-navy-light text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? 'Saving...'
                : mode === 'create'
                  ? 'Create Size Chart'
                  : 'Save Size Chart'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
