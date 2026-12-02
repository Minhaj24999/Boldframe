import React, { useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  ArrowUp,
  ArrowDown,
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  Flame,
  Percent,
  Tag
} from 'lucide-react';
import {
  createHeroSlide,
  updateHeroSlide,
  deleteHeroSlide,
  reorderHeroSlides
} from '../../services/api';

const GRADIENT_PRESETS = [
  { label: 'Deep Forest Emerald', value: 'from-[#142b22] via-[#142b22] to-[#0c1c16]' },
  { label: 'Midnight Emerald', value: 'from-[#0d1e17] via-[#142b22] to-[#18362b]' },
  { label: 'Obsidian Forest', value: 'from-[#0a1712] via-[#142b22] to-[#0d1e17]' },
  { label: 'Brand Navy Classic', value: 'from-[#1B2A4A] via-[#121D33] to-[#1B2A4A]' },
  { label: 'Warm Terracotta Dark', value: 'from-[#2D1810] via-[#1B2A4A] to-[#121D33]' }
];

const ACCENT_PRESETS = [
  { label: 'Terracotta', value: 'border-brand-terracotta' },
  { label: 'Amber Gold', value: 'border-amber-500' },
  { label: 'Emerald', value: 'border-emerald-500' },
  { label: 'Navy Light', value: 'border-brand-navy-light' }
];

