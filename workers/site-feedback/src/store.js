// Everything the Worker writes to D1.
import { newId } from './ids.js';
import { today, ALL_PER_DAY, MAX_ROWS_PER_DAY } from './limits.js';

export async function count(db, event, now = new Date()) {
  await db.prepare('INSERT INTO daily_counts (day, event, n) VALUES (?1, ?2, 1) ON CONFLICT (day, event) DO UPDATE SET n = n + 1')
    .bind(today(now), event).run();
}

// Stores one message. Past the daily total for everyone, it is kept as `held` (the digest says so) instead of `new`;
// past the hard cap nothing is stored (status `full`, the caller answers 503). Rows of every status count, spam too.
export async function save(db, f, now = Date.now()) {
  const start = Date.parse(today(new Date(now)));
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE created_at >= ?1').bind(start).first();
  if (n >= MAX_ROWS_PER_DAY) return { id: null, status: 'full' };
  const status = n >= ALL_PER_DAY ? 'held' : 'new';
  const id = newId();
  await db.prepare(
    'INSERT INTO feedback (id, created_at, kind, page, view, lang, ver, device, message, email, rule, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)',
  ).bind(id, now, f.kind, f.page, f.view ? JSON.stringify(f.view) : null, f.lang, f.ver, f.device, f.message, f.email,
    f.rule ? JSON.stringify(f.rule) : null, status).run();
  return { id, status };
}
