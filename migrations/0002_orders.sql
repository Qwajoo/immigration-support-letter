CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  merchant_reference TEXT UNIQUE NOT NULL,
  session_id TEXT,
  checkout_id TEXT,
  store_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  buyer_email TEXT,
  tier TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending',
  event_id TEXT UNIQUE,
  created_at_ms INTEGER NOT NULL,
  paid_at_ms INTEGER,
  updated_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_session_idx ON orders(session_id);

CREATE TABLE IF NOT EXISTS export_unlocks (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  session_id TEXT,
  buyer_email TEXT,
  tier TEXT NOT NULL,
  credits_total INTEGER NOT NULL,
  credits_used INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS export_unlocks_session_idx ON export_unlocks(session_id);
CREATE INDEX IF NOT EXISTS export_unlocks_email_idx ON export_unlocks(buyer_email);
CREATE UNIQUE INDEX IF NOT EXISTS export_unlocks_order_idx ON export_unlocks(order_id);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  order_id TEXT,
  processed_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  props TEXT NOT NULL DEFAULT '{}',
  sid TEXT NOT NULL DEFAULT '',
  created_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT UNIQUE NOT NULL,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS shipsite_users (
  id TEXT PRIMARY KEY,
  sub TEXT UNIQUE NOT NULL,
  email TEXT
);
