'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe')
      : null,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `No Chromium/Chrome/Edge executable found. Checked:\n${candidates.join('\n')}`
  );
}

function killBrowserTree(proc) {
  return new Promise((resolve) => {
    if (!proc || proc.exitCode !== null) {
      resolve();
      return;
    }

    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    proc.once('close', done);

    if (process.platform === 'win32' && proc.pid) {
      const killer = spawn('taskkill', ['/T', '/F', '/PID', String(proc.pid)], {
        stdio: 'ignore',
        windowsHide: true
      });
      killer.once('close', () => setTimeout(done, 150));
      killer.once('error', () => {
        try { proc.kill('SIGKILL'); } catch {}
        setTimeout(done, 150);
      });
    } else {
      try { proc.kill('SIGTERM'); } catch {}
      setTimeout(() => {
        if (proc.exitCode === null) {
          try { proc.kill('SIGKILL'); } catch {}
        }
        done();
      }, 1000);
    }

    setTimeout(done, 5000);
  });
}

async function removeDirSafe(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      fs.rmSync(dirPath, { recursive: true, force: true });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
}

function serializeMatcher(matcher) {
  if (matcher instanceof RegExp) {
    return { kind: 'regex', source: matcher.source, flags: matcher.flags };
  }
  return { kind: 'string', value: String(matcher) };
}

