// The Worker end to end: requests in, responses out, against a local D1 database. Turnstile's answer is faked.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { env, exports } from 'cloudflare:workers';
import { createScheduledController, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import worker from '../src/index.js';
import { send, general, visa, ORIGIN } from './helpers.js';
import { PER_HOUR, PER_DAY, ALL_PER_DAY, MAX_ROWS_PER_DAY, today } from '../src/limits.js';
import { SITEVERIFY } from '../src/turnstile.js';

let verified, turnstileHost;
beforeEach(async () => {
  verified = [];
  turnstileHost = 'yizhouyu.dev';
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (String(url) !== SITEVERIFY) throw new Error('unexpected fetch ' + url);
    const f = init.body;
    verified.push({ secret: f.get('secret'), response: f.get('response'), remoteip: f.get('remoteip') });
    return Response.json({ success: f.get('response') === 'ok-token', hostname: turnstileHost });
  });
  await env.DB.batch(['feedback', 'limits', 'daily_counts'].map(t => env.DB.prepare(`DELETE FROM ${t}`)));
});
afterEach(() => vi.restoreAllMocks());

const rows = async () => (await env.DB.prepare('SELECT * FROM feedback ORDER BY created_at').all()).results;
const counts = async () => Object.fromEntries((await env.DB.prepare('SELECT event, n FROM daily_counts').all()).results.map(r => [r.event, r.n]));
const flush = () => new Promise(r => setTimeout(r, 20)); // let ctx.waitUntil work finish

