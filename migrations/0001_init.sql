CREATE TABLE IF NOT EXISTS export_credits (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL,
  order_id TEXT NOT NULL UNIQUE,
  credits_total INTEGER NOT NULL,
  credits_remaining INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS unlocked_drafts (
  buyer_id TEXT NOT NULL,
  draft_id TEXT NOT NULL,
  credit_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (buyer_id, draft_id)
);
CREATE TABLE IF NOT EXISTS payment_events (
  event_id TEXT PRIMARY KEY,
  processed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS export_credits_buyer_idx ON export_credits(buyer_id);
CREATE INDEX IF NOT EXISTS unlocked_drafts_lookup_idx ON unlocked_drafts(buyer_id, draft_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  merchant_reference TEXT NOT NULL UNIQUE,
  provider_order_id TEXT,
  session_id TEXT,
  tier_id TEXT NOT NULL,
  amount_usd INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  mode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  buyer_id TEXT,
  recovery_token_hash TEXT,
  store_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_buyer_idx ON orders(buyer_id);

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  subject TEXT,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS contact_messages_created_idx ON contact_messages(created_at);

CREATE TABLE IF NOT EXISTS buyer_recovery_tokens (
  token_hash TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