const SLIDE_TYPE_META = {
  promo: { label: 'Offer / Promo', icon: Percent, badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
  new: { label: 'New Arrival', icon: Sparkles, badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  hot: { label: 'Hot Spotlight', icon: Flame, badgeClass: 'bg-orange-100 text-orange-800 border-orange-200' },
  custom: { label: 'Standard / Custom', icon: Tag, badgeClass: 'bg-blue-50 text-brand-navy border-blue-200' }
};

function createEmptySlide() {
  return {
    isActive: true,
    slideType: 'promo',
    tagEn: '',
    tagBn: '',
    titleEn: '',
    titleBn: '',
    descEn: '',
    descBn: '',
    offerBadgeEn: '',
    offerBadgeBn: '',
    offerDetailsEn: '',
    offerDetailsBn: '',
    promoCode: '',
    spotlightProductId: '',
    spotlightLabelEn: '',
    spotlightLabelBn: '',
    ctaEn: 'Shop Now',
    ctaBn: 'এখনই কিনুন',
    ctaLink: '#featured-showcase-section',
    ctaSecondaryEn: 'Size Guide',
    ctaSecondaryBn: 'সাইজ গাইড',
    ctaSecondaryLink: '#size-guide',
    image: '/images/hero/hero-slide-1.jpg',
    bgGradient: GRADIENT_PRESETS[0].value,
    accent: ACCENT_PRESETS[0].value
  };
}

export default function HeroSliderManager({
  slides = [],
  products = [],
  taxonomy = { categories: [], subCategories: [], seasons: [] },
  onSlidesChanged
}) {
  const [editingSlide, setEditingSlide] = useState(null); // null | 'new' | slideObj
  const [form, setForm] = useState(() => createEmptySlide());
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [formError, setFormError] = useState('');

  const sortedSlides = useMemo(
    () => [...slides].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [slides]
  );

  const linkPresets = useMemo(() => {
    const base = [
      { label: 'All Products Showcase', value: '#featured-showcase-section' },
      { label: 'Chest/Waist Size Finder', value: '#size-filter-section' },
      { label: 'Size Guide Modal', value: '#size-guide' }
    ];
    for (const cat of taxonomy?.categories || []) {
      base.push({
        label: `Category: ${cat.labelEn}`,
        value: `#featured-showcase-section?category=${cat.value}`
      });
    }
    return base;
  }, [taxonomy]);

  const productMap = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const openAddModal = () => {
    setForm(createEmptySlide());
    setFormError('');
    setEditingSlide('new');
  };

  const openEditModal = (slide) => {
    setForm({
      isActive: slide.isActive !== false,
      slideType: slide.slideType || 'custom',
      tagEn: slide.tagEn || '',
      tagBn: slide.tagBn || '',
      titleEn: slide.titleEn || '',
      titleBn: slide.titleBn || '',
      descEn: slide.descEn || '',
      descBn: slide.descBn || '',
      offerBadgeEn: slide.offerBadgeEn || '',
      offerBadgeBn: slide.offerBadgeBn || '',
      offerDetailsEn: slide.offerDetailsEn || '',
      offerDetailsBn: slide.offerDetailsBn || '',
      promoCode: slide.promoCode || '',
      spotlightProductId: slide.spotlightProductId || '',
      spotlightLabelEn: slide.spotlightLabelEn || '',
      spotlightLabelBn: slide.spotlightLabelBn || '',
      ctaEn: slide.ctaEn || '',
      ctaBn: slide.ctaBn || '',
      ctaLink: slide.ctaLink || '',
      ctaSecondaryEn: slide.ctaSecondaryEn || '',
      ctaSecondaryBn: slide.ctaSecondaryBn || '',
      ctaSecondaryLink: slide.ctaSecondaryLink || '',
      image: slide.image || '/images/hero/hero-slide-1.jpg',
      bgGradient: slide.bgGradient || GRADIENT_PRESETS[0].value,
      accent: slide.accent || ACCENT_PRESETS[0].value
    });
    setFormError('');
    setEditingSlide(slide);
  };

  const closeModal = () => {
    setEditingSlide(null);
    setFormError('');
  };

  const handleMove = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedSlides.length) return;

    const nextOrder = [...sortedSlides];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIdx, 0, moved);
    const orderedIds = nextOrder.map((s) => s.id);

    setReordering(true);
    setFeedback(null);
    try {
      const res = await reorderHeroSlides(orderedIds);
      if (onSlidesChanged) {
        await onSlidesChanged(res.slides);
      }
      setFeedback({ type: 'success', message: 'Updated hero slide order.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to reorder slides.' });
    } finally {
      setReordering(false);
    }
  };

  const handleToggleActive = async (slide) => {
    setTogglingId(slide.id);
    setFeedback(null);
    try {
      const nextActive = slide.isActive === false;
      const res = await updateHeroSlide(slide.id, { isActive: nextActive });
      if (onSlidesChanged) {
        await onSlidesChanged(res.slides);
      }
      setFeedback({
        type: 'success',
        message: `Slide "${slide.titleEn}" is now ${nextActive ? 'Active' : 'Hidden'}.`
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update slide status.' });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteConfirm = async (slide) => {
    setDeletingId(slide.id);
    setFeedback(null);
    try {
      const res = await deleteHeroSlide(slide.id);
      setConfirmDeleteId(null);
      if (onSlidesChanged) {
        await onSlidesChanged(res.slides);
      }
      setFeedback({ type: 'success', message: `Deleted slide "${slide.titleEn}".` });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete slide.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.titleEn.trim()) {
      setFormError('English Headline (titleEn) is required.');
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

    setSaving(true);
    try {
      const payload = {
        ...form,
        titleEn: form.titleEn.trim(),
        titleBn: form.titleBn.trim(),
        tagEn: form.tagEn.trim(),
        tagBn: form.tagBn.trim(),
        descEn: form.descEn.trim(),
        descBn: form.descBn.trim(),
        offerBadgeEn: form.offerBadgeEn.trim(),
        offerBadgeBn: form.offerBadgeBn.trim(),
        offerDetailsEn: form.offerDetailsEn.trim(),
        offerDetailsBn: form.offerDetailsBn.trim(),
        promoCode: form.promoCode.trim(),
        spotlightProductId: form.spotlightProductId,
        spotlightLabelEn: form.spotlightLabelEn.trim(),
        spotlightLabelBn: form.spotlightLabelBn.trim(),
        ctaEn: form.ctaEn.trim(),
        ctaBn: form.ctaBn.trim(),
        ctaLink: form.ctaLink.trim(),
        ctaSecondaryEn: form.ctaSecondaryEn.trim(),
        ctaSecondaryBn: form.ctaSecondaryBn.trim(),
        ctaSecondaryLink: form.ctaSecondaryLink.trim(),
        image: imageTrimmed,
        isActive: Boolean(form.isActive)
      };

      let res;
      if (editingSlide === 'new') {
        res = await createHeroSlide(payload);
        setFeedback({ type: 'success', message: `Added hero slide "${payload.titleEn}".` });
      } else {
        res = await updateHeroSlide(editingSlide.id, payload);
        setFeedback({ type: 'success', message: `Updated hero slide "${payload.titleEn}".` });
      }

      closeModal();
      if (onSlidesChanged) {
        await onSlidesChanged(res.slides);
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save hero slide.');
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

      {/* Header Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-brand-border shadow-subtle">
        <div>
          <h2 className="font-display font-bold text-base text-brand-navy">
            Hero Slider & Promotions Manager
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Add, edit, toggle visibility, and reorder slides rendered on the Storefront homepage.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          data-testid="add-hero-slide-btn"
          className="px-4 py-2 rounded-xl bg-brand-terracotta hover:bg-brand-terracotta-dark text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Slide</span>
        </button>
      </div>

      {/* Ordered Slides List */}
      {sortedSlides.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border p-10 text-center space-y-2 shadow-subtle">
          <p className="text-sm font-bold text-brand-navy">No hero slides configured yet.</p>
          <p className="text-xs text-gray-500">
            Click &ldquo;Add New Slide&rdquo; to publish a promotion, new arrival, or spotlight banner.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedSlides.map((slide, idx) => {
            const typeMeta = SLIDE_TYPE_META[slide.slideType] || SLIDE_TYPE_META.custom;
            const TypeIcon = typeMeta.icon;
            const spotlightProduct = slide.spotlightProductId
              ? productMap.get(slide.spotlightProductId)
              : null;
            const isConfirming = confirmDeleteId === slide.id;
            const active = slide.isActive !== false;

            return (
              <div
                key={slide.id}
                data-testid={`hero-slide-card-${slide.id}`}
                className="bg-white rounded-2xl border border-brand-border p-4 shadow-subtle flex flex-col sm:flex-row items-start sm:items-center gap-4"
              >
                {/* Order + Image */}
                <div className="flex items-center gap-3 shrink-0">
                  <span className="w-7 h-7 rounded-lg bg-brand-navy text-white text-xs font-mono font-bold flex items-center justify-center">
                    #{idx + 1}
                  </span>
                  <img
                    src={slide.image}
                    alt={slide.titleEn || ''}
                    className="w-28 h-20 object-cover rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>

                {/* Slide Details */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${typeMeta.badgeClass}`}
                    >
                      <TypeIcon className="w-3 h-3" />
                      {typeMeta.label}
                    </span>

                    <button
                      type="button"
                      disabled={togglingId === slide.id}
                      onClick={() => handleToggleActive(slide)}
                      data-testid={`toggle-slide-active-${slide.id}`}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                      }`}
                    >
                      {active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {active ? 'Active' : 'Hidden'}
                    </button>

                    {slide.offerBadgeEn && (
                      <span className="px-2 py-0.5 rounded-full bg-brand-terracotta/10 text-brand-terracotta text-[10px] font-bold">
                        {slide.offerBadgeEn}
                      </span>
                    )}

                    {slide.promoCode && (
                      <span className="px-2 py-0.5 rounded bg-brand-offwhite border border-brand-border font-mono text-[10px] font-bold text-brand-navy">
                        CODE: {slide.promoCode}
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-sm text-brand-navy line-clamp-1">
                    {slide.titleEn}
                  </h3>
                  {slide.titleBn && (
                    <p className="text-xs text-gray-500 font-bangla line-clamp-1">
                      {slide.titleBn}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 pt-0.5">
                    {slide.ctaEn && (
                      <span>
                        CTA: <strong className="text-brand-navy">{slide.ctaEn}</strong>{' '}
                        <span className="font-mono text-[10px]">({slide.ctaLink || '#'})</span>
                      </span>
                    )}
                    {spotlightProduct && (
                      <span>
                        Spotlight:{' '}
                        <strong className="text-brand-terracotta">
                          {spotlightProduct.sku} — {spotlightProduct.titleEn}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || reordering}
                    onClick={() => handleMove(idx, -1)}
                    data-testid={`move-up-slide-${slide.id}`}
                    className="p-2 rounded-xl border border-brand-border bg-brand-offwhite hover:bg-gray-100 text-brand-navy disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedSlides.length - 1 || reordering}
                    onClick={() => handleMove(idx, 1)}
                    data-testid={`move-down-slide-${slide.id}`}
                    className="p-2 rounded-xl border border-brand-border bg-brand-offwhite hover:bg-gray-100 text-brand-navy disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(slide)}
                    data-testid={`edit-slide-${slide.id}`}
                    className="p-2 rounded-xl border border-brand-border bg-white hover:bg-brand-offwhite text-brand-navy cursor-pointer"
                    title="Edit Slide"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  {!isConfirming ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(slide.id)}
                      data-testid={`delete-slide-${slide.id}`}
                      className="p-2 rounded-xl border border-brand-border bg-white hover:bg-red-50 text-gray-500 hover:text-red-600 cursor-pointer"
                      title="Delete Slide"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={deletingId === slide.id}
                        onClick={() => handleDeleteConfirm(slide)}
                        data-testid={`confirm-delete-slide-${slide.id}`}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        {deletingId === slide.id ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-brand-border text-[11px] font-semibold hover:bg-gray-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Slide Modal */}
      {editingSlide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-brand-charcoal/70 backdrop-blur-sm"
            onClick={closeModal}
          />
          <div className="relative bg-white w-full max-w-3xl rounded-2xl shadow-modal p-5 sm:p-6 z-10 border border-brand-border space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 border-brand-border">
              <h3 className="font-display font-bold text-base text-brand-navy">
                {editingSlide === 'new' ? 'Add New Hero Slide' : 'Edit Hero Slide'}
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

            {/* Live Mini-Preview Strip */}
            <div
              className={`rounded-2xl bg-gradient-to-r ${form.bgGradient} text-white p-4 border-l-4 ${form.accent} flex items-center justify-between gap-4`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {form.offerBadgeEn && (
                    <span className="px-2 py-0.5 rounded-full bg-brand-terracotta text-white text-[10px] font-bold">
                      {form.offerBadgeEn}
                    </span>
                  )}
                  {form.tagEn && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-200">
                      {form.tagEn}
                    </span>
                  )}
                </div>
                <p className="font-display font-bold text-sm line-clamp-1">
                  {form.titleEn || 'Headline Preview'}
                </p>
                {form.offerDetailsEn && (
                  <p className="text-[11px] text-amber-200 line-clamp-1">
                    {form.offerDetailsEn}
                  </p>
                )}
                {form.ctaEn && (
                  <span className="inline-block mt-1 px-2.5 py-1 rounded-lg bg-brand-terracotta text-[10px] font-bold">
                    {form.ctaEn}
                  </span>
                )}
              </div>
              {form.image && (
                <img
                  src={form.image}
                  alt="Slide preview"
                  className="w-16 h-16 rounded-xl object-cover border border-white/20 shrink-0"
                />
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

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Slide Type, Status, Image */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="slide-type" className="block font-semibold mb-1">
                    Slide Type
                  </label>
                  <select
                    id="slide-type"
                    data-testid="hero-form-slideType"
                    value={form.slideType}
                    onChange={(e) => setForm({ ...form, slideType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-semibold"
                  >
                    <option value="promo">Offer / Promo</option>
                    <option value="new">New Arrival</option>
                    <option value="hot">Hot Product Spotlight</option>
                    <option value="custom">Custom / Standard</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="slide-image" className="block font-semibold mb-1">
                    Banner Image Path or URL (/images/... or https://...) *
                  </label>
                  <input
                    id="slide-image"
                    type="text"
                    required
                    data-testid="hero-form-image"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="/images/hero/hero-slide-1.jpg"
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-mono text-[11px]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <span>Active (visible on Storefront)</span>
              </label>

              {/* Tag & Headlines */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="slide-tag-en" className="block font-semibold mb-1">
                    Kicker / Tag (English)
                  </label>
                  <input
                    id="slide-tag-en"
                    type="text"
                    value={form.tagEn}
                    onChange={(e) => setForm({ ...form, tagEn: e.target.value })}
                    placeholder="e.g. EID FLASH SALE"
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
                <div>
                  <label htmlFor="slide-tag-bn" className="block font-semibold mb-1">
                    Kicker / Tag (Bengali)
                  </label>
                  <input
                    id="slide-tag-bn"
                    type="text"
                    value={form.tagBn}
                    onChange={(e) => setForm({ ...form, tagBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="slide-title-en" className="block font-semibold mb-1">
                    Headline (English) *
                  </label>
                  <input
                    id="slide-title-en"
                    type="text"
                    required
                    data-testid="hero-form-titleEn"
                    value={form.titleEn}
                    onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                    placeholder="e.g. Summer Plus-Size Collection — Up to 20% Off"
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="slide-title-bn" className="block font-semibold mb-1">
                    Headline (Bengali)
                  </label>
                  <input
                    id="slide-title-bn"
                    type="text"
                    value={form.titleBn}
                    onChange={(e) => setForm({ ...form, titleBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="slide-desc-en" className="block font-semibold mb-1">
                    Description (English)
                  </label>
                  <textarea
                    id="slide-desc-en"
                    rows={2}
                    value={form.descEn}
                    onChange={(e) => setForm({ ...form, descEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
                <div>
                  <label htmlFor="slide-desc-bn" className="block font-semibold mb-1">
                    Description (Bengali)
                  </label>
                  <textarea
                    id="slide-desc-bn"
                    rows={2}
                    value={form.descBn}
                    onChange={(e) => setForm({ ...form, descBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  />
                </div>
              </div>

              {/* Promotional Offer Group */}
              <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-3">
                <span className="font-bold text-brand-navy block">
                  Promotional Offer &amp; Discount Details (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="slide-offer-badge-en" className="block font-semibold mb-1">
                      Offer Badge (EN)
                    </label>
                    <input
                      id="slide-offer-badge-en"
                      type="text"
                      value={form.offerBadgeEn}
                      onChange={(e) => setForm({ ...form, offerBadgeEn: e.target.value })}
                      placeholder="e.g. FLAT 20% OFF"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-offer-badge-bn" className="block font-semibold mb-1">
                      Offer Badge (BN)
                    </label>
                    <input
                      id="slide-offer-badge-bn"
                      type="text"
                      value={form.offerBadgeBn}
                      onChange={(e) => setForm({ ...form, offerBadgeBn: e.target.value })}
                      placeholder="যেমন: ২০% ছাড়"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-promo-code" className="block font-semibold mb-1">
                      Promo Code
                    </label>
                    <input
                      id="slide-promo-code"
                      type="text"
                      value={form.promoCode}
                      onChange={(e) => setForm({ ...form, promoCode: e.target.value })}
                      placeholder="e.g. BOLD20"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="slide-offer-details-en" className="block font-semibold mb-1">
                      Offer Details (EN)
                    </label>
                    <input
                      id="slide-offer-details-en"
                      type="text"
                      value={form.offerDetailsEn}
                      onChange={(e) => setForm({ ...form, offerDetailsEn: e.target.value })}
                      placeholder="Valid on orders over ৳2,000"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-offer-details-bn" className="block font-semibold mb-1">
                      Offer Details (BN)
                    </label>
                    <input
                      id="slide-offer-details-bn"
                      type="text"
                      value={form.offerDetailsBn}
                      onChange={(e) => setForm({ ...form, offerDetailsBn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                </div>
              </div>

              {/* Hot Product Spotlight Group */}
              <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-3">
                <span className="font-bold text-brand-navy block">
                  Hot Product Spotlight (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="slide-spotlight-prod" className="block font-semibold mb-1">
                      Spotlight Product
                    </label>
                    <select
                      id="slide-spotlight-prod"
                      value={form.spotlightProductId}
                      onChange={(e) => setForm({ ...form, spotlightProductId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    >
                      <option value="">None</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.titleEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="slide-spotlight-en" className="block font-semibold mb-1">
                      Spotlight Label (EN)
                    </label>
                    <input
                      id="slide-spotlight-en"
                      type="text"
                      value={form.spotlightLabelEn}
                      onChange={(e) => setForm({ ...form, spotlightLabelEn: e.target.value })}
                      placeholder="e.g. Best Seller • 3XL–14XL"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-spotlight-bn" className="block font-semibold mb-1">
                      Spotlight Label (BN)
                    </label>
                    <input
                      id="slide-spotlight-bn"
                      type="text"
                      value={form.spotlightLabelBn}
                      onChange={(e) => setForm({ ...form, spotlightLabelBn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                </div>
              </div>

              {/* CTAs & Links */}
              <div className="p-3.5 rounded-xl bg-brand-offwhite border border-brand-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-brand-navy">Call-to-Action Buttons &amp; Links</span>
                  <select
                    aria-label="Quick-fill Primary CTA Link"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setForm({ ...form, ctaLink: e.target.value });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-brand-border text-[11px]"
                  >
                    <option value="">Quick-fill Primary CTA Link...</option>
                    {linkPresets.map((preset) => (
                      <option key={preset.value} value={preset.value}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="slide-cta-en" className="block font-semibold mb-1">
                      Primary CTA (EN)
                    </label>
                    <input
                      id="slide-cta-en"
                      type="text"
                      value={form.ctaEn}
                      onChange={(e) => setForm({ ...form, ctaEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-cta-bn" className="block font-semibold mb-1">
                      Primary CTA (BN)
                    </label>
                    <input
                      id="slide-cta-bn"
                      type="text"
                      value={form.ctaBn}
                      onChange={(e) => setForm({ ...form, ctaBn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-cta-link" className="block font-semibold mb-1">
                      Primary CTA Link
                    </label>
                    <input
                      id="slide-cta-link"
                      type="text"
                      data-testid="hero-form-ctaLink"
                      value={form.ctaLink}
                      onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
                      placeholder="#featured-showcase-section"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="slide-cta2-en" className="block font-semibold mb-1">
                      Secondary CTA (EN)
                    </label>
                    <input
                      id="slide-cta2-en"
                      type="text"
                      value={form.ctaSecondaryEn}
                      onChange={(e) => setForm({ ...form, ctaSecondaryEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-cta2-bn" className="block font-semibold mb-1">
                      Secondary CTA (BN)
                    </label>
                    <input
                      id="slide-cta2-bn"
                      type="text"
                      value={form.ctaSecondaryBn}
                      onChange={(e) => setForm({ ...form, ctaSecondaryBn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border"
                    />
                  </div>
                  <div>
                    <label htmlFor="slide-cta2-link" className="block font-semibold mb-1">
                      Secondary CTA Link
                    </label>
                    <input
                      id="slide-cta2-link"
                      type="text"
                      value={form.ctaSecondaryLink}
                      onChange={(e) => setForm({ ...form, ctaSecondaryLink: e.target.value })}
                      placeholder="#size-guide"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-brand-border font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Theme Presets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="slide-bg" className="block font-semibold mb-1">
                    Background Gradient Preset
                  </label>
                  <select
                    id="slide-bg"
                    value={
                      GRADIENT_PRESETS.some((p) => p.value === form.bgGradient)
                        ? form.bgGradient
                        : GRADIENT_PRESETS[0].value
                    }
                    onChange={(e) => setForm({ ...form, bgGradient: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  >
                    {GRADIENT_PRESETS.map((preset) => (
                      <option key={preset.value} value={preset.value}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="slide-accent" className="block font-semibold mb-1">
                    Accent Border Preset
                  </label>
                  <select
                    id="slide-accent"
                    value={
                      ACCENT_PRESETS.some((p) => p.value === form.accent)
                        ? form.accent
                        : ACCENT_PRESETS[0].value
                    }
                    onChange={(e) => setForm({ ...form, accent: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-brand-offwhite border border-brand-border"
                  >
                    {ACCENT_PRESETS.map((preset) => (
                      <option key={preset.value} value={preset.value}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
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
                  disabled={saving}
                  data-testid="hero-form-submit"
                  className="px-5 py-2 rounded-xl bg-brand-navy hover:bg-brand-navy-light text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingSlide === 'new'
                      ? 'Create Hero Slide'
                      : 'Save Slide Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