describe('sending', () => {
  it('stores a general message with its context', async () => {
    const res = await send(general({ email: 'a@example.com' }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    const [r] = await rows();
    expect(r).toMatchObject({ kind: 'general', page: 'vlogs', lang: 'en', ver: '1a2b3c4d', device: 'phone', status: 'new',
      message: 'The Kyoto pin should be in Osaka.', email: 'a@example.com', rule: null, credit_ok: 0 });
    expect(JSON.parse(r.view)).toEqual({ map: 'world', place: 'kyoto' });
    expect(r.id).toMatch(/^[0-9A-Za-z]{10}$/);
  });
  it('stores a visa report with the rule', async () => {
    expect((await send(visa())).status).toBe(201);
    const [r] = await rows();
    expect(r.kind).toBe('visa_rule');
    expect(JSON.parse(r.rule)).toMatchObject({ identity: 'gc', years: 3, country: 'MEX', claimed: { s: 'visa' }, credit: 'Lin' });
  });
  it('stores no address anywhere and does not pass it to Turnstile', async () => {
    await send(general(), { ip: '198.51.100.77' });
    await flush();
    for (const t of ['feedback', 'limits', 'daily_counts']) {
      const all = JSON.stringify((await env.DB.prepare(`SELECT * FROM ${t}`).all()).results);
      expect(all).not.toContain('198.51.100.77');
    }
    expect(verified[0]).toEqual({ secret: 'test-secret', response: 'ok-token', remoteip: null });
  });
  it('answers with no-store and nothing cacheable', async () => {
    const res = await send(general());
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('refusing', () => {
  it('needs the site as origin', async () => {
    expect((await send(general(), { origin: 'https://evil.example' })).status).toBe(403);
    expect((await send(general(), { origin: null })).status).toBe(403);
    expect(await rows()).toHaveLength(0);
  });
  it('needs JSON, at most 8 KB', async () => {
    expect((await send(general(), { type: 'text/plain' })).status).toBe(415);
    expect((await send(null, { raw: '{not json' })).status).toBe(400);
    expect((await send(general({ message: 'a'.repeat(9000) }))).status).toBe(413);
  });
  it('returns the field code for a bad field', async () => {
    const res = await send(general({ email: 'nope' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, error: 'email' });
  });
  it('only takes POST at /api/feedback', async () => {
    expect((await send(null, { method: 'GET' })).status).toBe(405);
    expect((await send(general(), { path: '/api/other' })).status).toBe(404);
  });
  it('says ok to a filled honeypot or a send under 3 seconds, and stores nothing', async () => {
    for (const b of [general({ hp: 'http://spam' }), general({ t: 900 }), general({ t: undefined })]) {
      const res = await send(b);
      expect(res.status).toBe(201);
    }
    await flush();
    expect(await rows()).toHaveLength(0);
    expect(verified).toHaveLength(0);
  });
  it('touches no database table for a request that fails before Turnstile passes (a flood costs no D1 rows)', async () => {
    for (const b of [general({ hp: 'x' }), general({ t: 10 }), general({ email: 'bad' }), general({ token: 'bad' })]) await send(b);
    await send(general(), { origin: 'https://evil.example' });
    await send(null, { raw: '{' });
    await flush();
    for (const t of ['feedback', 'limits', 'daily_counts']) expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first()).n).toBe(0);
  });
  it('refuses a failed or missing Turnstile check', async () => {
    expect((await send(general({ token: 'bad' }))).status).toBe(403);
    expect((await send(general({ token: '' }))).status).toBe(403);
    expect(await rows()).toHaveLength(0);
  });
  it('refuses a Turnstile token made on another site', async () => {
    turnstileHost = 'evil.example';
    expect((await send(general())).status).toBe(403);
  });
  it('never accepts without the Turnstile secret', async () => {
    const res = await worker.fetch(new Request(ORIGIN + '/api/feedback', { method: 'POST', body: JSON.stringify(general()),
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' } }), { ...env, TURNSTILE_SECRET: '' }, createExecutionContext());
    expect(res.status).toBe(403);
  });
});

describe('limits', () => {
  it(`lets one visitor send ${PER_HOUR} an hour`, async () => {
    for (let i = 0; i < PER_HOUR; i++) expect((await send(general(), { ip: '192.0.2.1' })).status).toBe(201);
    const res = await send(general(), { ip: '192.0.2.1' });
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, error: 'limit' });
    expect((await send(general(), { ip: '192.0.2.2' })).status).toBe(201);
  });
  it(`and ${PER_DAY} a day`, async () => {
    // fill earlier hours of today for this visitor by sending, then moving the counters back an hour
    await send(general(), { ip: '192.0.2.3' });
    const row = await env.DB.prepare('SELECT who FROM limits').first();
    await env.DB.prepare('UPDATE limits SET hour = ?1, n = ?2 WHERE who = ?3').bind(today() + 'T00', PER_DAY - 1, row.who).run();
    const hourNow = new Date().toISOString().slice(0, 13);
    if (hourNow === today() + 'T00') return; // just after midnight UTC the two hours are the same; the hourly test covers it
    expect((await send(general(), { ip: '192.0.2.3' })).status).toBe(201);
    expect((await send(general(), { ip: '192.0.2.3' })).status).toBe(429);
  });
  it(`keeps messages past ${ALL_PER_DAY} a day as held`, async () => {
    const now = Date.now();
    const stmts = [];
    for (let i = 0; i < ALL_PER_DAY; i++) stmts.push(env.DB.prepare("INSERT INTO feedback (id, created_at, kind, page, lang, status) VALUES (?1, ?2, 'general', 'home', 'en', 'new')").bind('x' + String(i).padStart(9, '0'), now));
    await env.DB.batch(stmts);
    expect((await send(general())).status).toBe(201);
    const r = await env.DB.prepare("SELECT status FROM feedback WHERE id NOT LIKE 'x%'").first();
    expect(r.status).toBe('held');
  });
});

describe('the hard cap and the kill switch', () => {
  it(`stores nothing past ${MAX_ROWS_PER_DAY} rows a day and answers 503 busy`, async () => {
    const now = Date.now(), stmts = [];
    for (let i = 0; i < MAX_ROWS_PER_DAY; i++) stmts.push(env.DB.prepare("INSERT INTO feedback (id, created_at, kind, page, lang, status) VALUES (?1, ?2, 'general', 'home', 'en', 'spam')").bind('y' + String(i).padStart(9, '0'), now));
    await env.DB.batch(stmts);
    const res = await send(general());
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, error: 'busy' });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback').first()).n).toBe(MAX_ROWS_PER_DAY);
  });
  it('KILL=1 answers 503 busy without reading the body or the database', async () => {
    const res = await worker.fetch(new Request(ORIGIN + '/api/feedback', { method: 'POST', body: JSON.stringify(general()),
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' } }), { ...env, KILL: '1', DB: null }, createExecutionContext());
    expect(res.status).toBe(503);
    expect(verified).toHaveLength(0);
  });
});

describe('local development', () => {
  it('answers the preflight only for an allowed origin', async () => {
    const ok = await send(null, { method: 'OPTIONS', raw: null, type: null });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect((await send(null, { method: 'OPTIONS', raw: null, type: null, origin: 'https://evil.example' })).status).toBe(403);
  });
});

describe('the daily clean-up', () => {
  it('forgets old counters, old emails and old spam', async () => {
    const DAY = 86400000, now = Date.now();
    const ins = (id, created, status, email, closed) => env.DB.prepare('INSERT INTO feedback (id, created_at, kind, page, lang, status, email, closed_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
      .bind(id, created, 'general', 'home', 'en', status, email, closed);
    await env.DB.batch([
      ins('keep000001', now - 10 * DAY, 'new', 'a@x.com', null),        // recent: email kept
      ins('closed0001', now - 100 * DAY, 'fixed', 'b@x.com', now - 91 * DAY), // closed 91 days ago: email goes
      ins('closed0002', now - 100 * DAY, 'fixed', 'c@x.com', now - 10 * DAY), // closed 10 days ago: email kept
      ins('old0000001', now - 181 * DAY, 'read', 'd@x.com', null),       // 181 days old: email goes
      ins('spam000001', now - 31 * DAY, 'spam', null, now - 31 * DAY),    // old spam: row goes
      ins('held000001', now - 31 * DAY, 'held', null, null),              // old held: row goes
      ins('spam000002', now - 2 * DAY, 'spam', null, now - 2 * DAY),      // new spam: kept for now
      env.DB.prepare('INSERT INTO limits (hour, who, n) VALUES (?1, ?2, 3)').bind('2020-01-01T00', 'abc'),
      env.DB.prepare('INSERT INTO limits (hour, who, n) VALUES (?1, ?2, 3)').bind(new Date().toISOString().slice(0, 13), 'def'),
    ]);
    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController(), env, ctx);
    await waitOnExecutionContext(ctx);
    const byId = Object.fromEntries((await rows()).map(r => [r.id, r]));
    expect(byId.keep000001.email).toBe('a@x.com');
    expect(byId.closed0001.email).toBe(null);
    expect(byId.closed0002.email).toBe('c@x.com');
    expect(byId.old0000001.email).toBe(null);
    expect(byId.spam000001).toBeUndefined();
    expect(byId.held000001).toBeUndefined();
    expect(byId.spam000002).toBeDefined();
    const limits = (await env.DB.prepare('SELECT who FROM limits').all()).results.map(r => r.who);
    expect(limits).toEqual(['def']);
  });
});
