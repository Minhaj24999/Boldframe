const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-admin-password';
process.env.ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || 'test-admin-token-secret';

const app = require('../src/server');

let server;
let adminToken;
const PORT = 5055;
const BASE_URL = `http://localhost:${PORT}`;

const DATA_DIR = path.join(__dirname, '../src/data');
const DATA_FILES = [
  'products.json',
  'orders.json',
  'settings.json',
  'taxonomy.json',
  'heroSlides.json',
  'sizeCharts.json'
];
const snapshots = new Map();
let snapshotsRestored = false;
let hooksRegistered = false;

function restoreSnapshots() {
  if (snapshotsRestored || snapshots.size === 0) return;
  snapshotsRestored = true;
  for (const [filePath, snap] of snapshots.entries()) {
    if (snap.exists) {
      fs.writeFileSync(filePath, snap.content);
    } else if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

const onSigInt = () => {
  restoreSnapshots();
  process.exit(130);
};
const onSigTerm = () => {
  restoreSnapshots();
  process.exit(143);
};
const onUncaught = (err) => {
  console.error('[api.test] Uncaught exception:', err);
  restoreSnapshots();
  process.exit(1);
};
const onExit = () => {
  restoreSnapshots();
};

function registerSafetyHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;
  process.on('SIGINT', onSigInt);
  process.on('SIGTERM', onSigTerm);
  process.on('uncaughtException', onUncaught);
  process.on('exit', onExit);
}

function unregisterSafetyHooks() {
  if (!hooksRegistered) return;
  hooksRegistered = false;
  process.off('SIGINT', onSigInt);
  process.off('SIGTERM', onSigTerm);
  process.off('uncaughtException', onUncaught);
  process.off('exit', onExit);
}

test.before(async () => {
  for (const filename of DATA_FILES) {
    const filePath = path.join(DATA_DIR, filename);
    const exists = fs.existsSync(filePath);
    snapshots.set(filePath, {
      exists,
      content: exists ? fs.readFileSync(filePath, 'utf8') : null
    });
  }
  snapshotsRestored = false;
  registerSafetyHooks();

  await new Promise((resolve) => {
    server = app.listen(PORT, resolve);
  });

  const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
  });
  const loginData = await loginRes.json();
  adminToken = loginData.token;
});

