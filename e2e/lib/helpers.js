'use strict';

const assert = require('node:assert/strict');

const fs = require('node:fs');
const path = require('node:path');

// Load backend/.env if present so E2E tests work locally without hardcoded secrets
const envPath = path.resolve(__dirname, '../../backend/.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx).trim();
      const v = trimmed.slice(eqIdx + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@boldframe.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

let seq = 1;
function uid(prefix = 'E2E') {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

async function apiRequest(baseUrl, endpoint, { method = 'GET', body, token, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
  });

  const rawText = await res.text();
  let data = null;
  try {
    data = JSON.parse(rawText);
  } catch {}

  return {
    status: res.status,
    ok: res.ok,
    data,
    rawText,
    headers: res.headers
  };
}

async function loginAdminApi(baseUrl) {
  const res = await apiRequest(baseUrl, '/api/admin/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
  });
  assert.equal(res.status, 200, `Admin login failed (${res.status}): ${res.rawText}`);
  assert.ok(res.data && res.data.token, 'Admin login response missing token');
  return res.data.token;
}

async function loginAdminUi(page, baseUrl) {
  await page.goto(`${baseUrl}/#admin`);

  const state = await page.waitFor(() => {
    const txt = document.body.innerText || '';
    if (/Customer Orders/i.test(txt) && /Logout/i.test(txt)) return 'dashboard';
    if (document.querySelector('input[type="password"]')) return 'login';
    return false;
  });

  if (state === 'login') {
    await page.fillSelector('input[type="email"]', ADMIN_EMAIL);
    await page.fillSelector('input[type="password"]', ADMIN_PASSWORD);
    const loginResp = await page.captureResponse('/api/admin/login', 'POST', async () => {
      await page.clickSelector('button[type="submit"]');
    });
    assert.equal(loginResp.status, 200, `UI admin login failed (${loginResp.status}): ${loginResp.bodyText}`);
    await page.waitFor(() => /Customer Orders/i.test(document.body.innerText || ''));
  }
}

async function openAdminTab(page, tabRegex) {
  await page.clickByText(tabRegex, { selector: 'button' });
  await new Promise((r) => setTimeout(r, 200));
}

async function goToStorefront(page, baseUrl) {
  const hasViewStoreBtn = await page.eval(() =>
    Array.from(document.querySelectorAll('button')).some((b) => /View Storefront/i.test(b.innerText || ''))
  );
  if (hasViewStoreBtn) {
    await page.clickByText(/View Storefront/i, { selector: 'button' });
    await page.waitFor(() => /Featured Plus-Size Arrivals/i.test(document.body.innerText || ''));
  } else {
    await page.goto(`${baseUrl}/`);
  }
  await new Promise((r) => setTimeout(r, 250));
}

async function openAddProductModal(page) {
  await page.clickByText(/Add New Product/i, { selector: 'button' });
  await page.waitFor(() => Boolean(document.querySelector('.fixed.inset-0.z-50 form')));
}

async function getProductModalSelectOptions(page, labelRegex) {
  return await page.getSelectOptions(labelRegex, { scopeSelector: '.fixed.inset-0.z-50 form' });
}

async function addTaxonomyViaProductModalUi(page, { fieldLabelRegex, nameEn, nameBn = '' }) {
  await page.selectByLabel(fieldLabelRegex, /other|add new/i, {
    scopeSelector: '.fixed.inset-0.z-50 form'
  });

  const fieldMatch = { source: fieldLabelRegex.source, flags: fieldLabelRegex.flags };
  const filled = await page.waitFor(
    (fm, enVal, bnVal) => {
      const modal = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).pop();
      if (!modal) return false;
      const re = new RegExp(fm.source, fm.flags);

      let container = null;
      for (const label of Array.from(modal.querySelectorAll('label'))) {
        if (re.test((label.innerText || label.textContent || '').trim())) {
          container = label.parentElement;
          break;
        }
      }

      const searchRoots = [container, container?.parentElement, modal].filter(Boolean);
      let inputEn = null;
      let inputBn = null;
      let saveBtn = null;

      for (const root of searchRoots) {
        const inputs = Array.from(
          root.querySelectorAll('input[type="text"], input:not([type])')
        ).filter((el) => {
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        });

        const candidateEn =
          inputs.find((el) => /new|custom|english|category|season|name/i.test(`${el.placeholder} ${el.name} ${el.getAttribute('aria-label') || ''}`)) ||
          (root !== modal ? inputs[0] : null);

        if (candidateEn) {
          inputEn = candidateEn;
          inputBn = inputs.find((el) => el !== candidateEn && /bn|bangla|bengali|বাংলা/i.test(`${el.placeholder} ${el.name} ${el.getAttribute('aria-label') || ''}`)) || null;
          const btnScope = candidateEn.closest('div')?.parentElement || root;
          const btns = Array.from(btnScope.querySelectorAll('button')).filter((b) => {
            const txt = (b.innerText || b.textContent || '').trim();
            return /^(add|save|create|confirm|\+)$/i.test(txt) || (/add|save/i.test(txt) && !/Save & Publish/i.test(txt));
          });
          saveBtn = btns[0] || null;
          if (saveBtn) break;
        }
      }

      if (!inputEn || !saveBtn) return false;

      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(inputEn, enVal);
      inputEn.dispatchEvent(new Event('input', { bubbles: true }));
      inputEn.dispatchEvent(new Event('change', { bubbles: true }));

      if (inputBn && bnVal) {
        setter.call(inputBn, bnVal);
        inputBn.dispatchEvent(new Event('input', { bubbles: true }));
        inputBn.dispatchEvent(new Event('change', { bubbles: true }));
      }

      document.querySelectorAll('[data-e2e-tax-save]').forEach((el) => delete el.dataset.e2eTaxSave);
      saveBtn.dataset.e2eTaxSave = '1';
      return true;
    },
    { args: [fieldMatch, nameEn, nameBn] }
  );

  assert.ok(filled, `Could not locate inline "Add New" input/save button for ${fieldLabelRegex}`);

  return await page.captureResponse('/api/admin/taxonomy', 'POST', async () => {
    await page.clickSelector('[data-e2e-tax-save="1"]');
  });
}

