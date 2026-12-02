require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

const { router: districtsRouter } = require('./routes/districts');
const productsRouter = require('./routes/products');
const ordersRouter = require('./routes/orders');
const adminRouter = require('./routes/admin');
const authRouter = require('./routes/auth');
const { publicRouter: taxonomyRouter, adminRouter: adminTaxonomyRouter } = require('./routes/taxonomy');
const { publicRouter: heroSlidesRouter, adminRouter: adminHeroSlidesRouter } = require('./routes/heroSlides');
const { publicRouter: sizeChartsRouter, adminRouter: adminSizeChartsRouter } = require('./routes/sizeCharts');

const settingsFilePath = path.join(__dirname, 'data/settings.json');

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(cors());
app.use(express.json({ limit: '100kb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Static Assets
app.use('/images', express.static(path.join(__dirname, '../public/images')));

// Routes
app.use('/api/districts', districtsRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/taxonomy', taxonomyRouter);
app.use('/api/hero-slides', heroSlidesRouter);
app.use('/api/size-charts', sizeChartsRouter);
app.use('/api/admin/taxonomy', adminTaxonomyRouter);
app.use('/api/admin/hero-slides', adminHeroSlidesRouter);
app.use('/api/admin/size-charts', adminSizeChartsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/auth', authRouter);

app.get('/api/settings', (req, res) => {
  try {
    const raw = fs.readFileSync(settingsFilePath, 'utf8');
    res.json(JSON.parse(raw));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    store: 'BoldFrame Plus-Size E-Commerce API',
    version: '1.0.0',
    adminEmail: process.env.ADMIN_EMAIL || 'admin@boldframe.local',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend static build if exists
const frontendDistPath = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`BoldFrame Backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
