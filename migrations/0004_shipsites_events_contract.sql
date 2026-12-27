-- Shipsite first-party event contract:
--   id TEXT, name, path, props (JSON text), occurred_at (ISO-8601 text), sid.
-- 0002 created shipsite_events with INTEGER id and created_at_ms; reshape it to
-- the contract while preserving any rows already stored. (Databases where this
-- migration filename is already recorded in d1_migrations skip it.)
ALTER TABLE shipsite_events RENAME TO shipsite_events_0002;

DROP INDEX IF EXISTS idx_shipsite_events_name;

CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);

INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid)
SELECT
  CAST(id AS TEXT),
  name,
  COALESCE(path, '/'),
  COALESCE(props, '{}'),
  CASE
    WHEN typeof(created_at_ms) = 'text' THEN created_at_ms
    ELSE strftime('%Y-%m-%dT%H:%M:%fZ', created_at_ms / 1000.0, 'unixepoch')
  END,
  COALESCE(sid, '')
FROM shipsite_events_0002;

DROP TABLE shipsite_events_0002;

CREATE INDEX idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
