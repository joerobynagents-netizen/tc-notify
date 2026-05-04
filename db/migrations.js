const db = require('../db/database');

function runMigrations() {
  try {
    const columns = db.prepare("PRAGMA table_info(subscribers)").all().map(c => c.name);
    if (!columns.includes('location')) {
      db.exec('ALTER TABLE subscribers ADD COLUMN location TEXT');
    }
    console.log('[migrations] Database schema up to date');
  } catch (err) {
    console.error('[migrations] Error:', err.message);
  }
}

module.exports = { runMigrations };
