// The Worker end to end: requests in, responses out, against a local D1 database. The map page that /m/<id> serves
// is the real trip/index.html of this repository (fetching it from GitHub Pages is replaced by reading the file).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { env, exports } from 'cloudflare:workers';
import { createScheduledController, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import worker, { countOpen, resetForTests } from '../src/index.js';
import tripPage from '../../../trip/index.html?raw';
import { call, make, form, png, STATE } from './helpers.js';
import { CREATES_PER_DAY, WRITES_PER_DAY, MAX_DB_BYTES, LIMITS, full } from '../src/limits.js';
import { today } from '../src/store.js';

let pageFetches;
beforeEach(() => {
  pageFetches = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    pageFetches.push(String(url));
    return new Response(tripPage, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  });
});
afterEach(() => { vi.restoreAllMocks(); resetForTests(); });
// a fingerprint of a table: how many rows, and their sum of `n` where it has one
const rows = async table => (await env.DB.prepare(`SELECT COUNT(*) AS rows, ${table === 'maps' ? 0 : 'COALESCE(SUM(n), 0)'} AS total FROM ${table}`).first());

const meta = (html, attr, key) => (html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`)) || [])[1];

describe('making a link', () => {
  it('returns an id, the short address and a token', async () => {
    const r = await make();
    expect(r.id).toMatch(/^[0-9A-Za-z]{8}$/);
    expect(r.url).toBe(`https://yizhouyu.dev/m/${r.id}`);
    expect(r.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(r.image).toMatch(new RegExp(`/m/${r.id}\\.png\\?v=`));
  });
  it('stores only the hash of the token', async () => {
    const r = await make();
    const row = await env.DB.prepare('SELECT * FROM maps WHERE id = ?').bind(r.id).first();
    expect(JSON.stringify(row)).not.toContain(r.token);
    expect(row.token_hash).toHaveLength(64);
  });
  it('works without a picture (the preview falls back to the cover of the maker)', async () => {
    const r = await make({ image: null });
    expect(r.image).toBe(null);
    const html = await (await call(`/m/${r.id}`)).text();
    expect(meta(html, 'property', 'og:image')).toBe('https://yizhouyu.dev/trip/cover-make.jpg');
  });
  it('refuses bad maps, bad pictures and big uploads', async () => {
    expect((await call('/m', { method: 'POST', body: form({ state: 'm=1' }) })).status).toBe(400);
    expect((await call('/m', { method: 'POST', body: form({ view: 'moon' }) })).status).toBe(400);
    expect((await call('/m', { method: 'POST', body: form({ image: png(800, 600) }) })).status).toBe(400);
    expect((await call('/m', { method: 'POST', body: 'state=x', headers: { 'Content-Type': 'text/plain' } })).status).toBe(400);
    expect((await call('/m', { method: 'POST', body: form({ image: png(1200, 630, 600 * 1024) }) })).status).toBe(413);
    const res = await call('/m', { method: 'POST', body: form({ state: 'm=1.AAAAAAAAAAAAAM&a=buy.com' }) });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/web address/);
  });
  it('POST /m works too (where /m itself is routed to the Worker)', async () => {
    expect((await call('/m', { method: 'POST', body: form() })).status).toBe(201);
  });
  it('refuses another site', async () => {
    expect((await call('/m', { method: 'POST', body: form(), origin: 'https://evil.example' })).status).toBe(403);
  });
  it(`allows ${LIMITS.create} new links an hour from one address; what is refused writes nothing`, async () => {
    const ip = '198.51.100.7';
    for (let i = 0; i < LIMITS.create; i++) expect((await call('/m', { method: 'POST', body: form(), ip })).status).toBe(201);
    const before = await rows('limits');
    for (let i = 0; i < 5; i++) expect((await call('/m', { method: 'POST', body: form(), ip })).status).toBe(429);
    expect(await rows('limits')).toEqual(before);
    expect((await call('/m', { method: 'POST', body: form(), ip: '198.51.100.8' })).status).toBe(201);
  });
  it('a refused upload (bad map, bad picture, other site) writes nothing', async () => {
    const before = [await rows('limits'), await rows('maps'), await rows('daily_counts')];
    await call('/m', { method: 'POST', body: form({ state: 'm=1' }) });
    await call('/m', { method: 'POST', body: form({ image: png(10, 10) }) });
    await call('/m', { method: 'POST', body: form(), origin: 'https://evil.example' });
    await call('/m/ZZZZZZZZ', { method: 'PUT', token: 'x', body: form() });
    await call('/m/ZZZZZZZZ', { method: 'DELETE', token: 'x' });
    expect([await rows('limits'), await rows('maps'), await rows('daily_counts')]).toEqual(before);
  });
  it('the limits table holds no address', async () => {
    await call('/m', { method: 'POST', body: form(), ip: '198.51.100.99' });
    const { results } = await env.DB.prepare('SELECT * FROM limits').all();
    expect(JSON.stringify(results)).not.toContain('198.51.100');
  });
  it(`stops all new links after ${CREATES_PER_DAY} in a day`, async () => {
    await env.DB.prepare('INSERT INTO daily_counts (day, event, n) VALUES (?1, ?2, ?3) ON CONFLICT (day, event) DO UPDATE SET n = ?3')
      .bind(today(), 'create', CREATES_PER_DAY).run();
    try {
      const before = await rows('limits');
      expect((await call('/m', { method: 'POST', body: form() })).status).toBe(503);
      expect(await rows('limits')).toEqual(before, 'past the daily cap nothing is written at all');
    } finally {
      await env.DB.prepare("DELETE FROM daily_counts WHERE event = 'create'").run();
    }
  });
});

