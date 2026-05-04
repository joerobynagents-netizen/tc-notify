const express = require('express');
const db = require('../db/database');

const router = express.Router();

router.delete('/:token', (req, res) => {
  try {
    const { token } = req.params;

    const subscriber = db.prepare(`
      SELECT id, email FROM subscribers WHERE verify_token = ? OR unsubscribe_token = ?
    `).get(token, token);

    if (!subscriber) {
      return res.status(404).json({ error: 'Invalid token.' });
    }

    // Log deletion before removing
    db.prepare(`
      INSERT INTO consent_log (subscriber_id, action, ip_address, user_agent)
      VALUES (?, 'delete', ?, ?)
    `).run(subscriber.id, req.ip || null, req.get('user-agent') || null);

    // Delete digest logs
    db.prepare('DELETE FROM digest_log WHERE subscriber_id = ?').run(subscriber.id);

    // Delete subscriber
    db.prepare('DELETE FROM subscribers WHERE id = ?').run(subscriber.id);

    console.log(`[delete] Erased all data for subscriber ${subscriber.id} (${subscriber.email})`);

    return res.json({ message: 'All your data has been permanently deleted.' });
  } catch (err) {
    console.error('[delete] Error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;
