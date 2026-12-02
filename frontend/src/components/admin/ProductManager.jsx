import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  Pencil,
  Ruler
} from 'lucide-react';
import {
  toggleSizeStock,
  createProduct,
  updateProduct,
  deleteProduct,
  getTaxonomy,
  addTaxonomyItem,
  fallbackTaxonomy
} from '../../services/api';
import {
  getScaleSizes,
  validateSizeRange,
  inferSizeType,
  getProductSizeRangeLabel
} from '../../utils/sizeRanges.js';

function normalizeCatAlias(val) {
  const lower = String(val || '').trim().toLowerCase();
  if (lower === 'men' || lower === "men's" || lower === 'mens') return 'mens';
  if (lower === 'women' || lower === "women's" || lower === 'womens') return 'womens';
  return lower;
}

function getTaxonomyLabel(list = [], value) {
  if (!value) return '';
  const norm = String(value).trim().toLowerCase();
  const match = list.find(
    (item) => String(item.value || '').trim().toLowerCase() === norm
  );
  return match?.labelEn || value;
}

function createInitialForm(taxonomy) {
  const defaultCat = taxonomy?.categories?.[0]?.value || 'mens';
  const defaultSub = taxonomy?.subCategories?.[0]?.value || 'katua';
  const defaultSeason = taxonomy?.seasons?.[0]?.value || 'summer';
  const initialSizeType = inferSizeType([], defaultSub);
  const scale = getScaleSizes(initialSizeType);

  return {
    sku: 'BF-KT-' + Math.floor(100 + Math.random() * 900),
    titleEn: '',
    titleBn: '',
    descriptionEn:
      'Tailored specifically for big and heavy body structures. Breathable fabric and loose armhole cut.',
    descriptionBn:
      'বড় বডির জন্য নিখুঁত ফিটিং ও আরামদায়ক কাটিং। ধোয়ার পরে সাইজ ছোট হবে না।',
    category: defaultCat,
    subCategory: defaultSub,
    season: defaultSeason,
    price: 1450,
    originalPrice: 1650,
    image: '/images/products/bf-katua-01.jpg',
    material: '100% Combed Cotton',
    gsm: 220,
    sizeType: initialSizeType,
    startSize: scale[0],
    endSize: scale[scale.length - 1],
    isFeatured: false,
    isNew: true,
    isOffer: false
  };
}