test.after(async () => {
  unregisterSafetyHooks();
  restoreSnapshots();

  if (server && server.listening) {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
});

function adminHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`,
    ...extra
  };
}

// --- Existing 12 Regression Tests ---

test('GET /api/health should return ok status', async () => {
  const res = await fetch(`${BASE_URL}/api/health`);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.status, 'ok');
  assert.equal(data.adminEmail, process.env.ADMIN_EMAIL);
});

test('GET /api/districts should return 64 districts with 3-tier delivery fees', async () => {
  const res = await fetch(`${BASE_URL}/api/districts`);
  const districts = await res.json();
  assert.equal(res.status, 200);
  assert.equal(districts.length, 64);

  const dhaka = districts.find(d => d.name === 'Dhaka');
  assert.equal(dhaka.deliveryFee, 80);

  const gazipur = districts.find(d => d.name === 'Gazipur');
  assert.equal(gazipur.deliveryFee, 100);

  const chattogram = districts.find(d => d.name === 'Chattogram');
  assert.equal(chattogram.deliveryFee, 130);
});

test('GET /api/products should return seed products with 3XL-14XL sizes', async () => {
  const res = await fetch(`${BASE_URL}/api/products`);
  const products = await res.json();
  assert.equal(res.status, 200);
  assert.ok(products.length >= 15);

  const katua = products.find(p => p.sku === 'BF-KT-101');
  assert.ok(katua);
  assert.ok(katua.sizes.includes('14XL'));
  assert.ok(katua.fabricSpecs.gsm);
  assert.equal(katua.sizeStock['14XL'], true);
  assert.equal(katua.sizeType, 'letter');
  assert.equal(katua.startSize, '3XL');
  assert.equal(katua.endSize, '14XL');
});

test('GET /api/products with chestSize filter should filter by mapped size', async () => {
  const res = await fetch(`${BASE_URL}/api/products?chestSize=54`);
  const products = await res.json();
  assert.equal(res.status, 200);
  assert.ok(products.length > 0);
  // Chest 54 maps to 6XL
  products.forEach(p => {
    assert.ok(p.sizes.includes('6XL'));
  });
});

test('POST /api/orders should calculate 3-tier delivery and generate order ID', async () => {
  // 1. Order inside Dhaka
  const resDhaka = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Shakib Al Hasan',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur 1, Dhaka',
      items: [
        { productId: 'bf-katua-01', sku: 'BF-KT-101', price: 1250, size: '6XL', quantity: 1 }
      ],
      paymentMethod: 'COD'
    })
  });
  const dataDhaka = await resDhaka.json();
  assert.equal(resDhaka.status, 201);
  assert.ok(dataDhaka.orderId.startsWith('BF-ORD-'));
  assert.equal(dataDhaka.order.deliveryFee, 80);
  assert.equal(dataDhaka.order.totalAmount, 1330);

  // 2. Order in Sub-Dhaka (Gazipur)
  const resSub = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Rahim Uddin',
      phone: '01811223344',
      district: 'Gazipur',
      fullAddress: 'Chowrasta, Gazipur',
      items: [
        { productId: 'bf-tee-01', sku: 'BF-TS-301', price: 650, size: '7XL', quantity: 1 }
      ],
      paymentMethod: 'COD'
    })
  });
  const dataSub = await resSub.json();
  assert.equal(resSub.status, 201);
  assert.equal(dataSub.order.deliveryFee, 100);
  assert.equal(dataSub.order.totalAmount, 750);

  // 3. Order Outside Dhaka (Sylhet) with bKash TrxID
  const resSylhet = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Farhan Kabir',
      phone: '01911223344',
      district: 'Sylhet',
      fullAddress: 'Zindabazar, Sylhet',
      items: [
        { productId: 'bf-pant-01', sku: 'BF-JN-701', price: 1750, size: '52', quantity: 1 }
      ],
      paymentMethod: 'bKash',
      trxId: 'TRX99283748',
      senderPhone: '01936743699'
    })
  });
  const dataSylhet = await resSylhet.json();
  assert.equal(resSylhet.status, 201);
  assert.equal(dataSylhet.order.deliveryFee, 130);
  assert.equal(dataSylhet.order.totalAmount, 1880);
  assert.equal(dataSylhet.order.trxId, 'TRX99283748');
});

test('POST /api/admin/login should enforce authorized email from env', async () => {
  // Wrong email
  const resWrong = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'hacker@gmail.com', password: process.env.ADMIN_PASSWORD })
  });
  assert.equal(resWrong.status, 401);

  // Correct email & pass (also resets loginAttempts)
  const resCorrect = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
  });
  const dataCorrect = await resCorrect.json();
  assert.equal(resCorrect.status, 200);
  assert.ok(dataCorrect.token);
  assert.equal(dataCorrect.email, process.env.ADMIN_EMAIL);
  adminToken = dataCorrect.token;
});

test('POST /api/auth/register should create new customer profile', async () => {
  const res = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Mohammad Rahim',
      emailOrPhone: 'rahim@example.com',
      password: 'password123'
    })
  });
  const data = await res.json();
  assert.equal(res.status, 201);
  assert.ok(data.success);
  assert.equal(data.user.name, 'Mohammad Rahim');
  assert.equal(data.user.email, 'rahim@example.com');
  assert.ok(data.token);
});

test('POST /api/auth/login should authenticate registered customer', async () => {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      emailOrPhone: 'rahim@example.com',
      password: 'password123'
    })
  });
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.ok(data.success);
  assert.equal(data.user.name, 'Mohammad Rahim');
});

test('POST /api/auth/social should register or login with Google & Facebook', async () => {
  // 1. Google
  const resGoogle = await fetch(`${BASE_URL}/api/auth/social`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'google',
      name: 'Shafiqul Islam',
      email: 'shafiq@gmail.com'
    })
  });
  const dataGoogle = await resGoogle.json();
  assert.equal(resGoogle.status, 200);
  assert.ok(dataGoogle.success);
  assert.equal(dataGoogle.user.provider, 'google');
  assert.equal(dataGoogle.user.name, 'Shafiqul Islam');
  assert.equal(dataGoogle.user.email, 'shafiq@gmail.com');

  // 2. Facebook
  const resFB = await fetch(`${BASE_URL}/api/auth/social`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'facebook',
      name: 'Kamrul Hasan',
      phone: '01819998877'
    })
  });
  const dataFB = await resFB.json();
  assert.equal(resFB.status, 200);
  assert.ok(dataFB.success);
  assert.equal(dataFB.user.provider, 'facebook');
  assert.equal(dataFB.user.name, 'Kamrul Hasan');
});

test('SECURITY: Admin orders route must reject unauthenticated requests (BFLA Defense)', async () => {
  const res = await fetch(`${BASE_URL}/api/admin/orders`);
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.ok(data.error.includes('Unauthorized'));
});

test('SECURITY: Order tracking must reject short substring queries & sanitize PII', async () => {
  // Substring query rejection
  const resShort = await fetch(`${BASE_URL}/api/orders/track/01`);
  assert.equal(resShort.status, 400);

  // Create a bKash order with PII (fullAddress, trxId, phone) so test is self-contained
  const createRes = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'PII Guard Tester',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Secret Lane 42, Dhaka',
      items: [{ productId: 'bf-katua-01', sku: 'BF-KT-101', price: 1250, size: '6XL', quantity: 1 }],
      paymentMethod: 'bKash',
      trxId: 'TRX77665544',
      senderPhone: '01711223344'
    })
  });
  assert.equal(createRes.status, 201);
  const createData = await createRes.json();

  // Tracking query for existing order must return 200 and sanitize PII
  const resValid = await fetch(`${BASE_URL}/api/orders/track/01711223344`);
  assert.equal(resValid.status, 200);
  const rawText = await resValid.text();
  const data = JSON.parse(rawText);
  assert.equal(data.order.id, createData.orderId);
  assert.equal(data.order.fullAddress, undefined, 'Must not leak full address in tracking');
  assert.equal(data.order.trxId, undefined, 'Must not leak trxId in tracking');
  assert.equal(data.order.phone, undefined, 'Must not leak customer phone in tracking');
  assert.ok(!rawText.includes('Secret Lane 42'), 'Must not leak street address in tracking payload');
  assert.ok(!rawText.includes('TRX77665544'), 'Must not leak trxId in tracking payload');
});

test('SECURITY: Customer login must reject wrong password & non-existent accounts', async () => {
  const resWrong = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      emailOrPhone: 'rahim@example.com',
      password: 'wrong_password_xyz'
    })
  });
  assert.equal(resWrong.status, 401);

  const resNonExistent = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      emailOrPhone: 'nonexistent_hacker@example.com',
      password: 'somepassword'
    })
  });
  assert.equal(resNonExistent.status, 401);
});

// --- Item 6: Settings Cache Fix ---

test('GET /api/settings reflects PUT /api/admin/settings updates immediately without stale cache', async () => {
  const newHotline = '+8801700001122';
  const putRes = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ hotline: newHotline })
  });
  assert.equal(putRes.status, 200);

  const getRes = await fetch(`${BASE_URL}/api/settings`);
  assert.equal(getRes.status, 200);
  const settings = await getRes.json();
  assert.equal(settings.hotline, newHotline);
});

// --- Item 2: R1 Dynamic Taxonomy ---

test('R1: GET /api/taxonomy returns seeded categories, subCategories, and seasons', async () => {
  const res = await fetch(`${BASE_URL}/api/taxonomy`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.categories.some(c => c.value === 'mens'));
  assert.ok(data.categories.some(c => c.value === 'womens'));
  assert.equal(data.subCategories.length, 10);
  assert.ok(data.subCategories.some(s => s.value === 'katua'));
  assert.ok(data.seasons.some(s => s.value === 'summer'));
  assert.ok(data.seasons.some(s => s.value === 'winter'));
});

test('R1: POST & DELETE /api/admin/taxonomy enforces auth, validation, slugification, and duplicate checks', async () => {
  // Auth guard
  const unauthRes = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'categories', labelEn: 'Unisex' })
  });
  assert.equal(unauthRes.status, 401);

  const badTokenRes = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer bad_token' },
    body: JSON.stringify({ type: 'categories', labelEn: 'Unisex' })
  });
  assert.equal(badTokenRes.status, 403);

  // Validation errors
  const badType = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'invalidType', labelEn: 'Test' })
  });
  assert.equal(badType.status, 400);

  const missingLabel = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'categories', labelEn: '   ' })
  });
  assert.equal(missingLabel.status, 400);

  const emptySlug = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'categories', labelEn: '!!!' })
  });
  assert.equal(emptySlug.status, 400);

  // Duplicate via alias ("Men" -> "mens")
  const dupAlias = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'categories', labelEn: 'Men' })
  });
  assert.equal(dupAlias.status, 409);

  // Create custom category with apostrophe
  const createCat = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'categories', labelEn: "Children's", labelBn: 'শিশুদের' })
  });
  assert.equal(createCat.status, 201);
  const catBody = await createCat.json();
  assert.equal(catBody.item.value, 'childrens');

  // Create custom subCategory (with category alias normalization)
  const createSub = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'subCategories', labelEn: 'Fotua', category: 'men' })
  });
  assert.equal(createSub.status, 201);
  const subBody = await createSub.json();
  assert.equal(subBody.item.value, 'fotua');
  assert.equal(subBody.item.category, 'mens');

  // Create custom season
  const createSeason = await fetch(`${BASE_URL}/api/admin/taxonomy`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ type: 'seasons', labelEn: 'All-Season' })
  });
  assert.equal(createSeason.status, 201);
  const seasonBody = await createSeason.json();
  assert.equal(seasonBody.item.value, 'all-season');

  // Verify persisted via GET /api/taxonomy
  const getTax = await fetch(`${BASE_URL}/api/taxonomy`);
  const taxData = await getTax.json();
  assert.ok(taxData.categories.some(c => c.value === 'childrens'));
  assert.ok(taxData.subCategories.some(s => s.value === 'fotua'));
  assert.ok(taxData.seasons.some(s => s.value === 'all-season'));

  // Delete & 404
  const delRes = await fetch(`${BASE_URL}/api/admin/taxonomy/seasons/all-season`, {
    method: 'DELETE',
    headers: adminHeaders()
  });
  assert.equal(delRes.status, 200);
  const delBody = await delRes.json();
  assert.ok(!delBody.taxonomy.seasons.some(s => s.value === 'all-season'));

  const delMissing = await fetch(`${BASE_URL}/api/admin/taxonomy/seasons/nonexistent`, {
    method: 'DELETE',
    headers: adminHeaders()
  });
  assert.equal(delMissing.status, 404);
});

test('R1: Category alias normalization in GET /api/products and auto-registration on POST /api/admin/products', async () => {
  const menRes = await fetch(`${BASE_URL}/api/products?category=men`);
  const menProducts = await menRes.json();
  assert.equal(menRes.status, 200);
  assert.ok(menProducts.length > 0);
  assert.ok(menProducts.every(p => p.category === 'mens'));

  const womenRes = await fetch(`${BASE_URL}/api/products?category=women`);
  const womenProducts = await womenRes.json();
  assert.equal(womenRes.status, 200);
  assert.ok(womenProducts.length > 0);
  assert.ok(womenProducts.every(p => p.category === 'womens'));

  // Create product with omitted subCategory — must NOT auto-register 'apparel'
  const omitSubRes = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      titleEn: 'Classic Women Tunic',
      price: 1200,
      category: 'women'
    })
  });
  assert.equal(omitSubRes.status, 201);
  const omitSubData = await omitSubRes.json();
  assert.equal(omitSubData.product.category, 'womens');
  assert.equal(omitSubData.product.subCategory, 'apparel');

  let taxAfterOmit = await (await fetch(`${BASE_URL}/api/taxonomy`)).json();
  assert.ok(!taxAfterOmit.subCategories.some(s => s.value === 'apparel'));

  // Create product with custom category, subCategory, season — must auto-register
  const customProdRes = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      titleEn: 'Festive Unisex Punches',
      price: 1400,
      category: 'Unisex',
      subCategory: 'Festive Wear',
      season: 'Monsoon'
    })
  });
  assert.equal(customProdRes.status, 201);
  const taxAfterCustom = await (await fetch(`${BASE_URL}/api/taxonomy`)).json();
  assert.ok(taxAfterCustom.categories.some(c => c.value === 'unisex'));
  assert.ok(taxAfterCustom.subCategories.some(s => s.value === 'festive-wear'));
  assert.ok(taxAfterCustom.seasons.some(s => s.value === 'monsoon'));
});

// --- Item 3: R2 Per-Product Size Ranges & Product CRUD ---

test('R2: POST /api/admin/products generates inclusive letter & numeric size ranges and rejects invalid ranges', async () => {
  // Letter subset 3XL-7XL
  const res3to7 = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      title: 'Limited Katua',
      price: 1100,
      category: 'mens',
      subCategory: 'katua',
      sizeType: 'letter',
      startSize: '3XL',
      endSize: '7XL'
    })
  });
  assert.equal(res3to7.status, 201);
  const body3to7 = await res3to7.json();
  assert.deepEqual(body3to7.product.sizes, ['3XL', '4XL', '5XL', '6XL', '7XL']);
  assert.deepEqual(Object.keys(body3to7.product.sizeStock), ['3XL', '4XL', '5XL', '6XL', '7XL']);
  assert.equal(body3to7.product.sizeType, 'letter');
  assert.equal(body3to7.product.startSize, '3XL');
  assert.equal(body3to7.product.endSize, '7XL');

  // Letter subset 7XL-14XL
  const res7to14 = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      title: 'Grand Plus Panjabi',
      price: 1850,
      category: 'mens',
      subCategory: 'panjabi',
      sizeType: 'letter',
      startSize: '7XL',
      endSize: '14XL'
    })
  });
  assert.equal(res7to14.status, 201);
  const body7to14 = await res7to14.json();
  assert.deepEqual(body7to14.product.sizes, ['7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL']);

  // Numeric range 44-66 and waist alias subset 48-56
  const resNumFull = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      title: 'Full Waist Denim',
      price: 1700,
      category: 'mens',
      subCategory: 'pants',
      sizeType: 'numeric',
      startSize: '44',
      endSize: '66'
    })
  });
  assert.equal(resNumFull.status, 201);
  const bodyNumFull = await resNumFull.json();
  assert.equal(bodyNumFull.product.sizes.length, 12);
  assert.equal(bodyNumFull.product.sizes[0], '44');
  assert.equal(bodyNumFull.product.sizes[11], '66');

  const resWaistSub = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      title: 'Mid Waist Cargo',
      price: 1550,
      category: 'mens',
      subCategory: 'pants',
      sizeType: 'waist',
      startSize: '48',
      endSize: '56'
    })
  });
  assert.equal(resWaistSub.status, 201);
  const bodyWaistSub = await resWaistSub.json();
  assert.equal(bodyWaistSub.product.sizeType, 'numeric');
  assert.deepEqual(bodyWaistSub.product.sizes, ['48', '50', '52', '54', '56']);

  // Invalid ranges -> 400
  const invalidCases = [
    { startSize: '10XL', endSize: '5XL', sizeType: 'letter' },
    { startSize: '60', endSize: '48', sizeType: 'numeric' },
    { startSize: '3XL', endSize: '56' },
    { startSize: '3XL' },
    { startSize: 'XXXL', endSize: '7XL', sizeType: 'letter' },
    { sizeType: 'metric', startSize: '3XL', endSize: '5XL' }
  ];

  for (const invalid of invalidCases) {
    const badRes = await fetch(`${BASE_URL}/api/admin/products`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({
        title: 'Invalid Product',
        price: 999,
        category: 'mens',
        ...invalid
      })
    });
    assert.equal(badRes.status, 400, `Expected 400 for invalid range: ${JSON.stringify(invalid)}`);
  }
});

test('R2: Frontend payload compat, PUT /api/admin/products/:id range edit, and PATCH stock range check', async () => {
  // Frontend-compatible payload
  const createRes = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      titleEn: 'Combed Cotton Polo',
      descriptionEn: 'Soft breathable pique',
      fabric: { gsm: '220 GSM', material: '100% Cotton' },
      featured: true,
      price: 950,
      category: 'men',
      subCategory: 'polo',
      sizes: [
        { size: '3XL', chest: '46', inStock: true },
        { size: '4XL', chest: '48', inStock: true },
        { size: '5XL', chest: '50', inStock: false },
        { size: '6XL', chest: '52', inStock: true },
        { size: '7XL', chest: '54', inStock: true }
      ]
    })
  });
  assert.equal(createRes.status, 201);
  const created = (await createRes.json()).product;
  assert.equal(created.title, 'Combed Cotton Polo');
  assert.equal(created.description, 'Soft breathable pique');
  assert.equal(created.fabricSpecs.gsm, '220 GSM');
  assert.equal(created.isFeatured, true);
  assert.equal(created.category, 'mens');
  assert.deepEqual(created.sizes, ['3XL', '4XL', '5XL', '6XL', '7XL']);
  assert.equal(created.sizeStock['5XL'], false);
  assert.equal(created.sizeStock['6XL'], true);

  // PATCH stock rejects out-of-range size with 400
  const badStock = await fetch(`${BASE_URL}/api/admin/products/${created.id}/stock`, {
    method: 'PATCH',
    headers: adminHeaders(),
    body: JSON.stringify({ size: '12XL', inStock: true })
  });
  assert.equal(badStock.status, 400);

  // PATCH stock accepts valid size in range
  const goodStock = await fetch(`${BASE_URL}/api/admin/products/${created.id}/stock`, {
    method: 'PATCH',
    headers: adminHeaders(),
    body: JSON.stringify({ size: '6XL', inStock: false })
  });
  assert.equal(goodStock.status, 200);
  assert.equal((await goodStock.json()).product.sizeStock['6XL'], false);

  // PUT updates range to 5XL-9XL: preserves 5XL(false) & 6XL(false), defaults 8XL/9XL(true), drops 3XL/4XL
  const putRes = await fetch(`${BASE_URL}/api/admin/products/${created.id}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({
      titleEn: 'Updated Combed Polo',
      sizeType: 'letter',
      startSize: '5XL',
      endSize: '9XL'
    })
  });
  assert.equal(putRes.status, 200);
  const updated = (await putRes.json()).product;
  assert.equal(updated.title, 'Updated Combed Polo');
  assert.deepEqual(updated.sizes, ['5XL', '6XL', '7XL', '8XL', '9XL']);
  assert.equal(updated.sizeStock['5XL'], false);
  assert.equal(updated.sizeStock['6XL'], false);
  assert.equal(updated.sizeStock['7XL'], true);
  assert.equal(updated.sizeStock['8XL'], true);
  assert.equal(updated.sizeStock['9XL'], true);
  assert.equal(updated.sizeStock['3XL'], undefined);
  assert.equal(updated.sizeStock['4XL'], undefined);

  // PUT 404 & 400 checks
  const put404 = await fetch(`${BASE_URL}/api/admin/products/nonexistent-id-999`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ title: 'Nope' })
  });
  assert.equal(put404.status, 404);

  const put400 = await fetch(`${BASE_URL}/api/admin/products/${created.id}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ sizeType: 'letter', startSize: '12XL', endSize: '4XL' })
  });
  assert.equal(put400.status, 400);
});

// --- Item 4: R3 Hero Slider ---

test('R3: Hero Slider public GET, admin CRUD, active filtering, auth, and reorder validation', async () => {
  // Public GET returns 3 active seeded slides in order
  const pubRes = await fetch(`${BASE_URL}/api/hero-slides`);
  assert.equal(pubRes.status, 200);
  const pubSlides = await pubRes.json();
  assert.equal(pubSlides.length, 3);
  assert.deepEqual(pubSlides.map(s => s.id), ['slide-1', 'slide-2', 'slide-3']);

  // Auth guard
  const unauthAdmin = await fetch(`${BASE_URL}/api/admin/hero-slides`);
  assert.equal(unauthAdmin.status, 401);

  const unauthPost = await fetch(`${BASE_URL}/api/admin/hero-slides`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ titleEn: 'Promo', image: '/images/hero/hero-slide-1.jpg' })
  });
  assert.equal(unauthPost.status, 401);

  // Validation 400
  const missingFields = await fetch(`${BASE_URL}/api/admin/hero-slides`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ titleEn: 'No Image' })
  });
  assert.equal(missingFields.status, 400);

  const badType = await fetch(`${BASE_URL}/api/admin/hero-slides`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ titleEn: 'Bad Type', image: '/images/hero/hero-slide-1.jpg', slideType: 'invalid' })
  });
  assert.equal(badType.status, 400);

  // Create inactive promo slide
  const createRes = await fetch(`${BASE_URL}/api/admin/hero-slides`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      slideType: 'promo',
      isActive: false,
      titleEn: 'Eid Mega Offer 20% Off',
      titleBn: 'ঈদ মেগা অফার ২০% ছাড়',
      offerBadgeEn: '20% OFF',
      promoCode: 'EID20',
      ctaEn: 'Shop Offer',
      ctaLink: '#featured-showcase-section?isOffer=true',
      image: '/images/hero/hero-slide-1.jpg'
    })
  });
  assert.equal(createRes.status, 201);
  const createdBody = await createRes.json();
  const newId = createdBody.slide.id;
  assert.equal(createdBody.slide.order, 3);
  assert.equal(createdBody.slide.promoCode, 'EID20');

  // Public omits inactive unless ?all=true
  const activeOnly = await (await fetch(`${BASE_URL}/api/hero-slides`)).json();
  assert.equal(activeOnly.length, 3);
  const allSlides = await (await fetch(`${BASE_URL}/api/hero-slides?all=true`)).json();
  assert.equal(allSlides.length, 4);

  // PUT updates slide to active
  const putRes = await fetch(`${BASE_URL}/api/admin/hero-slides/${newId}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ isActive: true, slideType: 'hot', spotlightLabelEn: 'Hot Pick' })
  });
  assert.equal(putRes.status, 200);
  const putBody = await putRes.json();
  assert.equal(putBody.slide.isActive, true);
  assert.equal(putBody.slide.slideType, 'hot');

  // PUT 404 & 400
  assert.equal((await fetch(`${BASE_URL}/api/admin/hero-slides/missing-slide`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ titleEn: 'Test' })
  })).status, 404);

  assert.equal((await fetch(`${BASE_URL}/api/admin/hero-slides/${newId}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ titleEn: '   ' })
  })).status, 400);

  // PATCH reorder validation 400s
  const invalidReorders = [
    { orderedIds: 'not-array' },
    { orderedIds: ['slide-1', 'slide-2'] },
    { orderedIds: ['slide-1', 'slide-1', 'slide-2', 'slide-3'] },
    { orderedIds: ['slide-1', 'slide-2', 'slide-3', 'unknown-id'] }
  ];
  for (const payload of invalidReorders) {
    const badReorder = await fetch(`${BASE_URL}/api/admin/hero-slides/reorder`, {
      method: 'PATCH',
      headers: adminHeaders(),
      body: JSON.stringify(payload)
    });
    assert.equal(badReorder.status, 400);
  }

  // Valid reorder
  const validOrder = [newId, 'slide-3', 'slide-1', 'slide-2'];
  const reorderRes = await fetch(`${BASE_URL}/api/admin/hero-slides/reorder`, {
    method: 'PATCH',
    headers: adminHeaders(),
    body: JSON.stringify({ orderedIds: validOrder })
  });
  assert.equal(reorderRes.status, 200);
  const reordered = await reorderRes.json();
  assert.deepEqual(reordered.slides.map(s => s.id), validOrder);
  assert.deepEqual(reordered.slides.map(s => s.order), [0, 1, 2, 3]);

  // DELETE & order re-normalization
  const delRes = await fetch(`${BASE_URL}/api/admin/hero-slides/${newId}`, {
    method: 'DELETE',
    headers: adminHeaders()
  });
  assert.equal(delRes.status, 200);
  const afterDel = await delRes.json();
  assert.equal(afterDel.slides.length, 3);
  assert.deepEqual(afterDel.slides.map(s => s.order), [0, 1, 2]);

  assert.equal((await fetch(`${BASE_URL}/api/admin/hero-slides/missing-id`, {
    method: 'DELETE',
    headers: adminHeaders()
  })).status, 404);
});

// --- Item 5: R4 Custom Garment Size Charts ---

test('R4: Size Charts public GET & Admin CRUD with custom columns, rows, auth, and validation', async () => {
  // Public GET all
  const listRes = await fetch(`${BASE_URL}/api/size-charts`);
  assert.equal(listRes.status, 200);
  const charts = await listRes.json();
  assert.equal(charts.length, 4);
  assert.deepEqual(charts.map(c => c.garmentType), ['katua', 'jeans', 'cargo', 'tshirt']);

  // Public GET by id and garmentType + 404
  assert.equal((await fetch(`${BASE_URL}/api/size-charts/chart-katua`)).status, 200);
  const jeansChart = await (await fetch(`${BASE_URL}/api/size-charts/jeans`)).json();
  assert.equal(jeansChart.id, 'chart-jeans');
  assert.equal((await fetch(`${BASE_URL}/api/size-charts/unknown-garment`)).status, 404);

  // Auth guard
  assert.equal((await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nameEn: 'Fotua' })
  })).status, 401);

  // Validation 400 & duplicate 409
  assert.equal((await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ nameEn: '', columns: [], rows: [] })
  })).status, 400);

  assert.equal((await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      nameEn: 'Duplicate Katua',
      garmentType: 'katua',
      columns: [{ key: 'size', labelEn: 'Size' }],
      rows: []
    })
  })).status, 409);

  assert.equal((await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      nameEn: 'Bad Columns',
      garmentType: 'bad-col',
      columns: [{ key: 'size', labelEn: 'Size' }, { key: 'size', labelEn: 'Dup' }],
      rows: []
    })
  })).status, 400);

  // Create custom Fotua chart
  const createRes = await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      garmentType: 'fotua',
      nameEn: 'Fotua (3XL–10XL)',
      nameBn: 'ফতুয়া (৩XL–১০XL)',
      unit: 'inches',
      columns: [
        { key: 'size', labelEn: 'Size', labelBn: 'সাইজ' },
        { key: 'chest', labelEn: 'Chest', labelBn: 'বুক' },
        { key: 'length', labelEn: 'Length', labelBn: 'লম্বা' }
      ],
      rows: [
        { size: '3XL', chest: '49', length: '30' },
        { size: '4XL', chest: '51', length: '30.5' }
      ]
    })
  });
  assert.equal(createRes.status, 201);
  const createdBody = await createRes.json();
  assert.equal(createdBody.chart.id, 'chart-fotua');
  assert.equal(createdBody.chart.rows.length, 2);

  // Verify via GET /api/size-charts/fotua
  const getFotua = await fetch(`${BASE_URL}/api/size-charts/fotua`);
  assert.equal(getFotua.status, 200);
  assert.equal((await getFotua.json()).nameEn, 'Fotua (3XL–10XL)');

  // PUT update
  const putRes = await fetch(`${BASE_URL}/api/admin/size-charts/chart-fotua`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({
      nameEn: 'Fotua Updated (3XL–12XL)',
      rows: [
        { size: '3XL', chest: '49', length: '30' },
        { size: '4XL', chest: '51', length: '30.5' },
        { size: '5XL', chest: '53', length: '31' }
      ]
    })
  });
  assert.equal(putRes.status, 200);
  assert.equal((await putRes.json()).chart.rows.length, 3);

  assert.equal((await fetch(`${BASE_URL}/api/admin/size-charts/nonexistent`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ nameEn: 'Missing' })
  })).status, 404);

  // DELETE & 404
  const delRes = await fetch(`${BASE_URL}/api/admin/size-charts/chart-fotua`, {
    method: 'DELETE',
    headers: adminHeaders()
  });
  assert.equal(delRes.status, 200);
  const afterDel = await delRes.json();
  assert.equal(afterDel.charts.length, 4);
  assert.equal((await fetch(`${BASE_URL}/api/size-charts/chart-fotua`)).status, 404);
});

// --- Tier 5: Adversarial Security, Validation, Concurrency & Integrity Tests ---

test('T5-API-1: Auth & Security (requireAdmin on settings, forged token rejection, login/settings body safety, auth password)', async () => {
  // 1. GET /api/admin/settings requires valid admin token
  assert.equal((await fetch(`${BASE_URL}/api/admin/settings`)).status, 401);
  assert.equal((await fetch(`${BASE_URL}/api/admin/settings`, {
    headers: { Authorization: 'Bearer bad_token' }
  })).status, 403);
  const settingsOk = await fetch(`${BASE_URL}/api/admin/settings`, { headers: adminHeaders() });
  assert.equal(settingsOk.status, 200);

  // 2. Forged static substring token ("dHJpcGxl") rejected on all admin routes
  const forgedHeaders = { 'Content-Type': 'application/json', Authorization: 'Bearer dHJpcGxl' };
  for (const [method, endpoint, body] of [
    ['GET', '/api/admin/orders', undefined],
    ['GET', '/api/admin/settings', undefined],
    ['POST', '/api/admin/products', { title: 'Forged', price: 100, category: 'mens' }],
    ['GET', '/api/admin/hero-slides', undefined],
    ['POST', '/api/admin/size-charts', { nameEn: 'Forged', columns: [{ key: 'size', labelEn: 'Size' }], rows: [] }]
  ]) {
    const r = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: forgedHeaders,
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    assert.equal(r.status, 403, `Forged token must be rejected with 403 on ${method} ${endpoint}`);
  }

  // 3. POST /api/admin/login with non-string email or array/missing body returns 400 (never 500)
  for (const badBody of [
    { email: 123, password: 'x' },
    { email: {}, password: 'x' },
    ['not-an-object']
  ]) {
    const r = await fetch(`${BASE_URL}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(badBody)
    });
    assert.ok(r.status === 400 || r.status === 401, `Expected 400/401 for bad login body, got ${r.status}`);
  }

  // 4. PUT /api/admin/settings rejects non-object body & ignores __proto__ pollution
  const arraySettings = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify(['bad'])
  });
  assert.equal(arraySettings.status, 400);

  const protoSettings = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: '{"__proto__":{"polluted":true},"hotline":"+8801711112222"}'
  });
  assert.equal(protoSettings.status, 200);
  assert.equal(({}).polluted, undefined, 'Object.prototype must not be polluted by settings PUT');

  // 5. POST /api/auth/register rejects empty/short password
  const emptyPwReg = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'No Pass User', emailOrPhone: 'nopass@example.com', password: '' })
  });
  assert.equal(emptyPwReg.status, 400);

  // 6. Social-only account cannot be logged into via POST /api/auth/login with arbitrary password
  const socialRes = await fetch(`${BASE_URL}/api/auth/social`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'google',
      name: 'Social Victim',
      email: 'social_victim_t5@gmail.com'
    })
  });
  assert.equal(socialRes.status, 200);

  const socialLoginAttempt = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      emailOrPhone: 'social_victim_t5@gmail.com',
      password: 'arbitrary_wrong_password'
    })
  });
  assert.equal(socialLoginAttempt.status, 401);
});