async function setProductSizeControls(page, { sizeType, startSize, endSize }) {
  if (sizeType) {
    const normalized = /waist|numeric/i.test(sizeType) ? 'numeric' : 'letter';
    const handled = await page.eval((targetType) => {
      const modal = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).pop();
      if (!modal) return false;

      for (const label of Array.from(modal.querySelectorAll('label'))) {
        if (/size\s*type|size\s*scale|scale/i.test(label.innerText || '')) {
          const sel = label.parentElement?.querySelector('select');
          if (sel) {
            const opt = Array.from(sel.options).find((o) =>
              targetType === 'numeric'
                ? /numeric|waist|44/i.test(`${o.value} ${o.textContent}`)
                : /letter|chest|3xl/i.test(`${o.value} ${o.textContent}`)
            );
            if (opt) {
              const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
              setter.call(sel, opt.value);
              sel.dispatchEvent(new Event('input', { bubbles: true }));
              sel.dispatchEvent(new Event('change', { bubbles: true }));
              return true;
            }
          }
        }
      }

      const btn = Array.from(modal.querySelectorAll('button, label')).find((el) => {
        const txt = (el.innerText || el.textContent || '').trim();
        return targetType === 'numeric'
          ? /numeric|waist\s*\(?44/i.test(txt)
          : /letter|standard.*3xl|3xl.*14xl/i.test(txt);
      });
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    }, normalized);
    assert.ok(handled, `Could not switch Size Type to ${sizeType}`);
    await new Promise((r) => setTimeout(r, 80));
  }

  if (startSize) {
    await page.selectByLabel(/Start Size/i, startSize, { scopeSelector: '.fixed.inset-0.z-50' });
  }
  if (endSize) {
    await page.selectByLabel(/End Size/i, endSize, { scopeSelector: '.fixed.inset-0.z-50' });
  }
}

