-- Rebuild shipsite_events to the measurement contract shape while keeping every row.
CREATE TABLE shipsite_events_contract (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO shipsite_events_contract (id, name, path, props, occurred_at, sid)
  SELECT 'legacy-' || CAST(id AS TEXT), name, COALESCE(path, '/'), COALESCE(props, '{}'),
         COALESCE(strftime('%Y-%m-%dT%H:%M:%fZ', created_at_ms / 1000.0, 'unixepoch'), '1970-01-01T00:00:00.000Z'),
         COALESCE(sid, '')
  FROM shipsite_events;
DROP TABLE shipsite_events;
ALTER TABLE shipsite_events_contract RENAME TO shipsite_events;
CREATE INDEX IF NOT EXISTS shipsite_events_name_time_idx ON shipsite_events (name, occurred_at);
