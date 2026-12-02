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
  confirmInlineDeleteIfPresent
} = require('../lib/helpers');

let page = null;

describe('Tier 4 — Real-World End-to-End Application Journeys', () => {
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

  it('T4-01: New Seasonal Line Launch (R1+R2+R3+R4) -> Storefront Express COD Order -> Admin Order Verification', async () => {
    const { baseUrl } = getHarness();
    await loginAdminUi(page, baseUrl);

    // 1. Add custom Season & Sub-Category + create 5XL-10XL Fotua product
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    assert.equal((await addTaxonomyViaProductModalUi(page, { fieldLabelRegex: /Season/i, nameEn: 'All-Season' })).status, 201);
    assert.equal((await addTaxonomyViaProductModalUi(page, { fieldLabelRegex: /Sub-Category/i, nameEn: 'Fotua' })).status, 201);

    const prodTitle = `Heritage Handloom Fotua ${uid('T401')}`;
    await page.fillByLabel(/Product SKU/i, uid('BF-401'), { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Title \(English\)/i, prodTitle, { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Selling Price/i, '1550', { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Image Path|Image URL/i, '/images/products/bf-katua-01.jpg', { scopeSelector: '.fixed.inset-0.z-50' });
    await setProductSizeControls(page, { sizeType: 'letter', startSize: '5XL', endSize: '10XL' });

    const prodResp = await page.captureResponse('/api/admin/products', 'POST', async () => {
      await page.clickByText(/Save|Publish/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
    });
    assert.equal(prodResp.status, 201);

    // 2. Add Hero Slide via Admin UI
    await openAdminTab(page, /Hero.*Slider|Slider/i);
    const slideTitle = `New Fotua Launch ${uid('SL401')}`;
    await page.clickByText(/Add.*Slide|New.*Slide|Create.*Slide/i, { selector: 'button' });
    await fillSlideForm(page, {
      slideType: 'new',
      titleEn: slideTitle,
      image: '/images/hero/hero-slide-1.jpg',
      ctaEn: 'Shop Fotua',
      ctaLink: '?subCategory=fotua',
      isActive: true
    });
    const slideResp = await page.captureResponse('/api/admin/hero-slides', 'POST', async () => {
      await page.clickByText(/Save|Create.*Slide|Add.*Slide/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"]'
      });
    });
    assert.equal(slideResp.status, 201);

    // 3. Add Fotua Size Chart via API/Admin so Size Guide has it
    const token = await loginAdminApi(baseUrl);
    assert.equal(
      (await apiRequest(baseUrl, '/api/admin/size-charts', {
        method: 'POST',
        token,
        body: {
          garmentType: 'fotua',
          nameEn: 'Fotua (5XL–10XL)',
          unit: 'inches',
          columns: [
            { key: 'size', labelEn: 'Size' },
            { key: 'chest', labelEn: 'Chest' },
            { key: 'length', labelEn: 'Length' },
            { key: 'collar', labelEn: 'Collar' }
          ],
          rows: [
            { size: '5XL', chest: '54"', length: '32"', collar: '18.5"' },
            { size: '7XL', chest: '58"', length: '32.5"', collar: '19.5"' }
          ]
        }
      })).status,
      201
    );

    // 4. Customer Storefront journey
    await goToStorefront(page, baseUrl);
    await page.reload();

    // Check Size Guide
    await openSizeGuideFromNavbar(page);
    await clickSizeGuideTab(page, /Fotua/i);
    const guideTbl = await readActiveSizeGuideTable(page);
    assert.ok(guideTbl.rows.some((r) => r.includes('7XL')));
    await closeTopModal(page);

    // Open product, select 7XL, Express COD checkout (Inside Dhaka ৳80 -> total ৳1,630)
    await openProductDetailsByTitle(page, prodTitle);
    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['5XL', '6XL', '7XL', '8XL', '9XL', '10XL']);
    await page.clickByText(/^7XL\b/, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/Order Now \(Cash on Delivery\)/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    const checkout = await completeExpressCodCheckout(page, {
      name: 'Tariqul Islam',
      phone: '01712345678',
      district: 'Dhaka',
      address: 'House 12, Road 4, Adabor, Dhaka',
      zoneLabel: /Inside Dhaka/i
    });
    assert.equal(checkout.orderResp.status, 201);
    assert.equal(checkout.orderResp.json?.order?.total, 1630);
    assert.match(checkout.confirmText, /1,630/);
    await closeTopModal(page);

    // 5. Return to Admin and verify order appears in Customer Orders
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Customer Orders/i);
    await page.waitFor((id) => document.body.innerText.includes(id), { args: [checkout.orderId] });
    const orderCardText = await page.waitFor((id) => {
      const cards = Array.from(document.querySelectorAll('main div')).filter((el) => {
        const txt = el.innerText || '';
        return txt.includes(id) && /Customer Details/i.test(txt) && /Ordered Items/i.test(txt);
      });
      if (cards.length === 0) return false;
      const card = cards.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
      return card.innerText || '';
    }, { args: [checkout.orderId] });
    assert.ok(orderCardText.includes(checkout.orderId), 'Order card missing orderId');
    assert.ok(orderCardText.includes('Tariqul Islam'), 'Order card missing customer name');
    assert.ok(orderCardText.includes(prodTitle), 'Order card missing ordered product title');
    assert.ok(/\b7XL\b/.test(orderCardText), 'Order card missing ordered size 7XL');
    assert.match(orderCardText, /1,?630/, 'Order card missing order total 1,630');
    page.assertNoPageErrors('T4-01');
  });

  it('T4-02: Numeric Waist Denim Launch, 1-Click Stock Toggle, Edited Chart & Sub-Dhaka COD Order', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);

    const denimTitle = `Numeric Waist Denim ${uid('T402')}`;
    const createResp = await createProductViaUi(page, {
      sku: uid('BF-402'),
      titleEn: denimTitle,
      category: 'mens',
      subCategory: 'pants',
      season: 'summer',
      price: 1850,
      image: '/images/products/bf-katua-01.jpg',
      sizeType: 'numeric',
      startSize: '44',
      endSize: '58'
    });
    assert.equal(createResp.status, 201);

    // Toggle size 50 out of stock via 1-click pill
    const stockResp = await page.captureResponse(/\/api\/admin\/products\/.*\/stock/, 'PATCH', async () => {
      await clickAdminCardButton(page, denimTitle, /^50\b/);
    });
    assert.equal(stockResp.status, 200);

    // Update Jeans size chart waist 52 measurement
    const jeans = (await apiRequest(baseUrl, '/api/size-charts/jeans')).data;
    const updatedRows = jeans.rows.map((r) => (String(r.size) === '52' ? { ...r, hip: '57.5' } : r));
    assert.equal(
      (await apiRequest(baseUrl, `/api/admin/size-charts/${jeans.id}`, {
        method: 'PUT',
        token,
        body: { ...jeans, rows: updatedRows }
      })).status,
      200
    );

    // Storefront verification
    await goToStorefront(page, baseUrl);
    await page.reload();

    await page.clickByText(/Waist \(44/i, { scopeSelector: '#size-filter-section', selector: 'button' });
    await page.clickByText(/^52\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await page.waitFor((t) => document.getElementById('featured-showcase-section')?.innerText.includes(t), { args: [denimTitle] });

    await page.clickByText(/^50\b/, { scopeSelector: '#size-filter-section', selector: 'button' });
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(!(await page.getText('#featured-showcase-section')).includes(denimTitle), 'Out-of-stock waist 50 must be excluded');

    await page.clickByText(/Clear Filter/i, { scopeSelector: '#size-filter-section', selector: 'button' });

    // Verify SizeGuideModal reflects updated Jeans 52 hip = 57.5
    await openSizeGuideFromNavbar(page);
    await clickSizeGuideTab(page, /Jeans/i);
    const jeansTbl = await readActiveSizeGuideTable(page);
    assert.ok(jeansTbl.rows.some((r) => r.includes('52') && r.some((c) => c.includes('57.5'))));
    await closeTopModal(page);

    // Order size 52 to Gazipur (Sub-Dhaka ৳100 -> total ৳1,950)
    await openProductDetailsByTitle(page, denimTitle);
    const pills = await getProductModalSizeButtons(page);
    assert.equal(pills.find((x) => x.size === '50')?.disabled, true);
    await page.clickByText(/^52\b/, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/Order Now \(Cash on Delivery\)/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    const checkout = await completeExpressCodCheckout(page, {
      name: 'Mahmud Hasan',
      phone: '01812345678',
      district: 'Gazipur',
      address: 'Tongi College Gate, Gazipur',
      zoneLabel: /Sub-Dhaka/i
    });
    assert.equal(checkout.orderResp.status, 201);
    assert.equal(checkout.orderResp.json?.order?.deliveryFee, 100);
    assert.equal(checkout.orderResp.json?.order?.total, 1950);
    page.assertNoPageErrors('T4-02');
  });

  it('T4-03: Hero Campaign Lifecycle (Create 2 Slides -> Reorder -> Edit -> Deactivate)', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);

    const eidTitle = `Eid Promo 20% OFF ${uid('EID')}`;
    const hotTitle = `Hot Panjabi Spotlight ${uid('HP')}`;

    const s1 = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: { slideType: 'promo', titleEn: eidTitle, promoCode: 'EID20', image: '/images/hero/hero-slide-1.jpg', isActive: true }
    });
    const s2 = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: { slideType: 'hot', titleEn: hotTitle, image: '/images/hero/hero-slide-2.jpg', isActive: true }
    });
    assert.equal(s1.status, 201);
    assert.equal(s2.status, 201);

    // Reorder so Eid Promo is #0 and Hot Panjabi is #1
    const all = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const rest = all.filter((x) => x.id !== s1.data.slide.id && x.id !== s2.data.slide.id).map((x) => x.id);
    await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', {
      method: 'PATCH',
      token,
      body: { orderedIds: [s1.data.slide.id, s2.data.slide.id, ...rest] }
    });

    // Edit Eid Promo offer details via Admin UI
    await page.reload();
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Hero.*Slider|Slider/i);
    await clickAdminCardButton(page, eidTitle, /Edit/i);
    const editedEidTitle = `${eidTitle} Extended`;
    await fillSlideForm(page, { titleEn: editedEidTitle, offerDetailsEn: 'Extra 20% Eid Savings' });
    const putResp = await page.captureResponse(`/api/admin/hero-slides/${s1.data.slide.id}`, 'PUT', async () => {
      await page.clickByText(/Save|Update/i, {
        scopeSelector: '.fixed.inset-0.z-50 form, main form',
        selector: 'button[type="submit"], button'
      });
    });
    assert.equal(putResp.status, 200);

    // Verify Storefront shows edited slide 0 and cycles to Hot Panjabi
    await goToStorefront(page, baseUrl);
    await page.reload();
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [editedEidTitle] });
    await page.clickSelector('button[aria-label="Next Slide"]');
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [hotTitle] });

    // Deactivate Eid Promo and verify Storefront hides it while Hot Panjabi remains
    assert.equal(
      (await apiRequest(baseUrl, `/api/admin/hero-slides/${s1.data.slide.id}`, {
        method: 'PUT',
        token,
        body: { isActive: false }
      })).status,
      200
    );
    await page.reload();
    const publicSlides = (await apiRequest(baseUrl, '/api/hero-slides')).data;
    assert.ok(!publicSlides.some((s) => s.id === s1.data.slide.id));
    assert.ok(publicSlides.some((s) => s.id === s2.data.slide.id));
    await page.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [hotTitle] });
    page.assertNoPageErrors('T4-03');
  });

  it('T4-04: Catalog Edit & Custom Taxonomy Cleanup Lifecycle (Create -> Edit Range -> Delete Product & Taxonomy)', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    await openAddProductModal(page);
    assert.equal((await addTaxonomyViaProductModalUi(page, { fieldLabelRegex: /^Category/i, nameEn: 'Unisex' })).status, 201);

    const hoodieTitle = `Unisex Fleece Hoodie ${uid('T404')}`;
    await page.fillByLabel(/Product SKU/i, uid('BF-404'), { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Title \(English\)/i, hoodieTitle, { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Selling Price/i, '2100', { scopeSelector: '.fixed.inset-0.z-50' });
    await page.fillByLabel(/Image Path|Image URL/i, '/images/products/bf-katua-01.jpg', { scopeSelector: '.fixed.inset-0.z-50' });
    await setProductSizeControls(page, { sizeType: 'letter', startSize: '6XL', endSize: '12XL' });

    const createResp = await page.captureResponse('/api/admin/products', 'POST', async () => {
      await page.clickByText(/Save|Publish/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
    });
    assert.equal(createResp.status, 201);
    const prodId = createResp.json.product.id;

    // Edit range 6XL-12XL -> 4XL-10XL + mark 4XL out of stock
    await clickAdminProductAction(page, hoodieTitle, 'edit');
    await page.waitFor(() => Boolean(document.querySelector('.fixed.inset-0.z-50 form')));
    await setProductSizeControls(page, { startSize: '4XL', endSize: '10XL' });
    const putResp = await page.captureResponse(`/api/admin/products/${prodId}`, 'PUT', async () => {
      await page.clickByText(/Save|Update/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
    });
    assert.equal(putResp.status, 200);
    assert.equal((await apiRequest(baseUrl, `/api/admin/products/${prodId}/stock`, { method: 'PATCH', token, body: { size: '4XL', inStock: false } })).status, 200);

    // Verify Storefront reflects edited range & disabled 4XL
    await goToStorefront(page, baseUrl);
    await page.reload();
    await openProductDetailsByTitle(page, hoodieTitle);
    const pills = await getProductModalSizeButtons(page);
    assert.deepEqual(pills.map((x) => x.size), ['4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL']);
    assert.equal(pills.find((x) => x.size === '4XL')?.disabled, true);
    await closeTopModal(page);

    // Delete product in Admin UI (accepting window.confirm or inline Confirm) & remove custom Unisex taxonomy
    await loginAdminUi(page, baseUrl);
    await openAdminTab(page, /Product Inventory/i);
    page.setDialogBehavior({ accept: true });
    const delProdResp = await page.captureResponse(`/api/admin/products/${prodId}`, 'DELETE', async () => {
      await clickAdminProductAction(page, hoodieTitle, 'delete');
      await confirmInlineDeleteIfPresent(page);
    });
    assert.equal(delProdResp.status, 200);
    assert.equal((await apiRequest(baseUrl, '/api/admin/taxonomy/categories/unisex', { method: 'DELETE', token })).status, 200);

    await goToStorefront(page, baseUrl);
    await page.reload();
    assert.ok(!(await page.getText('body')).includes(hoodieTitle), 'Deleted product must not appear on Storefront');
    assert.ok(!(await apiRequest(baseUrl, '/api/taxonomy')).data.categories.some((c) => c.value === 'unisex'));
    page.assertNoPageErrors('T4-04');
  });

  it('T4-05: Fresh-Session Persistence (Isolated BrowserContext), Bilingual Data & Order Tracking PII Privacy', async () => {
    const { baseUrl, browser } = getHarness();
    const token = await loginAdminApi(baseUrl);

    // Seed custom taxonomy, hero slide, and size chart via Admin
    const catName = `Artisan Eid ${uid('AE')}`;
    const catRes = await apiRequest(baseUrl, '/api/admin/taxonomy', {
      method: 'POST',
      token,
      body: { type: 'categories', labelEn: catName, labelBn: 'আর্টিসান ঈদ' }
    });
    assert.equal(catRes.status, 201);
    const catSlug = catRes.data.item.value;
    const prodTitle = `Fresh Context Panjabi ${uid('T405')}`;
    const prodRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-405'),
        titleEn: prodTitle,
        titleBn: 'ফ্রেশ কনটেক্সট পাঞ্জাবি',
        category: catSlug,
        subCategory: 'panjabi',
        season: 'summer',
        price: 1990,
        sizeType: 'letter',
        startSize: '4XL',
        endSize: '8XL',
        image: '/images/products/bf-katua-01.jpg'
      }
    });
    assert.equal(prodRes.status, 201);

    const slideTitle = `Fresh Session Hero ${uid('SL405')}`;
    const slideRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'new',
        titleEn: slideTitle,
        titleBn: 'নতুন ঈদ কালেকশন',
        image: '/images/hero/hero-slide-1.jpg',
        isActive: true
      }
    });
    assert.equal(slideRes.status, 201);
    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', {
      method: 'PATCH',
      token,
      body: { orderedIds: [slideRes.data.slide.id, ...allSlides.filter((s) => s.id !== slideRes.data.slide.id).map((s) => s.id)] }
    });

    assert.equal(
      (await apiRequest(baseUrl, '/api/admin/size-charts', {
        method: 'POST',
        token,
        body: {
          garmentType: 'artisan-panjabi',
          nameEn: 'Artisan Panjabi Chart',
          nameBn: 'আর্টিসান পাঞ্জাবি চার্ট',
          unit: 'inches',
          columns: [
            { key: 'size', labelEn: 'Size', labelBn: 'সাইজ' },
            { key: 'chest', labelEn: 'Chest', labelBn: 'বুক' }
          ],
          rows: [{ size: '6XL', chest: '56"' }]
        }
      })).status,
      201
    );

    // Open a completely isolated incognito BrowserContext (zero localStorage/cache)
    const freshPage = await browser.freshContext();
    try {
      await freshPage.goto(`${baseUrl}/`);
      const hasAdminToken = await freshPage.eval(() => localStorage.getItem('boldframe_admin_token'));
      assert.equal(hasAdminToken, null, 'Fresh context must have empty localStorage');

      await freshPage.waitFor((t) => document.querySelector('h1')?.innerText.includes(t), { args: [slideTitle] });
      await openSizeGuideFromNavbar(freshPage);
      await clickSizeGuideTab(freshPage, /Artisan Panjabi Chart/i);
      const tbl = await readActiveSizeGuideTable(freshPage);
      assert.ok(tbl.rows.some((r) => r.includes('6XL')));
      await closeTopModal(freshPage);

      // Place express COD order in fresh session
      await openProductDetailsByTitle(freshPage, prodTitle);
      await freshPage.clickByText(/Order Now \(Cash on Delivery\)/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
      const checkout = await completeExpressCodCheckout(freshPage, {
        name: 'Private Customer',
        phone: '01911223344',
        district: 'Dhaka',
        address: 'Secret House 99, Road 7, Dhanmondi',
        zoneLabel: /Inside Dhaka/i
      });
      assert.equal(checkout.orderResp.status, 201);
      await closeTopModal(freshPage);

      // Verify Order Tracking API strips PII (fullAddress, trxId, phone)
      const trackApi = await apiRequest(baseUrl, `/api/orders/track/${checkout.orderId}`);
      assert.equal(trackApi.status, 200);
      assert.equal(trackApi.data.order.status, 'Pending');
      assert.equal(trackApi.data.order.fullAddress, undefined, 'Public tracker must NOT leak fullAddress');
      assert.equal(trackApi.data.order.trxId, undefined, 'Public tracker must NOT leak trxId');
      assert.equal(trackApi.data.order.phone, undefined, 'Public tracker must NOT leak phone');
      assert.ok(!trackApi.rawText.includes('Secret House 99'), 'Public tracker must NOT leak street address');

      // Verify Order Tracker UI modal displays Pending status
      await freshPage.clickByText(/Track My Parcel Status/i, { selector: 'footer button' });
      await freshPage.fillSelector('.fixed.inset-0.z-50 input[type="text"]', checkout.orderId);
      await freshPage.clickByText(/^Track$/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
      await freshPage.waitFor((id) => document.body.innerText.includes(id) && /Pending/i.test(document.body.innerText), { args: [checkout.orderId] });
      await closeTopModal(freshPage);

      // Toggle Storefront language to Bangla (BN) and verify R1-R4 bilingual UI rendering
      await freshPage.clickSelector('button[aria-label="Toggle language"]');
      await freshPage.waitFor(() => localStorage.getItem('boldframe_lang') === 'bn');

      // R3: HeroSlider renders Bangla titleBn (re-select slide 1 in case 5.5s auto-rotate advanced)
      await freshPage.clickSelector('button[aria-label="Go to slide 1"]');
      await freshPage.waitFor(() => (document.querySelector('h1')?.innerText || '').includes('নতুন ঈদ কালেকশন'));
      const bnHeroText = await freshPage.eval(
        () => document.querySelector('h1')?.closest('div.relative.overflow-hidden')?.innerText || ''
      );
      assert.ok(bnHeroText.includes('নতুন ঈদ কালেকশন'), 'HeroSlider missing Bangla titleBn');

      // R1: FeaturedShowcase & CategoryDrawer render Bangla labelBn & titleBn
      await freshPage.waitFor(() => {
        const txt = document.getElementById('featured-showcase-section')?.innerText || '';
        return txt.includes('আর্টিসান ঈদ') && txt.includes('ফ্রেশ কনটেক্সট পাঞ্জাবি');
      });
      await freshPage.clickSelector('button[aria-label="Open Categories Menu"]');
      await freshPage.waitFor(() => (document.querySelector('.fixed.inset-0.z-50')?.innerText || '').includes('আর্টিসান ঈদ'));
      await freshPage.clickByText(/^আর্টিসান ঈদ$/, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
      await freshPage.clickByText(/সকল আর্টিসান ঈদ/, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
      await freshPage.waitFor(() => (document.getElementById('featured-showcase-section')?.innerText || '').includes('ফ্রেশ কনটেক্সট পাঞ্জাবি'));

      // R2: ProductModal renders Bangla titleBn, category labelBn, and size range
      await openProductDetailsByTitle(freshPage, 'ফ্রেশ কনটেক্সট পাঞ্জাবি');
      const bnModalText = await freshPage.getText('.fixed.inset-0.z-50');
      assert.ok(bnModalText.includes('ফ্রেশ কনটেক্সট পাঞ্জাবি'), 'ProductModal missing Bangla titleBn');
      assert.ok(bnModalText.includes('আর্টিসান ঈদ'), 'ProductModal missing Bangla category labelBn');
      assert.match(bnModalText, /সাইজ নির্বাচন করুন \(4XL\s*[–-]\s*8XL\)/, 'ProductModal missing Bangla size range header');
      assert.deepEqual((await getProductModalSizeButtons(freshPage)).map((x) => x.size), ['4XL', '5XL', '6XL', '7XL', '8XL']);
      await closeTopModal(freshPage);

      // R4: SizeGuideModal renders Bangla chart nameBn and column labelBn headers
      await openSizeGuideFromNavbar(freshPage);
      await clickSizeGuideTab(freshPage, /আর্টিসান পাঞ্জাবি চার্ট/);
      const bnTbl = await readActiveSizeGuideTable(freshPage);
      assert.ok(bnTbl.modalText.includes('আর্টিসান পাঞ্জাবি চার্ট'), 'SizeGuideModal missing Bangla nameBn');
      assert.ok(bnTbl.headers.includes('সাইজ') && bnTbl.headers.includes('বুক'), `SizeGuideModal missing Bangla column headers, got ${bnTbl.headers}`);
      assert.ok(bnTbl.rows.some((r) => r.includes('6XL') && r.some((c) => c.includes('56'))), 'SizeGuideModal missing 6XL row in BN mode');
      await closeTopModal(freshPage);

      freshPage.assertNoPageErrors('T4-05');
    } finally {
      await freshPage.close().catch(() => {});
    }
  });
});
