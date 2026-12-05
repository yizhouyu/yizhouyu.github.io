// Limits: how much one visitor, and everybody together, may write. Kept in D1. (Cloudflare's Rate Limiting binding was not
// used: its documentation does not say it is part of the Workers Free plan, and a counter in D1 is free, exact, and easy to
// read in the tests.) What runs BEFORE the Worker (Cloudflare's WAF rule on /m/*) is in ../RUNBOOK.md.
//
// The rule that keeps a flood cheap: every check READS first, and only a request that passes it WRITES. A refused request
// costs one or two rows read (5 million a day are free) and no row written (100,000 a day, shared by the whole account).
//
// Who is counted: never the address itself, only SHA-256(secret + day + address). The secret (IP_SALT) is set with
// `npx wrangler secret put IP_SALT` and lives only in Cloudflare; the day in it means that tomorrow the same visitor
// gets a different hash, so nothing can follow anyone from day to day. The cron empties the table every day.
import { sha256 } from './ids.js';
import { today } from './store.js';

// per visitor (hashed address) per hour
export const LIMITS = {
  create: 10,   // new links
  write: 120,   // changes and removals (a maker's browser saves a few seconds after each change)
};
// for everybody together per UTC day: past these the Worker answers 503 "try again tomorrow" and writes nothing more
export const CREATES_PER_DAY = 100;   // at most 100 new maps (and pictures) a day: ~45 MB at the very worst
export const WRITES_PER_DAY = 3000;   // changes and removals
// The free plan allows 500 MB per database: past this size, no new links (changes and removals still work)
export const MAX_DB_BYTES = 400 * 1024 * 1024;

async function visitor(env, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return (await sha256(`${env.IP_SALT || 'dev-salt'}|${today()}|${ip}`)).slice(0, 32);
}

// One more `action` for this visitor in this hour? true (and counted) while within the limit; false (and nothing written) past it
export async function allow(env, request, action) {
  const hour = new Date().toISOString().slice(0, 13), who = await visitor(env, request);
  const row = await env.DB.prepare('SELECT n FROM limits WHERE hour = ?1 AND action = ?2 AND who = ?3').bind(hour, action, who).first();
  if (row && row.n >= LIMITS[action]) return false;
  await env.DB.prepare('INSERT INTO limits (hour, action, who, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (hour, action, who) DO UPDATE SET n = n + 1')
    .bind(hour, action, who).run();
  return true;
}

// Today's totals and the size of the database, in one read -> null when there is room, or the reason to say no
export async function full(db, action) {
  const res = await db.prepare("SELECT event, n FROM daily_counts WHERE day = ?1 AND event IN ('create', 'update', 'delete')").bind(today()).all();
  const n = Object.fromEntries(res.results.map(r => [r.event, r.n]));
  if (action === 'create' && (n.create || 0) >= CREATES_PER_DAY) return 'Too many new links today. Try again tomorrow.';
  if (action === 'create' && (res.meta.size_after || 0) >= MAX_DB_BYTES) return 'There is no room for new links right now.';
  if (action === 'write' && (n.update || 0) + (n.delete || 0) >= WRITES_PER_DAY) return 'Too many changes today. Try again tomorrow.';
  return null;
}

// The daily clean-up (run by the cron in wrangler.toml): counters older than the current UTC day go
export function forgetOldLimits(db, now = new Date()) {
  return db.prepare('DELETE FROM limits WHERE hour < ?1').bind(today(now)).run();
}