test('T5-API-2: R2 mixed/invalid sizes, numeric modelNote, originalPrice/subCategory/boolean validation, and concurrent product IDs', async () => {
  const { resolveProductSizes } = require('../src/utils/sizeRanges');

  // 1. Direct unit check + API check for mixed/unknown sizes without sizeType
  assert.throws(() => resolveProductSizes({ sizes: ['3XL', '56'] }), (err) => err.status === 400);
  assert.throws(() => resolveProductSizes({ sizes: ['INVALID_SIZE'] }), (err) => err.status === 400);

  for (const badSizes of [['3XL', '56'], ['INVALID_SIZE']]) {
    const r = await fetch(`${BASE_URL}/api/admin/products`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ title: 'Mixed Size Test', price: 1200, category: 'mens', sizes: badSizes })
    });
    assert.equal(r.status, 400);
  }

  // 2. Reject invalid originalPrice, non-finite/boolean price, and punctuation-only subCategory
  for (const badPayload of [
    { title: 'Bad Orig 1', price: 1000, originalPrice: 'abc', category: 'mens' },
    { title: 'Bad Orig 2', price: 1000, originalPrice: -10, category: 'mens' },
    { title: 'Bad Price Bool', price: true, category: 'mens' },
    { title: 'Bad Price Inf', price: 1e400, category: 'mens' },
    { title: 'Bad Sub', price: 1000, category: 'mens', subCategory: '!!!' },
    { title: 'Bad Season', price: 1000, category: 'mens', season: '###' }
  ]) {
    const r = await fetch(`${BASE_URL}/api/admin/products`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify(badPayload)
    });
    assert.equal(r.status, 400, `Expected 400 for ${JSON.stringify(badPayload)}, got ${r.status}`);
  }

  // 3. Boolean string "false" must parse as false, not true
  const boolProdRes = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      title: 'Numeric Waist Chino T5',
      price: 1650,
      category: 'mens',
      subCategory: 'pants',
      sizeType: 'numeric',
      startSize: '44',
      endSize: '56',
      isFeatured: 'false',
      isNew: 'false'
    })
  });
  assert.equal(boolProdRes.status, 201);
  const boolProd = (await boolProdRes.json()).product;
  assert.equal(boolProd.isFeatured, false);
  assert.equal(boolProd.isNew, false);
  assert.ok(!/6xl|chest/i.test(boolProd.modelNote || ''), `Numeric product modelNote must not mention 6XL/chest: ${boolProd.modelNote}`);
  assert.ok(!/6xl|চেস্ট/i.test(boolProd.modelNoteBn || ''), `Numeric product modelNoteBn must not mention 6XL/chest: ${boolProd.modelNoteBn}`);

  // 4. Rapid parallel/same-ms POST /api/admin/products produces strictly unique IDs
  const parallelResponses = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      fetch(`${BASE_URL}/api/admin/products`, {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({
          title: `Concurrent Product ${idx}`,
          price: 1100 + idx,
          category: 'mens',
          subCategory: 'katua'
        })
      })
    )
  );
  const parallelBodies = await Promise.all(parallelResponses.map(r => r.json()));
  parallelResponses.forEach(r => assert.equal(r.status, 201));
  const ids = parallelBodies.map(b => b.product.id);
  assert.equal(new Set(ids).size, 5, `Expected 5 unique product IDs, got ${JSON.stringify(ids)}`);

  // 5. PUT scale switch (letter -> numeric) updates auto-generated modelNote/modelNoteBn & partial same-scale PUT preserves custom range
  const letterProdRes = await fetch(`${BASE_URL}/api/admin/products`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      title: 'Scale Switch Test Product',
      price: 1400,
      category: 'mens',
      subCategory: 'katua',
      sizeType: 'letter',
      startSize: '3XL',
      endSize: '7XL'
    })
  });
  assert.equal(letterProdRes.status, 201);
  const letterProd = (await letterProdRes.json()).product;
  assert.ok(/6XL|chest/i.test(letterProd.modelNote));

  const switchToNumRes = await fetch(`${BASE_URL}/api/admin/products/${letterProd.id}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({
      sizeType: 'numeric',
      startSize: '44',
      endSize: '56'
    })
  });
  assert.equal(switchToNumRes.status, 200);
  const switchedNum = (await switchToNumRes.json()).product;
  assert.equal(switchedNum.sizeType, 'numeric');
  assert.deepEqual(switchedNum.sizes, ['44', '46', '48', '50', '52', '54', '56']);
  assert.ok(!/6xl|chest/i.test(switchedNum.modelNote || ''), `Switched numeric product modelNote must not mention 6XL/chest: ${switchedNum.modelNote}`);
  assert.ok(!/6xl|চেস্ট/i.test(switchedNum.modelNoteBn || ''), `Switched numeric product modelNoteBn must not mention 6XL/chest: ${switchedNum.modelNoteBn}`);

  // Partial same-scale PUT with only { sizeType: 'numeric' } preserves existing custom 44-56 range
  const partialSameScaleRes = await fetch(`${BASE_URL}/api/admin/products/${letterProd.id}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ sizeType: 'numeric' })
  });
  assert.equal(partialSameScaleRes.status, 200);
  const preservedProd = (await partialSameScaleRes.json()).product;
  assert.equal(preservedProd.sizeType, 'numeric');
  assert.equal(preservedProd.startSize, '44');
  assert.equal(preservedProd.endSize, '56');
  assert.deepEqual(preservedProd.sizes, ['44', '46', '48', '50', '52', '54', '56']);

  // Switching back (numeric -> letter) updates auto-generated modelNote/modelNoteBn to letter scale
  const switchToLetterRes = await fetch(`${BASE_URL}/api/admin/products/${letterProd.id}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({
      sizeType: 'letter',
      startSize: '3XL',
      endSize: '7XL'
    })
  });
  assert.equal(switchToLetterRes.status, 200);
  const switchedLetter = (await switchToLetterRes.json()).product;
  assert.equal(switchedLetter.sizeType, 'letter');
  assert.ok(/6XL|chest/i.test(switchedLetter.modelNote || ''), `Switched letter product modelNote should restore chest/6XL note: ${switchedLetter.modelNote}`);
});

test('T5-API-3: R3 Hero Slides & R4 Size Charts order null/empty/false coercion, concurrent slides, and __proto__ row safety', async () => {
  // 1. PUT /api/admin/hero-slides/:id with order: null / "" / false preserves existing non-zero order
  const slidesBefore = await (await fetch(`${BASE_URL}/api/admin/hero-slides`, { headers: adminHeaders() })).json();
  const targetSlide = slidesBefore.find(s => Number(s.order) > 0);
  assert.ok(targetSlide, 'Expected a slide with non-zero order');
  const expectedOrder = targetSlide.order;

  for (const badOrder of [null, '', '   ', false, true, []]) {
    const r = await fetch(`${BASE_URL}/api/admin/hero-slides/${targetSlide.id}`, {
      method: 'PUT',
      headers: adminHeaders(),
      body: JSON.stringify({ order: badOrder })
    });
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(
      body.slide.order,
      expectedOrder,
      `${targetSlide.id} order must remain ${expectedOrder} when order=${JSON.stringify(badOrder)}, got ${body.slide.order}`
    );
  }

  // 2. POST & PUT /api/admin/size-charts with order: null / "" preserves charts.length / existing order
  const chartPostNull = await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      garmentType: 't5-order-test',
      nameEn: 'Order Null Test',
      order: null,
      columns: [{ key: 'size', labelEn: 'Size' }],
      rows: [{ size: '3XL' }]
    })
  });
  assert.equal(chartPostNull.status, 201);
  const createdChart = (await chartPostNull.json()).chart;
  assert.equal(createdChart.order, 4, `Expected order=4 (charts.length), got ${createdChart.order}`);

  const chartPutEmpty = await fetch(`${BASE_URL}/api/admin/size-charts/${createdChart.id}`, {
    method: 'PUT',
    headers: adminHeaders(),
    body: JSON.stringify({ order: '', nameEn: 'Order Empty Preserved' })
  });
  assert.equal(chartPutEmpty.status, 200);
  assert.equal((await chartPutEmpty.json()).chart.order, 4);

  // 3. __proto__ key in row does not pollute Object.prototype; __proto__ column key rejected
  const protoColRes = await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      garmentType: 't5-proto-col',
      nameEn: 'Proto Col Test',
      columns: [{ key: '__proto__', labelEn: 'Proto' }],
      rows: []
    })
  });
  assert.equal(protoColRes.status, 400);

  const protoRowRes = await fetch(`${BASE_URL}/api/admin/size-charts`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({
      garmentType: 't5-proto-row',
      nameEn: 'Proto Row Test',
      columns: [{ key: 'size', labelEn: 'Size' }],
      rows: [JSON.parse('{"size":"3XL","__proto__":{"polluted":true}}')]
    })
  });
  assert.equal(protoRowRes.status, 201);
  assert.equal(({}).polluted, undefined, 'Object.prototype must not be polluted by size-charts row');

  // 4. Rapid parallel POST /api/admin/hero-slides creates 5 distinct slides with 201 (no 409)
  const slideResponses = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      fetch(`${BASE_URL}/api/admin/hero-slides`, {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({
          titleEn: `Parallel Slide ${idx}`,
          image: '/images/hero/hero-slide-1.jpg',
          isActive: 'false'
        })
      })
    )
  );
  const slideBodies = await Promise.all(slideResponses.map(r => r.json()));
  slideResponses.forEach(r => assert.equal(r.status, 201));
  const slideIds = slideBodies.map(b => b.slide.id);
  assert.equal(new Set(slideIds).size, 5, 'Expected 5 unique slide IDs');
  slideBodies.forEach(b => assert.equal(b.slide.isActive, false, 'String "false" must create inactive slide'));
});

test('T5-API-4: Order integrity (reject negative qty, price tampering, non-array items) & +880 phone tracking normalization', async () => {
  // 1. Reject invalid orders
  const badOrders = [
    {
      customerName: 'Neg Qty',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', price: 1250, quantity: -2, size: '6XL' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Zero Qty',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', price: 1250, quantity: 0, size: '6XL' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Tampered Price',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', price: 1, quantity: 1, size: '6XL' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Non-Numeric Price',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', price: 'abc', quantity: 1, size: '6XL' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Unknown Product',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'nonexistent-prod', price: 500, quantity: 1, size: '6XL' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Non-Array Items',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: 'not-an-array',
      paymentMethod: 'COD'
    },
    {
      customerName: 'Bad Payment Method',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', quantity: 1, size: '6XL' }],
      paymentMethod: 'crypto'
    },
    {
      customerName: 'Out of Range Size',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', quantity: 1, size: '99XL' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Wrong Scale Size',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', quantity: 1, size: '52' }],
      paymentMethod: 'COD'
    },
    {
      customerName: 'Out of Stock Size',
      phone: '01711223344',
      district: 'Dhaka',
      fullAddress: 'Mirpur, Dhaka',
      items: [{ productId: 'bf-katua-01', quantity: 1, size: '11XL' }],
      paymentMethod: 'COD'
    }
  ];

  for (const payload of badOrders) {
    const r = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.equal(r.status, 400, `Expected 400 for invalid order ${payload.customerName}, got ${r.status}`);
  }

  // 2. Authoritative catalog price when client omits price, plus +8801712345678 tracking normalization
  const create880 = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Phone Norm Customer',
      phone: '+8801799887766',
      district: 'Dhaka',
      fullAddress: 'Banani, Dhaka',
      items: [{ productId: 'bf-katua-01', quantity: 2, size: '6XL' }],
      paymentMethod: 'COD'
    })
  });
  assert.equal(create880.status, 201);
  const created880 = await create880.json();
  assert.equal(created880.order.subtotal, 2500);
  assert.equal(created880.order.total, 2580);
  assert.equal(created880.order.phone, '01799887766');

  const trackLocal = await fetch(`${BASE_URL}/api/orders/track/01799887766`);
  assert.equal(trackLocal.status, 200);
  const trackLocalBody = await trackLocal.json();
  assert.equal(trackLocalBody.order.id, created880.orderId);

  const trackIntl = await fetch(`${BASE_URL}/api/orders/track/8801799887766`);
  assert.equal(trackIntl.status, 200);
  const trackIntlBody = await trackIntl.json();
  assert.equal(trackIntlBody.order.id, created880.orderId);
});
