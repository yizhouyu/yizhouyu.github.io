// trip-links: short links for "Make your own map" (https://yizhouyu.dev/trip/#make).
// Cloudflare sends this Worker every request for https://yizhouyu.dev/m/* and nothing else.
//
//   POST   /m/            make a short link            form: state, view, lang, image (PNG)  -> 201 { id, url, token }
//                          (with the slash: the route yizhouyu.dev/m/* does not match /m itself; /m works where it is routed)
//   GET    /m/<id>        the map page, with its own title and link preview                   -> HTML (410 once removed)
//   GET    /m/<id>.png    its preview picture                                                 -> PNG
//   GET    /m/<id>.json   the map as data                                                     -> { id, state, view, lang, updated, image }
//   (image: the picture's address, or null when there is none; a PUT without a picture keeps the old one)
//   PUT    /m/<id>        change it (Authorization: Bearer <token>)  same form as POST        -> 200 { id, url, updated }
//   DELETE /m/<id>        remove it (Authorization: Bearer <token>)                           -> 204
//
// Privacy rule for the whole Worker: never log a token, a name or a map, and never store an address (see limits.js).
// Errors are logged by kind only (for example "TypeError"), never with their message.
//
// Under attack (../RUNBOOK.md): KILL=1 answers everything with a short "paused" page without touching the database; after an
// unexpected error (for example D1's daily limit reached) this copy of the Worker answers "busy" for a minute without trying again.
import { ID_PATTERN, newToken, sha256, sameHash } from './ids.js';
import { checkMap, imageProblem, MAX_BODY } from './validate.js';
import { getMap, createMap, updateMap, removeMap, getImage, imageVersion, count } from './store.js';
import { allow, full, forgetOldLimits } from './limits.js';
import { mapPage, notice, shortUrl, imageUrl } from './page.js';
import { decode } from '../../../trip/mine.js';

// Module-level values live as long as this copy of the Worker (an "isolate"): seconds to hours, one per data centre or so.
let busyUntil = 0; // after an unexpected error: until when to answer "busy" without trying
let opens = 0, openedAt = 0; // pages opened and not yet added to daily_counts (written at most once a minute, not once per visit)

export default {
  async fetch(request, env, ctx) {
    if (env.KILL === '1') return paused(request, 'Short links are paused for now.', '短链接暂时停用了。');
    if (Date.now() < busyUntil) return paused(request, 'Busy. Try again in a minute.', '有点忙，过一分钟再试。');
    try {
      return await route(request, env, ctx);
    } catch (err) {
      console.error('trip-links: unexpected error', err && err.name);
      busyUntil = Date.now() + 60_000;
      return json(500, { error: 'Something went wrong on the server.' });
    }
  },
  // the daily cron (wrangler.toml [triggers])
  async scheduled(event, env, ctx) {
    ctx.waitUntil(forgetOldLimits(env.DB));
  },
};

// The answer when the Worker is switched off or busy: a page for people, JSON for the map page's script; nothing is read or written
function paused(request, en, zh) {
  const wantsJson = request.method !== 'GET' || /\.json$/.test(new URL(request.url).pathname);
  const res = wantsJson ? json(503, { error: en }) : notice(503, en, zh);
  res.headers.set('Retry-After', '3600');
  return res;
}

// For the tests: forget "busy" and the pages not yet counted
export function resetForTests() { busyUntil = 0; opens = 0; openedAt = 0; }

// Adds the pages opened since the last time to daily_counts, at most once a minute per copy of the Worker
// (a flood of visits costs one row written a minute, not one per visit; the total is "about", not exact)
export function countOpen(env, ctx, now = Date.now()) {
  opens++;
  if (now - openedAt < 60_000) return;
  const n = opens; opens = 0; openedAt = now;
  ctx.waitUntil(count(env.DB, 'open', n));
}

