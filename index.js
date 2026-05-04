require('dotenv').config();

const express = require('express');
const path = require('path');
const db = require('./db/database');
const { runMigrations } = require('./db/migrations');
const { cleanupInactiveSubscribers } = require('./services/cleanup');

// Routes
const subscribeRoute = require('./routes/subscribe');
const verifyRoute = require('./routes/verify');
const unsubscribeRoute = require('./routes/unsubscribe');
const exportRoute = require('./routes/export');
const deleteRoute = require('./routes/delete');
const digestRoute = require('./routes/digest');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Privacy policy route
app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

// Health check
app.get('/api/health', (req, res) => {
  try {
    const result = db.prepare('SELECT COUNT(*) as count FROM subscribers WHERE is_active = 1 AND email_verified = 1').get();
    res.json({ status: 'ok', activeSubscribers: result.count, timestamp: new Date().toISOString() });
  } catch (err) {
    res.json({ status: 'ok', activeSubscribers: 0, timestamp: new Date().toISOString() });
  }
});

// API routes
app.use('/api/subscribe', subscribeRoute);
app.use('/api/verify', verifyRoute);
app.use('/api/unsubscribe', unsubscribeRoute);
app.use('/api/export', exportRoute);
app.use('/api/delete', deleteRoute);
app.use('/api/digest', digestRoute);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  // Initialise database first
  await db.initDatabase();
  runMigrations();

  app.listen(PORT, () => {
    console.log(`[tc-notify] Running on port ${PORT}`);
    console.log(`[tc-notify] Base URL: ${process.env.BASE_URL || `http://localhost:${PORT}`}`);
    console.log(`[tc-notify] Resend API: ${process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== 're_xxxxx' ? 'configured' : 'not set (emails logged to console)'}`);
  });

  // Run cleanup every 24 hours
  const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000;
  setInterval(() => {
    console.log('[cleanup] Running scheduled cleanup...');
    const result = cleanupInactiveSubscribers();
    console.log(`[cleanup] Done: ${JSON.stringify(result)}`);
  }, CLEANUP_INTERVAL);

  // Run once on startup
  cleanupInactiveSubscribers();
}

start().catch(err => {
  console.error('[tc-notify] Fatal error:', err);
  process.exit(1);
});

module.exports = app;
