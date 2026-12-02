const express = require('express');
const router = express.Router();
const crypto = require('crypto');

let users = [];

function hashPassword(password, salt) {
  return crypto
    .createHash('sha256')
    .update(`${salt}:${password}:boldframe_security_salt_2026`)
    .digest('hex');
}

function sanitizeUser(u) {
  const { password, passwordHash, salt, ...safeUser } = u;
  return safeUser;
}

// POST /api/auth/register
router.post('/register', (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  const { name, emailOrPhone, password } = req.body;
  if (!name || !emailOrPhone) {
    return res.status(400).json({ error: 'Name and email or phone are required' });
  }

  const cleanName = String(name).slice(0, 80).trim();
  const cleanEmailOrPhone = String(emailOrPhone).slice(0, 100).trim();
  const isEmail = cleanEmailOrPhone.includes('@');
  const cleanEmail = isEmail ? cleanEmailOrPhone.toLowerCase() : '';
  const cleanPhone = isEmail ? '' : cleanEmailOrPhone.replace(/\D/g, '');

  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  // Check duplicate
  const existing = users.find(u => 
    (cleanEmail && u.email === cleanEmail) || 
    (cleanPhone && u.phone === cleanPhone)
  );
  if (existing) {
    return res.status(409).json({ error: 'An account with this email or mobile number already exists' });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);

  const newUser = {
    id: `usr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    name: cleanName,
    emailOrPhone: cleanEmailOrPhone,
    email: cleanEmail,
    phone: cleanPhone,
    provider: 'credentials',
    passwordHash,
    salt,
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  return res.status(201).json({ 
    success: true, 
    user: sanitizeUser(newUser), 
    token: `bf_user_${Date.now()}_${crypto.randomBytes(6).toString('hex')}` 
  });
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  const { emailOrPhone, password } = req.body;
  if (!emailOrPhone) {
    return res.status(400).json({ error: 'Email or phone is required' });
  }

  const cleanQuery = String(emailOrPhone).trim().toLowerCase();
  const cleanPhone = String(emailOrPhone).replace(/\D/g, '');

  const found = users.find(u => 
    (u.email && u.email === cleanQuery) || 
    (u.phone && cleanPhone && u.phone === cleanPhone) ||
    (u.emailOrPhone && u.emailOrPhone.toLowerCase() === cleanQuery)
  );

  if (!found) {
    return res.status(401).json({ error: 'Invalid email/phone or password' });
  }

  // Reject password login for social-only accounts without a passwordHash
  if (!found.passwordHash) {
    return res.status(401).json({
      error: 'This account uses social sign-in. Please continue with Google or Facebook.'
    });
  }

  // Verify password hash
  if (typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Password is required' });
  }
  const computed = hashPassword(password, found.salt);
  if (computed !== found.passwordHash) {
    return res.status(401).json({ error: 'Invalid email/phone or password' });
  }

  return res.json({ 
    success: true, 
    user: sanitizeUser(found), 
    token: `bf_user_${Date.now()}` 
  });
});

// POST /api/auth/social
router.post('/social', (req, res) => {
  const { provider, name, email, phone, avatar, district, address } = req.body || {};
  
  const cleanEmail = email ? String(email).trim().toLowerCase() : '';
  const existingUser = cleanEmail ? users.find(u => u.email === cleanEmail) : null;
  if (existingUser) {
    if (name) existingUser.name = String(name).slice(0, 80).trim();
    if (provider) existingUser.provider = provider;
    if (avatar) existingUser.avatar = avatar;
    if (district) existingUser.district = district;
    if (address) existingUser.address = address;
    return res.json({ success: true, user: sanitizeUser(existingUser), token: `bf_user_${Date.now()}` });
  }

  const socialUser = {
    id: `usr_${provider || 'social'}_${Date.now()}`,
    name: name ? String(name).slice(0, 80).trim() : (provider === 'google' ? 'Google User' : 'Facebook User'),
    email: cleanEmail,
    phone: phone ? String(phone).replace(/\D/g, '') : '',
    avatar: avatar || null,
    provider: provider || 'social',
    district: district || 'Dhaka',
    address: address || '',
    createdAt: new Date().toISOString()
  };
  users.push(socialUser);
  return res.json({ success: true, user: sanitizeUser(socialUser), token: `bf_user_${Date.now()}` });
});

module.exports = router;
