const db = require('../db/database');

/**
 * Delete subscribers who haven't opened an email in 12 months.
 * Called periodically (e.g. daily via cron or scheduled task).
 */
function cleanupInactiveSubscribers() {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 12);
  const cutoffStr = cutoff.toISOString().slice(0, 19).replace('T', ' ');

  const result = db.prepare(`
    DELETE FROM subscribers
    WHERE is_active = 1
      AND last_opened IS NOT NULL
      AND last_opened < ?
  `).run(cutoffStr);

  if (result.changes > 0) {
    // Log deletions
    console.log(`[cleanup] Deleted ${result.changes} inactive subscribers (12+ months)`);
  }

  // Also purge unsubscribed users older than 24h (GDPR: delete within 24h of unsub)
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
  const purged = db.prepare(`
    DELETE FROM subscribers
    WHERE is_active = 0
      AND updated_at < ?
  `).run(oneDayAgo);

  if (purged.changes > 0) {
    console.log(`[cleanup] Purged ${purged.changes} unsubscribed users (>24h)`);
  }

  // Clean orphaned consent logs
  db.prepare(`
    DELETE FROM consent_log
    WHERE subscriber_id NOT IN (SELECT id FROM subscribers)
  `).run();

  // Clean orphaned digest logs
  db.prepare(`
    DELETE FROM digest_log
    WHERE subscriber_id NOT IN (SELECT id FROM subscribers)
  `).run();

  return { inactiveDeleted: result.changes, unsubscribedPurged: purged.changes };
}

module.exports = { cleanupInactiveSubscribers };