async function createProductViaUi(page, opts) {
  await openAddProductModal(page);
  if (opts.sku) await page.fillByLabel(/Product SKU/i, opts.sku, { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.category) await page.selectByLabel(/^Category/i, opts.category, { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.titleEn) await page.fillByLabel(/Title \(English\)/i, opts.titleEn, { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.titleBn) await page.fillByLabel(/Title \(Bengali\)/i, opts.titleBn, { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.price !== undefined) await page.fillByLabel(/Selling Price/i, String(opts.price), { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.originalPrice !== undefined) await page.fillByLabel(/Regular Price/i, String(opts.originalPrice), { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.subCategory) await page.selectByLabel(/Sub-Category/i, opts.subCategory, { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.season) await page.selectByLabel(/Season/i, opts.season, { scopeSelector: '.fixed.inset-0.z-50' });
  if (opts.image) await page.fillByLabel(/Image Path|Image URL/i, opts.image, { scopeSelector: '.fixed.inset-0.z-50' });

  await setProductSizeControls(page, {
    sizeType: opts.sizeType,
    startSize: opts.startSize,
    endSize: opts.endSize
  });

  return await page.captureResponse('/api/admin/products', 'POST', async () => {
    await page.clickByText(/Save|Publish/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
  });
}

async function clickAdminProductAction(page, titleOrSku, actionType) {
  const clicked = await page.waitFor((needle, kind) => {
    const cards = Array.from(document.querySelectorAll('main .grid > div'));
    const card = cards.find((c) => (c.innerText || '').includes(needle));
    if (!card) return false;
    const btns = Array.from(card.querySelectorAll('button'));
    const target = btns.find((b) => {
      const meta = `${b.title || ''} ${b.getAttribute('aria-label') || ''} ${b.innerText || ''}`;
      return kind === 'edit' ? /edit/i.test(meta) : /delete/i.test(meta);
    });
    if (!target) return false;
    target.scrollIntoView({ block: 'center' });
    target.click();
    return true;
  }, { args: [titleOrSku, actionType] });
  assert.ok(clicked, `Could not click ${actionType} on Admin product "${titleOrSku}"`);
}

async function openProductDetailsByTitle(page, titlePart) {
  const clicked = await page.waitFor((titleSub) => {
    const headings = Array.from(document.querySelectorAll('#featured-showcase-section h3'));
    const h3 = headings.find((el) => (el.innerText || '').includes(titleSub));
    if (!h3) return false;
    const card = h3.closest('.group, .rounded-2xl') || h3.parentElement?.parentElement?.parentElement;
    if (!card) return false;
    const detailsBtn = Array.from(card.querySelectorAll('button')).find((b) => /Details/i.test(b.innerText || ''));
    if (detailsBtn) {
      detailsBtn.scrollIntoView({ block: 'center' });
      detailsBtn.click();
      return true;
    }
    h3.click();
    return true;
  }, { args: [titlePart] });

  assert.ok(clicked, `Product card "${titlePart}" not found in FeaturedShowcase`);
  await page.waitFor((titleSub) => {
    const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-50'));
    return modals.some((m) => {
      const h1 = m.querySelector('h1');
      return h1 && (h1.innerText || '').includes(titleSub);
    });
  }, { args: [titlePart] });
}

async function getProductModalSizeButtons(page) {
  return await page.eval(() => {
    const modal = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).pop();
    if (!modal) return [];
    const buttons = Array.from(modal.querySelectorAll('.grid button'));
    return buttons
      .filter((b) => {
        const txt = (b.innerText || '').trim();
        return /^(\d+XL|\d{2})\b/i.test(txt) && !/Add to Bag|Order Now/i.test(txt);
      })
      .map((b) => ({
        size: (b.innerText || '').trim().split(/\s+/)[0],
        text: (b.innerText || '').trim(),
        disabled: Boolean(b.disabled)
      }));
  });
}

const ALL_MODAL_SELECTOR = '.fixed.inset-0.z-50, .fixed.inset-0.z-\\[60\\]';

async function closeTopModal(page) {
  await page.eval((modalSel) => {
    const isVisible = (el) => {
      if (!el) return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    };
    const modals = Array.from(document.querySelectorAll(modalSel))
      .filter(isVisible)
      .map((el, idx) => ({
        el,
        idx,
        z: parseInt(window.getComputedStyle(el).zIndex, 10) || 0
      }))
      .sort((a, b) => (a.z !== b.z ? a.z - b.z : a.idx - b.idx));
    const top = modals.pop()?.el;
    if (!top) return;
    const closeBtn = top.querySelector('button[aria-label="Close"], button[aria-label="Close menu"], button[aria-label="Close modal"]');
    if (closeBtn) closeBtn.click();
  }, ALL_MODAL_SELECTOR);
  await new Promise((r) => setTimeout(r, 120));
}

async function openSizeGuideFromNavbar(page) {
  await page.clickByText(/Size Chart|সাইজ চার্ট/i, { selector: 'header button' });
  await page.waitFor((modalSel) => {
    const isVisible = (el) => {
      if (!el) return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    };
    const modals = Array.from(document.querySelectorAll(modalSel)).filter(isVisible);
    return modals.some((m) => /Size Guide|সাইজ চার্ট/i.test(m.innerText || ''));
  }, { args: [ALL_MODAL_SELECTOR] });
}

async function clickSizeGuideTab(page, labelOrRegex, { timeout = 8000 } = {}) {
  const matcher = labelOrRegex instanceof RegExp
    ? { kind: 'regex', source: labelOrRegex.source, flags: labelOrRegex.flags }
    : { kind: 'string', value: String(labelOrRegex) };

  const clicked = await page.waitFor((m, modalSel) => {
    const isVisible = (el) => {
      if (!el) return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    };
    const modals = Array.from(document.querySelectorAll(modalSel))
      .filter(isVisible)
      .map((el, idx) => ({
        el,
        idx,
        z: parseInt(window.getComputedStyle(el).zIndex, 10) || 0
      }))
      .sort((a, b) => (a.z !== b.z ? b.z - a.z : b.idx - a.idx))
      .map((x) => x.el);
    const modal = modals.find((el) => /Size Guide|সাইজ চার্ট/i.test(el.innerText || ''));
    if (!modal) return false;

    const tabBar = Array.from(modal.querySelectorAll('div, nav')).find((el) => {
      if (el.querySelector('h2, table')) return false;
      const directBtns = Array.from(el.children).filter(
        (c) => c.tagName === 'BUTTON' && c.getAttribute('aria-label') !== 'Close'
      );
      return directBtns.length > 0;
    });
    const tabButtons = tabBar
      ? Array.from(tabBar.children).filter(
          (c) => c.tagName === 'BUTTON' && c.getAttribute('aria-label') !== 'Close'
        )
      : Array.from(modal.querySelectorAll('button')).filter(
          (b) => b.getAttribute('aria-label') !== 'Close' && !/WhatsApp/i.test(b.innerText || '')
        );

    const testFn = (txt) => {
      const norm = (txt || '').replace(/\s+/g, ' ').trim();
      if (m.kind === 'regex') return new RegExp(m.source, m.flags).test(norm);
      return norm.toLowerCase().includes(m.value.toLowerCase());
    };

    const target = tabButtons.find((b) => !b.disabled && isVisible(b) && testFn(b.innerText || b.textContent || ''));
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  }, { timeout, args: [matcher, ALL_MODAL_SELECTOR] });

  assert.ok(clicked, `SizeGuideModal tab "${labelOrRegex}" not found`);
}

async function readActiveSizeGuideTable(page) {
  return await page.eval((modalSel) => {
    const isVisible = (el) => {
      if (!el) return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    };
    const modals = Array.from(document.querySelectorAll(modalSel))
      .filter(isVisible)
      .map((el, idx) => ({
        el,
        idx,
        z: parseInt(window.getComputedStyle(el).zIndex, 10) || 0
      }))
      .sort((a, b) => (a.z !== b.z ? b.z - a.z : b.idx - a.idx))
      .map((x) => x.el);
    const modal = modals.find((m) => /Size Guide|সাইজ চার্ট/i.test(m.innerText || ''));
    if (!modal) return null;
    const tabBar = Array.from(modal.querySelectorAll('div, nav')).find((el) => {
      if (el.querySelector('h2, table')) return false;
      const directBtns = Array.from(el.children).filter(
        (c) => c.tagName === 'BUTTON' && c.getAttribute('aria-label') !== 'Close'
      );
      return directBtns.length > 0;
    });
    const tabButtons = tabBar
      ? Array.from(tabBar.children).filter(
          (c) => c.tagName === 'BUTTON' && c.getAttribute('aria-label') !== 'Close'
        )
      : Array.from(modal.querySelectorAll('button')).filter(
          (b) => b.getAttribute('aria-label') !== 'Close' && !/WhatsApp/i.test(b.innerText || '')
        );
    const headers = Array.from(modal.querySelectorAll('table thead th')).map((th) =>
      (th.innerText || th.textContent || '').trim()
    );
    const rows = Array.from(modal.querySelectorAll('table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => (td.innerText || td.textContent || '').trim())
    );
    return {
      tabs: tabButtons.map((b) => (b.innerText || '').trim()),
      headers,
      rows,
      modalText: modal.innerText || ''
    };
  }, ALL_MODAL_SELECTOR);
}

async function completeExpressCodCheckout(page, { name, phone, district, address, zoneLabel }) {
  await page.waitFor(() => Boolean(document.querySelector('input[name="name"]')));

  if (zoneLabel) {
    await page.clickByText(zoneLabel, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
  }
  await page.fillSelector('input[name="name"]', name);
  await page.fillSelector('input[name="phone"]', phone);
  if (district) {
    await page.selectSelector('select[name="district"]', district);
  }
  await page.fillSelector('input[name="address"]', address);

  const orderResp = await page.captureResponse('/api/orders', 'POST', async () => {
    await page.clickByText(/Confirm Order/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button[type="submit"]' });
  });

  await page.waitFor(() => /Order Confirmed!/i.test(document.body.innerText || ''));
  const confirmText = await page.getText('.fixed.inset-0.z-50');
  const idMatch = confirmText.match(/BF-ORD-\d+/);
  return {
    orderResp,
    orderId: idMatch ? idMatch[0] : orderResp.json?.orderId,
    confirmText
  };
}

async function fillSlideForm(page, slideData, scopeSel = 'main form, .fixed.inset-0.z-50 form') {
  const fillField = async (labelRe, val) => {
    if (val === undefined) return;
    await page.fillByLabel(labelRe, String(val), { scopeSelector: scopeSel, timeout: 4000 });
  };
  const selectField = async (labelRe, val) => {
    if (val === undefined) return;
    await page.selectByLabel(labelRe, val, { scopeSelector: scopeSel, timeout: 4000 });
  };

  await selectField(/Slide Type|Type/i, slideData.slideType);
  await fillField(/Headline \(English\)|Title \(English\)|Slide Title/i, slideData.titleEn);
  await fillField(/Headline \(Bengali\)|Title \(Bengali\)/i, slideData.titleBn);
  await fillField(/Tag \(English\)|Tagline/i, slideData.tagEn);
  await fillField(/Description \(English\)|Description/i, slideData.descEn);
  await fillField(/Image Path|Image URL|Image/i, slideData.image);
  await fillField(/Offer Badge/i, slideData.offerBadgeEn);
  await fillField(/Offer Details|Offer Text/i, slideData.offerDetailsEn);
  await fillField(/Promo Code/i, slideData.promoCode);
  await selectField(/Spotlight Product/i, slideData.spotlightProductId);
  await fillField(/Spotlight Label/i, slideData.spotlightLabelEn);
  await fillField(/Primary CTA \(EN\)|Primary CTA.*Text|CTA.*Label|CTA Text|CTA \(English\)/i, slideData.ctaEn);
  await fillField(/Primary CTA.*Link|CTA Link/i, slideData.ctaLink);
  if (slideData.isActive !== undefined) {
    await page.setCheckboxOrToggle(/Active/i, slideData.isActive, { scopeSelector: scopeSel, timeout: 4000 });
  }
}

async function clickAdminCardButton(page, cardNeedle, btnMetaRegex) {
  const reObj = { source: btnMetaRegex.source, flags: btnMetaRegex.flags };
  const ok = await page.waitFor((needle, reSpec) => {
    const re = new RegExp(reSpec.source, reSpec.flags);
    const matchesBtn = (b) => {
      if (b.disabled) return false;
      const txt = (b.innerText || b.textContent || '').replace(/\s+/g, ' ').trim();
      const title = (b.title || '').trim();
      const aria = (b.getAttribute('aria-label') || '').trim();
      const meta = `${title} ${aria} ${txt}`.trim();
      return re.test(txt) || re.test(title) || re.test(aria) || re.test(meta);
    };

    const containers = Array.from(document.querySelectorAll('main div, main tr, main li')).filter((el) => {
      const txt = el.innerText || '';
      if (!txt.includes(needle)) return false;
      return Array.from(el.querySelectorAll('button')).some(matchesBtn);
    });
    // Pick innermost container matching both the item needle and target button
    const card = containers.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
    if (!card) return false;
    const btn = Array.from(card.querySelectorAll('button')).find(matchesBtn);
    if (!btn) return false;
    btn.scrollIntoView({ block: 'center' });
    btn.click();
    return true;
  }, { args: [cardNeedle, reObj] });
  assert.ok(ok, `Could not find button ${btnMetaRegex} on card "${cardNeedle}"`);
}

async function confirmInlineDeleteIfPresent(page, timeoutMs = 450) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const clickedConfirm = await page.eval(() => {
      const btns = Array.from(document.querySelectorAll('main button'));
      const confirmBtn = btns.find((b) => {
        if (b.disabled) return false;
        const txt = (b.innerText || b.textContent || '').replace(/\s+/g, ' ').trim();
        return /^Confirm(\s+Delete)?$/i.test(txt);
      });
      if (!confirmBtn) return false;
      confirmBtn.scrollIntoView({ block: 'center' });
      confirmBtn.click();
      return true;
    });
    if (clickedConfirm) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
}

async function editSizeChartMatrixInUi(page, { columns = null, addColumnCount = 0, addRowCount = 0, rows = null } = {}) {
  for (let i = 0; i < addColumnCount; i += 1) {
    await page.clickByText(/Add Column|\+ Column|\+ Col/i, { scopeSelector: 'main form', selector: 'button' });
    await new Promise((r) => setTimeout(r, 60));
  }

  if (Array.isArray(columns)) {
    const colOk = await page.eval((targetCols) => {
      const form = Array.from(document.querySelectorAll('.fixed.inset-0.z-50 form, main form')).pop();
      if (!form) return false;
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(v));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };

      const keyInputs = Array.from(form.querySelectorAll('input[data-testid^="chart-col-key-"]'));
      const labelEnInputs = Array.from(form.querySelectorAll('input[data-testid^="chart-col-labelEn-"]'));

      if (keyInputs.length >= targetCols.length && labelEnInputs.length >= targetCols.length) {
        targetCols.forEach((col, idx) => {
          if (col.key !== undefined) setVal(keyInputs[idx], col.key);
          if (col.labelEn !== undefined) setVal(labelEnInputs[idx], col.labelEn);
        });
        return true;
      }

      // Fallback via placeholder/label proximity
      const allInputs = Array.from(form.querySelectorAll('input[type="text"], input:not([type])'));
      const fallbackLabels = allInputs.filter((el) =>
        /col|header|label/i.test(`${el.name} ${el.placeholder} ${el.getAttribute('aria-label') || ''}`) &&
        !/chart|name|title|note|garment/i.test(`${el.name} ${el.placeholder}`)
      );
      if (fallbackLabels.length >= targetCols.length) {
        targetCols.forEach((col, idx) => {
          if (col.labelEn !== undefined) setVal(fallbackLabels[idx], col.labelEn);
        });
        return true;
      }
      return false;
    }, columns);
    assert.ok(colOk, 'Could not populate size chart columns in SizeChartManager form');
    await new Promise((r) => setTimeout(r, 80));
  }

  for (let i = 0; i < addRowCount; i += 1) {
    await page.clickByText(/Add Row|\+ Row/i, { scopeSelector: 'main form', selector: 'button' });
    await new Promise((r) => setTimeout(r, 60));
  }

  if (Array.isArray(rows)) {
    const rowOk = await page.eval((targetRows) => {
      const form = Array.from(document.querySelectorAll('.fixed.inset-0.z-50 form, main form')).pop();
      if (!form) return false;
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(v));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const trs = Array.from(form.querySelectorAll('tbody tr'));
      if (trs.length < targetRows.length) return false;
      targetRows.forEach((rowSpec, rIdx) => {
        const tr = trs[rowSpec.index !== undefined ? rowSpec.index : rIdx];
        if (!tr) return;
        const inputs = Array.from(tr.querySelectorAll('input'));
        rowSpec.values.forEach((val, cIdx) => {
          if (inputs[cIdx]) setVal(inputs[cIdx], val);
        });
      });
      return true;
    }, rows);
    assert.ok(rowOk, 'Could not populate size chart row cells in SizeChartManager form');
    await new Promise((r) => setTimeout(r, 80));
  }
}

module.exports = {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  uid,
  apiRequest,
  loginAdminApi,
  loginAdminUi,
  openAdminTab,
  goToStorefront,
  openAddProductModal,
  getProductModalSelectOptions,
  addTaxonomyViaProductModalUi,
  setProductSizeControls,
  createProductViaUi,
  clickAdminProductAction,
  openProductDetailsByTitle,
  getProductModalSizeButtons,
  closeTopModal,
  openSizeGuideFromNavbar,
  clickSizeGuideTab,
  readActiveSizeGuideTable,
  completeExpressCodCheckout,
  fillSlideForm,
  clickAdminCardButton,
  confirmInlineDeleteIfPresent,
  editSizeChartMatrixInUi
};