export default function ProductManager({
  products = [],
  taxonomy: taxonomyProp,
  onProductsChanged,
  onTaxonomyChanged
}) {
  const [localTaxonomy, setLocalTaxonomy] = useState(
    taxonomyProp?.categories?.length ? taxonomyProp : fallbackTaxonomy
  );
  const [toggling, setToggling] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: string }

  // Modal & Form State ('null' = closed, 'new' = add, product object = edit)
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(() => createInitialForm(localTaxonomy));
  const [sizeTypeManual, setSizeTypeManual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Inline "Others / Add New" taxonomy creation state
  const [addingTaxonomy, setAddingTaxonomy] = useState(null); // 'categories' | 'subCategories' | 'seasons' | null
  const [taxLabelEn, setTaxLabelEn] = useState('');
  const [taxLabelBn, setTaxLabelBn] = useState('');
  const [taxSubCatParent, setTaxSubCatParent] = useState('mens');
  const [taxSaving, setTaxSaving] = useState(false);
  const [taxError, setTaxError] = useState('');

  useEffect(() => {
    if (taxonomyProp && Array.isArray(taxonomyProp.categories) && taxonomyProp.categories.length > 0) {
      setLocalTaxonomy(taxonomyProp);
    }
  }, [taxonomyProp]);

  useEffect(() => {
    if (!taxonomyProp) {
      let active = true;
      getTaxonomy().then((data) => {
        if (active && data?.categories?.length) {
          setLocalTaxonomy(data);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [taxonomyProp]);

  const activeTaxonomy = localTaxonomy || fallbackTaxonomy;
  const scaleSizes = getScaleSizes(form.sizeType);
  const rangeCheck = validateSizeRange(form.sizeType, form.startSize, form.endSize);

  const resetInlineTaxonomy = () => {
    setAddingTaxonomy(null);
    setTaxLabelEn('');
    setTaxLabelBn('');
    setTaxError('');
  };

  const openAddModal = () => {
    setForm(createInitialForm(activeTaxonomy));
    setSizeTypeManual(false);
    setFormError('');
    resetInlineTaxonomy();
    setEditingProduct('new');
  };

  const openEditModal = (product) => {
    const resolvedCategory = normalizeCatAlias(product.category || 'mens');
    const resolvedSub = product.subCategory || activeTaxonomy.subCategories?.[0]?.value || 'katua';
    const resolvedSeason = product.season || activeTaxonomy.seasons?.[0]?.value || 'summer';
    const resolvedSizeType = inferSizeType(product, resolvedSub);
    const scale = getScaleSizes(resolvedSizeType);
    const firstSize = product.sizes?.[0]?.size || product.sizes?.[0];
    const lastSize = product.sizes?.[product.sizes.length - 1]?.size || product.sizes?.[product.sizes.length - 1];
    const resolvedStart = product.startSize || firstSize || scale[0];
    const resolvedEnd = product.endSize || lastSize || scale[scale.length - 1];
    const gsmRaw = product.fabric?.gsm ?? product.fabricSpecs?.gsm ?? 220;
    const gsmNum = typeof gsmRaw === 'number' ? gsmRaw : parseInt(String(gsmRaw), 10) || 220;

    setForm({
      sku: product.sku || '',
      titleEn: product.titleEn || product.title || '',
      titleBn: product.titleBn || '',
      descriptionEn: product.descriptionEn || product.description || '',
      descriptionBn: product.descriptionBn || '',
      category: resolvedCategory,
      subCategory: resolvedSub,
      season: resolvedSeason,
      price: product.price ?? 0,
      originalPrice: product.originalPrice ?? product.price ?? 0,
      image: product.image || '/images/products/bf-katua-01.jpg',
      material: product.fabric?.material || product.fabricSpecs?.material || '100% Combed Cotton',
      gsm: gsmNum,
      sizeType: resolvedSizeType,
      startSize: scale.includes(resolvedStart) ? resolvedStart : scale[0],
      endSize: scale.includes(resolvedEnd) ? resolvedEnd : scale[scale.length - 1],
      isFeatured: Boolean(product.isFeatured),
      isNew: Boolean(product.isNew),
      isOffer: Boolean(product.isOffer)
    });
    setSizeTypeManual(true);
    setFormError('');
    resetInlineTaxonomy();
    setEditingProduct(product);
  };

  const closeModal = () => {
    setEditingProduct(null);
    setFormError('');
    resetInlineTaxonomy();
  };

  const handleSubCategoryChange = (nextSub) => {
    if (nextSub === '__add_new__') {
      setTaxSubCatParent(form.category || 'mens');
      setTaxLabelEn('');
      setTaxLabelBn('');
      setTaxError('');
      setAddingTaxonomy('subCategories');
      return;
    }

    if (!sizeTypeManual) {
      const nextScaleType = inferSizeType([], nextSub);
      if (nextScaleType !== form.sizeType) {
        const nextScale = getScaleSizes(nextScaleType);
        setForm((prev) => ({
          ...prev,
          subCategory: nextSub,
          sizeType: nextScaleType,
          startSize: nextScale[0],
          endSize: nextScale[nextScale.length - 1]
        }));
        return;
      }
    }

    setForm((prev) => ({ ...prev, subCategory: nextSub }));
  };

  const handleSizeTypeChange = (nextType) => {
    setSizeTypeManual(true);
    const nextScale = getScaleSizes(nextType);
    setForm((prev) => ({
      ...prev,
      sizeType: nextType,
      startSize: nextScale[0],
      endSize: nextScale[nextScale.length - 1]
    }));
  };

  const handleSaveTaxonomyOption = async () => {
    const trimmedEn = taxLabelEn.trim();
    if (!trimmedEn || !/[a-z0-9]/i.test(trimmedEn)) {
      setTaxError('English label is required and must contain letters or numbers.');
      return;
    }

    setTaxSaving(true);
    setTaxError('');
    try {
      const payload = {
        type: addingTaxonomy,
        labelEn: trimmedEn,
        ...(taxLabelBn.trim() ? { labelBn: taxLabelBn.trim() } : {}),
        ...(addingTaxonomy === 'subCategories' ? { category: taxSubCatParent || form.category } : {})
      };

      const res = await addTaxonomyItem(payload);
      if (res.taxonomy) {
        setLocalTaxonomy(res.taxonomy);
        if (onTaxonomyChanged) {
          onTaxonomyChanged(res.taxonomy);
        }
      }

      const newValue = res.item?.value;
      if (newValue) {
        if (addingTaxonomy === 'categories') {
          setForm((prev) => ({ ...prev, category: newValue }));
        } else if (addingTaxonomy === 'subCategories') {
          setForm((prev) => ({ ...prev, subCategory: newValue }));
        } else if (addingTaxonomy === 'seasons') {
          setForm((prev) => ({ ...prev, season: newValue }));
        }
      }

      resetInlineTaxonomy();
    } catch (err) {
      setTaxError(err.message || 'Failed to add taxonomy option.');
    } finally {
      setTaxSaving(false);
    }
  };

  const handleTaxonomyKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (!taxSaving) {
        handleSaveTaxonomyOption();
      }
    }
  };

  // Handle 1-Click Size Stock Toggle
  const handleToggleSize = async (productId, sizeName, currentInStock) => {
    const key = `${productId}-${sizeName}`;
    setToggling(key);
    setFeedback(null);
    try {
      await toggleSizeStock(productId, sizeName, !currentInStock);
      if (onProductsChanged) {
        await onProductsChanged();
      }
      setFeedback({
        type: 'success',
        message: `Updated ${sizeName} stock to ${!currentInStock ? 'In Stock' : 'Out of Stock'}.`
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to toggle size stock.'
      });
    } finally {
      setToggling(null);
    }
  };

  // Handle 2-step Inline Delete Product
  const handleDeleteConfirm = async (productId, sku) => {
    setDeletingId(productId);
    setFeedback(null);
    try {
      await deleteProduct(productId);
      setConfirmDeleteId(null);
      if (onProductsChanged) {
        await onProductsChanged();
      }
      setFeedback({
        type: 'success',
        message: `Deleted product ${sku}.`
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to delete product.'
      });
    } finally {
      setDeletingId(null);
    }
  };

  // Handle Add or Edit Submit
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.sku.trim() || !form.titleEn.trim()) {
      setFormError('SKU and English Title are required.');
      return;
    }

    const imageTrimmed = form.image.trim();
    if (
      !imageTrimmed ||
      (!imageTrimmed.startsWith('/') &&
        !imageTrimmed.startsWith('http://') &&
        !imageTrimmed.startsWith('https://'))
    ) {
      setFormError('Image path must start with "/", "http://", or "https://".');
      return;
    }

    const validation = validateSizeRange(form.sizeType, form.startSize, form.endSize);
    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }

    const priceNum = Number(form.price);
    const origPriceNum = form.originalPrice !== '' ? Number(form.originalPrice) : priceNum;
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setFormError('Selling Price must be a valid non-negative number.');
      return;
    }

    setSaving(true);
    try {
      const productPayload = {
        sku: form.sku.trim(),
        titleEn: form.titleEn.trim(),
        titleBn: form.titleBn.trim() || form.titleEn.trim(),
        descriptionEn: form.descriptionEn.trim(),
        descriptionBn: form.descriptionBn.trim(),
        category: form.category,
        subCategory: form.subCategory,
        season: form.season,
        price: priceNum,
        originalPrice: Number.isNaN(origPriceNum) ? priceNum : origPriceNum,
        image: imageTrimmed,
        sizeType: validation.sizeType,
        startSize: validation.startSize,
        endSize: validation.endSize,
        fabric: {
          material: form.material.trim() || '100% Combed Cotton',
          gsm: Number(form.gsm) || 220,
          shrinkage: 'Zero Shrinkage Pre-Washed'
        },
        isFeatured: Boolean(form.isFeatured),
        isNew: Boolean(form.isNew),
        isOffer: Boolean(form.isOffer)
      };

      const isEdit = editingProduct && editingProduct !== 'new';
      if (isEdit) {
        await updateProduct(editingProduct.id, productPayload);
        setFeedback({
          type: 'success',
          message: `Updated product ${productPayload.sku} (${validation.startSize}–${validation.endSize}).`
        });
      } else {
        await createProduct(productPayload);
        setFeedback({
          type: 'success',
          message: `Created product ${productPayload.sku} (${validation.startSize}–${validation.endSize}).`
        });
      }

      closeModal();
      if (onProductsChanged) {
        await onProductsChanged();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  // Ensure current value remains selectable even if not present in taxonomy list
  const ensureOptionPresent = (list = [], currentVal) => {
    if (!currentVal) return list;
    const exists = list.some(
      (item) => String(item.value).toLowerCase() === String(currentVal).toLowerCase()
    );
    return exists ? list : [...list, { value: currentVal, labelEn: currentVal, labelBn: '' }];
  };

  const categoryOptions = ensureOptionPresent(activeTaxonomy.categories, form.category);
  const subCategoryOptions = ensureOptionPresent(activeTaxonomy.subCategories, form.subCategory);
  const seasonOptions = ensureOptionPresent(activeTaxonomy.seasons, form.season);

  const renderInlineTaxonomyBox = (type, title) => {
    if (addingTaxonomy !== type) return null;
    return (
      <div
        className="mt-2 p-3 rounded-xl bg-brand-offwhite border border-brand-navy/20 space-y-2"
        data-testid={`add-taxonomy-panel-${type}`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-brand-navy">Add New {title}</span>
          <button
            type="button"
            onClick={resetInlineTaxonomy}
            className="text-gray-400 hover:text-brand-navy cursor-pointer"
            aria-label={`Cancel adding ${title}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={taxLabelEn}
            onChange={(e) => setTaxLabelEn(e.target.value)}
            onKeyDown={handleTaxonomyKeyDown}
            placeholder="English label * (e.g. Fotua)"
            data-testid={`add-taxonomy-${type}-en`}
            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-brand-border text-xs"
          />
          <input
            type="text"
            value={taxLabelBn}
            onChange={(e) => setTaxLabelBn(e.target.value)}
            onKeyDown={handleTaxonomyKeyDown}
            placeholder="Bengali label (optional)"
            data-testid={`add-taxonomy-${type}-bn`}
            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-brand-border text-xs"
          />
        </div>

        {type === 'subCategories' && (
          <div>
            <label className="block text-[10px] font-semibold text-gray-600 mb-1">
              Parent Category
            </label>
            <select
              value={taxSubCatParent}
              onChange={(e) => setTaxSubCatParent(e.target.value)}
              onKeyDown={handleTaxonomyKeyDown}
              data-testid="add-taxonomy-subCategories-category"
              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-brand-border text-xs"
            >
              {activeTaxonomy.categories.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.labelEn}
                </option>
              ))}
            </select>
          </div>
        )}

        {taxError && (
          <p role="alert" className="text-[11px] text-red-600 font-semibold">
            {taxError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={resetInlineTaxonomy}
            className="px-2.5 py-1 rounded-lg border border-brand-border bg-white text-[11px] font-semibold hover:bg-gray-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={taxSaving}
            onClick={handleSaveTaxonomyOption}
            data-testid={`save-taxonomy-${type}`}
            className="px-3 py-1 rounded-lg bg-brand-navy hover:bg-brand-navy-light text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
          >
            {taxSaving ? 'Saving...' : 'Save Option'}
          </button>
        </div>
      </div>
    );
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

      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-brand-border shadow-subtle">
        <div>
          <h2 className="font-display font-bold text-base text-brand-navy">
            Inventory & Size-Level Stock Controller
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Click any size pill to toggle stock, or edit a product to change its category and size range.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          data-testid="add-product-btn"
          className="px-4 py-2 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Product List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {products.map((p) => {
          const rangeLabel = getProductSizeRangeLabel(p);
          const categoryLabel = getTaxonomyLabel(
            activeTaxonomy.categories,
            normalizeCatAlias(p.category)
          );
          const subLabel = getTaxonomyLabel(activeTaxonomy.subCategories, p.subCategory);
          const seasonLabel = getTaxonomyLabel(activeTaxonomy.seasons, p.season);
          const isConfirmingDelete = confirmDeleteId === p.id;

          return (
            <div
              key={p.id}
              data-testid={`product-card-${p.id}`}
              className="bg-white rounded-2xl border border-brand-border p-4 shadow-subtle flex flex-col justify-between space-y-3 hover:border-brand-navy/30 transition-all"
            >
              <div>
                <div className="flex items-start gap-3">
                  <img
                    src={p.image}
                    alt={p.titleEn || ''}
                    className="w-16 h-20 object-cover object-top rounded-xl bg-brand-offwhite border border-brand-border shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-white bg-brand-navy px-2 py-0.5 rounded">
                        {p.sku}
                      </span>

                      <div className="flex items-center gap-1">
                        {!isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              data-testid={`edit-product-${p.id}`}
                              className="text-gray-500 hover:text-brand-navy p-1 rounded-lg hover:bg-brand-offwhite cursor-pointer transition-colors"
                              title="Edit Product"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === p.id}
                              onClick={() => setConfirmDeleteId(p.id)}
                              data-testid={`delete-product-${p.id}`}
                              className="text-gray-400 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 cursor-pointer transition-colors"
                              title="Delete Product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === p.id}
                              onClick={() => handleDeleteConfirm(p.id, p.sku)}
                              data-testid={`confirm-delete-product-${p.id}`}
                              className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              {deletingId === p.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded border border-brand-border text-[10px] font-semibold hover:bg-gray-100 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <h3 className="font-bold text-sm text-brand-navy line-clamp-1 mt-1">
                      {p.titleEn}
                    </h3>

                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">
                      <span className="font-extrabold text-brand-terracotta">
                        ৳ {p.price?.toLocaleString()}
                      </span>
                      {p.originalPrice > p.price && (
                        <span className="text-gray-400 line-through text-[11px]">
                          ৳ {p.originalPrice?.toLocaleString()}
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                        {categoryLabel}
                        {subLabel ? ` • ${subLabel}` : ''}
                        {seasonLabel ? ` • ${seasonLabel}` : ''}
                      </span>
                      {rangeLabel && (
                        <span className="text-[10px] font-bold text-brand-navy bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                          <Ruler className="w-2.5 h-2.5" />
                          {rangeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1-Click Range-Aware Size Stock Pills */}
                <div className="mt-3 pt-3 border-t border-brand-border">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-brand-navy uppercase tracking-wider">
                      Size Stock Status ({p.sizes?.length || 0} Sizes):
                    </span>
                    <span className="text-[10px] text-gray-500">Green = In Stock, Red = Sold Out</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {p.sizes?.map((sz) => {
                      const key = `${p.id}-${sz.size}`;
                      const isToggling = toggling === key;

                      return (
                        <button
                          key={sz.size}
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleSize(p.id, sz.size, sz.inStock)}
                          data-testid={`size-pill-${p.id}-${sz.size}`}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                            sz.inStock
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                              : 'bg-red-50 text-red-700 border-red-300 line-through opacity-70 hover:opacity-100'
                          }`}
                          title={
                            sz.inStock
                              ? 'In Stock (Click to mark Out of Stock)'
                              : 'Out of Stock (Click to mark In Stock)'
                          }
                        >
                          <span>{sz.size}</span>
                          {sz.inStock ? (
                            <Check className="w-2.5 h-2.5 text-emerald-600" />
                          ) : (
                            <X className="w-2.5 h-2.5 text-red-600" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Bottom Meta */}
              <div className="text-[10px] text-gray-500 pt-2 border-t border-brand-border/60 flex items-center justify-between">
                <span>
                  {p.fabric?.material || '100% Cotton'} ({p.fabric?.gsm || 220} GSM)
                </span>
                <span>{p.inStock ? 'Active on Storefront' : 'Hidden'}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-brand-charcoal/70 backdrop-blur-sm"
            onClick={closeModal}
          />
          <div className="relative bg-white w-full max-w-2xl rounded-2xl shadow-modal p-5 sm:p-6 z-10 border border-brand-border space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 border-brand-border">
              <h3 className="font-display font-bold text-base text-brand-navy">
                {editingProduct === 'new'
                  ? 'Add New Plus-Size Product'
                  : `Edit Product (${editingProduct.sku})`}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="text-gray-400 hover:text-brand-navy cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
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

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              {/* SKU & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-sku" className="block font-semibold mb-1">
                    Product SKU *
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-mono font-bold"
                  />
                </div>

                <div>
                  <label htmlFor="prod-category" className="block font-semibold mb-1">
                    Category *
                  </label>
                  <select
                    id="prod-category"
                    data-testid="product-form-category"
                    value={form.category}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setTaxLabelEn('');
                        setTaxLabelBn('');
                        setTaxError('');
                        setAddingTaxonomy('categories');
                      } else {
                        setForm({ ...form, category: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.labelEn}
                      </option>
                    ))}
                    <option value="__add_new__">+ Others / Add New...</option>
                  </select>
                  {renderInlineTaxonomyBox('categories', 'Category')}
                </div>
              </div>

              {/* Titles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-title-en" className="block font-semibold mb-1">
                    Title (English) *
                  </label>
                  <input
                    id="prod-title-en"
                    type="text"
                    required
                    placeholder="e.g. Royal Navy Breathable Summer Katua"
                    value={form.titleEn}
                    onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
                <div>
                  <label htmlFor="prod-title-bn" className="block font-semibold mb-1">
                    Title (Bengali)
                  </label>
                  <input
                    id="prod-title-bn"
                    type="text"
                    placeholder="যেমন: রয়্যাল নেভি সামার সুতি কতুয়া"
                    value={form.titleBn}
                    onChange={(e) => setForm({ ...form, titleBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              {/* Sub-Category & Season */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-subCategory" className="block font-semibold mb-1">
                    Sub-Category *
                  </label>
                  <select
                    id="prod-subCategory"
                    data-testid="product-form-subCategory"
                    value={form.subCategory}
                    onChange={(e) => handleSubCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  >
                    {subCategoryOptions.map((sub) => (
                      <option key={sub.value} value={sub.value}>
                        {sub.labelEn}
                      </option>
                    ))}
                    <option value="__add_new__">+ Others / Add New...</option>
                  </select>
                  {renderInlineTaxonomyBox('subCategories', 'Sub-Category')}
                </div>

                <div>
                  <label htmlFor="prod-season" className="block font-semibold mb-1">
                    Season *
                  </label>
                  <select
                    id="prod-season"
                    data-testid="product-form-season"
                    value={form.season}
                    onChange={(e) => {
                      if (e.target.value === '__add_new__') {
                        setTaxLabelEn('');
                        setTaxLabelBn('');
                        setTaxError('');
                        setAddingTaxonomy('seasons');
                      } else {
                        setForm({ ...form, season: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  >
                    {seasonOptions.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.labelEn}
                      </option>
                    ))}
                    <option value="__add_new__">+ Others / Add New...</option>
                  </select>
                  {renderInlineTaxonomyBox('seasons', 'Season')}
                </div>
              </div>

              {/* R2: Per-Product Size Range Selector */}
              <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-navy flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-brand-terracotta" />
                    Product Size Scale & Inclusive Range *
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Only selected sizes will be created
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="prod-size-type" className="block font-semibold mb-1">
                      Size Type
                    </label>
                    <select
                      id="prod-size-type"
                      data-testid="product-form-size-type"
                      value={form.sizeType}
                      onChange={(e) => handleSizeTypeChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border font-semibold"
                    >
                      <option value="letter">Letter: 3XL–14XL</option>
                      <option value="numeric">Numeric / Waist: 44–66</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prod-start-size" className="block font-semibold mb-1">
                      Start Size
                    </label>
                    <select
                      id="prod-start-size"
                      data-testid="product-form-start-size"
                      value={form.startSize}
                      onChange={(e) => setForm({ ...form, startSize: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border font-mono font-bold"
                    >
                      {scaleSizes.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prod-end-size" className="block font-semibold mb-1">
                      End Size
                    </label>
                    <select
                      id="prod-end-size"
                      data-testid="product-form-end-size"
                      value={form.endSize}
                      onChange={(e) => setForm({ ...form, endSize: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border font-mono font-bold"
                    >
                      {scaleSizes.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Range Preview / Validation */}
                <div data-testid="size-range-preview">
                  {rangeCheck.valid ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          {rangeCheck.sizes.length} sizes selected ({rangeCheck.startSize}–{rangeCheck.endSize})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {rangeCheck.sizes.map((sz) => (
                          <span
                            key={sz}
                            className="px-2 py-0.5 rounded bg-white border border-brand-border text-[10px] font-mono font-bold text-brand-navy"
                          >
                            {sz}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div
                      role="alert"
                      data-testid="size-range-error"
                      className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{rangeCheck.error}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Pricing */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-price" className="block font-semibold mb-1">
                    Selling Price (৳) *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-bold text-brand-navy"
                  />
                </div>
                <div>
                  <label htmlFor="prod-original-price" className="block font-semibold mb-1">
                    Regular Price (৳)
                  </label>
                  <input
                    id="prod-original-price"
                    type="number"
                    min="0"
                    value={form.originalPrice}
                    onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              {/* Image Path / URL with Preview */}
              <div>
                <label htmlFor="prod-image" className="block font-semibold mb-1">
                  Image Path or URL (/images/... or https://...) *
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="prod-image"
                    type="text"
                    required
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="/images/products/bf-katua-01.jpg or https://..."
                    className="flex-1 px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-mono text-[11px]"
                  />
                  {form.image && (
                    <img
                      src={form.image}
                      alt="Preview"
                      onError={(e) => {
                        e.currentTarget.style.opacity = '0.3';
                      }}
                      onLoad={(e) => {
                        e.currentTarget.style.opacity = '1';
                      }}
                      className="w-10 h-10 rounded-lg object-cover border border-brand-border bg-brand-offwhite shrink-0"
                    />
                  )}
                </div>
              </div>

              {/* Fabric & Flags */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-material" className="block font-semibold mb-1">
                    Fabric Material
                  </label>
                  <input
                    id="prod-material"
                    type="text"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
                <div>
                  <label htmlFor="prod-gsm" className="block font-semibold mb-1">
                    GSM
                  </label>
                  <input
                    id="prod-gsm"
                    type="number"
                    value={form.gsm}
                    onChange={(e) => setForm({ ...form, gsm: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-desc-en" className="block font-semibold mb-1">
                    Description (English)
                  </label>
                  <textarea
                    id="prod-desc-en"
                    rows={2}
                    value={form.descriptionEn}
                    onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
                <div>
                  <label htmlFor="prod-desc-bn" className="block font-semibold mb-1">
                    Description (Bengali)
                  </label>
                  <textarea
                    id="prod-desc-bn"
                    rows={2}
                    value={form.descriptionBn}
                    onChange={(e) => setForm({ ...form, descriptionBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="rounded border-brand-border text-brand-navy"
                  />
                  <span>Featured</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isNew}
                    onChange={(e) => setForm({ ...form, isNew: e.target.checked })}
                    className="rounded border-brand-border text-brand-navy"
                  />
                  <span>New Arrival</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isOffer}
                    onChange={(e) => setForm({ ...form, isOffer: e.target.checked })}
                    className="rounded border-brand-border text-brand-navy"
                  />
                  <span>On Offer</span>
                </label>
              </div>

              <div className="pt-3 border-t border-brand-border flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl border border-brand-border hover:bg-gray-100 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!rangeCheck.valid || saving}
                  data-testid="product-form-submit"
                  className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navy-light text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving
                    ? 'Saving...'
                    : editingProduct === 'new'
                      ? 'Save & Publish Product'
                      : 'Save Product Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
