const express = require('express');
const path = require('path');
const db = require('../db/database');

const router = express.Router();

router.get('/:token', (req, res) => {
  try {
    const { token } = req.params;

    const subscriber = db.prepare('SELECT id, email, email_verified FROM subscribers WHERE verify_token = ?').get(token);

    if (!subscriber) {
      return res.status(404).send('Invalid or expired verification link.');
    }

    if (subscriber.email_verified) {
      return res.sendFile(path.join(__dirname, '..', 'public', 'verify-success.html'));
    }

    db.prepare(`
      UPDATE subscribers SET
        email_verified = 1,
        email_verified_at = datetime('now'),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(subscriber.id);

    db.prepare(`
      INSERT INTO consent_log (subscriber_id, action, ip_address, user_agent)
      VALUES (?, 'verify', ?, ?)
    `).run(subscriber.id, req.ip || null, req.get('user-agent') || null);

    console.log(`[verify] Email verified: ${subscriber.email}`);

    return res.sendFile(path.join(__dirname, '..', 'public', 'verify-success.html'));
  } catch (err) {
    console.error('[verify] Error:', err);
    return res.status(500).send('Something went wrong.');
  }
});

module.exports = router;
