-- The first version of the database. Never edit a migration that has been applied: add 0002_….sql instead.

-- One row per short link.
CREATE TABLE maps (
  id          TEXT PRIMARY KEY,   -- the 8 characters after /m/, random
  state       TEXT,               -- the map, in the same form as the long link (m=1.<world>.<US>.<China>&p=1&a=…&b=…); NULL once removed
  view        TEXT NOT NULL,      -- which map the link opens on: world | us | cn
  lang        TEXT NOT NULL,      -- the language of the link preview: en | zh
  token_hash  TEXT NOT NULL,      -- SHA-256 of the edit token (the token itself is only ever in the maker's browser)
  created_at  INTEGER NOT NULL,   -- milliseconds since 1970 (UTC)
  updated_at  INTEGER NOT NULL,
  deleted_at  INTEGER             -- set when the maker (or the owner) removes the map
);
CREATE INDEX maps_created ON maps (created_at);

-- The preview picture of each map (1200 x 630 PNG, drawn by the maker's browser), apart so that reading a map never loads it.
CREATE TABLE images (
  id          TEXT PRIMARY KEY REFERENCES maps (id),
  png         BLOB NOT NULL,
  updated_at  INTEGER NOT NULL
);

-- How many links were made, changed, removed and opened each day. Totals only: no address, no name, no id.
CREATE TABLE daily_counts (
  day    TEXT NOT NULL,           -- 2026-12-05 (UTC)
  event  TEXT NOT NULL,           -- create | update | delete | open
  n      INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);

-- Rate limits: how many writes one visitor made in one hour. `who` is a hash of the address with a secret that changes
-- every day, so it cannot be turned back into an address or followed from one day to the next. Emptied daily by the cron.
CREATE TABLE limits (
  hour    TEXT NOT NULL,          -- 2026-12-05T19 (UTC)
  action  TEXT NOT NULL,          -- create | write
  who     TEXT NOT NULL,
  n       INTEGER NOT NULL,
  PRIMARY KEY (hour, action, who)
);
