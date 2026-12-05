#!/usr/bin/env node
// Reading and handling feedback, from this Mac (no admin page yet). Runs `wrangler d1 execute site-feedback --remote`
// with wrangler's own login (or CLOUDFLARE_API_TOKEN when set). Add --local to use the database of `wrangler dev`.
//
//   node tools/fb.mjs new                 the messages not handled yet (new and held), oldest first, as JSON; emails are
//                                         never printed here, only whether one was left
//   node tools/fb.mjs new --mark-read     the same, then marks the new ones `read` (the daily digest does this)
//   node tools/fb.mjs show <id>           one message in full, with its email (to write a reply)
//   node tools/fb.mjs set <id> <status> [note]   status: read | fixed | wontfix | spam | new  (note: e.g. the fixing commit)
//   node tools/fb.mjs credit <id> on|off  approve (or withdraw) the reporter's name for the public thanks list
//   node tools/fb.mjs thanks              the approved names, as JSON for the visa page's build/thanks.json
//   node tools/fb.mjs stats [days]        totals per day: sent, held, limited, full
//   node tools/fb.mjs spam-between <from> <to>   mark every new/held message sent between two UTC times as spam
//                                         (e.g. 2026-12-05T18:00 2026-12-05T20:00); the daily clean-up deletes them after 30 days
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const local = args.includes('--local');
const rest = args.filter(a => a !== '--local' && a !== '--mark-read');
const [cmd, ...params] = rest;

function sql(command) {
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'site-feedback', local ? '--local' : '--remote', '--json', '--command', command],
    { cwd: DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const r = JSON.parse(out);
  return (Array.isArray(r) ? r : [r]).flatMap(x => x.results || []);
}
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const ID = /^[0-9A-Za-z]{10}$/;
const STATUSES = ['read', 'fixed', 'wontfix', 'spam', 'new'];
const iso = ms => new Date(ms).toISOString().replace('.000Z', 'Z');
const parse = (s, f) => { try { return s ? JSON.parse(s) : f; } catch { return f; } };
const die = m => { console.error(m); process.exit(1); };
const print = x => console.log(JSON.stringify(x, null, 2));

switch (cmd) {
  case 'new': {
    const rows = sql("SELECT id, created_at, kind, page, view, lang, ver, device, message, email IS NOT NULL AS has_email, rule, status FROM feedback WHERE status IN ('new', 'held') ORDER BY created_at");
    print(rows.map(r => ({ id: r.id, sent: iso(r.created_at), status: r.status, kind: r.kind, page: r.page, lang: r.lang, device: r.device, ver: r.ver,
      view: parse(r.view, null), message: r.message, has_email: !!r.has_email, rule: parse(r.rule, null) })));
    if (args.includes('--mark-read')) {
      const ids = rows.filter(r => r.status === 'new').map(r => r.id);
      if (ids.length) sql(`UPDATE feedback SET status = 'read' WHERE status = 'new' AND id IN (${ids.map(q).join(', ')})`);
      console.error(`marked ${ids.length} as read`);
    }
    break;
  }
  case 'show': {
    const [id] = params; if (!ID.test(id || '')) die('usage: show <id>');
    const [r] = sql(`SELECT * FROM feedback WHERE id = ${q(id)}`); if (!r) die('no such id');
    print({ ...r, created_at: iso(r.created_at), closed_at: r.closed_at && iso(r.closed_at), view: parse(r.view, null), rule: parse(r.rule, null) });
    break;
  }
  case 'set': {
    const [id, status, ...note] = params;
    if (!ID.test(id || '') || !STATUSES.includes(status)) die('usage: set <id> read|fixed|wontfix|spam|new [note]');
    const closed = ['fixed', 'wontfix', 'spam'].includes(status) ? Date.now() : null;
    sql(`UPDATE feedback SET status = ${q(status)}, closed_at = ${closed ?? 'NULL'}${note.length ? `, note = ${q(note.join(' '))}` : ''} WHERE id = ${q(id)}`);
    console.log(`${id}: ${status}`);
    break;
  }
  case 'credit': {
    const [id, on] = params; if (!ID.test(id || '') || !['on', 'off'].includes(on)) die('usage: credit <id> on|off');
    sql(`UPDATE feedback SET credit_ok = ${on === 'on' ? 1 : 0} WHERE id = ${q(id)} AND kind = 'visa_rule'`);
    console.log(`${id}: credit ${on}`);
    break;
  }
  case 'thanks': {
    const rows = sql("SELECT created_at, rule FROM feedback WHERE credit_ok = 1 AND kind = 'visa_rule' AND status = 'fixed' ORDER BY created_at");
    print(rows.map(r => { const x = parse(r.rule, {}); return { name: x.credit, country: x.country, date: iso(r.created_at).slice(0, 10) }; }).filter(x => x.name));
    break;
  }
  case 'stats': {
    const days = Math.max(1, Math.min(90, Number(params[0]) || 7));
    const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    print(sql(`SELECT day, event, n FROM daily_counts WHERE day >= ${q(since)} ORDER BY day, event`));
    break;
  }
  case 'spam-between': {
    const [from, to] = params.map(s => Date.parse(s && !/Z$/.test(s) ? s + 'Z' : s));
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) die('usage: spam-between 2026-12-05T18:00 2026-12-05T20:00   (UTC)');
    sql(`UPDATE feedback SET status = 'spam', closed_at = ${Date.now()} WHERE status IN ('new', 'held') AND created_at BETWEEN ${from} AND ${to}`);
    console.log(`marked as spam: everything new or held between ${iso(from)} and ${iso(to)}`);
    break;
  }
  default:
    die('usage: node tools/fb.mjs new [--mark-read] | show <id> | set <id> <status> [note] | credit <id> on|off | thanks | stats [days] | spam-between <from> <to>   [--local]');
}
