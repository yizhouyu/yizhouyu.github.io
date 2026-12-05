// Rate limits, kept in D1 (a counter in D1 is free, exact, and easy to read in the tests).
//
// Who is counted: never the address itself, only SHA-256(secret + day + address). The secret (IP_SALT) is set with
// `npx wrangler secret put IP_SALT` and lives only in Cloudflare; the day in it means that tomorrow the same visitor
// gets a different hash, so nothing can follow anyone from day to day. The cron empties the table every day.
import { sha256 } from './ids.js';

export const PER_HOUR = 5;      // messages per visitor per hour
export const PER_DAY = 20;      // messages per visitor per UTC day
export const ALL_PER_DAY = 200; // messages per day for everyone together; beyond this they are kept as `held`, not dropped
export const MAX_ROWS_PER_DAY = 500; // the hard cap: past this nothing more is stored that day (503 "busy"), so a flood cannot fill D1

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

async function visitor(env, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return (await sha256(`${env.IP_SALT || 'dev-salt'}|${today()}|${ip}`)).slice(0, 32);
}

// Counts one more message for this visitor; true while within both limits
export async function allow(env, request) {
  const now = new Date(), hour = now.toISOString().slice(0, 13), who = await visitor(env, request);
  const row = await env.DB.prepare(
    'INSERT INTO limits (hour, who, n) VALUES (?1, ?2, 1) ON CONFLICT (hour, who) DO UPDATE SET n = n + 1 RETURNING n',
  ).bind(hour, who).first();
  if (row.n > PER_HOUR) return false;
  const day = await env.DB.prepare('SELECT SUM(n) AS n FROM limits WHERE who = ?1 AND hour >= ?2').bind(who, today(now)).first();
  return day.n <= PER_DAY;
}