describe('daily caps for everybody together', () => {
  it(`stops changes after ${WRITES_PER_DAY} in a day`, async () => {
    const r = await make();
    await env.DB.prepare('INSERT INTO daily_counts (day, event, n) VALUES (?1, ?2, ?3) ON CONFLICT (day, event) DO UPDATE SET n = ?3')
      .bind(today(), 'update', WRITES_PER_DAY).run();
    try {
      expect((await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form() })).status).toBe(503);
      expect((await call(`/m/${r.id}`, { method: 'DELETE', token: r.token })).status).toBe(503);
    } finally {
      await env.DB.prepare("DELETE FROM daily_counts WHERE event = 'update'").run();
    }
  });
  it('no new links once the database is near the 500 MB of the free plan', async () => {
    const db = size => ({ prepare: () => ({ bind: () => ({ all: async () => ({ results: [], meta: { size_after: size } }) }) }) });
    expect(await full(db(MAX_DB_BYTES - 1), 'create')).toBe(null);
    expect(await full(db(MAX_DB_BYTES), 'create')).toMatch(/no room/);
    expect(await full(db(MAX_DB_BYTES), 'write')).toBe(null);
  });
});

describe('switches', () => {
  const broken = () => ({ ...env, DB: { prepare() { throw new TypeError('the database is out of its daily limit'); } } });
  it('KILL=1: every address answers "paused" (a page, or JSON for a script) and the database is never touched', async () => {
    const off = { ...broken(), KILL: '1' };
    const page = await worker.fetch(new Request('https://yizhouyu.dev/m/ABCDEFGH'), off, createExecutionContext());
    expect(page.status).toBe(503);
    expect(page.headers.get('Content-Type')).toMatch(/html/);
    expect(await page.text()).toContain('paused');
    const api = await worker.fetch(new Request('https://yizhouyu.dev/m', { method: 'POST', body: form() }), off, createExecutionContext());
    expect([api.status, (await api.json()).error]).toEqual([503, 'Short links are paused for now.']);
  });
  it('after an unexpected error the Worker answers "busy" for a minute without trying again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bad = broken();
    expect((await worker.fetch(new Request('https://yizhouyu.dev/m/ABCDEFGH'), bad, createExecutionContext())).status).toBe(500);
    const prepare = vi.fn(() => { throw new Error('should not be called'); });
    const res = await worker.fetch(new Request('https://yizhouyu.dev/m/ABCDEFGH'), { ...env, DB: { prepare } }, createExecutionContext());
    expect([res.status, res.headers.get('Retry-After'), prepare.mock.calls.length]).toEqual([503, '3600', 0]);
  });
});

describe('local development', () => {
  it('PROXY_SITE=1 (wrangler dev only) passes every other address to the site; without it they are not found', async () => {
    const res = await worker.fetch(new Request('https://localhost/trip/?v=us'), { ...env, PROXY_SITE: '1' }, createExecutionContext());
    expect(res.status).toBe(200);
    expect(pageFetches).toEqual(['https://yizhouyu.dev/trip/?v=us']);
    expect((await call('/trip/')).status).toBe(404);
  });
});

