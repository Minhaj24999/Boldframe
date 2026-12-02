'use strict';

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '../..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BACKEND_ENTRY = path.join(BACKEND_DIR, 'src/server.js');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');
const FRONTEND_DIST_INDEX = path.join(FRONTEND_DIR, 'dist/index.html');

function assertFrontendBuilt() {
  if (!fs.existsSync(FRONTEND_DIST_INDEX)) {
    throw new Error(
      `Missing frontend production build at "${FRONTEND_DIST_INDEX}". ` +
      'Run "npm run build" in frontend/ or pass "--build" to e2e/runner.js.'
    );
  }
}

function buildFrontend() {
  const result = spawnSync('npm', ['run', 'build'], {
    cwd: FRONTEND_DIR,
    shell: process.platform === 'win32',
    stdio: 'pipe',
    encoding: 'utf8'
  });

  if (result.status !== 0) {
    throw new Error(
      `Frontend build failed (exit ${result.status}):\n${result.stdout || ''}\n${result.stderr || ''}`
    );
  }
  assertFrontendBuilt();
  return result.stdout;
}

function killProcessTree(proc) {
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

    setTimeout(done, 4000);
  });
}

class ServerManager {
  constructor(options = {}) {
    this.backendEntry = options.backendEntry || BACKEND_ENTRY;
    this.proc = null;
    this.port = null;
    this.baseUrl = null;
    this.logs = [];
  }

  async start(timeoutMs = 12000) {
    if (this.proc && this.proc.exitCode === null) {
      return this.baseUrl;
    }

    assertFrontendBuilt();
    if (!fs.existsSync(this.backendEntry)) {
      throw new Error(`Backend entry not found: ${this.backendEntry}`);
    }

    this.logs = [];

    const wrapperCode = [
      'const app = require(process.env.E2E_BACKEND_ENTRY);',
      'const srv = app.listen(0, "127.0.0.1", () => {',
      '  const addr = srv.address();',
      '  console.log("E2E_PORT=" + addr.port);',
      '});',
      'srv.on("error", (err) => { console.error(err); process.exit(1); });',
      'process.on("SIGTERM", () => srv.close(() => process.exit(0)));'
    ].join('\n');

    const child = spawn(process.execPath, ['-e', wrapperCode], {
      cwd: BACKEND_DIR,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        E2E_BACKEND_ENTRY: this.backendEntry
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });

    this.proc = child;

    const port = await new Promise((resolve, reject) => {
      let buffer = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timed out waiting for E2E_PORT from backend server.\nLogs:\n${this.logs.join('')}`));
        }
      }, timeoutMs);

      const onStdout = (chunk) => {
        const text = chunk.toString('utf8');
        this.logs.push(text);
        buffer += text;
        const match = buffer.match(/E2E_PORT=(\d+)/);
        if (match && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      };

      const onStderr = (chunk) => {
        this.logs.push(chunk.toString('utf8'));
      };

      const onExit = (code, signal) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(
            new Error(
              `Backend server exited prematurely (code=${code}, signal=${signal}).\nLogs:\n${this.logs.join('')}`
            )
          );
        }
      };

      child.stdout.on('data', onStdout);
      child.stderr.on('data', onStderr);
      child.once('exit', onExit);
    });

    this.port = port;
    this.baseUrl = `http://127.0.0.1:${port}`;

    // Verify /api/health responds 200
    const deadline = Date.now() + 5000;
    let lastErr = null;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${this.baseUrl}/api/health`);
        if (res.ok) return this.baseUrl;
        lastErr = new Error(`Health check returned HTTP ${res.status}`);
      } catch (err) {
        lastErr = err;
      }
      await new Promise((r) => setTimeout(r, 80));
    }

    throw new Error(`Server started on ${this.baseUrl} but /api/health failed: ${lastErr?.message}`);
  }

  async stop() {
    if (!this.proc) return;
    const proc = this.proc;
    this.proc = null;
    this.port = null;
    this.baseUrl = null;
    await killProcessTree(proc);
  }

  async restart() {
    await this.stop();
    return await this.start();
  }
}

module.exports = {
  ROOT_DIR,
  BACKEND_DIR,
  BACKEND_ENTRY,
  FRONTEND_DIR,
  FRONTEND_DIST_INDEX,
  assertFrontendBuilt,
  buildFrontend,
  ServerManager
};
