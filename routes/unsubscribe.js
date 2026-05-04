const express = require('express');
const path = require('path');
const db = require('../db/database');

const router = express.Router();

router.get('/:token', (req, res) => {
  try {
    const { token } = req.params;

    const subscriber = db.prepare('SELECT id, email, is_active FROM subscribers WHERE unsubscribe_token = ?').get(token);

    if (!subscriber) {
      return res.status(404).send('Invalid unsubscribe link.');
    }

    if (!subscriber.is_active) {
      return res.sendFile(path.join(__dirname, '..', 'public', 'unsubscribe-success.html'));
    }

    db.prepare(`
      UPDATE subscribers SET
        is_active = 0,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(subscriber.id);

    db.prepare(`
      INSERT INTO consent_log (subscriber_id, action, ip_address, user_agent)
      VALUES (?, 'unsubscribe', ?, ?)
    `).run(subscriber.id, req.ip || null, req.get('user-agent') || null);

    console.log(`[unsubscribe] Unsubscribed: ${subscriber.email} (data purged within 24h)`);

    return res.sendFile(path.join(__dirname, '..', 'public', 'unsubscribe-success.html'));
  } catch (err) {
    console.error('[unsubscribe] Error:', err);
    return res.status(500).send('Something went wrong.');
  }
});

module.exports = router;