class CdpConnection {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.sessionListeners = new Map();
    this.globalListeners = new Set();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const onOpen = () => {
        cleanup();
        resolve();
      };
      const onError = (err) => {
        cleanup();
        reject(new Error(`CDP WebSocket connection failed: ${err?.message || err}`));
      };
      const cleanup = () => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
      };
      this.ws.addEventListener('open', onOpen);
      this.ws.addEventListener('error', onError);
    });

    this.ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(typeof event.data === 'string' ? event.data : event.data.toString());
      } catch {
        return;
      }

      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`CDP ${entry.method} failed: ${msg.error.message} (${msg.error.code})`));
          } else {
            entry.resolve(msg.result || {});
          }
        }
        return;
      }

      if (msg.sessionId) {
        const set = this.sessionListeners.get(msg.sessionId);
        if (set) {
          for (const fn of set) fn(msg.method, msg.params || {});
        }
      } else {
        for (const fn of this.globalListeners) fn(msg.method, msg.params || {});
      }
    });

    this.ws.addEventListener('close', () => {
      for (const [, entry] of this.pending.entries()) {
        entry.reject(new Error(`CDP WebSocket closed while waiting for ${entry.method}`));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}, sessionId = undefined) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP WebSocket is not open (cannot send ${method})`));
    }
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }

  onSessionEvent(sessionId, listener) {
    if (!this.sessionListeners.has(sessionId)) {
      this.sessionListeners.set(sessionId, new Set());
    }
    this.sessionListeners.get(sessionId).add(listener);
    return () => {
      const set = this.sessionListeners.get(sessionId);
      if (set) {
        set.delete(listener);
        if (set.size === 0) this.sessionListeners.delete(sessionId);
      }
    };
  }

  close() {
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
  }
}

class CdpPage {
  constructor(browser, targetId, sessionId, browserContextId = null) {
    this.browser = browser;
    this.conn = browser.conn;
    this.targetId = targetId;
    this.sessionId = sessionId;
    this.browserContextId = browserContextId;

    this.pageErrors = [];
    this.consoleErrors = [];
    this.dialogs = [];
    this.dialogAccept = true;
    this.dialogPromptText = undefined;
    this.eventListeners = new Map();
    this.requests = new Map();
    this.responseWaiters = [];
    this.closed = false;

    this.unsubscribe = this.conn.onSessionEvent(sessionId, (method, params) => {
      this._handleEvent(method, params);
    });
  }

  async init() {
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable');
    await this.send('DOM.enable');
  }

  send(method, params = {}) {
    return this.conn.send(method, params, this.sessionId);
  }

  _emit(method, params) {
    const set = this.eventListeners.get(method);
    if (set) {
      for (const fn of Array.from(set)) {
        try { fn(params); } catch {}
      }
    }
  }

  on(method, fn) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, new Set());
    }
    this.eventListeners.get(method).add(fn);
    return () => {
      const set = this.eventListeners.get(method);
      if (set) set.delete(fn);
    };
  }

  _handleEvent(method, params) {
    if (method === 'Runtime.exceptionThrown') {
      const details = params.exceptionDetails || {};
      const msg =
        details.exception?.description ||
        details.exception?.value ||
        details.text ||
        'Uncaught Runtime Exception';
      this.pageErrors.push(String(msg));
    } else if (method === 'Runtime.consoleAPICalled') {
      if (params.type === 'error') {
        const text = (params.args || [])
          .map((a) => (a.value !== undefined ? String(a.value) : a.description || a.type))
          .join(' ');
        this.consoleErrors.push(text);
      }
    } else if (method === 'Page.javascriptDialogOpening') {
      this.dialogs.push({
        type: params.type,
        message: params.message,
        url: params.url
      });
      this.send('Page.handleJavaScriptDialog', {
        accept: this.dialogAccept,
        ...(this.dialogPromptText !== undefined ? { promptText: this.dialogPromptText } : {})
      }).catch(() => {});
    } else if (method === 'Network.requestWillBeSent') {
      this.requests.set(params.requestId, {
        requestId: params.requestId,
        url: params.request?.url || '',
        method: params.request?.method || 'GET',
        startTime: Date.now()
      });
    } else if (method === 'Network.responseReceived') {
      const req = this.requests.get(params.requestId) || {
        requestId: params.requestId,
        url: params.response?.url || '',
        method: 'GET'
      };
      req.url = params.response?.url || req.url;
      req.status = params.response?.status;
      req.headers = params.response?.headers || {};
      this.requests.set(params.requestId, req);

      for (const waiter of this.responseWaiters) {
        if (!waiter.matched && waiter.matches(req)) {
          waiter.matched = true;
          waiter.req = req;
          waiter.onResponseReceived(req);
        }
      }
    } else if (method === 'Network.loadingFinished') {
      const req = this.requests.get(params.requestId);
      if (req) req.finished = true;
      for (const waiter of this.responseWaiters) {
        if (waiter.matched && waiter.req?.requestId === params.requestId) {
          waiter.onLoadingFinished();
        }
      }
    } else if (method === 'Network.loadingFailed') {
      for (const waiter of this.responseWaiters) {
        if (waiter.matched && waiter.req?.requestId === params.requestId) {
          waiter.onLoadingFinished();
        }
      }
    }

    this._emit(method, params);
  }

  setDialogBehavior({ accept = true, promptText = undefined } = {}) {
    this.dialogAccept = accept;
    this.dialogPromptText = promptText;
  }

  consumeDialogs() {
    const out = this.dialogs.slice();
    this.dialogs = [];
    return out;
  }

  clearErrors() {
    this.pageErrors = [];
    this.consoleErrors = [];
  }

  assertNoPageErrors(contextLabel = '') {
    const reactFatal = this.consoleErrors.filter((msg) =>
      /Invalid hook call|Rendered more hooks|Rendered fewer hooks|Error boundaries|Uncaught|TypeError:|ReferenceError:/i.test(msg)
    );
    const combined = [...this.pageErrors, ...reactFatal];
    if (combined.length > 0) {
      throw new Error(
        `Unexpected page/React errors${contextLabel ? ` (${contextLabel})` : ''}:\n` +
        combined.map((e, i) => `  ${i + 1}. ${e}`).join('\n')
      );
    }
  }

  assertNoConsoleErrors(contextLabel = '') {
    this.assertNoPageErrors(contextLabel);
    if (this.consoleErrors.length > 0) {
      throw new Error(
        `Unexpected console.error messages${contextLabel ? ` (${contextLabel})` : ''}:\n` +
        this.consoleErrors.map((e, i) => `  ${i + 1}. ${e}`).join('\n')
      );
    }
  }

  async eval(fn, ...args) {
    const expression =
      typeof fn === 'string'
        ? fn
        : `(${fn.toString()})(...${JSON.stringify(args)})`;

    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });

    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.exception?.value ||
        res.exceptionDetails.text ||
        'Evaluation error';
      throw new Error(`CDP eval error: ${desc}`);
    }

    return res.result ? res.result.value : undefined;
  }

  async waitFor(fnOrSelector, { timeout = 10000, interval = 75, args = [] } = {}) {
    const deadline = Date.now() + timeout;
    let lastErr = null;

    while (Date.now() < deadline) {
      try {
        let val;
        if (typeof fnOrSelector === 'string') {
          val = await this.eval((sel) => {
            return Array.from(document.querySelectorAll(sel)).some((el) => {
              const style = window.getComputedStyle(el);
              return style.display !== 'none' && style.visibility !== 'hidden';
            });
          }, fnOrSelector);
        } else {
          val = await this.eval(fnOrSelector, ...args);
        }
        if (val) return val;
      } catch (err) {
        lastErr = err;
      }
      await new Promise((r) => setTimeout(r, interval));
    }

    const label = typeof fnOrSelector === 'string' ? `selector "${fnOrSelector}"` : 'predicate';
    throw new Error(`Timed out after ${timeout}ms waiting for ${label}${lastErr ? ` (${lastErr.message})` : ''}`);
  }

  async waitForAppReady({ timeout = 12000 } = {}) {
    await this.waitFor(
      () => {
        if (document.readyState !== 'complete') return false;
        const root = document.getElementById('root');
        if (!root) return false;
        return root.innerHTML.trim().length > 50;
      },
      { timeout }
    );
    // Allow initial React useEffect fetches to settle
    await new Promise((r) => setTimeout(r, 250));
  }

  async goto(url, { timeout = 15000, waitForRoot = true } = {}) {
    let settled = false;
    let offLoad = () => {};
    let offSameDoc = () => {};
    let timer = null;

    const loadPromise = new Promise((resolve) => {
      const done = () => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        offLoad();
        offSameDoc();
        resolve();
      };
      timer = setTimeout(done, timeout);
      offLoad = this.on('Page.loadEventFired', done);
      offSameDoc = this.on('Page.navigatedWithinDocument', done);
    });

    const navRes = await this.send('Page.navigate', { url });
    if (navRes && !navRes.loaderId && !settled) {
      // Same-document or no-op navigation; allow brief microtask/hashchange flush
      await new Promise((r) => setTimeout(r, 60));
      settled = true;
      if (timer) clearTimeout(timer);
      offLoad();
      offSameDoc();
    } else {
      await loadPromise;
    }

    if (waitForRoot && !url.startsWith('about:')) {
      await this.waitForAppReady({ timeout });
    }
  }

  async reload({ timeout = 15000, ignoreCache = true, waitForRoot = true } = {}) {
    const loadPromise = new Promise((resolve) => {
      const timer = setTimeout(resolve, timeout);
      const off = this.on('Page.loadEventFired', () => {
        clearTimeout(timer);
        off();
        resolve();
      });
    });

    await this.send('Page.reload', { ignoreCache });
    await loadPromise;
    if (waitForRoot) {
      await this.waitForAppReady({ timeout });
    }
  }

  async captureResponse(urlMatch, method, actionFn, { timeout = 10000 } = {}) {
    const expectedMethod = method ? method.toUpperCase() : null;
    const matches = (req) => {
      if (expectedMethod && req.method.toUpperCase() !== expectedMethod) return false;
      if (urlMatch instanceof RegExp) return urlMatch.test(req.url);
      return req.url.includes(String(urlMatch));
    };

    let resolveCapture;
    let rejectCapture;
    const capturePromise = new Promise((resolve, reject) => {
      resolveCapture = resolve;
      rejectCapture = reject;
    });

    const waiter = {
      matched: false,
      req: null,
      matches,
      onResponseReceived: () => {},
      onLoadingFinished: async () => {
        cleanup();
        let bodyText = '';
        let json = null;
        try {
          const bodyRes = await this.send('Network.getResponseBody', { requestId: waiter.req.requestId });
          bodyText = bodyRes.base64Encoded
            ? Buffer.from(bodyRes.body, 'base64').toString('utf8')
            : bodyRes.body || '';
          try {
            json = JSON.parse(bodyText);
          } catch {}
        } catch {}

        resolveCapture({
          status: waiter.req.status,
          url: waiter.req.url,
          method: waiter.req.method,
          headers: waiter.req.headers,
          bodyText,
          json
        });
      }
    };

    const timer = setTimeout(() => {
      cleanup();
      rejectCapture(new Error(`Timed out waiting for network response (${expectedMethod || 'ANY'} ${urlMatch})`));
    }, timeout);

    const cleanup = () => {
      clearTimeout(timer);
      const idx = this.responseWaiters.indexOf(waiter);
      if (idx !== -1) this.responseWaiters.splice(idx, 1);
    };

    this.responseWaiters.push(waiter);

    try {
      await actionFn();
    } catch (err) {
      cleanup();
      throw err;
    }

    return await capturePromise;
  }

  async clickSelector(selector, { timeout = 8000 } = {}) {
    await this.waitFor(
      (sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (el.disabled) return false;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        el.click();
        return true;
      },
      { timeout, args: [selector] }
    );
  }

  async clickByText(textOrRegex, { scopeSelector = null, selector = 'button, a, [role="button"]', exact = false, index = 0, timeout = 8000 } = {}) {
    const matcher = serializeMatcher(textOrRegex);
    await this.waitFor(
      (m, scopeSel, elSel, isExact, idx) => {
        const isVisible = (el) => {
          if (!el) return false;
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        };
        const scopes = scopeSel
          ? Array.from(document.querySelectorAll(scopeSel)).filter(isVisible).reverse()
          : [document];
        if (scopes.length === 0) return false;
        const testFn = (txt) => {
          const norm = txt.replace(/\s+/g, ' ').trim();
          if (m.kind === 'regex') {
            return new RegExp(m.source, m.flags).test(norm);
          }
          return isExact ? norm === m.value : norm.includes(m.value);
        };
        const seen = new Set();
        const nodes = [];
        for (const scope of scopes) {
          for (const el of Array.from(scope.querySelectorAll(elSel))) {
            if (seen.has(el)) continue;
            seen.add(el);
            if (!isVisible(el)) continue;
            if (el.disabled) continue;
            if (testFn(el.innerText || el.textContent || '')) {
              nodes.push(el);
            }
          }
        }
        const target = nodes[idx];
        if (!target) return false;
        target.scrollIntoView({ block: 'center', inline: 'nearest' });
        target.click();
        return true;
      },
      { timeout, args: [matcher, scopeSelector, selector, exact, index] }
    );
  }

  async fillSelector(selector, value, { timeout = 8000 } = {}) {
    await this.waitFor(
      (sel, val) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const proto =
          el.tagName === 'TEXTAREA'
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, String(val));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      },
      { timeout, args: [selector, value] }
    );
  }

  async fillByLabel(labelOrRegex, value, { scopeSelector = null, timeout = 8000 } = {}) {
    const matcher = serializeMatcher(labelOrRegex);
    await this.waitFor(
      (m, val, scopeSel) => {
        const isVisible = (el) => {
          if (!el) return false;
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        };
        const scopes = scopeSel
          ? Array.from(document.querySelectorAll(scopeSel)).filter(isVisible).reverse()
          : [document];
        if (scopes.length === 0) return false;
        const matchesText = (txt) => {
          const norm = (txt || '').replace(/\s+/g, ' ').trim();
          if (m.kind === 'regex') return new RegExp(m.source, m.flags).test(norm);
          return norm.toLowerCase().includes(m.value.toLowerCase());
        };

        let target = null;
        for (const scope of scopes) {
          const labels = Array.from(scope.querySelectorAll('label'));
          for (const label of labels) {
            if (!matchesText(label.innerText || label.textContent || '')) continue;
            if (label.htmlFor) {
              const byId = document.getElementById(label.htmlFor);
              if (byId && ['INPUT', 'TEXTAREA'].includes(byId.tagName) && (scope === document || scope.contains(byId))) {
                target = byId;
                break;
              }
            }
            const nested = label.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea');
            if (nested) {
              target = nested;
              break;
            }
            const container = label.parentElement;
            if (container) {
              const sib = container.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea');
              if (sib) {
                target = sib;
                break;
              }
            }
          }

          if (!target) {
            const inputs = Array.from(scope.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea'));
            target = inputs.find((el) => matchesText(el.placeholder || el.getAttribute('aria-label') || el.name || '')) || null;
          }

          if (target) break;
        }

        if (!target) return false;
        const proto =
          target.tagName === 'TEXTAREA'
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(target, String(val));
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      },
      { timeout, args: [matcher, value, scopeSelector] }
    );
  }

  async selectByLabel(labelOrRegex, optionMatcher, { scopeSelector = null, timeout = 8000 } = {}) {
    const labelM = serializeMatcher(labelOrRegex);
    const optM = serializeMatcher(optionMatcher);
    return await this.waitFor(
      (lM, oM, scopeSel) => {
        const isVisible = (el) => {
          if (!el) return false;
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        };
        const scopes = scopeSel
          ? Array.from(document.querySelectorAll(scopeSel)).filter(isVisible).reverse()
          : [document];
        if (scopes.length === 0) return false;
        const matches = (m, txt) => {
          const norm = (txt || '').replace(/\s+/g, ' ').trim();
          if (m.kind === 'regex') return new RegExp(m.source, m.flags).test(norm);
          return norm.toLowerCase() === m.value.toLowerCase() || norm.toLowerCase().includes(m.value.toLowerCase());
        };

        let selectEl = null;
        let matchOpt = null;
        for (const scope of scopes) {
          let candidate = null;
          const labels = Array.from(scope.querySelectorAll('label'));
          for (const label of labels) {
            if (!matches(lM, label.innerText || label.textContent || '')) continue;
            if (label.htmlFor) {
              const byId = document.getElementById(label.htmlFor);
              if (byId && byId.tagName === 'SELECT' && (scope === document || scope.contains(byId))) {
                candidate = byId;
                break;
              }
            }
            const nested = label.querySelector('select');
            if (nested) { candidate = nested; break; }
            if (label.parentElement) {
              const sib = label.parentElement.querySelector('select');
              if (sib) { candidate = sib; break; }
            }
          }

          if (!candidate) {
            const selects = Array.from(scope.querySelectorAll('select'));
            candidate = selects.find((el) => matches(lM, el.getAttribute('aria-label') || el.name || '')) || null;
          }
          if (!candidate) continue;

          const options = Array.from(candidate.options);
          const foundOpt = options.find((o) => {
            if (oM.kind === 'regex') {
              const re = new RegExp(oM.source, oM.flags);
              return re.test(o.value) || re.test((o.textContent || '').trim());
            }
            return (
              o.value.toLowerCase() === oM.value.toLowerCase() ||
              (o.textContent || '').trim().toLowerCase() === oM.value.toLowerCase() ||
              (o.textContent || '').trim().toLowerCase().includes(oM.value.toLowerCase())
            );
          });
          if (foundOpt) {
            selectEl = candidate;
            matchOpt = foundOpt;
            break;
          }
        }
        if (!selectEl || !matchOpt) return false;

        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        setter.call(selectEl, matchOpt.value);
        selectEl.dispatchEvent(new Event('input', { bubbles: true }));
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        return { value: matchOpt.value, text: (matchOpt.textContent || '').trim() };
      },
      { timeout, args: [labelM, optM, scopeSelector] }
    );
  }

  async selectSelector(selector, optionMatcher, { timeout = 8000 } = {}) {
    const optM = serializeMatcher(optionMatcher);
    return await this.waitFor(
      (sel, oM) => {
        const selectEl = document.querySelector(sel);
        if (!selectEl || selectEl.tagName !== 'SELECT') return false;
        const options = Array.from(selectEl.options);
        const matchOpt = options.find((o) => {
          if (oM.kind === 'regex') {
            const re = new RegExp(oM.source, oM.flags);
            return re.test(o.value) || re.test((o.textContent || '').trim());
          }
          return (
            o.value.toLowerCase() === oM.value.toLowerCase() ||
            (o.textContent || '').trim().toLowerCase().includes(oM.value.toLowerCase())
          );
        });
        if (!matchOpt) return false;
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        setter.call(selectEl, matchOpt.value);
        selectEl.dispatchEvent(new Event('input', { bubbles: true }));
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        return { value: matchOpt.value, text: (matchOpt.textContent || '').trim() };
      },
      { timeout, args: [selector, optM] }
    );
  }

  async setCheckboxOrToggle(selectorOrLabel, checked, { scopeSelector = null, timeout = 8000 } = {}) {
    const matcher = serializeMatcher(selectorOrLabel);
    await this.waitFor(
      (m, desired, scopeSel) => {
        const isVisible = (el) => {
          if (!el) return false;
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        };
        const scopes = scopeSel
          ? Array.from(document.querySelectorAll(scopeSel)).filter(isVisible).reverse()
          : [document];
        if (scopes.length === 0) return false;
        let el = null;
        for (const scope of scopes) {
          if (m.kind === 'string') {
            try { el = scope.querySelector(m.value); } catch {}
          }
          if (!el) {
            const labels = Array.from(scope.querySelectorAll('label'));
            for (const label of labels) {
              const txt = (label.innerText || label.textContent || '').replace(/\s+/g, ' ').trim();
              const ok = m.kind === 'regex'
                ? new RegExp(m.source, m.flags).test(txt)
                : txt.toLowerCase().includes(m.value.toLowerCase());
              if (!ok) continue;
              el = label.querySelector('input[type="checkbox"]') || label.parentElement?.querySelector('input[type="checkbox"]');
              if (el) break;
            }
          }
          if (el) break;
        }
        if (!el) return false;
        if (Boolean(el.checked) !== Boolean(desired)) {
          el.click();
        }
        return true;
      },
      { timeout, args: [matcher, checked, scopeSelector] }
    );
  }

  async getSelectOptions(labelOrRegex, { scopeSelector = null, timeout = 8000 } = {}) {
    const labelM = serializeMatcher(labelOrRegex);
    return await this.waitFor(
      (lM, scopeSel) => {
        const isVisible = (el) => {
          if (!el) return false;
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        };
        const scopes = scopeSel
          ? Array.from(document.querySelectorAll(scopeSel)).filter(isVisible).reverse()
          : [document];
        if (scopes.length === 0) return false;
        const matches = (txt) => {
          const norm = (txt || '').replace(/\s+/g, ' ').trim();
          if (lM.kind === 'regex') return new RegExp(lM.source, lM.flags).test(norm);
          return norm.toLowerCase().includes(lM.value.toLowerCase());
        };
        let selectEl = null;
        for (const scope of scopes) {
          for (const label of Array.from(scope.querySelectorAll('label'))) {
            if (!matches(label.innerText || label.textContent || '')) continue;
            if (label.htmlFor) {
              const byId = document.getElementById(label.htmlFor);
              if (byId && byId.tagName === 'SELECT' && (scope === document || scope.contains(byId))) { selectEl = byId; break; }
            }
            selectEl = label.querySelector('select') || label.parentElement?.querySelector('select');
            if (selectEl) break;
          }
          if (!selectEl) {
            const selects = Array.from(scope.querySelectorAll('select'));
            selectEl = selects.find((el) => matches(el.getAttribute('aria-label') || el.name || '')) || null;
          }
          if (selectEl) break;
        }
        if (!selectEl) return false;
        return Array.from(selectEl.options).map((o) => ({
          value: o.value,
          text: (o.textContent || '').trim()
        }));
      },
      { timeout, args: [labelM, scopeSelector] }
    );
  }

  async getText(selector = 'body') {
    return await this.eval((sel) => {
      const el = document.querySelector(sel);
      return el ? (el.innerText || el.textContent || '') : '';
    }, selector);
  }

  async exists(selector) {
    return await this.eval((sel) => Boolean(document.querySelector(sel)), selector);
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    this.unsubscribe();
    try {
      await this.browser.conn.send('Target.closeTarget', { targetId: this.targetId });
    } catch {}
    if (this.browserContextId) {
      try {
        await this.browser.conn.send('Target.disposeBrowserContext', {
          browserContextId: this.browserContextId
        });
      } catch {}
    }
  }
}

class CdpBrowser {
  constructor(options = {}) {
    this.executable = options.executable || findBrowserExecutable();
    this.proc = null;
    this.userDataDir = null;
    this.conn = null;
    this.pages = new Set();
  }

  async launch(timeoutMs = 15000) {
    if (this.conn) return this;
    this.userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-e2e-cdp-'));

    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--window-size=1440,900',
      '--remote-debugging-port=0',
      `--user-data-dir=${this.userDataDir}`,
      'about:blank'
    ];

    this.proc = spawn(this.executable, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });

    const browserWsUrl = await new Promise((resolve, reject) => {
      let stderrBuf = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timed out waiting for DevTools WebSocket from ${this.executable}.\nStderr:\n${stderrBuf}`));
        }
      }, timeoutMs);

      const onData = (chunk) => {
        const text = chunk.toString('utf8');
        stderrBuf += text;
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(match[1].trim());
        }
      };

      this.proc.stderr.on('data', onData);
      this.proc.stdout.on('data', onData);
      this.proc.once('exit', (code, signal) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Browser exited prematurely (code=${code}, signal=${signal}).\nStderr:\n${stderrBuf}`));
        }
      });
    });

    this.conn = new CdpConnection(browserWsUrl);
    await this.conn.connect();
    return this;
  }

  async newPage({ isolated = false } = {}) {
    if (!this.conn) await this.launch();
    let browserContextId = null;
    if (isolated) {
      const ctxRes = await this.conn.send('Target.createBrowserContext');
      browserContextId = ctxRes.browserContextId;
    }

    const { targetId } = await this.conn.send('Target.createTarget', {
      url: 'about:blank',
      ...(browserContextId ? { browserContextId } : {})
    });

    const { sessionId } = await this.conn.send('Target.attachToTarget', {
      targetId,
      flatten: true
    });

    const page = new CdpPage(this, targetId, sessionId, browserContextId);
    await page.init();
    this.pages.add(page);
    const origClose = page.close.bind(page);
    page.close = async () => {
      this.pages.delete(page);
      await origClose();
    };
    return page;
  }

  async freshContext() {
    return await this.newPage({ isolated: true });
  }

  async close() {
    for (const p of Array.from(this.pages)) {
      await p.close().catch(() => {});
    }
    this.pages.clear();
    if (this.conn) {
      this.conn.close();
      this.conn = null;
    }
    if (this.proc) {
      const proc = this.proc;
      this.proc = null;
      await killBrowserTree(proc);
    }
    if (this.userDataDir) {
      const dir = this.userDataDir;
      this.userDataDir = null;
      await removeDirSafe(dir);
    }
  }
}

module.exports = {
  findBrowserExecutable,
  CdpBrowser,
  CdpPage
};
