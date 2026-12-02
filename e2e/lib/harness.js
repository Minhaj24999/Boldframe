'use strict';

const { createSnapshot, registerSafetyHooks } = require('./snapshot');
const { ServerManager } = require('./server');
const { CdpBrowser } = require('./cdp');

let sharedHarness = null;
let ownedByRunner = false;
let unregisterSafety = null;

async function initHarness({ managedByRunner = false } = {}) {
  if (sharedHarness) {
    return sharedHarness;
  }

  ownedByRunner = managedByRunner;
  const snapshot = createSnapshot();
  unregisterSafety = registerSafetyHooks(() => {
    snapshot.restore();
  });

  const server = new ServerManager();
  const browser = new CdpBrowser();

  try {
    const baseUrl = await server.start();
    await browser.launch();
    sharedHarness = {
      snapshot,
      server,
      browser,
      get baseUrl() {
        return server.baseUrl || baseUrl;
      }
    };
    return sharedHarness;
  } catch (err) {
    await browser.close().catch(() => {});
    await server.stop().catch(() => {});
    snapshot.restore();
    if (unregisterSafety) {
      unregisterSafety();
      unregisterSafety = null;
    }
    throw err;
  }
}

function getHarness() {
  return sharedHarness;
}

function isManagedByRunner() {
  return ownedByRunner;
}

async function resetBetweenTests(page) {
  const h = sharedHarness;
  if (!h) return;
  h.snapshot.restore();
  if (page && !page.closed) {
    page.clearErrors();
    page.consumeDialogs();
    page.setDialogBehavior({ accept: true });
    // Clear browser storage on current origin if loaded, then reset tab to about:blank for clean React state
    try {
      await page.eval(() => {
        try { localStorage.clear(); } catch {}
        try { sessionStorage.clear(); } catch {}
      });
    } catch {}
    await page.goto('about:blank', { waitForRoot: false, timeout: 3000 }).catch(() => {});
  }
}

async function teardownHarness() {
  if (!sharedHarness) return;

  const h = sharedHarness;
  sharedHarness = null;
  ownedByRunner = false;

  try {
    await h.browser.close().catch(() => {});
    await h.server.stop().catch(() => {});
  } finally {
    h.snapshot.restore();
    if (unregisterSafety) {
      unregisterSafety();
      unregisterSafety = null;
    }
  }
}

module.exports = {
  initHarness,
  getHarness,
  isManagedByRunner,
  resetBetweenTests,
  teardownHarness
};
