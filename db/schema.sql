-- TC Notify Database Schema
-- GDPR-compliant patient notification service

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  email_verified INTEGER DEFAULT 0,
  email_verified_at TEXT,
  verify_token TEXT UNIQUE,
  unsubscribe_token TEXT UNIQUE,
  conditions TEXT,
  treatment_stage TEXT,
  location TEXT,
  postcode TEXT,
  consent_given INTEGER DEFAULT 0,
  consent_date TEXT,
  signup_source TEXT DEFAULT 'trialconnect',
  last_digest_sent TEXT,
  last_opened TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS consent_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER,
  action TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id)
);

CREATE TABLE IF NOT EXISTS digest_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER,
  trials_sent TEXT,
  sent_at TEXT DEFAULT (datetime('now')),
  opened INTEGER DEFAULT 0,
  FOREIGN KEY (subscriber_id) REFERENCES subscribers(id)
);