async function route(request, env, ctx) {
  const { pathname, search } = new URL(request.url);
  const method = request.method;

  // Local development only (`wrangler dev` with PROXY_SITE=1 in .dev.vars): every other address is fetched from SITE_ORIGIN,
  // so that the map page and the short links work on one address. In production Cloudflare only ever sends /m/* here.
  if (env.PROXY_SITE === '1' && !/^\/m(\/|$)/.test(pathname)) return fetch(new URL(pathname + search, env.SITE_ORIGIN), request);

  if (pathname === '/m' || pathname === '/m/') {
    if (method === 'POST') return create(request, env);
    if (method === 'GET' || method === 'HEAD') return Response.redirect(`${env.SITE_ORIGIN}/trip/#make`, 302);
    return json(405, { error: 'Method not allowed.' });
  }

  // /m/<id>, /m/<id>.png, /m/<id>.json
  const m = pathname.match(/^\/m\/([^/.]+)(\.png|\.json)?$/);
  if (!m || !ID_PATTERN.test(m[1])) return notice(404, 'There is no map at this address.', '这个地址没有地图。');
  const [, id, ext] = m;

  if (ext === '.png') return method === 'GET' || method === 'HEAD' ? image(request, env, ctx, id) : json(405, { error: 'Method not allowed.' });
  if (ext === '.json') return method === 'GET' ? data(env, id) : json(405, { error: 'Method not allowed.' });
  if (method === 'GET' || method === 'HEAD') return page(env, ctx, id);
  if (method === 'PUT') return update(request, env, ctx, id);
  if (method === 'DELETE') return remove(request, env, ctx, id);
  return json(405, { error: 'Method not allowed.' });
}

/* ---------- reading ---------- */

async function page(env, ctx, id) {
  const row = await getMap(env.DB, id);
  if (!row) return notice(404, 'There is no map at this address.', '这个地址没有地图。');
  if (row.deleted_at) return notice(410, 'This map was removed by the person who made it.', '这张地图已经被它的作者删除了。');
  countOpen(env, ctx);
  return mapPage(env, row, decode('#' + row.state), await imageVersion(env.DB, id));
}

async function data(env, id) {
  const row = await getMap(env.DB, id);
  if (!row) return json(404, { error: 'Not found.' });
  if (row.deleted_at) return json(410, { removed: true });
  const v = await imageVersion(env.DB, id);
  return json(200, { id, state: row.state, view: row.view, lang: row.lang, updated: row.updated_at, image: v ? imageUrl(env, id, v) : null });
}

// The picture is kept in Cloudflare's cache of the data centre that served it, for 10 minutes, under its address with ?v=<version>.
// A changed map has a new version, so its new address is never in the cache yet: that is how an old picture is never shown.
// The cache key is the address the request came to (yizhouyu.dev, or workers.dev while testing), so a change or a removal
// deletes it under that same address (cacheKey).
const cacheKey = (request, id, version) => `${new URL(request.url).origin}/m/${id}.png?v=${version.toString(36)}`;
async function image(request, env, ctx, id) {
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const pic = await getImage(env.DB, id);
  if (!pic) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const res = new Response(pic.png, { headers: {
    'Content-Type': 'image/png',
    'Cache-Control': 'public, max-age=600',
    'X-Content-Type-Options': 'nosniff',            // a browser must treat it as a picture, whatever is inside
    'Content-Security-Policy': "default-src 'none'",
  } });
  // only the address of the current version is cached (an old ?v= would otherwise keep a picture the maker replaced)
  const v = new URL(request.url).searchParams.get('v');
  if (request.method === 'GET' && v === pic.updated_at.toString(36)) ctx.waitUntil(cache.put(request, res.clone()));
  return res;
}

/* ---------- writing ---------- */

// The order of the checks in the three writers matters: the cheap ones first (no database), then the ones that only read,
// and the visitor's counter (the first write) last, so that whatever is refused has cost nothing that a flood could use up.
async function create(request, env) {
  if (!sameOrigin(request, env)) return json(403, { error: 'Links can only be made from the map page.' });
  const form = await readForm(request);
  if (form.error) return json(form.status, { error: form.error });
  const no = await full(env.DB, 'create');
  if (no) return json(503, { error: no });
  if (!(await allow(env, request, 'create'))) return json(429, { error: 'Too many new links from here. Try again in an hour.' });
  const token = newToken();
  const { id, updated_at } = await createMap(env.DB, { ...form.map, tokenHash: await sha256(token), png: form.png });
  await count(env.DB, 'create');
  return json(201, { id, url: shortUrl(env, id), token, updated: updated_at, image: form.png ? imageUrl(env, id, updated_at) : null });
}

