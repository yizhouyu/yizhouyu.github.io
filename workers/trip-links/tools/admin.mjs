#!/usr/bin/env node
// The owner's tools for the short links, run from workers/trip-links:
//
//   node tools/admin.mjs newest [n]      the newest n maps (default 20): when, which view, removed or not, the picture's address
//   node tools/admin.mjs remove <id>     remove a map (the same as its maker pressing "Delete"): the link then says "removed"
//   node tools/admin.mjs stats [days]    creates / updates / deletes / opens per day (default the last 14 days)
//   node tools/admin.mjs size            how big the database is (the free plan allows 500 MB per database)
//
// Add --local to read the database of `npx wrangler dev` instead of the real one.
// Everything goes through `wrangler d1 execute`, logged in as the owner; nothing here holds a password.
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2).filter(a => a !== '--local');
const where = process.argv.includes('--local') ? '--local' : '--remote';
const [cmd, arg] = args;
const SITE = 'https://yizhouyu.dev';

function sql(command) {
  const r = spawnSync('npx', ['wrangler', 'd1', 'execute', 'trip-links', where, '--json', '--command', command], { encoding: 'utf8' });
  if (r.status !== 0) { process.stderr.write(r.stderr || r.stdout); process.exit(1); }
  return JSON.parse(r.stdout)[0].results;
}
const when = ms => (ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) : '');

if (cmd === 'newest') {
  const n = Math.min(Math.max(parseInt(arg || '20', 10) || 20, 1), 200);
  const rows = sql(`SELECT m.id, m.view, m.lang, m.created_at, m.updated_at, m.deleted_at, i.updated_at AS pic
    FROM maps m LEFT JOIN images i ON i.id = m.id ORDER BY m.created_at DESC LIMIT ${n}`);
  console.table(rows.map(r => ({
    id: r.id, made: when(r.created_at), changed: when(r.updated_at), view: r.view, lang: r.lang,
    removed: r.deleted_at ? when(r.deleted_at) : '',
    picture: r.pic ? `${SITE}/m/${r.id}.png?v=${r.pic.toString(36)}` : '',
  })));
} else if (cmd === 'remove') {
  if (!/^[0-9A-Za-z]{8}$/.test(arg || '')) { console.error('usage: node tools/admin.mjs remove <8-character id>'); process.exit(1); }
  const [row] = sql(`SELECT deleted_at FROM maps WHERE id = '${arg}'`);
  if (!row) { console.error(`There is no map ${arg}.`); process.exit(1); }
  if (row.deleted_at) { console.log(`${arg} was already removed on ${when(row.deleted_at)}.`); process.exit(0); }
  const now = Date.now();
  sql(`UPDATE maps SET state = NULL, deleted_at = ${now}, updated_at = ${now} WHERE id = '${arg}' AND deleted_at IS NULL; DELETE FROM images WHERE id = '${arg}';`);
  console.log(`${SITE}/m/${arg} now says "removed". A copy of its picture can stay in Cloudflare's cache for up to 10 minutes.`);
} else if (cmd === 'stats') {
  const days = Math.min(Math.max(parseInt(arg || '14', 10) || 14, 1), 366);
  const since = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
  const rows = sql(`SELECT day, event, n FROM daily_counts WHERE day >= '${since}' ORDER BY day DESC`);
  const byDay = {};
  for (const r of rows) (byDay[r.day] ||= { day: r.day, create: 0, update: 0, delete: 0, open: 0 })[r.event] = r.n;
  console.table(Object.values(byDay));
  const [t] = sql('SELECT COUNT(*) AS maps, SUM(deleted_at IS NULL) AS live FROM maps');
  console.log(`all time: ${t.maps} links made, ${t.live || 0} still up`);
} else if (cmd === 'size') {
  const [r] = sql('SELECT COUNT(*) AS pictures, COALESCE(SUM(LENGTH(png)), 0) AS bytes FROM images');
  console.log(`${r.pictures} pictures, ${(r.bytes / 1048576).toFixed(1)} MB of the 500 MB a free database can hold`);
} else {
  console.log('usage: node tools/admin.mjs newest [n] | remove <id> | stats [days] | size   [--local]');
  process.exit(cmd ? 1 : 0);
}
