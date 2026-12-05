// Shared by the tests: a tiny valid PNG header of the right size, a map, and a way to call the Worker.
import { exports } from 'cloudflare:workers';

export const ORIGIN = 'https://yizhouyu.dev';

// A PNG of 1200 × 630 as far as the Worker can tell: signature, IHDR chunk, IEND chunk (the Worker never decodes the pixels)
export function png(width = 1200, height = 630, extra = 0) {
  const b = new Uint8Array(8 + 25 + extra + 12);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const v = new DataView(b.buffer);
  v.setUint32(8, 13); b.set([0x49, 0x48, 0x44, 0x52], 12); v.setUint32(16, width); v.setUint32(20, height);
  b.set([8, 6, 0, 0, 0], 24);
  b.set([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82], b.length - 12);
  return b;
}

// China + France marked by both, Japan by the first person; the names Ann and Bo
export const STATE = 'm=1.AAAAAAAAAAAAAMAAAAAAAAAAwAAAAAAAAAAAB&a=Ann&b=Bo';

export function form({ state = STATE, view = 'world', lang = 'en', image = png() } = {}) {
  const f = new FormData();
  if (state != null) f.set('state', state);
  if (view != null) f.set('view', view);
  if (lang != null) f.set('lang', lang);
  if (image) f.set('image', new Blob([image], { type: 'image/png' }), 'map.png');
  return f;
}

let ipCounter = 0;
// Every call comes from its own address unless one is given, so the rate limits only bite where a test wants them to
export function call(path, { method = 'GET', body, token, ip, origin = ORIGIN, headers = {} } = {}) {
  const h = new Headers(headers);
  h.set('CF-Connecting-IP', ip || `203.0.113.${(ipCounter++ % 250) + 1}`);
  if (origin && method !== 'GET') h.set('Origin', origin);
  if (token) h.set('Authorization', `Bearer ${token}`);
  return exports.default.fetch(new Request(ORIGIN + path, { method, body, headers: h }));
}

export async function make(opts) {
  const res = await call('/m/', { method: 'POST', body: form(opts) }); // (the address the page uses: the route /m/* does not cover /m)
  if (res.status !== 201) throw new Error(`create failed: ${res.status} ${await res.text()}`);
  return res.json();
}
