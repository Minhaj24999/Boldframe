'use strict';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  initHarness,
  getHarness,
  resetBetweenTests,
  teardownHarness
} = require('../lib/harness');
const {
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
  openProductDetailsByTitle,
  getProductModalSizeButtons,
  closeTopModal,
  openSizeGuideFromNavbar,
  clickSizeGuideTab,
  readActiveSizeGuideTable
} = require('../lib/helpers');

let page = null;

describe('Tier 2 — Boundary & Corner Cases (R1–R4)', () => {
  before(async () => {
    const h = await initHarness();
    page = await h.browser.newPage();
  });

  beforeEach(async () => {
    await resetBetweenTests(page);
  });

  after(async () => {
    if (page) await page.close().catch(() => {});
    await teardownHarness();
  });

  // ===========================================================================
  // R1 Boundary & Corner Cases (6 tests)
  // ===========================================================================

  it('T2-R1-01: Unauthorized taxonomy mutations return 401/403 and leave taxonomy unmodified', async () => {
    const { baseUrl } = getHarness();
    const before = await apiRequest(baseUrl, '/api/taxonomy');
    assert.equal(before.status, 200);

    const noAuthPost = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      body: { type: 'categories', labelEn: 'Rogue' }
    });
    assert.equal(noAuthPost.status, 401);

    const badAuthPost = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token: 'invalid_token_value',
      body: { type: 'categories', labelEn: 'Rogue' }
    });
    assert.equal(badAuthPost.status, 403);

    const noAuthDel = await apiRequest(baseUrl, '/api/admin/taxonomy/categories/mens', { method: 'DELETE' });
    assert.equal(noAuthDel.status, 401);

    const badAuthDel = await apiRequest(baseUrl, '/api/admin/taxonomy/categories/mens', {
      method: 'DELETE',
      token: 'invalid_token_value'
    });
    assert.equal(badAuthDel.status, 403);

    const after = await apiRequest(baseUrl, '/api/taxonomy');
    assert.deepEqual(after.data, before.data, 'Unauthorized taxonomy calls must not mutate data');
  });

  it('T2-R1-02: Duplicate taxonomy item returns 409 and UI prevents duplicate option', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const dupApi = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'subCategories', labelEn: 'Katua' }
    });
    assert.equal(dupApi.status, 409, `Expected 409 for duplicate Katua, got ${dupApi.status}`);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const uiDupResp = await addTaxonomyViaProductModalUi(page, {
      fieldLabelRegex: /Sub-Category/i,
      nameEn: 'Katua'
    });
    assert.equal(uiDupResp.status, 409, `Expected 409 from UI duplicate taxonomy submit, got ${uiDupResp.status}`);

    const opts = await getProductModalSelectOptions(page, /Sub-Category/i);
    const katuaMatches = opts.filter((o) => o.value === 'katua');
    assert.equal(katuaMatches.length, 1, 'Duplicate taxonomy must not create duplicate <option> entries');
    page.assertNoPageErrors('T2-R1-02');
  });

  it('T2-R1-03: Blank labelEn or invalid taxonomy type returns 400 and UI blocks empty save', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const blankRes = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'categories', labelEn: '   ' }
    });
    assert.equal(blankRes.status, 400);

    const badTypeRes = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'brands', labelEn: 'Bold' }
    });
    assert.equal(badTypeRes.status, 400);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    await page.selectByLabel(/^Category/i, /other|add new/i, { scopeSelector: '.fixed.inset-0.z-50 form' });

    const countBefore = (await apiRequest(baseUrl, '/api/taxonomy')).data.categories.length;
    await page.eval(() => {
      const modal = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).pop();
      const saveBtn =
        modal.querySelector('[data-testid^="save-taxonomy-"]') ||
        Array.from(modal.querySelectorAll('button')).find((b) =>
          /Save Option|^(add|save|create)$/i.test((b.innerText || '').trim())
        );
      if (saveBtn && !saveBtn.disabled) saveBtn.click();
    });
    await new Promise((r) => setTimeout(r, 200));
    const countAfter = (await apiRequest(baseUrl, '/api/taxonomy')).data.categories.length;
    assert.equal(countAfter, countBefore, 'Blank UI taxonomy submission must not create a category');
    page.assertNoPageErrors('T2-R1-03');
  });

  it('T2-R1-04: Special characters & punctuation produce clean URL-safe slug and filter cleanly', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const addRes = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'categories', labelEn: "Men's Formal & Party!" }
    });
    assert.equal(addRes.status, 201, `Special char taxonomy failed: ${addRes.rawText}`);
    const slug = addRes.data.item.value;
    assert.match(slug, /^[a-z0-9-]+$/, `Generated slug must be URL-safe lowercase alphanumeric+hyphen, got "${slug}"`);

    const title = `Special Slug Blazer ${uid('SP')}`;
    const prodRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-SP'),
        titleEn: title,
        category: slug,
        subCategory: 'shirts',
        season: 'winter',
        price: 2950,
        sizeType: 'letter',
        startSize: '3XL',
        endSize: '8XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(prodRes.status, 201);

    const filterRes = await apiRequest(baseUrl, `/api/products?category=${encodeURIComponent(slug)}`);
    assert.equal(filterRes.status, 200);
    assert.ok(filterRes.data.some((p) => (p.titleEn || p.title) === title));
  });

  it('T2-R1-05: Deleting non-existent taxonomy item returns 404', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const res = await apiRequest(baseUrl, '/api/admin/taxonomy/subCategories/does-not-exist', {
      method: 'DELETE',
      token
    });
    assert.equal(res.status, 404);
  });

  it('T2-R1-06: Storefront filter on custom taxonomy with 0 products renders graceful empty state', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const addRes = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'categories', labelEn: 'Linen Collection' }
    });
    assert.equal(addRes.status, 201);

    await page.goto(`${baseUrl}/`);
    await page.reload();

    // Open CategoryDrawer and select "Linen Collection"
    await page.clickSelector('button[aria-label="Open Categories Menu"]');
    await page.clickByText(/^Linen Collection$/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/All Linen Collection/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    await page.waitFor(() => /No items found matching this filter/i.test(document.body.innerText || ''));
    await page.clickByText(/Reset Filters/i, { scopeSelector: '#featured-showcase-section', selector: 'button' });
    await page.waitFor(() => document.querySelectorAll('#featured-showcase-section h3').length > 0);
    page.assertNoPageErrors('T2-R1-06');
  });

  // ===========================================================================
  // R2 Boundary & Corner Cases (6 tests)
  // ===========================================================================

  it('T2-R2-01: Inverted letter size range (10XL to 5XL) rejected by API (400) and blocked in UI', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const apiRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-INV1'),
        titleEn: 'Inverted Letter Range',
        category: 'mens',
        price: 1200,
        sizeType: 'letter',
        startSize: '10XL',
        endSize: '5XL'
      }
    });
    assert.equal(apiRes.status, 400);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    await page.fillByLabel(/Title \(English\)/i, 'Invalid UI Range 10XL-5XL', { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Selling Price/i, '1200', { scopeSelector: '.fixed.inset-0.z-50' });
    await setProductSizeControls(page, { sizeType: 'letter', startSize: '10XL', endSize: '5XL' });

    const beforeCount = (await apiRequest(baseUrl, '/api/products')).data.length;
    await page.eval(() => {
      const form = document.querySelector('.fixed.inset-0.z-50 form');
      const submitBtn = form?.querySelector('button[type="submit"]');
      if (submitBtn && !submitBtn.disabled) submitBtn.click();
    });
    await new Promise((r) => setTimeout(r, 250));
    const afterCount = (await apiRequest(baseUrl, '/api/products')).data.length;
    assert.equal(afterCount, beforeCount, 'Inverted letter range must not create product from UI');

    const modalText = await page.getText('.fixed.inset-0.z-50');
    assert.match(modalText, /invalid|greater|exceed|cannot|start.*end|range/i, 'UI must display validation message for inverted range');
    page.assertNoPageErrors('T2-R2-01');
  });

  it('T2-R2-02: Inverted numeric/waist range (60 to 48) rejected by API (400) and blocked in UI', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const apiRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-INV2'),
        titleEn: 'Inverted Numeric Range',
        category: 'mens',
        subCategory: 'pants',
        price: 1500,
        sizeType: 'numeric',
        startSize: '60',
        endSize: '48'
      }
    });
    assert.equal(apiRes.status, 400);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    await page.fillByLabel(/Title \(English\)/i, 'Invalid UI Numeric 60-48', { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Selling Price/i, '1500', { scopeSelector: '.fixed.inset-0.z-50' });
    await setProductSizeControls(page, { sizeType: 'numeric', startSize: '60', endSize: '48' });

    const beforeCount = (await apiRequest(baseUrl, '/api/products')).data.length;
    await page.eval(() => {
      const form = document.querySelector('.fixed.inset-0.z-50 form');
      const submitBtn = form?.querySelector('button[type="submit"]');
      if (submitBtn && !submitBtn.disabled) submitBtn.click();
    });
    await new Promise((r) => setTimeout(r, 250));
    const afterCount = (await apiRequest(baseUrl, '/api/products')).data.length;
    assert.equal(afterCount, beforeCount, 'Inverted numeric range must not create product from UI');
    const modalText = await page.getText('.fixed.inset-0.z-50');
    assert.match(modalText, /invalid|greater|exceed|cannot|start.*end|range/i, 'UI must display validation message for inverted numeric range');
    page.assertNoPageErrors('T2-R2-02');
  });

  it('T2-R2-03: Mixed letter & numeric bounds rejected (400) and UI swaps dropdown scales cleanly', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const mix1 = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-MX1'),
        titleEn: 'Mixed Scale 1',
        category: 'mens',
        price: 1200,
        sizeType: 'letter',
        startSize: '3XL',
        endSize: '56'
      }
    });
    assert.equal(mix1.status, 400);

    const mix2 = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-MX2'),
        titleEn: 'Mixed Scale 2',
        category: 'mens',
        price: 1200,
        sizeType: 'numeric',
        startSize: '44',
        endSize: '10XL'
      }
    });
    assert.equal(mix2.status, 400);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    await setProductSizeControls(page, { sizeType: 'numeric' });
    const startOpts = await getProductModalSelectOptions(page, /Start Size/i);
    assert.ok(startOpts.every((o) => /^\d+$/.test(o.value)), `Numeric scale must only offer numeric Start Sizes, got ${startOpts.map((o) => o.value)}`);
    page.assertNoPageErrors('T2-R2-03');
  });

  it('T2-R2-04: Out-of-range size stock toggle rejected (400) and does not pollute sizeStock', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const created = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-OOR'),
        titleEn: 'Restricted 3XL-7XL Product',
        category: 'mens',
        price: 1300,
        sizeType: 'letter',
        startSize: '3XL',
        endSize: '7XL'
      }
    });
    assert.equal(created.status, 201);
    const prodId = created.data.product.id;

    const badPatch = await apiRequest(baseUrl, `/api/admin/products/${prodId}/stock`, {
      method: 'PATCH',
      token,
      body: { size: '14XL', inStock: false }
    });
    assert.equal(badPatch.status, 400);

    const fetched = await apiRequest(baseUrl, `/api/products/${prodId}`);
    assert.equal(fetched.data.sizeStock['14XL'], undefined, 'Out-of-range size must not pollute sizeStock');
  });

  it('T2-R2-05: Missing required product fields, unknown size token (400), and unauthorized mutations (401/403)', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const missingFields = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: { sku: 'BF-MISSING' }
    });
    assert.equal(missingFields.status, 400);

    const badTokenSize = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: 'BF-99XL',
        titleEn: 'Unknown Size',
        category: 'mens',
        price: 1000,
        sizeType: 'letter',
        startSize: '99XL',
        endSize: '14XL'
      }
    });
    assert.equal(badTokenSize.status, 400);

    assert.equal((await apiRequest(baseUrl, '/api/admin/products', { method: 'POST', body: { titleEn: 'X', category: 'mens', price: 100 } })).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/products/bf-katua-01', { method: 'PUT', token: 'bad', body: { price: 100 } })).status, 403);
    assert.equal((await apiRequest(baseUrl, '/api/admin/products/bf-katua-01', { method: 'DELETE' })).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/products/bf-katua-01/stock', { method: 'PATCH', token: 'bad', body: { size: '3XL', inStock: false } })).status, 403);
  });

  it('T2-R2-06: ProductModal rapid switching across incompatible size ranges produces zero Hook errors', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const p1Title = `ModalSwitch LetterLow ${uid('M1')}`;
    const p2Title = `ModalSwitch NumericMid ${uid('M2')}`;
    const p3Title = `ModalSwitch LetterHigh ${uid('M3')}`;

    for (const spec of [
      { titleEn: p1Title, sizeType: 'letter', startSize: '3XL', endSize: '7XL', subCategory: 'katua' },
      { titleEn: p2Title, sizeType: 'numeric', startSize: '44', endSize: '56', subCategory: 'pants' },
      { titleEn: p3Title, sizeType: 'letter', startSize: '9XL', endSize: '14XL', subCategory: 'katua' }
    ]) {
      const r = await apiRequest(baseUrl, '/api/admin/products', {
        method: 'POST',
        token,
        body: {
          sku: uid('BF-MS'),
          category: 'mens',
          season: 'summer',
          price: 1500,
          image: '/images/products/bf-katua-01.jpg',
          ...spec
        }
      });
      assert.equal(r.status, 201);
    }

    await page.goto(`${baseUrl}/`);
    await page.reload();

    await openProductDetailsByTitle(page, p1Title);
    assert.deepEqual((await getProductModalSizeButtons(page)).map((x) => x.size), ['3XL', '4XL', '5XL', '6XL', '7XL']);
    await closeTopModal(page);

    await openProductDetailsByTitle(page, p2Title);
    assert.deepEqual((await getProductModalSizeButtons(page)).map((x) => x.size), ['44', '46', '48', '50', '52', '54', '56']);
    await closeTopModal(page);

    await openProductDetailsByTitle(page, p3Title);
    assert.deepEqual((await getProductModalSizeButtons(page)).map((x) => x.size), ['9XL', '10XL', '11XL', '12XL', '13XL', '14XL']);

    page.assertNoPageErrors('T2-R2-06');
  });

  // ===========================================================================
  // R3 Boundary & Corner Cases (6 tests)
  // ===========================================================================

  it('T2-R3-01: Unauthorized Hero Slider mutations return 401/403', async () => {
    const { baseUrl } = getHarness();
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides')).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides', { token: 'bad' })).status, 403);
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides', { method: 'POST', body: { titleEn: 'X', image: '/x.jpg' } })).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides/x', { method: 'PUT', token: 'bad', body: { titleEn: 'X' } })).status, 403);
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides/x', { method: 'DELETE' })).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', { method: 'PATCH', token: 'bad', body: { orderedIds: [] } })).status, 403);
  });

  it('T2-R3-02: Missing required titleEn or image on Hero Slide create returns 400', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const noTitle = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: { image: '/images/hero/hero-slide-1.jpg' }
    });
    assert.equal(noTitle.status, 400);

    const noImage = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: { titleEn: 'No Image Slide' }
    });
    assert.equal(noImage.status, 400);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);
    await page.clickByText(/Add.*Slide|New.*Slide|Create.*Slide/i, { selector: 'button' });
    const countBefore = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data.length;
    await page.clickByText(/Save|Create.*Slide|Add.*Slide/i, {
      scopeSelector: '.fixed.inset-0.z-50 form, main form',
      selector: 'button[type="submit"]'
    });
    await new Promise((r) => setTimeout(r, 200));
    const countAfter = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data.length;
    assert.equal(countAfter, countBefore, 'Empty required fields must not create slide in UI');
    page.assertNoPageErrors('T2-R3-02');
  });

  it('T2-R3-03: Invalid reorder payload (missing/unknown/duplicate/non-array orderedIds) returns 400', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const slidesBefore = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const ids = slidesBefore.map((s) => s.id);
    assert.ok(ids.length >= 2);

    for (const badBody of [
      { orderedIds: 'not-an-array' },
      { orderedIds: ids.slice(0, ids.length - 1) },
      { orderedIds: [...ids.slice(0, ids.length - 1), 'non-existent-slide'] },
      { orderedIds: [...ids.slice(0, ids.length - 1), ids[0]] }
    ]) {
      const r = await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', {
        method: 'PATCH',
        token,
        body: badBody
      });
      assert.equal(r.status, 400, `Expected 400 for bad reorder payload ${JSON.stringify(badBody)}, got ${r.status}`);
    }

    const slidesAfter = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    assert.deepEqual(slidesAfter.map((s) => s.id), ids, 'Invalid reorder must leave slide order unchanged');
  });

  it('T2-R3-04: Inactive slide (isActive: false) stays in Admin API but is excluded from Storefront', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const hiddenTitle = `Hidden Draft Slide ${uid('HID')}`;
    const createRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        titleEn: hiddenTitle,
        image: '/images/hero/hero-slide-1.jpg',
        isActive: false
      }
    });
    assert.equal(createRes.status, 201);
    const slideId = createRes.data.slide.id;

    const adminSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    assert.ok(adminSlides.some((s) => s.id === slideId), 'Admin endpoint must still return inactive slide');

    const publicSlides = (await apiRequest(baseUrl, '/api/hero-slides')).data;
    assert.ok(!publicSlides.some((s) => s.id === slideId), 'Public /api/hero-slides must exclude inactive slide');

    await page.goto(`${baseUrl}/`);
    for (let i = 0; i < publicSlides.length; i++) {
      const h1 = await page.getText('h1');
      assert.ok(!h1.includes(hiddenTitle), 'Inactive slide must not render on Storefront HeroSlider');
      if (publicSlides.length > 1) {
        await page.clickSelector('button[aria-label="Next Slide"]');
        await new Promise((r) => setTimeout(r, 120));
      }
    }
    page.assertNoPageErrors('T2-R3-04');
  });

  it('T2-R3-05: Zero active slides resilience — Storefront loads cleanly without TypeError', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const slides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;

    for (const s of slides) {
      const upd = await apiRequest(baseUrl, `/api/admin/hero-slides/${s.id}`, {
        method: 'PUT',
        token,
        body: { isActive: false }
      });
      assert.equal(upd.status, 200);
    }

    const publicEmpty = await apiRequest(baseUrl, '/api/hero-slides');
    assert.equal(publicEmpty.status, 200);
    assert.deepEqual(publicEmpty.data, []);

    await page.goto(`${baseUrl}/`);
    const rootLen = await page.eval(() => document.getElementById('root')?.innerHTML.trim().length || 0);
    assert.ok(rootLen > 200, 'Storefront must still render gracefully with 0 active slides');
    page.assertNoPageErrors('T2-R3-05');

    // Re-activate slide 0 and verify recovery
    await apiRequest(baseUrl, `/api/admin/hero-slides/${slides[0].id}`, {
      method: 'PUT',
      token,
      body: { isActive: true }
    });
    await page.reload();
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slides[0].titleEn] });
    page.assertNoPageErrors('T2-R3-05-restore');
  });

  it('T2-R3-06: Non-existent Hero Slide ID on PUT/DELETE returns 404', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const putRes = await apiRequest(baseUrl, '/api/admin/hero-slides/missing-slide-id', {
      method: 'PUT',
      token,
      body: { titleEn: 'Nope' }
    });
    assert.equal(putRes.status, 404);

    const delRes = await apiRequest(baseUrl, '/api/admin/hero-slides/missing-slide-id', {
      method: 'DELETE',
      token
    });
    assert.equal(delRes.status, 404);
  });

  // ===========================================================================
  // R4 Boundary & Corner Cases (6 tests)
  // ===========================================================================

  it('T2-R4-01: Unauthorized Size Chart mutations return 401/403', async () => {
    const { baseUrl } = getHarness();
    const validBody = {
      nameEn: 'Unauth Chart',
      columns: [{ key: 'size', labelEn: 'Size' }],
      rows: []
    };
    assert.equal((await apiRequest(baseUrl, '/api/admin/size-charts', { method: 'POST', body: validBody })).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/size-charts', { method: 'POST', token: 'bad', body: validBody })).status, 403);
    assert.equal((await apiRequest(baseUrl, '/api/admin/size-charts/katua', { method: 'PUT', body: validBody })).status, 401);
    assert.equal((await apiRequest(baseUrl, '/api/admin/size-charts/katua', { method: 'DELETE', token: 'bad' })).status, 403);
  });

  it('T2-R4-02: Invalid Size Chart payload (empty nameEn, empty columns, invalid column) returns 400', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    for (const badBody of [
      { nameEn: '', columns: [{ key: 'size', labelEn: 'Size' }], rows: [] },
      { nameEn: 'No Columns', columns: [], rows: [] },
      { nameEn: 'Bad Column', columns: [{ key: '', labelEn: 'Chest' }], rows: [] },
      { nameEn: 'Bad Column 2', columns: [{ key: 'chest', labelEn: '' }], rows: [] }
    ]) {
      const r = await apiRequest(baseUrl, '/api/admin/size-charts', {
        method: 'POST',
        token,
        body: badBody
      });
      assert.equal(r.status, 400, `Expected 400 for invalid chart ${JSON.stringify(badBody)}, got ${r.status}`);
    }

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Size.*Chart/i);
    await page.clickByText(/Add.*Chart|New.*Chart|Create.*Chart/i, { selector: 'button' });
    const countBefore = (await apiRequest(baseUrl, '/api/size-charts')).data.length;
    await page.fillByLabel(/Chart Name|Name \(English\)|Title/i, '', { scopeSelector: '.fixed.inset-0.z-50 form, main form' });
    await page.clickByText(/Save|Create.*Chart/i, {
      scopeSelector: '.fixed.inset-0.z-50 form, main form',
      selector: 'button[type="submit"]'
    });
    await new Promise((r) => setTimeout(r, 200));
    const countAfter = (await apiRequest(baseUrl, '/api/size-charts')).data.length;
    assert.equal(countAfter, countBefore, 'Empty chart name must not save from UI');
    page.assertNoPageErrors('T2-R4-02');
  });

  it('T2-R4-03: Empty rows & sparse row cells render cleanly in SizeGuideModal without "undefined"', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const sparseRes = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'sparse-test',
        nameEn: 'Sparse Measurements',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'chest', labelEn: 'Chest' },
          { key: 'pocket', labelEn: 'Pocket' }
        ],
        rows: [
          { size: '3XL', chest: '50"' } // pocket intentionally omitted
        ]
      }
    });
    assert.equal(sparseRes.status, 201);

    const emptyRowsRes = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'empty-rows-test',
        nameEn: 'Empty Rows Chart',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'chest', labelEn: 'Chest' }
        ],
        rows: []
      }
    });
    assert.equal(emptyRowsRes.status, 201);

    await page.goto(`${baseUrl}/`);
    await openSizeGuideFromNavbar(page);

    await clickSizeGuideTab(page, /Sparse Measurements/i);
    const sparseTbl = await readActiveSizeGuideTable(page);
    assert.ok(!/undefined/i.test(sparseTbl.modalText), 'Sparse cell must not render "undefined"');
    assert.equal(sparseTbl.rows[0][0], '3XL');

    await clickSizeGuideTab(page, /Empty Rows Chart/i);
    const emptyTbl = await readActiveSizeGuideTable(page);
    assert.ok(emptyTbl.headers.includes('Chest') || emptyTbl.headers.some((h) => /Chest/i.test(h)));
    page.assertNoPageErrors('T2-R4-03');
  });

  it('T2-R4-04: Non-existent Size Chart ID on GET/PUT/DELETE returns 404', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    assert.equal((await apiRequest(baseUrl, '/api/size-charts/nonexistent-chart')).status, 404);
    assert.equal(
      (await apiRequest(baseUrl, '/api/admin/size-charts/nonexistent-chart', {
        method: 'PUT',
        token,
        body: { nameEn: 'Nope', columns: [{ key: 'size', labelEn: 'Size' }], rows: [] }
      })).status,
      404
    );
    assert.equal((await apiRequest(baseUrl, '/api/admin/size-charts/nonexistent-chart', { method: 'DELETE', token })).status, 404);
  });

  it('T2-R4-05: Duplicate chart id/garmentType never silently overwrites existing katua chart', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const origKatua = (await apiRequest(baseUrl, '/api/size-charts/katua')).data;
    assert.ok(origKatua && origKatua.nameEn);

    const dupRes = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        id: 'katua',
        garmentType: 'katua',
        nameEn: 'Hijacked Katua Name',
        columns: [{ key: 'size', labelEn: 'Size' }],
        rows: [{ size: '3XL' }]
      }
    });

    assert.ok([201, 400, 409].includes(dupRes.status), `Unexpected status ${dupRes.status}`);
    if (dupRes.status === 201) {
      assert.notEqual(dupRes.data.chart.id, 'katua', 'Duplicate chart creation must not overwrite id="katua"');
    }

    const afterKatua = (await apiRequest(baseUrl, '/api/size-charts/katua')).data;
    assert.equal(afterKatua.nameEn, origKatua.nameEn, 'Original katua chart must remain untouched');
  });

  it('T2-R4-06: Zero size charts resilience — SizeGuideModal opens without crashing', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const charts = (await apiRequest(baseUrl, '/api/size-charts')).data;

    for (const c of charts) {
      const del = await apiRequest(baseUrl, `/api/admin/size-charts/${c.id}`, { method: 'DELETE', token });
      assert.equal(del.status, 200);
    }
    assert.deepEqual((await apiRequest(baseUrl, '/api/size-charts')).data, []);

    await page.goto(`${baseUrl}/`);
    await openSizeGuideFromNavbar(page);
    const tbl = await readActiveSizeGuideTable(page);
    assert.ok(tbl && tbl.modalText.length > 20, 'SizeGuideModal must render graceful empty/fallback view when 0 charts exist');
    page.assertNoPageErrors('T2-R4-06');
  });
});
