const express = require('express');
const db = require('../db/database');
const { matchTrials } = require('../services/matcher');
const { sendDigestEmail } = require('../services/email');

const router = express.Router();

// POST /api/digest/send — API key protected
router.post('/send', async (req, res) => {
  try {
    const apiKey = req.headers['x-api-key'] || req.query.apiKey;
    if (!apiKey || apiKey !== process.env.API_KEY) {
      return res.status(401).json({ error: 'Invalid or missing API key.' });
    }

    // Find all active, verified subscribers
    const subscribers = db.prepare(`
      SELECT id, email, conditions, postcode, unsubscribe_token
      FROM subscribers
      WHERE is_active = 1 AND email_verified = 1
    `).all();

    if (subscribers.length === 0) {
      return res.json({ message: 'No active verified subscribers found.', sent: 0 });
    }

    let sent = 0;
    let errors = 0;

    for (const sub of subscribers) {
      try {
        const conditions = JSON.parse(sub.conditions || '[]');
        if (conditions.length === 0) continue;

        // Match trials from CT.gov
        const trials = await matchTrials(conditions, { postcode: sub.postcode });

        if (trials.length === 0) {
          console.log(`[digest] No new trials for ${sub.email}`);
          continue;
        }

        // Send digest
        await sendDigestEmail(sub.email, sub.unsubscribe_token, trials, conditions);

        // Log digest
        db.prepare(`
          INSERT INTO digest_log (subscriber_id, trials_sent)
          VALUES (?, ?)
        `).run(sub.id, JSON.stringify(trials.map(t => t.nctId)));

        // Update last digest sent
        db.prepare(`
          UPDATE subscribers SET last_digest_sent = datetime('now'), updated_at = datetime('now') WHERE id = ?
        `).run(sub.id);

        sent++;
      } catch (err) {
        console.error(`[digest] Error processing subscriber ${sub.id}: ${err.message}`);
        errors++;
      }
    }

    console.log(`[digest] Complete: ${sent} sent, ${errors} errors, ${subscribers.length} total`);
    return res.json({ sent, errors, total: subscribers.length });
  } catch (err) {
    console.error('[digest] Error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
});

module.exports = router;