async function update(request, env, ctx, id) {
  if (!sameOrigin(request, env)) return json(403, { error: 'Links can only be changed from the map page.' });
  const denied = await checkToken(request, await getMap(env.DB, id));
  if (denied) return denied;
  const form = await readForm(request);
  if (form.error) return json(form.status, { error: form.error });
  const no = await full(env.DB, 'write');
  if (no) return json(503, { error: no });
  if (!(await allow(env, request, 'write'))) return json(429, { error: 'Too many changes from here. Try again in an hour.' });
  const old = await imageVersion(env.DB, id);
  const { updated_at } = await updateMap(env.DB, id, { ...form.map, png: form.png });
  if (form.png && old) await caches.default.delete(cacheKey(request, id, old)); // (an old address then serves the new picture)
  ctx.waitUntil(count(env.DB, 'update'));
  const v = form.png ? updated_at : old;
  return json(200, { id, url: shortUrl(env, id), updated: updated_at, image: v ? imageUrl(env, id, v) : null });
}

async function remove(request, env, ctx, id) {
  if (!sameOrigin(request, env)) return json(403, { error: 'Links can only be removed from the map page.' });
  const denied = await checkToken(request, await getMap(env.DB, id));
  if (denied) return denied;
  const no = await full(env.DB, 'write');
  if (no) return json(503, { error: no });
  if (!(await allow(env, request, 'write'))) return json(429, { error: 'Too many changes from here. Try again in an hour.' });
  const old = await imageVersion(env.DB, id);
  await removeMap(env.DB, id);
  // the cached picture of this data centre goes at once; elsewhere it runs out within 10 minutes
  if (old) await caches.default.delete(cacheKey(request, id, old));
  ctx.waitUntil(count(env.DB, 'delete'));
  return new Response(null, { status: 204 });
}

// The row must exist, not be removed, and the token must be the one given when it was made -> null, or the response to send
async function checkToken(request, row) {
  if (!row) return json(404, { error: 'Not found.' });
  if (row.deleted_at) return json(410, { removed: true });
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return json(401, { error: 'This link can only be changed from the browser that made it.' });
  if (!sameHash(await sha256(token), row.token_hash)) return json(403, { error: 'This link can only be changed from the browser that made it.' });
  return null;
}

// The upload (multipart/form-data): checked for size first, then each field -> { map, png } or { status, error }
async function readForm(request) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY) return { status: 413, error: 'The upload is too large.' };
  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BODY) return { status: 413, error: 'The upload is too large.' };
  let form;
  try {
    form = await new Response(body, { headers: { 'Content-Type': request.headers.get('Content-Type') || '' } }).formData();
  } catch (e) {
    return { status: 400, error: 'Send the map as a form (multipart/form-data).' };
  }
  const checked = checkMap({ state: form.get('state'), view: form.get('view'), lang: form.get('lang') });
  if (!checked.ok) return { status: 400, error: checked.error };
  let png = null;
  const file = form.get('image');
  if (file && typeof file !== 'string') {
    png = new Uint8Array(await file.arrayBuffer());
    const problem = imageProblem(png);
    if (problem) return { status: 400, error: problem };
  }
  return { map: { state: checked.state, view: checked.view, lang: checked.lang }, png };
}

// Writes come only from the site's own pages. (A browser always sends Origin with POST, PUT and DELETE; a script
// outside a browser can leave it out, which is why the token and the rate limits are the real protection.)
function sameOrigin(request, env) {
  const origin = request.headers.get('Origin');
  return !origin || env.ALLOWED_ORIGINS.split(/\s+/).includes(origin);
}

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