describe('opening a link', () => {
  it('serves the map page with its own title, preview and map', async () => {
    const r = await make();
    const res = await call(`/m/${r.id}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toMatch(/text\/html/);
    expect(pageFetches).toEqual(['https://yizhouyu.dev/trip/']);
    const html = await res.text();
    expect(html).toContain('<base href="/trip/">');
    expect(html).toContain("<title>Ann &amp; Bo's travel map · 3 countries &amp; territories</title>");
    expect(meta(html, 'property', 'og:title')).toBe('Ann &amp; Bo&#39;s travel map · 3 countries &amp; territories');
    expect(html.match(/og:title/g)).toHaveLength(1); // the page's own tag was replaced, not repeated
    expect(meta(html, 'property', 'og:url')).toBe(r.url);
    expect(meta(html, 'property', 'og:image')).toBe(r.image);
    expect(meta(html, 'name', 'twitter:image')).toBe(r.image);
    expect(html).toContain(`<link rel="canonical" href="${r.url}">`);
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain(`<meta name="trip-map" content="${STATE.replace(/&/g, '&amp;')}" data-id="${r.id}" data-view="world" data-lang="en">`);
    expect(html).not.toContain('Where we\'ve been</title>');
  });
  it('Chinese preview for a map made in Chinese, one person', async () => {
    const r = await make({ state: 'm=1.AAAAAAAAAAAAAM&p=1&a=%E5%B0%8F%E6%98%8E', lang: 'zh' });
    const html = await (await call(`/m/${r.id}`)).text();
    expect(html).toContain('<title>小明 去过的地方 · 1 个国家和地区</title>');
  });
  it('names never become markup', async () => {
    const r = await make({ state: "m=1.AAAAAAAAAAAAAM&a=%22'%26x" });
    const html = await (await call(`/m/${r.id}`)).text();
    expect(meta(html, 'property', 'og:title')).toMatch(/^&quot;&#39;&amp;x/);
    expect(html).not.toMatch(/"'&x/);
  });
  it('serves the picture and the data', async () => {
    const r = await make();
    const pic = await call(new URL(r.image).pathname + new URL(r.image).search);
    expect(pic.status).toBe(200);
    expect(pic.headers.get('Content-Type')).toBe('image/png');
    expect(pic.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await pic.arrayBuffer())).toEqual(png());
    const data = await (await call(`/m/${r.id}.json`)).json();
    expect(data).toMatchObject({ id: r.id, state: STATE, view: 'world', lang: 'en', image: r.image });
  });
  it('unknown and malformed ids are "not found"', async () => {
    expect((await call('/m/ZZZZZZZZ')).status).toBe(404);
    expect((await call('/m/ZZZZZZZZ.json')).status).toBe(404);
    expect((await call('/m/ZZZZZZZZ.png')).status).toBe(404);
    expect((await call('/m/short')).status).toBe(404);
    expect((await call('/m/a/b')).status).toBe(404);
  });
  it('/m on its own goes to the maker', async () => {
    const res = await exports.default.fetch(new Request('https://yizhouyu.dev/m', { redirect: 'manual' }));
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://yizhouyu.dev/trip/#make');
  });
});

describe('changing and removing a link', () => {
  it('the token changes the map; the picture gets a new address', async () => {
    const r = await make();
    const res = await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form({ state: 'm=1.AAAAAAAAAAAAAE&p=1&a=Ann', lang: 'zh' }) });
    expect(res.status).toBe(200);
    const u = await res.json();
    expect(u.image).not.toBe(r.image);
    const data = await (await call(`/m/${r.id}.json`)).json();
    expect(data).toMatchObject({ state: 'm=1.AAAAAAAAAAAAAE&p=1&a=Ann', lang: 'zh', image: u.image });
  });
  it('a cached picture is gone once the map is removed, and an old one once it is replaced', async () => {
    const r = await make();
    const path = new URL(r.image).pathname + new URL(r.image).search;
    expect((await call(path)).status).toBe(200);          // now in the cache
    expect((await call(path)).status).toBe(200);
    const u = await (await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form({ image: png(1200, 630, 10) }) })).json();
    expect(new Uint8Array(await (await call(path)).arrayBuffer())).toEqual(png(1200, 630, 10)); // the old address: the new picture, not the cached old one
    const now = new URL(u.image).pathname + new URL(u.image).search;
    expect((await call(now)).status).toBe(200);
    expect((await call(`/m/${r.id}`, { method: 'DELETE', token: r.token })).status).toBe(204);
    expect((await call(now)).status).toBe(404);
  });
  it('a change without a picture keeps the old one', async () => {
    const r = await make();
    const u = await (await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form({ image: null }) })).json();
    expect(u.image).toBe(r.image);
  });
  it('without the right token nothing changes', async () => {
    const r = await make();
    expect((await call(`/m/${r.id}`, { method: 'PUT', body: form() })).status).toBe(401);
    expect((await call(`/m/${r.id}`, { method: 'PUT', token: 'x'.repeat(43), body: form() })).status).toBe(403);
    expect((await call(`/m/${r.id}`, { method: 'DELETE', token: (await make()).token })).status).toBe(403);
    expect((await call(`/m/ZZZZZZZZ`, { method: 'PUT', token: r.token, body: form() })).status).toBe(404);
    expect((await (await call(`/m/${r.id}.json`)).json()).state).toBe(STATE);
  });
  it('removing: the page says so, the data and the picture are gone', async () => {
    const r = await make();
    expect((await call(`/m/${r.id}`, { method: 'DELETE', token: r.token })).status).toBe(204);
    const page = await call(`/m/${r.id}`);
    expect(page.status).toBe(410);
    expect(await page.text()).toContain('removed');
    expect((await call(`/m/${r.id}.json`)).status).toBe(410);
    expect((await call(new URL(r.image).pathname)).status).toBe(404);
    const row = await env.DB.prepare('SELECT state FROM maps WHERE id = ?').bind(r.id).first();
    expect(row.state).toBe(null);
    expect(await env.DB.prepare('SELECT 1 FROM images WHERE id = ?').bind(r.id).first()).toBe(null);
    expect((await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form() })).status).toBe(410);
  });
});

describe('counting and housekeeping', () => {
  it('counts creates, updates, removals and opens per day, nothing else', async () => {
    const before = async e => ((await env.DB.prepare('SELECT n FROM daily_counts WHERE day = ? AND event = ?').bind(today(), e).first()) || { n: 0 }).n;
    const n0 = { create: await before('create'), open: await before('open'), update: await before('update'), delete: await before('delete') };
    const r = await make();
    await call(`/m/${r.id}`);
    await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form() });
    await call(`/m/${r.id}`, { method: 'DELETE', token: r.token });
    expect(await before('create')).toBe(n0.create + 1);
    expect(await before('open')).toBe(n0.open + 1); // (the first visit of a copy of the Worker is written at once)
    expect(await before('update')).toBe(n0.update + 1);
    expect(await before('delete')).toBe(n0.delete + 1);
  });
  it('visits are written at most once a minute: a flood of visits costs one row written a minute', async () => {
    const ctx = createExecutionContext(), t0 = Date.now();
    const total = async () => ((await env.DB.prepare("SELECT n FROM daily_counts WHERE day = ? AND event = 'open'").bind(today()).first()) || { n: 0 }).n;
    const n0 = await total();
    countOpen(env, ctx, t0);                                   // written: 1
    for (let i = 1; i <= 50; i++) countOpen(env, ctx, t0 + i * 1000); // 50 more within the minute: kept in memory
    await waitOnExecutionContext(ctx);
    expect(await total()).toBe(n0 + 1);
    countOpen(env, ctx, t0 + 61_000);                          // a minute later: the 50 and this one
    await waitOnExecutionContext(ctx);
    expect(await total()).toBe(n0 + 52);
  });
  it('the daily cron forgets old rate-limit counters', async () => {
    await env.DB.prepare("INSERT INTO limits (hour, action, who, n) VALUES ('2000-01-01T00', 'create', 'x', 1)").run();
    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController(), env, ctx);
    await waitOnExecutionContext(ctx);
    expect(await env.DB.prepare("SELECT 1 FROM limits WHERE hour = '2000-01-01T00'").first()).toBe(null);
  });
  it('never logs a token, a name or a map', async () => {
    const logged = [];
    for (const k of ['log', 'info', 'warn', 'error', 'debug']) vi.spyOn(console, k).mockImplementation((...a) => logged.push(a.map(String).join(' ')));
    const r = await make();
    await call(`/m/${r.id}`);
    await call(`/m/${r.id}`, { method: 'PUT', token: r.token, body: form() });
    await call(`/m/${r.id}`, { method: 'PUT', token: 'wrong', body: form() });
    await call('/m', { method: 'POST', body: form({ state: 'm=1.AAAM&a=evil.com' }) });
    const all = logged.join('\n');
    for (const secret of [r.token, 'Ann', 'evil.com', STATE]) expect(all).not.toContain(secret);
  });
  it('an unexpected error answers 500 and logs only its kind', async () => {
    const logged = [];
    vi.spyOn(console, 'error').mockImplementation((...a) => logged.push(a.map(String).join(' ')));
    const broken = { ...env, DB: { prepare() { throw new TypeError('secret detail Ann'); } } };
    const res = await worker.fetch(new Request('https://yizhouyu.dev/m/ABCDEFGH'), broken, createExecutionContext());
    expect(res.status).toBe(500);
    expect(logged.join('\n')).toBe('trip-links: unexpected error TypeError');
  });
});
