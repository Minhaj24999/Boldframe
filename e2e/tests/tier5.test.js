'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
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
  openProductDetailsByTitle,
  closeTopModal,
  completeExpressCodCheckout
} = require('../lib/helpers');

let page = null;

describe('Tier 5 — Adversarial Regression & Integrity Coverage', () => {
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

  it('T5-01: Full Cart flow (badge, CartDrawer +/-, CheckoutModal size & 2nd order reset, OrderTrackModal)', async () => {
    const { baseUrl } = getHarness();
    await page.goto(`${baseUrl}/`);

    const katuaTitle = 'Royal Navy Blue Full Sleeve Katua';
    await openProductDetailsByTitle(page, katuaTitle);
    await page.clickByText(/^5XL\b/, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/Add to Bag/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    // Navbar cart badge updates to 1 and CartDrawer opens
    await page.waitFor(() => (document.querySelector('.cart-badge')?.innerText || '').trim() === '1');
    const badgeCount = await page.eval(() => (document.querySelector('.cart-badge')?.innerText || '').trim());
    assert.equal(badgeCount, '1', 'Navbar cart badge must update to 1');

    // Verify CartDrawer displays title, size 5XL, and subtotal (never NaN)
    const drawerText1 = await page.waitFor(() => {
      const drawers = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).filter((el) =>
        /Your Shopping Bag/i.test(el.innerText || '')
      );
      return drawers[0]?.innerText || false;
    });
    assert.ok(drawerText1.includes(katuaTitle), 'CartDrawer missing English product title');
    assert.ok(/\b5XL\b/.test(drawerText1), 'CartDrawer missing selected size 5XL');
    assert.ok(!/NaN/i.test(drawerText1), 'CartDrawer must not render NaN');
    assert.match(drawerText1, /1,?250/, 'CartDrawer missing initial subtotal 1,250');

    // Increment quantity (+) -> 2 (2,500), then decrement (-) -> 1 (1,250)
    await page.clickSelector('button[aria-label="Increase quantity"]');
    await page.waitFor(() => {
      const d = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).find((el) =>
        /Your Shopping Bag/i.test(el.innerText || '')
      );
      return d && /2,?500/.test(d.innerText || '');
    });
    const drawerAfterPlus = await page.eval(() => {
      const d = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).find((el) =>
        /Your Shopping Bag/i.test(el.innerText || '')
      );
      return d?.innerText || '';
    });
    assert.ok(!/NaN/i.test(drawerAfterPlus), 'CartDrawer subtotal became NaN after +');

    await page.clickSelector('button[aria-label="Decrease quantity"]');
    await page.waitFor(() => {
      const d = Array.from(document.querySelectorAll('.fixed.inset-0.z-50')).find((el) =>
        /Your Shopping Bag/i.test(el.innerText || '')
      );
      return d && /1,?250/.test(d.innerText || '');
    });

    // Proceed to Checkout from CartDrawer and complete 1st Express COD Order
    await page.clickByText(/Proceed to 1-Page Checkout/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    const firstOrder = await completeExpressCodCheckout(page, {
      name: 'Cart Buyer One',
      phone: '01712345678',
      district: 'Dhaka',
      address: 'House 10, Road 2, Mirpur, Dhaka',
      zoneLabel: /Inside Dhaka/i
    });
    assert.equal(firstOrder.orderResp.status, 201);
    assert.equal(firstOrder.orderResp.json?.order?.items?.[0]?.size, '5XL');
    assert.equal(firstOrder.orderResp.json?.order?.total, 1330);

    // Close CheckoutModal & close ProductModal
    await page.clickByText(/Continue Shopping/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await closeTopModal(page);

    // Re-open CheckoutModal for a 2nd order — must show checkout form (NOT stale Order Confirmed!)
    const teeTitle = 'Heavyweight Solid Black Crewneck T-Shirt';
    await openProductDetailsByTitle(page, teeTitle);
    await page.clickByText(/Order Now \(Cash on Delivery\)/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.waitFor(() => Boolean(document.querySelector('input[name="name"]')));
    const secondCheckoutText = await page.getText('.fixed.inset-0.z-50');
    assert.ok(!/Order Confirmed!/i.test(secondCheckoutText), 'CheckoutModal showed stale Order Confirmed screen on 2nd open');

    const secondOrder = await completeExpressCodCheckout(page, {
      name: 'Cart Buyer Two',
      phone: '01812345678',
      district: 'Dhaka',
      address: 'House 20, Road 5, Dhanmondi, Dhaka',
      zoneLabel: /Inside Dhaka/i
    });
    assert.equal(secondOrder.orderResp.status, 201);
    assert.notEqual(secondOrder.orderId, firstOrder.orderId);
    await page.clickByText(/Continue Shopping/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    // Open OrderTrackModal and track the 1st order — must render title, 5XL, and Dhaka
    await page.clickByText(/Track My Parcel Status/i, { selector: 'footer button' });
    await page.fillSelector('.fixed.inset-0.z-50 input[type="text"]', firstOrder.orderId);
    await page.clickByText(/^Track$/i, { scopeSelector: '.fixed.inset-0.z-50 form', selector: 'button[type="submit"]' });
    const trackText = await page.waitFor((id) => {
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-50'));
      const m = modals.find((el) => (el.innerText || '').includes(id) && /Purchased Items/i.test(el.innerText || ''));
      return m ? m.innerText : false;
    }, { args: [firstOrder.orderId] });

    assert.ok(trackText.includes(katuaTitle), 'OrderTrackModal missing item titleEn');
    assert.ok(/\b5XL\b/.test(trackText), 'OrderTrackModal missing item selectedSize 5XL');
    assert.ok(trackText.includes('Dhaka'), 'OrderTrackModal missing district Dhaka');
    assert.ok(!/undefined/i.test(trackText), 'OrderTrackModal rendered undefined');
    page.assertNoPageErrors('T5-01');
  });

  it('T5-02: HeroSlider consecutive broken images fall back reliably & leading-slash /# CTA links route cleanly', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const s1Title = `Broken Img One ${uid('T502A')}`;
    const s2Title = `Broken Img Two ${uid('T502B')}`;

    const r1 = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'promo',
        titleEn: s1Title,
        image: '/images/hero/does-not-exist-1.jpg',
        ctaEn: 'Go Showcase Slash',
        ctaLink: '/#featured-showcase-section',
        ctaSecondaryEn: 'Jeans Guide Slash',
        ctaSecondaryLink: '/#size-guide?garmentType=jeans',
        isActive: true
      }
    });
    const r2 = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'new',
        titleEn: s2Title,
        image: '/images/hero/does-not-exist-2.jpg',
        ctaEn: 'Go Size Finder Slash',
        ctaLink: '/#size-filter-section',
        isActive: true
      }
    });
    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);

    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const id1 = r1.data.slide.id;
    const id2 = r2.data.slide.id;
    const orderedIds = [id1, id2, ...allSlides.filter((s) => s.id !== id1 && s.id !== id2).map((s) => s.id)];
    assert.equal(
      (await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', { method: 'PATCH', token, body: { orderedIds } })).status,
      200
    );

    await page.goto(`${baseUrl}/`);
    await page.waitFor((t) => (document.querySelector('h1')?.innerText || '').includes(t), { args: [s1Title] });

    // Wait for slide 1 broken image to fall back and load cleanly
    const img1State = await page.waitFor(() => {
      const h1 = document.querySelector('h1');
      const hero = h1 ? h1.closest('div.relative.overflow-hidden') : null;
      const img = hero ? hero.querySelector('img') : null;
      if (!img) return false;
      const src = img.getAttribute('src') || '';
      if (!src.includes('hero-slide-1.jpg')) return false;
      return img.complete && img.naturalWidth > 0 ? { src, naturalWidth: img.naturalWidth } : false;
    });
    assert.ok(img1State.naturalWidth > 0, 'Slide 1 broken image must fall back to loaded hero-slide-1.jpg');

    // Click /#featured-showcase-section CTA and verify no errors & showcase visible
    await page.clickByText(/^Go Showcase Slash$/i, { selector: 'button' });
    const showcaseVisible = await page.eval(() => document.querySelectorAll('#featured-showcase-section h3').length > 0);
    assert.ok(showcaseVisible, '/#featured-showcase-section CTA failed to show products');

    // Click /#size-guide?garmentType=jeans secondary CTA and verify Jeans Size Guide opens
    await page.clickByText(/^Jeans Guide Slash$/i, { selector: 'button' });
    await page.waitFor(() => {
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-\\[60\\], .fixed.inset-0.z-50'));
      return modals.some((m) => /Jeans & Chinos/i.test(m.innerText || ''));
    });
    await closeTopModal(page);

    // Advance to Slide 2 (consecutive broken image) and verify fallback ALSO recovers!
    await page.clickSelector('button[aria-label="Next Slide"]');
    await page.waitFor((t) => (document.querySelector('h1')?.innerText || '').includes(t), { args: [s2Title] });

    const img2State = await page.waitFor(() => {
      const h1 = document.querySelector('h1');
      const hero = h1 ? h1.closest('div.relative.overflow-hidden') : null;
      const img = hero ? hero.querySelector('img') : null;
      if (!img) return false;
      const src = img.getAttribute('src') || '';
      if (!src.includes('hero-slide-1.jpg')) return false;
      return img.complete && img.naturalWidth > 0 ? { src, naturalWidth: img.naturalWidth } : false;
    });
    assert.ok(img2State.naturalWidth > 0, 'Consecutive broken Slide 2 must also recover to hero-slide-1.jpg');

    // Click /#size-filter-section CTA
    await page.clickByText(/^Go Size Finder Slash$/i, { selector: 'button' });
    const sizeFilterExists = await page.eval(() => Boolean(document.getElementById('size-filter-section')));
    assert.ok(sizeFilterExists, '/#size-filter-section CTA target missing');
    page.assertNoPageErrors('T5-02');
  });

  it('T5-03: Bilingual lang === "bn" full-surface parity (Navbar, tagEn fallback, numeric fit note, CategoryDrawer, ProfileModal)', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const chinoTitle = `T5 Numeric Chino ${uid('CH')}`;
    const chinoRes = await apiRequest(baseUrl, '/api/admin/products', {
      method: 'POST',
      token,
      body: {
        sku: uid('BF-503'),
        titleEn: chinoTitle,
        titleBn: 'টি৫ নিউমেরিক চিনো',
        category: 'mens',
        subCategory: 'pants',
        season: 'summer',
        price: 1590,
        sizeType: 'numeric',
        startSize: '44',
        endSize: '56',
        image: '/images/products/bf-pant-01.jpg'
      }
    });
    assert.equal(chinoRes.status, 201);

    const slideTitle = `Eid Tag Fallback ${uid('SL503')}`;
    const slideRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'promo',
        tagEn: 'EID SPECIAL',
        tagBn: '',
        titleEn: slideTitle,
        titleBn: 'ঈদ স্পেশাল কালেকশন',
        image: '/images/hero/hero-slide-1.jpg',
        isActive: true
      }
    });
    assert.equal(slideRes.status, 201);
    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const sid = slideRes.data.slide.id;
    await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', {
      method: 'PATCH',
      token,
      body: { orderedIds: [sid, ...allSlides.filter((s) => s.id !== sid).map((s) => s.id)] }
    });

    await page.goto(`${baseUrl}/`);

    // Sign up customer via AuthModal so ProfileModal can be verified in bn mode
    await page.clickByText(/Create Profile/i, { selector: 'a, button' });
    await page.waitFor(() => Boolean(document.querySelector('.fixed.inset-0.z-50 form')));
    await page.fillSelector('.fixed.inset-0.z-50 input[placeholder*="Tanvir"]', 'Bilingual Tester');
    await page.fillSelector('.fixed.inset-0.z-50 input[placeholder*="email@gmail.com"]', 'bn.tester@example.com');
    const pwInputs = await page.eval(() => {
      const inputs = Array.from(document.querySelectorAll('.fixed.inset-0.z-50 input[type="password"]'));
      inputs.forEach((el) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, 'secret123');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
      return inputs.length;
    });
    assert.equal(pwInputs, 2);
    await page.clickSelector('.fixed.inset-0.z-50 form button[type="submit"]');
    await page.waitFor(() => !document.querySelector('.fixed.inset-0.z-50 form'));

    // Toggle Storefront to Bangla (bn)
    await page.clickSelector('button[aria-label="Toggle language"]');
    await page.waitFor(() => localStorage.getItem('boldframe_lang') === 'bn');

    // 1. Navbar Bengali parity
    const headerInfo = await page.eval(() => {
      const header = document.querySelector('header');
      const search = header?.querySelector('input[type="search"]');
      return {
        text: header?.innerText || '',
        placeholder: search?.getAttribute('placeholder') || ''
      };
    });
    assert.ok(headerInfo.text.includes('সাইজ চার্ট'), `Navbar missing Bengali Size Chart: ${headerInfo.text}`);
    assert.ok(headerInfo.text.includes('ব্যাগ'), `Navbar missing Bengali Cart: ${headerInfo.text}`);
    assert.ok(headerInfo.text.includes('টেইলর্ড প্লাস-সাইজ'), `Navbar missing Bengali tagline: ${headerInfo.text}`);
    assert.ok(!/Size Chart|\bCart\b|TAILORED PLUS-SIZE/.test(headerInfo.text), `Navbar still contains English strings in bn mode: ${headerInfo.text}`);
    assert.ok(/[\u0980-\u09FF]/.test(headerInfo.placeholder), `Navbar search placeholder not Bengali: ${headerInfo.placeholder}`);

    // 2. HeroSlider tagEn fallback in bn mode
    await page.clickSelector('button[aria-label="Go to slide 1"]');
    await page.waitFor(() => (document.querySelector('h1')?.innerText || '').includes('ঈদ স্পেশাল কালেকশন'));
    const heroTextBn = await page.eval(() => document.querySelector('h1')?.closest('div.relative.overflow-hidden')?.innerText || '');
    assert.ok(heroTextBn.includes('EID SPECIAL'), `HeroSlider must fall back to tagEn "EID SPECIAL" when tagBn is empty: ${heroTextBn}`);

    // 3. CategoryDrawer Bengali parity
    await page.clickSelector('button[aria-label="Open Categories Menu"]');
    const drawerTxt = await page.waitFor(() => {
      const m = document.querySelector('.fixed.inset-0.z-50');
      return m ? m.innerText : false;
    });
    assert.ok(drawerTxt.includes('ফ্রি টেইলরিং'), 'CategoryDrawer missing Bengali Free Tailoring');
    assert.ok(drawerTxt.includes('ইঞ্চি'), 'CategoryDrawer missing Bengali Inches');
    assert.ok(!/Free Tailoring|\bInches\b|3XL to 14XL/.test(drawerTxt), `CategoryDrawer leaked English in bn mode: ${drawerTxt}`);
    await closeTopModal(page);

    // 4. ProfileModal Bengali parity (no raw "saveAddress" key)
    await page.clickSelector('header button.user-btn');
    const profileTxt = await page.waitFor(() => {
      const m = document.querySelector('.fixed.inset-0.z-50');
      return m && /ঠিকানা/.test(m.innerText || '') ? m.innerText : false;
    });
    assert.ok(profileTxt.includes('ঠিকানা সংরক্ষণ করুন'), 'ProfileModal missing localized saveAddress button');
    assert.ok(!profileTxt.includes('saveAddress'), 'ProfileModal leaked raw "saveAddress" key');
    await closeTopModal(page);

    // 5. Numeric ProductModal fit note must NOT mention 6XL or chest
    await openProductDetailsByTitle(page, 'টি৫ নিউমেরিক চিনো');
    const modalTxt = await page.getText('.fixed.inset-0.z-50');
    assert.ok(!/6XL|chest|চেস্ট/i.test(modalTxt), `Numeric ProductModal must not mention 6XL or chest: ${modalTxt}`);
    page.assertNoPageErrors('T5-03');
  });

  it('T5-04: HeroSlider spotlight product title, price & modal click persist under Storefront filters', async () => {
    const { baseUrl } = getHarness();
    const token = await loginAdminApi(baseUrl);

    const slideTitle = `Filtered Spotlight Slide ${uid('T504')}`;
    const slideRes = await apiRequest(baseUrl, '/api/admin/hero-slides', {
      method: 'POST',
      token,
      body: {
        slideType: 'hot',
        titleEn: slideTitle,
        spotlightProductId: 'bf-katua-01',
        spotlightLabelEn: 'Top Pick',
        image: '/images/hero/hero-slide-1.jpg',
        isActive: true
      }
    });
    assert.equal(slideRes.status, 201);
    const allSlides = (await apiRequest(baseUrl, '/api/admin/hero-slides', { token })).data;
    const sid = slideRes.data.slide.id;
    await apiRequest(baseUrl, '/api/admin/hero-slides/reorder', {
      method: 'PATCH',
      token,
      body: { orderedIds: [sid, ...allSlides.filter((s) => s.id !== sid).map((s) => s.id)] }
    });

    await page.goto(`${baseUrl}/`);
    await page.waitFor((t) => (document.querySelector('h1')?.innerText || '').includes(t), { args: [slideTitle] });

    // Apply Women's Plus filter in CategoryDrawer so bf-katua-01 (mens) is excluded from FeaturedShowcase
    await page.clickSelector('button[aria-label="Open Categories Menu"]');
    await page.clickByText(/Women's Plus/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });
    await page.clickByText(/All Women's Plus/i, { scopeSelector: '.fixed.inset-0.z-50', selector: 'button' });

    await page.waitFor(() => {
      const txt = document.getElementById('featured-showcase-section')?.innerText || '';
      return !txt.includes('Royal Navy Blue Full Sleeve Katua');
    });

    // Verify HeroSlider spotlight card STILL shows Royal Navy Blue Full Sleeve Katua & 1,250
    const spotlightText = await page.eval(() => {
      const h1 = document.querySelector('h1');
      const hero = h1 ? h1.closest('div.relative.overflow-hidden') : null;
      const btn = Array.from(hero?.querySelectorAll('button') || []).find((b) =>
        /Product Spotlight/i.test(b.innerText || '')
      );
      return btn?.innerText || '';
    });
    assert.ok(
      spotlightText.includes('Royal Navy Blue Full Sleeve Katua') && /1,?250/.test(spotlightText),
      `Spotlight card vanished under Storefront filter! Got: ${spotlightText}`
    );

    // Click spotlight card and verify ProductModal opens for bf-katua-01
    await page.clickByText(/Royal Navy Blue Full Sleeve Katua/i, { selector: 'button' });
    await page.waitFor(() => {
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0.z-50'));
      return modals.some((m) => (m.querySelector('h1')?.innerText || '').includes('Royal Navy Blue Full Sleeve Katua'));
    });
    page.assertNoPageErrors('T5-04');
  });

  it('T5-05: E2E runner fails with non-zero exit code when nesting === 0 after() hook throws', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-hook-fail-'));
    try {
      const probeFile = path.join(tmpDir, 'after-fail.test.js');
      fs.writeFileSync(
        probeFile,
        [
          "'use strict';",
          "const { describe, it, after } = require('node:test');",
          "const assert = require('node:assert/strict');",
          "describe('Hook Failure Probe', () => {",
          "  after(() => { throw new Error('Simulated after hook failure'); });",
          "  it('passes child test', async () => { assert.equal(1, 1); });",
          '});',
          ''
        ].join('\n'),
        'utf8'
      );

      const runnerPath = path.resolve(__dirname, '../runner.js');
      const res = spawnSync(process.execPath, [runnerPath, `--file=${probeFile}`], {
        encoding: 'utf8',
        timeout: 20000
      });

      assert.notEqual(res.status, 0, `Runner must exit non-zero on after() hook failure, got 0.\nSTDOUT:\n${res.stdout}`);
      const combined = `${res.stdout}\n${res.stderr}`;
      assert.match(combined, /hookFailed=1/i, `Expected hookFailed=1 in runner output:\n${combined}`);
      assert.match(combined, /Simulated after hook failure/i, `Expected hook error message in runner output:\n${combined}`);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
