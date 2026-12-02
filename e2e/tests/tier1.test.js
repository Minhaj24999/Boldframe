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
  createProductViaUi,
  clickAdminProductAction,
  openProductDetailsByTitle,
  getProductModalSizeButtons,
  closeTopModal,
  openSizeGuideFromNavbar,
  clickSizeGuideTab,
  readActiveSizeGuideTable,
  fillSlideForm,
  clickAdminCardButton,
  confirmInlineDeleteIfPresent,
  editSizeChartMatrixInUi
} = require('../lib/helpers');

let page = null;

describe('Tier 1 — Feature Coverage (Happy Paths: R1–R4)', () => {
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
  // R1: Dynamic Category, Sub-Category, and Season Dropdowns ("Others / Add New")
  // ===========================================================================

  it('T1-R1-01: Seeded taxonomy API & Admin product dropdowns include "Others / Add New"', async () => {
    const { baseUrl } = getHarness();

    const taxRes = await apiRequest(baseUrl, '/api/taxonomy');
    assert.equal(taxRes.status, 200, `GET /api/taxonomy expected 200, got ${taxRes.status}`);
    assert.ok(Array.isArray(taxRes.data?.categories), 'taxonomy.categories must be an array');
    assert.ok(Array.isArray(taxRes.data?.subCategories), 'taxonomy.subCategories must be an array');
    assert.ok(Array.isArray(taxRes.data?.seasons), 'taxonomy.seasons must be an array');

    const catVals = taxRes.data.categories.map((c) => c.value);
    assert.ok(catVals.includes('mens') && catVals.includes('womens'), `Expected mens & womens categories, got ${catVals}`);
    assert.ok(taxRes.data.subCategories.length >= 10, `Expected >= 10 seeded subCategories, got ${taxRes.data.subCategories.length}`);
    const seasonVals = taxRes.data.seasons.map((s) => s.value);
    assert.ok(seasonVals.includes('summer') && seasonVals.includes('winter'), `Expected summer & winter seasons, got ${seasonVals}`);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const catOpts = await getProductModalSelectOptions(page, /^Category/i);
    const subOpts = await getProductModalSelectOptions(page, /Sub-Category/i);
    const seasonOpts = await getProductModalSelectOptions(page, /Season/i);

    assert.ok(catOpts.some((o) => /other|add new/i.test(o.text)), 'Category dropdown missing "Others / Add New" option');
    assert.ok(subOpts.some((o) => /other|add new/i.test(o.text)), 'Sub-Category dropdown missing "Others / Add New" option');
    assert.ok(seasonOpts.some((o) => /other|add new/i.test(o.text)), 'Season dropdown missing "Others / Add New" option');
    assert.ok(catOpts.some((o) => /men/i.test(o.text)) && catOpts.some((o) => /women/i.test(o.text)), 'Category dropdown missing seeded options');
    page.assertNoPageErrors('T1-R1-01');
  });

  it('T1-R1-02: Add custom Category via Admin UI "Others / Add New" and persist across reload', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const resp = await addTaxonomyViaProductModalUi(page, {
      fieldLabelRegex: /^Category/i,
      nameEn: 'Unisex',
      nameBn: 'ইউনিসেক্স'
    });
    assert.equal(resp.status, 201, `Expected 201 from POST /api/admin/taxonomy, got ${resp.status}: ${resp.bodyText}`);
    assert.equal(resp.json?.item?.value, 'unisex');

    const optsBeforeReload = await getProductModalSelectOptions(page, /^Category/i);
    assert.ok(optsBeforeReload.some((o) => o.value === 'unisex' || /Unisex/i.test(o.text)), 'Unisex missing from dropdown after save');

    await page.reload();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const optsAfterReload = await getProductModalSelectOptions(page, /^Category/i);
    assert.ok(optsAfterReload.some((o) => o.value === 'unisex' || /Unisex/i.test(o.text)), 'Unisex did not persist after reload');
    page.assertNoPageErrors('T1-R1-02');
  });

  it('T1-R1-03: Add custom Sub-Category ("Fotua") via Admin UI and persist across reload', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const resp = await addTaxonomyViaProductModalUi(page, {
      fieldLabelRegex: /Sub-Category/i,
      nameEn: 'Fotua',
      nameBn: 'ফতুয়া'
    });
    assert.equal(resp.status, 201, `Expected 201 from POST /api/admin/taxonomy, got ${resp.status}: ${resp.bodyText}`);
    assert.equal(resp.json?.item?.value, 'fotua');

    await page.reload();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const subOpts = await getProductModalSelectOptions(page, /Sub-Category/i);
    assert.ok(subOpts.some((o) => o.value === 'fotua' || /Fotua/i.test(o.text)), 'Fotua did not persist in Sub-Category dropdown');
    page.assertNoPageErrors('T1-R1-03');
  });

  it('T1-R1-04: Add custom Season ("All-Season") via Admin UI and persist across reload', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const resp = await addTaxonomyViaProductModalUi(page, {
      fieldLabelRegex: /Season/i,
      nameEn: 'All-Season',
      nameBn: 'সব ঋতু'
    });
    assert.equal(resp.status, 201, `Expected 201 from POST /api/admin/taxonomy, got ${resp.status}: ${resp.bodyText}`);
    assert.equal(resp.json?.item?.value, 'all-season');

    await page.reload();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    const seasonOpts = await getProductModalSelectOptions(page, /Season/i);
    assert.ok(seasonOpts.some((o) => o.value === 'all-season' || /All-Season/i.test(o.text)), 'All-Season did not persist in Season dropdown');
    page.assertNoPageErrors('T1-R1-04');
  });

  it('T1-R1-05: Custom taxonomy options appear on Storefront filters/navigation and filter matching product', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    for (const item of [
      { type: 'categories', labelEn: 'Unisex', labelBn: 'ইউনিসেক্স' },
      { type: 'subCategories', labelEn: 'Fotua', labelBn: 'ফতুয়া', category: 'unisex' },
      { type: 'seasons', labelEn: 'All-Season', labelBn: 'সব ঋতু' }
    ]) {
      const r = await apiRequest(baseUrl, '/api/admin/taxonomy', { method: 'POST', token, body: item });
      assert.equal(r.status, 201, `Failed seeding taxonomy ${item.labelEn}: ${r.rawText}`);
    }

    const title = `Heritage Unisex Fotua ${uid('R1')}`;
    const prodRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-FT'),
        titleEn: title,
        category: 'unisex',
        subCategory: 'fotua',
        season: 'all-season',
        price: 1550,
        sizeType: 'letter',
        startSize: '4XL',
        endSize: '8XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(prodRes.status, 201, `Create product failed: ${prodRes.rawText}`);

    const filteredApi = await apiRequest(baseUrl, '/api/products?category=unisex&subCategory=fotua&season=all-season');
    assert.equal(filteredApi.status, 200);
    assert.ok(filteredApi.data.some((p) => (p.titleEn || p.title) === title), 'API filter did not return custom taxonomy product');

    await page.goto(`${baseUrl}/`);
    await page.reload();

    // Check CategoryDrawer exposes custom taxonomy
    await page.clickSelector('button[aria-label="Open Categories Menu"]');
    await page.waitFor(() => /Unisex/i.test(document.body.innerText || ''));
    const drawerText = await page.getText('.fixed.inset-0.z-50');
    assert.match(drawerText, /Unisex/i, 'CategoryDrawer missing custom Unisex category');

    // Expand Unisex accordion in CategoryDrawer and select "All Unisex"
    await page.clickByText(/^Unisex$/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/All Unisex/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.waitFor((t) => document.body.innerText.includes(t), { args: [title] });

    const showcaseText = await page.getText('#featured-showcase-section');
    assert.ok(showcaseText.includes(title), 'Storefront did not filter to custom taxonomy product');
    assert.match(showcaseText, /Unisex|All/i, 'FeaturedShowcase tabs should reflect custom taxonomy');
    page.assertNoPageErrors('T1-R1-05');
  });

  it('T1-R1-06: Category alias compatibility (men/mens, women/womens) & taxonomy deletion', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const menRes = await apiRequest(baseUrl, '/api/products?category=men');
    const mensRes = await apiRequest(baseUrl, '/api/products?category=mens');
    assert.equal(menRes.status, 200);
    assert.equal(mensRes.status, 200);
    assert.ok(mensRes.data.length > 0, 'Expected non-empty mens products');
    assert.deepEqual(
      menRes.data.map((p) => p.id).sort(),
      mensRes.data.map((p) => p.id).sort(),
      'GET /api/products?category=men and ?category=mens must return identical products'
    );

    const womenRes = await apiRequest(baseUrl, '/api/products?category=women');
    const womensRes = await apiRequest(baseUrl, '/api/products?category=womens');
    assert.deepEqual(
      womenRes.data.map((p) => p.id).sort(),
      womensRes.data.map((p) => p.id).sort(),
      'GET /api/products?category=women and ?category=womens must return identical products'
    );

    const addRes = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'subCategories', labelEn: 'Temp Wear' }
    });
    assert.equal(addRes.status, 201);
    const delRes = await apiRequest(baseUrl, `/api/admin/taxonomy/subCategories/${addRes.data.item.value}`, {
      method: 'DELETE',
      token
    });
    assert.equal(delRes.status, 200, `Expected 200 on DELETE taxonomy, got ${delRes.status}`);

    const afterTax = await apiRequest(baseUrl, '/api/taxonomy');
    assert.ok(!afterTax.data.subCategories.some((s) => s.value === 'temp-wear'), 'Deleted taxonomy still present in GET /api/taxonomy');

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    const subOpts = await getProductModalSelectOptions(page, /Sub-Category/i);
    assert.ok(!subOpts.some((o) => o.value === 'temp-wear'), 'Deleted taxonomy still present in Admin dropdown');
    page.assertNoPageErrors('T1-R1-06');
  });

  // ===========================================================================
  // R2: Per-Product Size Range Selection (Start Size & End Size)
  // ===========================================================================

  it('T1-R2-01: Create product with letter size subset 3XL–7XL across Admin & Storefront', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);

    const title = `Subset Katua ${uid('3XL7XL')}`;
    const createResp = await createProductViaUi(page, {
      sku: uid('BF-S1'),
      titleEn: title,
      category: 'mens',
      subCategory: 'katua',
      season: 'summer',
      price: 1350,
      image: '/images/products/bf-katua-01.jpg',
      sizeType: 'letter',
      startSize: '3XL',
      endSize: '7XL'
    });

    assert.equal(createResp.status, 201, `Expected 201 creating 3XL-7XL product, got ${createResp.status}: ${createResp.bodyText}`);
    const p = createResp.json?.product;
    assert.deepEqual(p.sizes, ['3XL', '4XL', '5XL', '6XL', '7XL']);
    assert.deepEqual(Object.keys(p.sizeStock), ['3XL', '4XL', '5XL', '6XL', '7XL']);

    await goToStorefront(page, baseUrl);
    await page.reload();
    await openProductDetailsByTitle(page, title);

    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['3XL', '4XL', '5XL', '6XL', '7XL']);
    page.assertNoPageErrors('T1-R2-01');
  });

  it('T1-R2-02: Create product with upper letter subset 7XL–14XL and verify size filtering', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);

    const title = `Upper Cut Panjabi ${uid('7XL14XL')}`;
    const createResp = await createProductViaUi(page, {
      sku: uid('BF-S2'),
      titleEn: title,
      category: 'mens',
      subCategory: 'panjabi',
      season: 'summer',
      price: 1650,
      image: '/images/products/bf-katua-02.jpg',
      sizeType: 'letter',
      startSize: '7XL',
      endSize: '14XL'
    });
    assert.equal(createResp.status, 201);
    assert.deepEqual(createResp.json?.product?.sizes, ['7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL']);

    await goToStorefront(page, baseUrl);
    await page.reload();

    // Filter by 3XL -> product must be excluded
    await page.clickByText(/^3XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await new Promise((r) => setTimeout(r, 300));
    let showcase = await page.getText('#featured-showcase-section');
    assert.ok(!showcase.includes(title), '7XL-14XL product should NOT appear under 3XL filter');

    // Filter by 10XL -> product must appear
    await page.clickByText(/^10XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [title] });

    await page.clickByText(/Clear Filter/i, { scopeSelector: '#size-filter-section', selector: 'button' });
    await openProductDetailsByTitle(page, title);
    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL']);
    page.assertNoPageErrors('T1-R2-02');
  });

  it('T1-R2-03: Create product with numeric/waist size range 44–56 and verify Storefront modal', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);

    const title = `Numeric Waist Chino ${uid('4456')}`;
    const createResp = await createProductViaUi(page, {
      sku: uid('BF-N1'),
      titleEn: title,
      category: 'mens',
      subCategory: 'pants',
      season: 'summer',
      price: 1750,
      image: '/images/products/bf-katua-01.jpg',
      sizeType: 'numeric',
      startSize: '44',
      endSize: '56'
    });
    assert.equal(createResp.status, 201, `Numeric product creation failed: ${createResp.bodyText}`);
    const p = createResp.json?.product;
    assert.ok(['numeric', 'waist'].includes(p.sizeType), `Expected numeric/waist sizeType, got ${p.sizeType}`);
    assert.deepEqual(p.sizes, ['44', '46', '48', '50', '52', '54', '56']);

    await goToStorefront(page, baseUrl);
    await page.reload();
    await openProductDetailsByTitle(page, title);

    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['44', '46', '48', '50', '52', '54', '56']);

    const modalText = await page.getText('.fixed.inset-0.z-50');
    assert.doesNotMatch(modalText, /Select Size \(3XL\s*[–-]\s*14XL\)/i, 'Numeric product modal must not hardcode "Select Size (3XL – 14XL)"');
    page.assertNoPageErrors('T1-R2-03');
  });

  it('T1-R2-04: Single-size inclusive range (startSize === endSize) for letter & numeric', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const numSingle = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-1N'),
        titleEn: `Single Waist 52 ${uid()}`,
        category: 'mens',
        subCategory: 'pants',
        price: 1600,
        sizeType: 'numeric',
        startSize: '52',
        endSize: '52',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(numSingle.status, 201);
    assert.deepEqual(numSingle.data?.product?.sizes, ['52']);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    const title = `Single 6XL Tee ${uid('1L')}`;
    const letterSingle = await createProductViaUi(page, {
      sku: uid('BF-1L'),
      titleEn: title,
      category: 'mens',
      subCategory: 'tshirt',
      price: 950,
      image: '/images/products/bf-katua-01.jpg',
      sizeType: 'letter',
      startSize: '6XL',
      endSize: '6XL'
    });
    assert.equal(letterSingle.status, 201);
    assert.deepEqual(letterSingle.json?.product?.sizes, ['6XL']);

    await goToStorefront(page, baseUrl);
    await page.reload();
    await openProductDetailsByTitle(page, title);
    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['6XL']);
    page.assertNoPageErrors('T1-R2-04');
  });

  it('T1-R2-05: Range-aware 1-click size stock toggle disables size on Storefront & omits from filter', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const title = `Stock Toggle Katua ${uid('STK')}`;
    const createRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-ST'),
        titleEn: title,
        category: 'mens',
        subCategory: 'katua',
        season: 'summer',
        price: 1290,
        sizeType: 'letter',
        startSize: '3XL',
        endSize: '7XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(createRes.status, 201);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);

    const stockResp = await page.captureResponse(/\/api\/admin\/products\/.*\/stock/, 'PATCH', async () => {
      await clickAdminCardButton(page, title, /^5XL\b/);
    });
    assert.equal(stockResp.status, 200, `Stock toggle failed: ${stockResp.bodyText}`);
    assert.equal(stockResp.json?.product?.sizeStock?.['5XL'], false);

    await goToStorefront(page, baseUrl);
    await page.reload();

    // ChestSizeFilter 5XL should exclude it; 4XL should include it
    await page.clickByText(/^5XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await new Promise((r) => setTimeout(r, 300));
    let showcase = await page.getText('#featured-showcase-section');
    assert.ok(!showcase.includes(title), 'Out-of-stock 5XL product should not appear under 5XL filter');

    await page.clickByText(/^4XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [title] });

    await page.clickByText(/Clear Filter/i, { scopeSelector: '#size-filter-section', selector: 'button' });
    await openProductDetailsByTitle(page, title);
    const pills = await getProductModalSizeButtons(page);
    const pill5 = pills.find((x) => x.size === '5XL');
    const pill4 = pills.find((x) => x.size === '4XL');
    assert.ok(pill5 && pill5.disabled === true, '5XL must be disabled in ProductModal');
    assert.ok(pill4 && pill4.disabled === false, '4XL must remain enabled in ProductModal');
    page.assertNoPageErrors('T1-R2-05');
  });

  it('T1-R2-06: Edit product size range (3XL–7XL -> 4XL–8XL) preserves retained sizeStock', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const title = `Editable Range Shirt ${uid('EDT')}`;
    const createRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-ED'),
        titleEn: title,
        category: 'mens',
        subCategory: 'shirts',
        price: 1450,
        sizeType: 'letter',
        startSize: '3XL',
        endSize: '7XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(createRes.status, 201);
    const prodId = createRes.data.product.id;

    // Mark 5XL out of stock
    const patchRes = await apiRequest(baseUrl, `/api/admin/products/${prodId}/stock`, {
      method: 'PATCH',
      token,
      body: { size: '5XL', inStock: false }
    });
    assert.equal(patchRes.status, 200);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await clickAdminProductAction(page, title, 'edit');
    await page.waitFor(() => Boolean(document.querySelector('.fixed.inset-0.z-50 form')));

    await setProductSizeControls(page, { startSize: '4XL', endSize: '8XL' });
    const putResp = await page.captureResponse(`/api/admin/products/${prodId}`, 'PUT', async () => {
      await page.clickByText(/Save|Update/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
    });
    assert.equal(putResp.status, 200, `Expected 200 on PUT product, got ${putResp.status}: ${putResp.bodyText}`);
    const updated = putResp.json?.product;
    assert.deepEqual(updated.sizes, ['4XL', '5XL', '6XL', '7XL', '8XL']);
    assert.equal(updated.sizeStock['5XL'], false, 'Retained size 5XL out-of-stock must be preserved');
    assert.equal(updated.sizeStock['8XL'], true, 'New size 8XL must default to inStock: true');
    assert.equal(updated.sizeStock['3XL'], undefined, 'Removed size 3XL must be deleted from sizeStock');

    await goToStorefront(page, baseUrl);
    await page.reload();
    await openProductDetailsByTitle(page, title);
    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['4XL', '5XL', '6XL', '7XL', '8XL']);
    assert.equal(pills.find((x) => x.size === '5XL')?.disabled, true);
    page.assertNoPageErrors('T1-R2-06');
  });

  // ===========================================================================
  // R3: Admin Hero Slider & Offer/Promotion Management
  // ===========================================================================

  it('T1-R3-01: Seeded Hero Slides API & Storefront carousel controls cycle active slides', async () => {
    const { baseUrl } = getHarness();
    const res = await apiRequest(baseUrl, '/api/hero-slides');
    assert.equal(res.status, 200, `GET /api/hero-slides expected 200, got ${res.status}`);
    assert.ok(Array.isArray(res.data) && res.data.length >= 3, `Expected >= 3 seeded slides, got ${res.data?.length}`);
    for (let i = 1; i < res.data.length; i++) {
      assert.ok(res.data[i - 1].order <= res.data[i].order, 'Slides must be sorted by order');
    }

    await page.goto(`${baseUrl}/`);
    const slide0Title = res.data[0].titleEn;
    const slide1Title = res.data[1].titleEn;
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slide0Title] });

    await page.clickSelector('button[aria-label="Next Slide"]');
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slide1Title] });

    await page.clickSelector('button[aria-label="Go to slide 3"]');
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [res.data[2].titleEn] });
    page.assertNoPageErrors('T1-R3-01');
  });

  it('T1-R3-02: Create Promotional Offer slide in Admin & render dynamically on Storefront', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);

    const promoTitle = `Winter Clearance Sale ${uid('PR')}`;
    await page.clickByText(/Add.*Slide|New.*Slide|Create.*Slide/i, { selector: 'button' });
    await fillSlideForm(page, {
      slideType: 'promo',
      titleEn: promoTitle,
      descEn: 'Save 25% on all winter hoodies and overshirts.',
      image: '/images/hero/hero-slide-1.jpg',
      offerBadgeEn: '25% OFF',
      offerDetailsEn: 'Extra savings on 3XL-14XL',
      promoCode: 'BOLD25',
      ctaEn: 'Shop Offer',
      ctaLink: '?season=winter',
      isActive: true
    });

    const resp = await page.captureResponse('/api/admin/hero-slides', 'POST', async () => {
      await page.clickByText(/Save|Create.*Slide|Add.*Slide/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"]'
      });
    });
    assert.equal(resp.status, 201, `Create slide failed: ${resp.bodyText}`);
    assert.equal(resp.json?.slide?.promoCode, 'BOLD25');

    await goToStorefront(page, baseUrl);
    await page.reload();

    // Cycle slides until promoTitle appears
    const totalSlides = (await apiRequest(baseUrl, '/api/hero-slides')).data.length;
    let found = false;
    for (let i = 0; i < totalSlides; i++) {
      const h1Text = await page.getText('h1');
      if (h1Text.includes(promoTitle)) {
        found = true;
        break;
      }
      await page.clickSelector('button[aria-label="Next Slide"]');
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(found, `Created promo slide "${promoTitle}" not rendered in Storefront HeroSlider`);

    const heroText = await page.eval(() => document.querySelector('h1')?.closest('div.relative.overflow-hidden')?.innerText || document.body.innerText);
    assert.match(heroText, /25% OFF|BOLD25/i, 'Promo badge/code missing from rendered HeroSlider');
    assert.match(heroText, /Shop Offer/i, 'CTA label missing from rendered HeroSlider');
    page.assertNoPageErrors('T1-R3-02');
  });

  it('T1-R3-03: Create Hot Product Spotlight slide & verify persistence', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);

    const title = `Hot Spotlight Katua ${uid('HOT')}`;
    await page.clickByText(/Add.*Slide|New.*Slide|Create.*Slide/i, { selector: 'button' });
    await fillSlideForm(page, {
      slideType: 'hot',
      titleEn: title,
      descEn: 'Most requested breathable cotton katua.',
      image: '/images/hero/hero-slide-2.jpg',
      spotlightProductId: 'bf-katua-01',
      spotlightLabelEn: 'Best Seller',
      ctaEn: 'View Spotlight',
      isActive: true
    });

    const resp = await page.captureResponse('/api/admin/hero-slides', 'POST', async () => {
      await page.clickByText(/Save|Create.*Slide|Add.*Slide/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"]'
      });
    });
    assert.equal(resp.status, 201, `Create hot slide failed: ${resp.bodyText}`);
    assert.equal(resp.json?.slide?.slideType, 'hot');

    await page.reload();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);
    const adminText = await page.getText('main');
    assert.ok(adminText.includes(title), 'Hot spotlight slide did not persist in Admin after reload');

    await goToStorefront(page, baseUrl);
    const slides = (await apiRequest(baseUrl, '/api/hero-slides')).data;
    const targetIdx = slides.findIndex((s) => s.titleEn === title);
    assert.ok(targetIdx >= 0, 'Hot spotlight slide missing from public /api/hero-slides');
    await page.clickSelector(`button[aria-label="Go to slide ${targetIdx + 1}"]`);
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [title] });
    page.assertNoPageErrors('T1-R3-03');
  });

  it('T1-R3-04: Edit Hero Slide fields & image URL and verify Storefront updates', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const createRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        titleEn: 'Original Campaign Slide',
        image: '/images/hero/hero-slide-1.jpg',
        slideType: 'promo',
        offerDetailsEn: '10% Off',
        ctaEn: 'Shop Now'
      }
    });
    assert.equal(createRes.status, 201);
    const slideId = createRes.data.slide.id;

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);
    await clickAdminCardButton(page, 'Original Campaign Slide', /Edit/i);

    const updatedTitle = `Updated Eid Mega Offer ${uid('ED')}`;
    await fillSlideForm(page, {
      titleEn: updatedTitle,
      image: '/images/hero/hero-slide-2.jpg',
      offerDetailsEn: 'Flat 30% Off',
      ctaEn: 'Claim Deal'
    });

    const putResp = await page.captureResponse(`/api/admin/hero-slides/${slideId}`, 'PUT', async () => {
      await page.clickByText(/Save|Update/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"], button'
      });
    });
    assert.equal(putResp.status, 200, `Expected 200 on PUT hero-slide, got ${putResp.status}`);
    assert.equal(putResp.json?.slide?.titleEn, updatedTitle);

    await goToStorefront(page, baseUrl);
    await page.reload();
    const slides = (await apiRequest(baseUrl, '/api/hero-slides')).data;
    const idx = slides.findIndex((s) => s.id === slideId);
    assert.ok(idx >= 0);
    await page.clickSelector(`button[aria-label="Go to slide ${idx + 1}"]`);
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [updatedTitle] });

    const imgSrc = await page.eval(() =>
      document.querySelector('h1')?.closest('section, div.relative.overflow-hidden, div.grid')?.querySelector('img')?.getAttribute('src') || ''
    );
    assert.ok(imgSrc.includes('hero-slide-2.jpg'), `Expected updated image hero-slide-2.jpg, got ${imgSrc}`);
    page.assertNoPageErrors('T1-R3-04');
  });

  it('T1-R3-05: Reorder Hero Slides in Admin and verify Storefront renders new order[0] first', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const movedTitle = `Priority First Slide ${uid('ORD')}`;
    const createRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        titleEn: movedTitle,
        image: '/images/hero/hero-slide-3.jpg',
        slideType: 'new',
        ctaEn: 'Explore First'
      }
    });
    assert.equal(createRes.status, 201);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);

    // Move slide up repeatedly until it reaches index 0
    for (let step = 0; step < 5; step++) {
      const slidesNow = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
      if (slidesNow[0]?.titleEn === movedTitle) break;
      const reorderResp = await page.captureResponse('/api/admin/hero-slides/reorder', 'PATCH', async () => {
        await clickAdminCardButton(page, movedTitle, /Up|▲|↑/i);
      });
      assert.equal(reorderResp.status, 200, `Reorder failed: ${reorderResp.bodyText}`);
    }

    const finalSlides = (await apiRequest(baseUrl, '/api/hero-slides')).data;
    assert.equal(finalSlides[0].titleEn, movedTitle, 'Moved slide must be at index 0');
    finalSlides.forEach((s, i) => assert.equal(s.order, i, 'Order must be contiguous 0..n-1'));

    await goToStorefront(page, baseUrl);
    await page.reload();
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [movedTitle] });
    page.assertNoPageErrors('T1-R3-05');
  });

  it('T1-R3-06: Delete Hero Slide in Admin, re-normalize order, and verify Storefront removal', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const doomedTitle = `Doomed Slide ${uid('DEL')}`;
    const createRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        titleEn: doomedTitle,
        image: '/images/hero/hero-slide-1.jpg'
      }
    });
    assert.equal(createRes.status, 201);
    const slideId = createRes.data.slide.id;

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);
    page.setDialogBehavior({ accept: true });

    const delResp = await page.captureResponse(`/api/admin/hero-slides/${slideId}`, 'DELETE', async () => {
      await clickAdminCardButton(page, doomedTitle, /Delete/i);
      await confirmInlineDeleteIfPresent(page);
    });
    assert.equal(delResp.status, 200, `Delete slide failed: ${delResp.bodyText}`);
    delResp.json.slides.forEach((s, i) => assert.equal(s.order, i, 'Remaining slides must re-normalize order 0..n-1'));

    await goToStorefront(page, baseUrl);
    await page.reload();
    const publicSlides = (await apiRequest(baseUrl, '/api/hero-slides')).data;
    assert.ok(!publicSlides.some((s) => s.id === slideId), 'Deleted slide still present in /api/hero-slides');
    const h1 = await page.getText('h1');
    assert.ok(!h1.includes(doomedTitle), 'Deleted slide rendered on Storefront');
    page.assertNoPageErrors('T1-R3-06');
  });

  // ===========================================================================
  // R4: Custom Garment Size Chart Management & Dynamic Size Guide
  // ===========================================================================

  it('T1-R4-01: Seeded Size Charts API & Storefront SizeGuideModal render all 4 garment tables', async () => {
    const { baseUrl } = getHarness();
    const res = await apiRequest(baseUrl, '/api/size-charts');
    assert.equal(res.status, 200, `GET /api/size-charts expected 200, got ${res.status}`);
    assert.ok(Array.isArray(res.data) && res.data.length >= 4, `Expected >= 4 seeded charts, got ${res.data?.length}`);

    const types = res.data.map((c) => c.garmentType || c.id);
    for (const expected of ['katua', 'jeans', 'cargo', 'tshirt']) {
      assert.ok(types.includes(expected), `Missing seeded chart "${expected}"`);
    }

    await page.goto(`${baseUrl}/`);
    await openSizeGuideFromNavbar(page);
    const tableInfo = await readActiveSizeGuideTable(page);
    assert.ok(tableInfo.tabs.length >= 4, `Expected >= 4 tabs in SizeGuideModal, got ${tableInfo.tabs}`);
    assert.ok(tableInfo.headers.length >= 4 && tableInfo.rows.length >= 6, 'SizeGuideModal table missing headers/rows');
    page.assertNoPageErrors('T1-R4-01');
  });

  it('T1-R4-02: Create custom garment Size Chart ("Fotua") in Admin and persist across reload', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Size.*Chart/i);

    await page.clickByText(/Add.*Chart|New.*Chart|Create.*Chart/i, { selector: 'button' });

    // Fill chart metadata & columns/rows via resilient form interaction
    await page.fillByLabel(/Chart Name|Name \(English\)|Title/i, 'Fotua (3XL–10XL)', { scopeSelector: '.fixed.inset-0.z-50 form, main form' });
    await page.fillByLabel(/Garment Type|Slug/i, 'fotua', { scopeSelector: '.fixed.inset-0.z-50 form, main form' });
    await page.selectByLabel(/Unit/i, 'inches', { scopeSelector: '.fixed.inset-0.z-50 form, main form' });

    // Draft starts with 3 columns & 2 rows: add 1 column -> 4 columns, add 1 row -> 3 rows
    await editSizeChartMatrixInUi(page, {
      addColumnCount: 1,
      columns: [
        { key: 'size', labelEn: 'Size' },
        { key: 'chest', labelEn: 'Chest' },
        { key: 'length', labelEn: 'Length' },
        { key: 'collar', labelEn: 'Collar' }
      ],
      addRowCount: 1,
      rows: [
        { index: 0, values: ['3XL', '50', '31', '17.5'] },
        { index: 1, values: ['5XL', '54', '32', '18.5'] },
        { index: 2, values: ['7XL', '58', '32.5', '19.5'] }
      ]
    });

    const resp = await page.captureResponse('/api/admin/size-charts', 'POST', async () => {
      await page.clickByText(/Save|Create.*Chart/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"]'
      });
    });
    assert.equal(resp.status, 201, `Create size chart failed: ${resp.bodyText}`);
    assert.equal(resp.json?.chart?.nameEn, 'Fotua (3XL–10XL)');

    await page.reload();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Size.*Chart/i);
    const adminText = await page.getText('main');
    assert.ok(adminText.includes('Fotua (3XL–10XL)'), 'Custom Fotua chart did not persist in Admin after reload');
    page.assertNoPageErrors('T1-R4-02');
  });

  it('T1-R4-03: Storefront SizeGuideModal renders custom chart from Navbar and ProductModal', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const postRes = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'fotua',
        nameEn: 'Fotua (3XL–10XL)',
        nameBn: 'ফতুয়া',
        unit: 'inches',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'chest', labelEn: 'Chest' },
          { key: 'length', labelEn: 'Length' },
          { key: 'collar', labelEn: 'Collar' }
        ],
        rows: [
          { size: '3XL', chest: '50"', length: '31"', collar: '17.5"' },
          { size: '5XL', chest: '54"', length: '32"', collar: '18.5"' }
        ]
      }
    });
    assert.equal(postRes.status, 201);

    await page.goto(`${baseUrl}/`);
    await page.reload();
    await openSizeGuideFromNavbar(page);
    await clickSizeGuideTab(page, /Fotua/i);

    const table = await readActiveSizeGuideTable(page);
    assert.ok(table.headers.some((h) => /Chest/i.test(h)) && table.headers.some((h) => /Collar/i.test(h)), `Unexpected headers: ${table.headers}`);
    assert.ok(table.rows.some((r) => r.includes('3XL') && r.some((c) => c.includes('17.5'))), 'Custom Fotua row values missing');

    await closeTopModal(page);
    // Also verify opening via ProductModal "View Measurement Chart"
    await page.clickByText(/Details/i, { scopeSelector: '#featured-showcase-section', selector: 'button' });
    await page.clickByText(/View Measurement Chart/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.waitFor(() => /Size Guide/i.test(document.body.innerText || ''));
    await clickSizeGuideTab(page, /Fotua/i);
    const table2 = await readActiveSizeGuideTable(page);
    assert.ok(table2.rows.some((r) => r.includes('5XL')), 'Fotua chart missing when opened from ProductModal');
    page.assertNoPageErrors('T1-R4-03');
  });

  it('T1-R4-04: Edit custom Size Chart columns, rows & notes and verify Storefront updates', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const created = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'fotua',
        nameEn: 'Fotua Custom Edit',
        unit: 'inches',
        noteEn: 'Initial tolerance note',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'chest', labelEn: 'Chest' },
          { key: 'length', labelEn: 'Length' }
        ],
        rows: [
          { size: '3XL', chest: '50"', length: '31"' }
        ]
      }
    });
    assert.equal(created.status, 201);
    const chartId = created.data.chart.id;

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Size.*Chart/i);
    await page.clickByText(/Fotua Custom Edit/i, { scopeSelector: 'main', selector: 'button' });
    await page.waitFor(() => /Editing:\s*Fotua Custom Edit/i.test(document.querySelector('main')?.innerText || ''));

    await page.fillByLabel(/Measurement Note \(English\)|Note/i, 'Updated ±0.25" artisan tolerance', { scopeSelector: '.fixed.inset-0.z-50 form, main form' });

    // Add 4th column "Pocket" + add 2nd row "8XL" via UI editor
    await editSizeChartMatrixInUi(page, {
      addColumnCount: 1,
      columns: [
        { key: 'size', labelEn: 'Size' },
        { key: 'chest', labelEn: 'Chest' },
        { key: 'length', labelEn: 'Length' },
        { key: 'pocket', labelEn: 'Pocket' }
      ],
      addRowCount: 1,
      rows: [
        { index: 1, values: ['8XL', '60"', '33"', '6"'] }
      ]
    });

    const putResp = await page.captureResponse(`/api/admin/size-charts/${chartId}`, 'PUT', async () => {
      await page.clickByText(/Save|Update/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"]'
      });
    });
    assert.equal(putResp.status, 200, `Expected 200 on PUT size-chart, got ${putResp.status}: ${putResp.bodyText}`);
    assert.equal(putResp.json?.chart?.noteEn, 'Updated ±0.25" artisan tolerance', 'Edited noteEn did not persist in PUT response');

    await goToStorefront(page, baseUrl);
    await page.reload();
    await openSizeGuideFromNavbar(page);
    await clickSizeGuideTab(page, /Fotua Custom Edit/i);
    const table = await readActiveSizeGuideTable(page);
    assert.ok(table.modalText.includes('Updated ±0.25" artisan tolerance'), 'Edited noteEn missing from SizeGuideModal');
    assert.ok(table.headers.some((h) => /Pocket/i.test(h)), `Edited Pocket column missing from Storefront headers: ${table.headers}`);
    assert.ok(table.rows.some((r) => r.includes('8XL')), `Added 8XL row missing from Storefront rows`);
    page.assertNoPageErrors('T1-R4-04');
  });

  it('T1-R4-05: Heterogeneous chart tab switching renders exact per-chart columns without stale cells', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'fotua',
        nameEn: 'Compact Fotua',
        unit: 'inches',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'chest', labelEn: 'Chest' },
          { key: 'length', labelEn: 'Length' }
        ],
        rows: [
          { size: '4XL', chest: '52"', length: '31.5"' }
        ]
      }
    });

    const charts = (await apiRequest(baseUrl, '/api/size-charts')).data;
    const katuaChart = charts.find((c) => c.garmentType === 'katua' || c.id === 'katua');
    const cargoChart = charts.find((c) => c.garmentType === 'cargo' || c.id === 'cargo');
    const fotuaChart = charts.find((c) => c.garmentType === 'fotua' || c.nameEn === 'Compact Fotua');
    assert.ok(katuaChart && cargoChart && fotuaChart);

    await page.goto(`${baseUrl}/`);
    await openSizeGuideFromNavbar(page);

    for (const [labelRe, expectedChart] of [
      [/Katua/i, katuaChart],
      [/Cargo/i, cargoChart],
      [/Compact Fotua/i, fotuaChart]
    ]) {
      await clickSizeGuideTab(page, labelRe);
      await new Promise((r) => setTimeout(r, 80));
      const tbl = await readActiveSizeGuideTable(page);
      assert.equal(tbl.headers.length, expectedChart.columns.length, `Header count mismatch for ${expectedChart.nameEn}`);
      assert.equal(tbl.rows.length, expectedChart.rows.length, `Row count mismatch for ${expectedChart.nameEn}`);
      for (const row of tbl.rows) {
        assert.equal(row.length, tbl.headers.length, `Cell count must equal header count for ${expectedChart.nameEn}`);
      }
    }
    page.assertNoPageErrors('T1-R4-05');
  });

  it('T1-R4-06: Delete custom Size Chart in Admin and verify removal from Storefront SizeGuideModal', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);
    const created = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'fotua-del',
        nameEn: 'Temp Fotua Chart',
        unit: 'inches',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'chest', labelEn: 'Chest' }
        ],
        rows: [{ size: '3XL', chest: '50"' }]
      }
    });
    assert.equal(created.status, 201);
    const chartId = created.data.chart.id;

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Size.*Chart/i);
    await page.clickByText(/Temp Fotua Chart/i, { scopeSelector: 'main', selector: 'button' });
    await page.waitFor(() => /Editing:\s*Temp Fotua Chart/i.test(document.querySelector('main')?.innerText || ''));
    page.setDialogBehavior({ accept: true });

    const delResp = await page.captureResponse(`/api/admin/size-charts/${chartId}`, 'DELETE', async () => {
      await page.clickByText(/Delete Chart|Delete/i, { scopeSelector: 'main form', selector: 'button' });
      await confirmInlineDeleteIfPresent(page);
    });
    assert.equal(delResp.status, 200, `Delete chart failed: ${delResp.bodyText}`);

    await goToStorefront(page, baseUrl);
    await page.reload();
    await openSizeGuideFromNavbar(page);
    const tbl = await readActiveSizeGuideTable(page);
    assert.ok(!tbl.tabs.some((t) => /Temp Fotua Chart/i.test(t)), 'Deleted chart tab still visible in SizeGuideModal');
    assert.ok(tbl.tabs.some((t) => /Katua/i.test(t)), 'Seeded Katua chart should remain');
    page.assertNoPageErrors('T1-R4-06');
  });
});
