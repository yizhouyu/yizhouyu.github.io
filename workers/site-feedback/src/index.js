// site-feedback: the "Feedback / 反馈" form of yizhouyu.dev (home, /trip/, /vlogs/, /demo/visa/).
// Cloudflare sends this Worker every request for https://yizhouyu.dev/api/feedback* and nothing else.
//
//   POST /api/feedback   JSON (see validate.js)   -> 201 { ok: true } | 4xx { ok: false, error: <code> }
//
// Checks, in order: the kill switch, the page's origin, size, fields, the honeypot and the time taken (both answered
// with a quiet "ok" so a script learns nothing), Turnstile, the visitor's rate limit, the daily cap; then the message is
// stored. Nothing before Turnstile touches the database: a flood of junk costs Worker requests only, never D1 reads or
// writes (the D1 allowance is shared with the other Workers of the account). See ../RUNBOOK.md.
//
// Privacy rule for the whole Worker: never log a message, an email or a name, and never store an address (limits.js).
// Errors are logged by kind only (for example "TypeError"), never with their message.
import { checkFeedback, Invalid, MAX_BODY, MIN_MS } from './validate.js';
import { allow } from './limits.js';
import { human } from './turnstile.js';
import { save, count } from './store.js';
import { clean } from './retention.js';

export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (err) {
      console.error('site-feedback: unexpected error', err && err.name);
      return json(500, { ok: false, error: 'server' }, request, env);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(clean(env.DB));
  },
};

async function route(request, env, ctx) {
  const { pathname } = new URL(request.url);
  // KILL = "1" (wrangler.toml [vars] or the dashboard): answer every request with a cheap 503 and touch nothing
  if (env.KILL === '1') return json(503, { ok: false, error: 'busy' }, request, env);
  if (pathname !== '/api/feedback' && pathname !== '/api/feedback/') return json(404, { ok: false, error: 'not_found' }, request, env);
  if (request.method === 'OPTIONS') return preflight(request, env);
  if (request.method !== 'POST') return json(405, { ok: false, error: 'method' }, request, env);
  return receive(request, env, ctx);
}

async function receive(request, env, ctx) {
  if (!allowedOrigin(request, env)) return json(403, { ok: false, error: 'origin' }, request, env);
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { ok: false, error: 'type' }, request, env);
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) return json(413, { ok: false, error: 'size' }, request, env);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY) return json(413, { ok: false, error: 'size' }, request, env);

  let body, f;
  try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: 'body' }, request, env); }
  try {
    f = checkFeedback(body);
  } catch (e) {
    if (e instanceof Invalid) return json(400, { ok: false, error: e.code }, request, env);
    throw e;
  }
  // a filled honeypot or a send faster than a person: say "ok", store nothing, count nothing
  if ((body.hp != null && body.hp !== '') || !(Number(body.t) >= MIN_MS)) return json(201, { ok: true }, request, env);
  if (!(await human(env, body.token))) return json(403, { ok: false, error: 'challenge' }, request, env);
  // from here on each request costs a few D1 rows; only requests with a fresh Turnstile pass get this far
  if (!(await allow(env, request))) { ctx.waitUntil(count(env.DB, 'limited')); return json(429, { ok: false, error: 'limit' }, request, env); }

  const { status } = await save(env.DB, f);
  if (status === 'full') { ctx.waitUntil(count(env.DB, 'full')); return json(503, { ok: false, error: 'busy' }, request, env); }
  ctx.waitUntil(count(env.DB, status === 'held' ? 'held' : 'sent'));
  return json(201, { ok: true }, request, env);
}

// Only the site's own pages may send. A browser always sends Origin with a POST of JSON; anything without it is refused.
function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  return !!origin && env.ALLOWED_ORIGINS.split(/\s+/).includes(origin);
}

// The pages call their own origin, so CORS matters only in local development (page and Worker on different ports)
function cors(request, env) {
  const origin = request.headers.get('Origin');
  return origin && env.ALLOWED_ORIGINS.split(/\s+/).includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
}

function preflight(request, env) {
  const h = cors(request, env);
  if (!h['Access-Control-Allow-Origin']) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: { ...h, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
}

function json(status, body, request, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors(request, env) },
  });
}
