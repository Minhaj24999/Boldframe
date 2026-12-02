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
  addTaxonomyViaProductModalUi,
  setProductSizeControls,
  openProductDetailsByTitle,
  getProductModalSizeButtons,
  clickSizeGuideTab,
  readActiveSizeGuideTable
} = require('../lib/helpers');

let page = null;

describe('Tier 3 — Cross-Feature Pairwise Combinations (R1–R4)', () => {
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

  it('T3-01 (R1 x R2): Custom taxonomy + restricted size range (4XL–8XL) in Storefront filters & ProductModal', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);

    assert.equal(
      (await addTaxonomyViaProductModalUi(page, { fieldLabelRegex: /^Category/i, nameEn: 'Unisex' })).status,
      201
    );
    assert.equal(
      (await addTaxonomyViaProductModalUi(page, { fieldLabelRegex: /Sub-Category/i, nameEn: 'Fotua' })).status,
      201
    );
    assert.equal(
      (await addTaxonomyViaProductModalUi(page, { fieldLabelRegex: /Season/i, nameEn: 'All-Season' })).status,
      201
    );

    const title = `Pairwise Unisex Fotua ${uid('T301')}`;
    await page.fillByLabel(/Product SKU/i, uid('BF-301'), { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Title \(English\)/i, title, { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Selling Price/i, '1490', { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Image Path|Image URL/i, '/images/products/bf-katua-01.jpg', { scopeSelector: '.fixed.inset-0.z-50' });
    await setProductSizeControls(page, { sizeType: 'letter', startSize: '4XL', endSize: '8XL' });

    const prodResp = await page.captureResponse('/api/admin/products', 'POST', async () => {
      await page.clickByText(/Save|Publish/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
    });
    assert.equal(prodResp.status, 201);
    assert.deepEqual(prodResp.json?.product?.sizes, ['4XL', '5XL', '6XL', '7XL', '8XL']);

    await goToStorefront(page, baseUrl);
    await page.reload();

    // Filter by custom taxonomy via CategoryDrawer
    await page.clickSelector('button[aria-label="Open Categories Menu"]');
    await page.clickByText(/^Unisex$/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/All Unisex/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [title] });

    // ChestSizeFilter 3XL & 10XL must exclude; 5XL must include
    await page.clickByText(/^3XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(!(await page.getText('#featured-showcase-section')).includes(title), '3XL filter must exclude 4XL-8XL product');

    await page.clickByText(/^10XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(!(await page.getText('#featured-showcase-section')).includes(title), '10XL filter must exclude 4XL-8XL product');

    await page.clickByText(/^5XL\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [title] });

    await page.clickByText(/Clear Filter/i, { scopeSelector: '#size-filter-section', selector: 'button' });
    await openProductDetailsByTitle(page, title);
    assert.deepEqual((await getProductModalSizeButtons(page)).map((x) => x.size), ['4XL', '5XL', '6XL', '7XL', '8XL']);
    page.assertNoPageErrors('T3-01');
  });

  it('T3-02 (R1 x R3): Hero Slide CTA filters Storefront catalog to custom taxonomy/season', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    assert.equal((await apiRequest(baseUrl, '/api/admin/taxonomy', { method: 'POST', token, body: { type: 'subCategories', labelEn: 'Fotua' } })).status, 201);
    assert.equal((await apiRequest(baseUrl, '/api/admin/taxonomy', { method: 'POST', token, body: { type: 'seasons', labelEn: 'All-Season' } })).status, 201);

    const title = `Hero CTA Fotua ${uid('T302')}`;
    assert.equal(
      (await apiRequest(baseUrl, '/api/admin/products', {
        method: 'POST',
        token,
        body: {
          sku: uid('BF-302'),
          titleEn: title,
          category: 'mens',
          subCategory: 'fotua',
          season: 'all-season',
          price: 1390,
          sizeType: 'letter',
          startSize: '3XL',
          endSize: '10XL',
          image: '/images/products/bf-katua-01.jpg'
        }
      })).status,
      201
    );

    const slideTitle = `Shop New Fotua Line ${uid('SL')}`;
    const slideRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'new',
        titleEn: slideTitle,
        image: '/images/hero/hero-slide-1.jpg',
        ctaEn: 'Browse Fotua',
        ctaLink: '?subCategory=fotua&season=all-season',
        isActive: true
      }
    });
    assert.equal(slideRes.status, 201);

    // Put slide first so it's immediately visible
    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const newId = slideRes.data.slide.id;
    const orderedIds = [newId, ...allSlides.filter((s) => s.id !== newId).map((s) => s.id)];
    assert.equal((await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', { method: 'PATCH', token, body: { orderedIds } })).status, 200);

    await page.goto(`${baseUrl}/`);
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slideTitle] });
    await page.clickByText(/Browse Fotua/i, { selector: 'button, a' });

    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [title] });
    const cardsCount = await page.eval(() => document.querySelectorAll('#featured-showcase-section h3').length);
    assert.equal(cardsCount, 1, 'Hero CTA filter to subCategory=fotua&season=all-season should display only the matching product');
    page.assertNoPageErrors('T3-02');
  });

  it('T3-03 (R2 x R4): Numeric range product (48–58) + custom numeric Size Chart in SizeGuideModal', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const chartRes = await apiRequest(baseUrl, '/api/admin/size-charts', {
      method: 'POST',
      token,
      body: {
        garmentType: 'tactical-cargo',
        nameEn: 'Tactical Cargo (48–58)',
        unit: 'inches',
        columns: [
          { key: 'size', labelEn: 'Size' },
          { key: 'waist', labelEn: 'Waist' },
          { key: 'length', labelEn: 'Length' },
          { key: 'thigh', labelEn: 'Thigh' }
        ],
        rows: [
          { size: '48', waist: '48"', length: '40"', thigh: '32"' },
          { size: '52', waist: '52"', length: '41"', thigh: '33"' },
          { size: '58', waist: '58"', length: '42"', thigh: '35"' }
        ]
      }
    });
    assert.equal(chartRes.status, 201);

    const prodTitle = `Tactical Numeric Cargo ${uid('T303')}`;
    const prodRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-303'),
        titleEn: prodTitle,
        category: 'mens',
        subCategory: 'pants',
        season: 'summer',
        price: 1890,
        sizeType: 'numeric',
        startSize: '48',
        endSize: '58',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(prodRes.status, 201);

    await page.goto(`${baseUrl}/`);
    await openProductDetailsByTitle(page, prodTitle);
    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['48', '50', '52', '54', '56', '58']);

    await page.clickByText(/View Measurement Chart/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.waitFor(() => /Size Guide/i.test(document.body.innerText || ''));
    await clickSizeGuideTab(page, /Tactical Cargo/i);

    const tbl = await readActiveSizeGuideTable(page);
    assert.ok(tbl.headers.some((h) => /Thigh/i.test(h)));
    assert.ok(tbl.rows.some((r) => r.includes('48')) && tbl.rows.some((r) => r.includes('58')));
    page.assertNoPageErrors('T3-03');
  });

  it('T3-04 (R2 x R3): Hot Spotlight Hero Slide paired with edited product size range & stock toggle', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const prodTitle = `Spotlight Linen Shirt ${uid('T304')}`;
    const created = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-304'),
        titleEn: prodTitle,
        category: 'mens',
        subCategory: 'shirts',
        price: 1590,
        sizeType: 'letter',
        startSize: '5XL',
        endSize: '9XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(created.status, 201);
    const prodId = created.data.product.id;

    const slideTitle = `Hot Drop: ${prodTitle}`;
    const slideRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'hot',
        titleEn: slideTitle,
        spotlightProductId: prodId,
        spotlightLabelEn: 'Hot Pick',
        image: '/images/hero/hero-slide-2.jpg',
        ctaEn: 'Check Fit'
      }
    });
    assert.equal(slideRes.status, 201);

    // Edit range 5XL-9XL -> 6XL-10XL and mark 6XL out of stock
    assert.equal(
      (await apiRequest(baseUrl, `/api/admin/products/${prodId}`, {
        method: 'PUT',
        token,
        body: { sizeType: 'letter', startSize: '6XL', endSize: '10XL' }
      })).status,
      200
    );
    assert.equal(
      (await apiRequest(baseUrl, `/api/admin/products/${prodId}/stock`, {
        method: 'PATCH',
        token,
        body: { size: '6XL', inStock: false }
      })).status,
      200
    );

    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const orderedIds = [slideRes.data.slide.id, ...allSlides.filter((s) => s.id !== slideRes.data.slide.id).map((s) => s.id)];
    await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', { method: 'PATCH', token, body: { orderedIds } });

    await page.goto(`${baseUrl}/`);
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slideTitle] });

    // Assert Hero Slide renders the Product Spotlight card with Hot Pick + product title/price, then click it directly
    const spotlightCardText = await page.waitFor((pTitle) => {
      const h1 = document.querySelector('h1');
      const hero = h1 ? h1.closest('div.relative.overflow-hidden') : null;
      if (!hero) return false;
      const btn = Array.from(hero.querySelectorAll('button')).find((b) => {
        const txt = (b.innerText || '').replace(/\s+/g, ' ').trim();
        return /Product Spotlight/i.test(txt) && /Hot Pick/i.test(txt) && txt.includes(pTitle);
      });
      if (!btn) return false;
      const txt = (btn.innerText || '').replace(/\s+/g, ' ').trim();
      return /1,?590/.test(txt) ? txt : false;
    }, { args: [prodTitle] });

    assert.match(spotlightCardText, /Hot Pick/i, 'Hero Slide spotlight card must render spotlightLabelEn');
    assert.ok(spotlightCardText.includes(prodTitle), 'Hero Slide spotlight card must render spotlight product title');
    assert.match(spotlightCardText, /1,?590/, 'Hero Slide spotlight card must render spotlight product price');

    const clickedSpotlight = await page.eval((pTitle) => {
      const h1 = document.querySelector('h1');
      const hero = h1 ? h1.closest('div.relative.overflow-hidden') : null;
      if (!hero) return false;
      const btn = Array.from(hero.querySelectorAll('button')).find((b) => {
        const txt = (b.innerText || '').replace(/\s+/g, ' ').trim();
        return /Product Spotlight/i.test(txt) && /Hot Pick/i.test(txt) && txt.includes(pTitle);
      });
      if (!btn) return false;
      btn.scrollIntoView({ block: 'center' });
      btn.click();
      return true;
    }, prodTitle);
    assert.ok(clickedSpotlight, 'Could not click Hero Slide Product Spotlight button');

    await page.waitFor((pTitle) => {
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-50'));
      return modals.some((m) => {
        const h1 = m.querySelector('h1');
        return h1 && (h1.innerText || '').includes(pTitle);
      });
    }, { args: [prodTitle] });

    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['6XL', '7XL', '8XL', '9XL', '10XL']);
    assert.equal(pills.find((x) => x.size === '6XL')?.disabled, true);
    assert.equal(pills.find((x) => x.size === '7XL')?.disabled, false);
    page.assertNoPageErrors('T3-04');
  });

  it('T3-05 (R1 x R4): Custom Sub-Category ("Fotua") paired with custom Size Chart ("Fotua")', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    assert.equal((await apiRequest(baseUrl, '/api/admin/taxonomy', { method: 'POST', token, body: { type: 'subCategories', labelEn: 'Fotua' } })).status, 201);
    assert.equal(
      (await apiRequest(baseUrl, '/api/admin/size-charts', {
        method: 'POST',
        token,
        body: {
          garmentType: 'fotua',
          nameEn: 'Fotua Chart',
          unit: 'inches',
          columns: [
            { key: 'size', labelEn: 'Size' },
            { key: 'chest', labelEn: 'Chest' },
            { key: 'length', labelEn: 'Length' }
          ],
          rows: [{ size: '5XL', chest: '54"', length: '32"' }]
        }
      })).status,
      201
    );

    const prodTitle = `Heritage Fotua ${uid('T305')}`;
    const prodRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-305'),
        titleEn: prodTitle,
        category: 'mens',
        subCategory: 'fotua',
        season: 'summer',
        price: 1450,
        sizeType: 'letter',
        startSize: '4XL',
        endSize: '8XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(prodRes.status, 201);

    await page.goto(`${baseUrl}/`);
    await page.reload();

    // Verify Fotua appears in Storefront navigation drawer and filter to the Fotua product
    await page.clickSelector('button[aria-label="Open Categories Menu"]');
    await page.waitFor('.fixed.inset-0.z-50');
    const drawerTxt = await page.getText('.fixed.inset-0.z-50');
    assert.match(drawerTxt, /Fotua/i, 'Custom Fotua sub-category missing from Storefront navigation');
    await page.clickByText(/Fotua/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [prodTitle] });
    await openProductDetailsByTitle(page, prodTitle);

    // Click "View Measurement Chart" inside ProductModal -> SizeGuideModal auto-selects Fotua Chart
    await page.clickByText(/View Measurement Chart/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.waitFor(() => {
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-\\[60\\], .fixed.inset-0.z-50'));
      return modals.some((m) => /BoldFrame Size Guide:\s*Fotua Chart/i.test(m.innerText || ''));
    });

    const tbl = await readActiveSizeGuideTable(page);
    assert.match(tbl.modalText, /BoldFrame Size Guide:\s*Fotua Chart/i, 'SizeGuideModal must auto-select Fotua Chart from Fotua ProductModal');
    assert.ok(tbl.rows.some((r) => r.includes('5XL') && r.some((c) => c.includes('54'))));
    page.assertNoPageErrors('T3-05');
  });

  it('T3-06 (R3 x R4): Updated Katua Size Chart paired with Hero Slide Size Guide CTA', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const katua = (await apiRequest(baseUrl, '/api/size-charts/katua')).data;
    const updatedRows = [...katua.rows, { size: '15XL', chest: '74', hip: '75', length: '35', shoulder: '24.5', collar: '23.5', sleeve: '28.5', cup: '13.5' }];
    const putChart = await apiRequest(baseUrl, `/api/admin/size-charts/${katua.id}`, {
      method: 'PUT',
      token,
      body: {
        ...katua,
        noteEn: 'Updated 2026 Katua Fit Standard',
        rows: updatedRows
      }
    });
    assert.equal(putChart.status, 200);

    const slideTitle = `Check Updated Katua Fit ${uid('T306')}`;
    const slideRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'custom',
        titleEn: slideTitle,
        image: '/images/hero/hero-slide-1.jpg',
        ctaEn: 'Open Size Guide',
        ctaLink: '#size-guide'
      }
    });
    assert.equal(slideRes.status, 201);

    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const orderedIds = [slideRes.data.slide.id, ...allSlides.filter((s) => s.id !== slideRes.data.slide.id).map((s) => s.id)];
    await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', { method: 'PATCH', token, body: { orderedIds } });

    await page.goto(`${baseUrl}/`);
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slideTitle] });

    // Click Hero Slide's "Open Size Guide" CTA (#size-guide) directly
    await page.clickByText(/^Open Size Guide$/i, { selector: 'button, a' });
    await page.waitFor(() => {
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-\\[60\\], .fixed.inset-0.z-50'));
      return modals.some((m) => /Size Guide|সাইজ চার্ট/i.test(m.innerText || ''));
    });

    await clickSizeGuideTab(page, /Katua/i);
    const tbl = await readActiveSizeGuideTable(page);
    assert.ok(
      tbl.rows.some((r) => r.includes('15XL') && r.some((c) => c.includes('74')) && r.some((c) => c.includes('35'))),
      'Updated Katua Size Chart row 15XL must render in SizeGuideModal'
    );
    page.assertNoPageErrors('T3-06');
  });
});
