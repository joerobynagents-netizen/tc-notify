const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const { sendConfirmationEmail } = require('../services/email');
const { subscribeLimiter } = require('../middleware/rateLimit');

const router = express.Router();

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/', subscribeLimiter, async (req, res) => {
  try {
    const { email, conditions, treatmentStage, postcode, consent, source } = req.body;

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }

    if (consent !== true) {
      return res.status(400).json({ error: 'You must agree to receive trial alerts. Check the consent box to continue.' });
    }

    if (!conditions || !Array.isArray(conditions) || conditions.length === 0) {
      return res.status(400).json({ error: 'Please select at least one condition.' });
    }

    const existing = db.prepare('SELECT id, email_verified, is_active FROM subscribers WHERE email = ?').get(email);

    if (existing) {
      if (existing.email_verified && existing.is_active) {
        return res.status(409).json({ error: 'This email is already subscribed and verified.' });
      }
      const verifyToken = crypto.randomUUID();
      db.prepare(`
        UPDATE subscribers SET
          verify_token = ?,
          conditions = ?,
          treatment_stage = ?,
          postcode = ?,
          consent_given = 1,
          consent_date = datetime('now'),
          signup_source = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).run(verifyToken, JSON.stringify(conditions), treatmentStage || null, postcode || null, source || 'trialconnect', existing.id);

      await sendConfirmationEmail(email, verifyToken, conditions);
      return res.status(200).json({ message: 'Verification email resent. Check your inbox.' });
    }

    const verifyToken = crypto.randomUUID();
    const unsubscribeToken = crypto.randomUUID();

    db.prepare(`
      INSERT INTO subscribers (email, verify_token, unsubscribe_token, conditions, treatment_stage, postcode, consent_given, consent_date, signup_source)
      VALUES (?, ?, ?, ?, ?, ?, 1, datetime('now'), ?)
    `).run(email, verifyToken, unsubscribeToken, JSON.stringify(conditions), treatmentStage || null, postcode || null, source || 'trialconnect');

    const subscriber = db.prepare('SELECT id FROM subscribers WHERE email = ?').get(email);

    db.prepare(`
      INSERT INTO consent_log (subscriber_id, action, ip_address, user_agent)
      VALUES (?, 'subscribe', ?, ?)
    `).run(subscriber.id, req.ip || null, req.get('user-agent') || null);

    await sendConfirmationEmail(email, verifyToken, conditions);

    return res.status(201).json({ message: 'Check your email to confirm your subscription.' });
  } catch (err) {
    console.error('[subscribe] Error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

module.exports = router;
