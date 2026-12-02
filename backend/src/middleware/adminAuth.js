const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Load local .env if present (zero-dependency)
const envPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@boldframe.local';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || '';
const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

function issueAdminToken(email = ADMIN_EMAIL) {
  const payloadObj = {
    email,
    iat: Date.now(),
    nonce: crypto.randomBytes(12).toString('hex')
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sigHex = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payloadB64)
    .digest('hex');
  return `bf_adm_${payloadB64}.${sigHex}`;
}

function verifyAdminToken(token) {
  if (typeof token !== 'string' || !token.startsWith('bf_adm_')) {
    return false;
  }
  const rest = token.slice('bf_adm_'.length);
  const dotIdx = rest.lastIndexOf('.');
  if (dotIdx <= 0) {
    return false;
  }
  const payloadB64 = rest.slice(0, dotIdx);
  const providedSigHex = rest.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/i.test(providedSigHex)) {
    return false;
  }

  const expectedSigHex = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payloadB64)
    .digest('hex');

  const providedBuf = Buffer.from(providedSigHex, 'hex');
  const expectedBuf = Buffer.from(expectedSigHex, 'hex');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    return Boolean(
      parsed &&
      typeof parsed.email === 'string' &&
      parsed.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );
  } catch {
    return false;
  }
}

// Middleware for admin auth token check
function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Admin authentication token required' });
  }
  const token = authHeader.split(' ')[1];
  if (!verifyAdminToken(token)) {
    return res.status(403).json({ error: 'Forbidden: Invalid admin token' });
  }
  next();
}

module.exports = {
  requireAdmin,
  issueAdminToken,
  verifyAdminToken,
  ADMIN_EMAIL,
  ADMIN_PASS
};
