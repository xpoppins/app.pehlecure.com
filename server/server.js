require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

const app = express();
connectDB();
app.use(helmet({ contentSecurityPolicy: false }));
//app.use(helmet());
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:3000',
  'http://localhost:5173',
].filter(Boolean);

app.use(cors({ origin: allowedOrigins }));

// Webhook must be before express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), require('./controllers/paymentController').webhook);

app.use(express.json());
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/family', require('./routes/familyRoutes'));
app.use('/api/readings', require('./routes/readingRoutes'));
app.use('/api/medicines', require('./routes/medicineRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));
app.use('/api/consult', require('./routes/consultRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));

// Unknown /api routes return JSON, not the website
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found' }));

// Serve frontend static files with explicit PWA cache headers
const distPath = path.join(__dirname, '..', 'dist');
app.use(
  express.static(distPath, {
    setHeaders: (res, filePath) => {
      const relPath = '/' + path.relative(distPath, filePath).replace(/\\/g, '/');

      // Critical PWA control files must never be served stale from HTTP/CDN caches
      if (
        relPath === '/sw.js' ||
        relPath === '/sw-push.js' ||
        relPath === '/registerSW.js' ||
        relPath === '/manifest.json' ||
        relPath === '/index.html' ||
        /^\/workbox-[^/]+\.js$/.test(relPath)
      ) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (relPath.startsWith('/assets/')) {
        // Content-hashed Vite build artifacts are safe to cache immutably for 1 year
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (relPath.startsWith('/icons/')) {
        // App icons revalidate hourly so branding updates propagate promptly
        res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
      }
    },
  })
);
app.get('*', (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.sendFile(path.join(distPath, 'index.html'));
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));