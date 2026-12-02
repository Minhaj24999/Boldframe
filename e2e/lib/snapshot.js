'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_DATA_DIR = path.resolve(__dirname, '../../backend/src/data');

function listJsonFiles(targetDir) {
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Snapshot target directory does not exist: ${targetDir}`);
  }
  return fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
    .map((entry) => entry.name)
    .sort();
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function hashDataDir(targetDir = DEFAULT_DATA_DIR) {
  const hashes = {};
  for (const name of listJsonFiles(targetDir)) {
    const buf = fs.readFileSync(path.join(targetDir, name));
    hashes[name] = sha256(buf);
  }
  return hashes;
}

function createSnapshot(targetDir = DEFAULT_DATA_DIR) {
  const resolvedDir = path.resolve(targetDir);
  const originalFiles = new Map();
  const hashesBefore = {};

  for (const name of listJsonFiles(resolvedDir)) {
    const filePath = path.join(resolvedDir, name);
    const buf = fs.readFileSync(filePath);
    originalFiles.set(name, buf);
    hashesBefore[name] = sha256(buf);
  }

  let restored = false;

  function restore() {
    if (!fs.existsSync(resolvedDir)) {
      fs.mkdirSync(resolvedDir, { recursive: true });
    }

    // Remove any newly created .json files that were not in the initial snapshot
    const currentFiles = listJsonFiles(resolvedDir);
    for (const name of currentFiles) {
      if (!originalFiles.has(name)) {
        fs.unlinkSync(path.join(resolvedDir, name));
      }
    }

    // Restore every original .json file byte-for-byte
    for (const [name, buf] of originalFiles.entries()) {
      fs.writeFileSync(path.join(resolvedDir, name), buf);
    }

    restored = true;
    return hashDataDir(resolvedDir);
  }

  function verifyUnchanged() {
    const hashesAfter = hashDataDir(resolvedDir);
    const beforeKeys = Object.keys(hashesBefore).sort();
    const afterKeys = Object.keys(hashesAfter).sort();

    if (beforeKeys.length !== afterKeys.length) {
      return {
        ok: false,
        reason: `File set mismatch: before=[${beforeKeys.join(', ')}], after=[${afterKeys.join(', ')}]`,
        hashesBefore,
        hashesAfter
      };
    }

    for (const key of beforeKeys) {
      if (hashesBefore[key] !== hashesAfter[key]) {
        return {
          ok: false,
          reason: `SHA-256 mismatch for ${key}: before=${hashesBefore[key]}, after=${hashesAfter[key]}`,
          hashesBefore,
          hashesAfter
        };
      }
    }

    return { ok: true, hashesBefore, hashesAfter };
  }

  return {
    targetDir: resolvedDir,
    files: Array.from(originalFiles.keys()),
    hashesBefore,
    isRestored: () => restored,
    restore,
    verifyUnchanged
  };
}

function registerSafetyHooks(onEmergencyCleanup) {
  let cleaned = false;

  function runCleanupOnce(reason) {
    if (cleaned) return;
    cleaned = true;
    try {
      onEmergencyCleanup(reason);
    } catch (err) {
      console.error(`[snapshot] Emergency cleanup error (${reason}):`, err);
    }
  }

  const onSigInt = () => {
    runCleanupOnce('SIGINT');
    process.exit(130);
  };
  const onSigTerm = () => {
    runCleanupOnce('SIGTERM');
    process.exit(143);
  };
  const onUncaught = (err) => {
    console.error('[snapshot] Uncaught exception:', err);
    runCleanupOnce('uncaughtException');
    process.exit(1);
  };
  const onExit = () => {
    runCleanupOnce('exit');
  };

  process.on('SIGINT', onSigInt);
  process.on('SIGTERM', onSigTerm);
  process.on('uncaughtException', onUncaught);
  process.on('exit', onExit);

  return function unregister() {
    cleaned = true;
    process.off('SIGINT', onSigInt);
    process.off('SIGTERM', onSigTerm);
    process.off('uncaughtException', onUncaught);
    process.off('exit', onExit);
  };
}

module.exports = {
  DEFAULT_DATA_DIR,
  listJsonFiles,
  hashDataDir,
  createSnapshot,
  registerSafetyHooks
};
