'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { run } = require('node:test');

const { createSnapshot, hashDataDir, DEFAULT_DATA_DIR } = require('./lib/snapshot');
const { ServerManager, buildFrontend } = require('./lib/server');
const { CdpBrowser } = require('./lib/cdp');
const { initHarness, teardownHarness } = require('./lib/harness');

const E2E_DIR = __dirname;
const TIER_FILES = {
  1: path.join(E2E_DIR, 'tests/tier1.test.js'),
  2: path.join(E2E_DIR, 'tests/tier2.test.js'),
  3: path.join(E2E_DIR, 'tests/tier3.test.js'),
  4: path.join(E2E_DIR, 'tests/tier4.test.js'),
  5: path.join(E2E_DIR, 'tests/tier5.test.js')
};

function parseArgs(argv) {
  const opts = {
    selfCheck: false,
    build: false,
    tiers: [1, 2, 3, 4],
    customFile: null
  };

  for (const arg of argv) {
    if (arg === '--self-check') {
      opts.selfCheck = true;
    } else if (arg === '--build') {
      opts.build = true;
    } else if (arg.startsWith('--file=')) {
      opts.customFile = path.resolve(arg.slice('--file='.length));
    } else if (arg.startsWith('--tier=')) {
      const raw = arg.slice('--tier='.length);
      const parsed = raw
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => [1, 2, 3, 4, 5].includes(n));
      if (parsed.length === 0) {
        throw new Error(`Invalid --tier value "${raw}". Expected 1, 2, 3, 4, or 5 (comma-separated allowed).`);
      }
      opts.tiers = Array.from(new Set(parsed));
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node e2e/runner.js [--tier=1|2|3|4|5] [--build] [--self-check] [--file=path]\n' +
        '  Default       Run all 59 live opaque-box E2E tests (Tiers 1-4)\n' +
        '  --tier=1..5   Run specific tier(s), e.g. --tier=5 or --tier=1,2\n' +
        '  --build       Run npm run build in frontend/ before starting server\n' +
        '  --self-check  Verify E2E harness syntax, test counts, snapshot/restore, and live smoke render'
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

function collectJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out.sort();
}

function inspectTestRegistrations() {
  const expectedMinimums = { 1: 20, 2: 20, 3: 4, 4: 5 };
  const exactExpected = { 1: 24, 2: 24, 3: 6, 4: 5 };
  const summary = {};
  let total = 0;

  for (const tier of [1, 2, 3, 4]) {
    const filePath = TIER_FILES[tier];
    const src = fs.readFileSync(filePath, 'utf8');

    // Match top-level it('...', async () => { ... }) blocks
    const itMatches = Array.from(src.matchAll(/^\s{2}it\(\s*(['"`])((?:\\.|(?!\1).)+)\1\s*,\s*async\s*\(\)\s*=>\s*\{/gm));
    const names = itMatches.map((m) => m[2]);
    assert.ok(
      names.length >= expectedMinimums[tier],
      `Tier ${tier} has ${names.length} tests, expected >= ${expectedMinimums[tier]}`
    );
    assert.equal(
      names.length,
      exactExpected[tier],
      `Tier ${tier} expected ${exactExpected[tier]} tests, found ${names.length}`
    );

    // Ensure every test block contains real assertions (not empty stubs)
    for (let i = 0; i < itMatches.length; i++) {
      const start = itMatches[i].index;
      const end = i + 1 < itMatches.length ? itMatches[i + 1].index : src.length;
      const body = src.slice(start, end);
      assert.ok(
        /assert\.|assertNoPageErrors|assertNoConsoleErrors/.test(body),
        `Test "${names[i]}" in Tier ${tier} lacks real assertions!`
      );
      assert.ok(!/assert\.ok\(true\)/.test(body), `Test "${names[i]}" contains a forbidden stub assertion!`);
    }

    summary[`tier${tier}`] = names.length;
    total += names.length;
  }

  assert.equal(total, 59, `Total E2E test count must be 59, got ${total}`);

  if (fs.existsSync(TIER_FILES[5])) {
    const src5 = fs.readFileSync(TIER_FILES[5], 'utf8');
    const itMatches5 = Array.from(src5.matchAll(/^\s{2}it\(\s*(['"`])((?:\\.|(?!\1).)+)\1\s*,\s*async\s*\(\)\s*=>\s*\{/gm));
    assert.equal(itMatches5.length, 5, `Tier 5 expected 5 tests, found ${itMatches5.length}`);
    for (let i = 0; i < itMatches5.length; i++) {
      const start = itMatches5[i].index;
      const end = i + 1 < itMatches5.length ? itMatches5[i + 1].index : src5.length;
      const body = src5.slice(start, end);
      assert.ok(/assert\.|assertNoPageErrors|assertNoConsoleErrors/.test(body), `Tier 5 test lacks real assertions`);
      assert.ok(!/assert\.ok\(true\)/.test(body), `Tier 5 test contains forbidden stub assertion`);
    }
    summary.tier5 = itMatches5.length;
  }

  return { ...summary, total };
}

async function runSelfCheck(opts) {
  console.log('=== BoldFrame E2E Self-Check ===');

  if (opts.build) {
    console.log('[0/4] Building frontend production bundle...');
    buildFrontend();
  }

  // 1. Syntax check every .js file in e2e/
  const jsFiles = collectJsFiles(E2E_DIR);
  for (const file of jsFiles) {
    const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(res.status, 0, `Syntax check failed for ${file}:\n${res.stderr}`);
  }
  console.log(`[1/4] Syntax check passed (${jsFiles.length} JS files).`);

  // 2. Inspect test registrations & assertion integrity across Tiers 1-4
  const counts = inspectTestRegistrations();
  console.log(
    `[2/4] Test registry verified: Tier1=${counts.tier1}, Tier2=${counts.tier2}, Tier3=${counts.tier3}, Tier4=${counts.tier4}, Total=${counts.total}.`
  );

  // 3. Test snapshot.js in an isolated temp directory
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-e2e-snap-test-'));
  try {
    const origA = Buffer.from(JSON.stringify({ hello: 'world', n: 1 }, null, 2));
    const origB = Buffer.from(JSON.stringify([1, 2, 3]));
    fs.writeFileSync(path.join(tmpDataDir, 'a.json'), origA);
    fs.writeFileSync(path.join(tmpDataDir, 'b.json'), origB);

    const snap = createSnapshot(tmpDataDir);
    // Mutate a.json, delete b.json, create extra.json
    fs.writeFileSync(path.join(tmpDataDir, 'a.json'), '{"mutated":true}');
    fs.unlinkSync(path.join(tmpDataDir, 'b.json'));
    fs.writeFileSync(path.join(tmpDataDir, 'extra.json'), '{"shouldBeDeleted":true}');

    snap.restore();
    const check = snap.verifyUnchanged();
    assert.equal(check.ok, true, `Isolated snapshot restore failed: ${check.reason}`);
    assert.equal(fs.existsSync(path.join(tmpDataDir, 'extra.json')), false, 'Extra .json file was not deleted on restore');
    assert.deepEqual(fs.readFileSync(path.join(tmpDataDir, 'a.json')), origA);
    assert.deepEqual(fs.readFileSync(path.join(tmpDataDir, 'b.json')), origB);
  } finally {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
  console.log('[3/4] Isolated snapshot/restore mechanics verified (modify, add, delete -> exact restore).');

  // 4. Live Server + Headless CDP Smoke Test (without mutating backend/src/data)
  const hashesBefore = hashDataDir(DEFAULT_DATA_DIR);
  const server = new ServerManager();
  const browser = new CdpBrowser();

  try {
    const baseUrl = await server.start();
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200, `GET /api/health returned ${health.status}`);
    const products = await fetch(`${baseUrl}/api/products`);
    assert.equal(products.status, 200, `GET /api/products returned ${products.status}`);
    const productsJson = await products.json();
    assert.ok(Array.isArray(productsJson) && productsJson.length > 0, 'Expected non-empty seeded products');

    await browser.launch();
    const page = await browser.newPage();

    await page.goto(`${baseUrl}/`);
    const rootLen = await page.eval(() => document.getElementById('root')?.innerHTML.trim().length || 0);
    assert.ok(rootLen > 500, `Expected rendered Storefront #root (>500 chars), got ${rootLen}`);

    // Exercise React-safe fillSelector + network capture + modal click + dialog handling
    const searchResp = await page.captureResponse('/api/products', 'GET', async () => {
      await page.fillSelector('input[type="search"][aria-label="Search products"]', 'Katua');
    });
    assert.equal(searchResp.status, 200);

    await page.clickByText(/Size Chart/i, { selector: 'header button' });
    await page.waitFor(() => /Size Guide/i.test(document.body.innerText || ''));

    // Exercise dialog handling cleanly
    page.setDialogBehavior({ accept: true });
    await page.eval(() => { window.confirm('E2E self-check dialog probe'); });
    const dialogs = page.consumeDialogs();
    assert.equal(dialogs.length, 1, 'CDP dialog handler did not intercept window.confirm');

    page.assertNoPageErrors('self-check smoke');
    await page.close();
  } finally {
    await browser.close().catch(() => {});
    await server.stop().catch(() => {});
  }

  const hashesAfter = hashDataDir(DEFAULT_DATA_DIR);
  assert.deepEqual(hashesAfter, hashesBefore, 'backend/src/data/*.json changed during --self-check!');
  console.log(
    `[4/4] Live Server + CDP smoke test passed; backend/src/data/*.json SHA-256 unchanged (${Object.keys(hashesAfter).length} files).`
  );
  console.log('SELF-CHECK PASSED.');
}

async function runLiveSuite(opts) {
  if (opts.build) {
    console.log('[runner] Building frontend production bundle...');
    buildFrontend();
  }

  const files = opts.customFile ? [opts.customFile] : opts.tiers.map((t) => TIER_FILES[t]);
  console.log(
    opts.customFile
      ? `[runner] Starting custom E2E file: ${opts.customFile}`
      : `[runner] Starting BoldFrame E2E Suite (Tiers: ${opts.tiers.join(', ')})...`
  );

  const outerSnapshot = createSnapshot(DEFAULT_DATA_DIR);
  let passed = 0;
  let failed = 0;
  let hookFailed = 0;
  let total = 0;

  try {
    const stream = run({
      files,
      isolation: 'none',
      timeout: 60000
    });

    for await (const event of stream) {
      if (event.type === 'test:pass') {
        if (event.data.nesting === 1) {
          total += 1;
          passed += 1;
          console.log(`  PASS  ${event.data.name} (${Math.round(event.data.details?.duration_ms || 0)}ms)`);
        }
      } else if (event.type === 'test:fail') {
        const errObj = event.data.details?.error;
        const errMsg = errObj?.cause?.message || errObj?.message || String(errObj || 'Failed');
        if (event.data.nesting === 1) {
          total += 1;
          failed += 1;
          console.log(`  FAIL  ${event.data.name} (${Math.round(event.data.details?.duration_ms || 0)}ms)\n        -> ${errMsg}`);
        } else if (event.data.nesting === 0) {
          if (failed === 0 || !/subtest(s)? failed/i.test(errMsg)) {
            hookFailed += 1;
            console.log(`  FAIL  [suite/hook] ${event.data.name} (${Math.round(event.data.details?.duration_ms || 0)}ms)\n        -> ${errMsg}`);
          }
        }
      }
    }
  } finally {
    await teardownHarness();
    outerSnapshot.restore();
  }

  const check = outerSnapshot.verifyUnchanged();
  if (!check.ok) {
    console.error(`[runner] DATA INTEGRITY ERROR: ${check.reason}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `\n[runner] Summary: total=${total}, passed=${passed}, failed=${failed}, hookFailed=${hookFailed} | ` +
    `backend/src/data/*.json restored (${Object.keys(check.hashesAfter).length} files byte-for-byte identical)`
  );

  process.exitCode = failed === 0 && hookFailed === 0 && total > 0 ? 0 : 1;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selfCheck) {
    await runSelfCheck(opts);
  } else {
    await runLiveSuite(opts);
  }
}

main().catch((err) => {
  console.error('[runner] Fatal error:', err);
  process.exit(1);
});
