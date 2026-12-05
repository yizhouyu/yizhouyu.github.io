-- The first version of the database. Never edit a migration that has been applied: add 0002_….sql instead.

-- One row per message a visitor sent. No address, no user-agent, no cookie, no URL fragment.
CREATE TABLE feedback (
  id          TEXT PRIMARY KEY,            -- 10 random characters
  created_at  INTEGER NOT NULL,            -- milliseconds since 1970 (UTC)
  kind        TEXT NOT NULL,               -- general | visa_rule
  page        TEXT NOT NULL,               -- home | trip | trip-make | vlogs | visa
  view        TEXT,                        -- JSON: what the page showed (map, open place, identity …), short codes only
  lang        TEXT NOT NULL,               -- en | zh
  ver         TEXT,                        -- the page's asset version (?v= hash), so a report maps to a deploy
  device      TEXT,                        -- phone | tablet | desktop
  message     TEXT,                        -- what the visitor typed (NULL when a visa report has only the choices)
  email       TEXT,                        -- optional, only to reply; NULL when not given or after retention.js removed it
  rule        TEXT,                        -- JSON, visa_rule only: identity, years, country, what the page says, what the visitor says, source, credit
  status      TEXT NOT NULL DEFAULT 'new', -- new | read | fixed | wontfix | spam | held (held = over the daily total, kept for review)
  note        TEXT,                        -- the owner's note, e.g. the commit that fixed it
  credit_ok   INTEGER NOT NULL DEFAULT 0,  -- 1 once the owner approved the reporter's name for the public thanks list
  closed_at   INTEGER                      -- when status became fixed | wontfix | spam
);
CREATE INDEX feedback_status ON feedback (status, created_at);

-- Rate limits: how many messages one visitor sent in one hour. `who` is a hash of the address with a secret and the
-- day, so it cannot be turned back into an address or followed from one day to the next. Emptied daily by the cron.
CREATE TABLE limits (
  hour    TEXT NOT NULL,                   -- 2026-12-05T19 (UTC)
  who     TEXT NOT NULL,
  n       INTEGER NOT NULL,
  PRIMARY KEY (hour, who)
);

-- Totals per day (sent, held, rejected for each reason). No address, no text.
CREATE TABLE daily_counts (
  day    TEXT NOT NULL,                    -- 2026-12-05 (UTC)
  event  TEXT NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);
