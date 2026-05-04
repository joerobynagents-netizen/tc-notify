const express = require('express');
const db = require('../db/database');

const router = express.Router();

router.get('/:token', (req, res) => {
  try {
    const { token } = req.params;

    const subscriber = db.prepare(`
      SELECT * FROM subscribers WHERE verify_token = ? OR unsubscribe_token = ?
    `).get(token, token);

    if (!subscriber) {
      return res.status(404).json({ error: 'Invalid token.' });
    }

    const consentLogs = db.prepare(`
      SELECT action, ip_address, created_at FROM consent_log WHERE subscriber_id = ?
    `).all(subscriber.id);

    const digestLogs = db.prepare(`
      SELECT trials_sent, sent_at, opened FROM digest_log WHERE subscriber_id = ?
    `).all(subscriber.id);

    db.prepare(`
      INSERT INTO consent_log (subscriber_id, action, ip_address, user_agent)
      VALUES (?, 'export', ?, ?)
    `).run(subscriber.id, req.ip || null, req.get('user-agent') || null);

    const exportData = {
      subscriber: {
        email: subscriber.email,
        conditions: subscriber.conditions ? JSON.parse(subscriber.conditions) : [],
        treatment_stage: subscriber.treatment_stage,
        postcode: subscriber.postcode,
        consent_given: !!subscriber.consent_given,
        consent_date: subscriber.consent_date,
        email_verified: !!subscriber.email_verified,
        email_verified_at: subscriber.email_verified_at,
        signup_source: subscriber.signup_source,
        created_at: subscriber.created_at,
      },
      consent_history: consentLogs,
      digest_history: digestLogs,
      exported_at: new Date().toISOString(),
    };

    return res.json(exportData);
  } catch (err) {
    console.error('[export] Error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;
