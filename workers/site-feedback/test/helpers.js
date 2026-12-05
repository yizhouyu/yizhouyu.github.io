// Shared by the tests: a valid message of each kind, and a way to call the Worker as a page would.
import { exports } from 'cloudflare:workers';

export const ORIGIN = 'https://yizhouyu.dev';

export const general = (extra = {}) => ({
  kind: 'general', page: 'vlogs', lang: 'en', ver: '1a2b3c4d', device: 'phone',
  view: { map: 'world', place: 'kyoto' }, message: 'The Kyoto pin should be in Osaka.', email: '',
  hp: '', t: 8000, token: 'ok-token', ...extra,
});

export const visa = (extra = {}, rule = {}) => ({
  kind: 'visa_rule', page: 'visa', lang: 'zh', ver: '5d0a4306', device: 'desktop',
  view: { identity: 'gc', years: 3, place: 'MEX' }, message: '', email: '',
  rule: { identity: 'gc', years: 3, country: 'MEX', shown: { s: 'free', d: '180 days', chk: '2026-12-02' },
    claimed: { s: 'visa', d: null }, source: 'https://www.gob.mx/sre', credit: 'Lin', ...rule },
  hp: '', t: 8000, token: 'ok-token', ...extra,
});

let ipCounter = 0;
// Every call comes from its own address unless one is given, so the rate limits only bite where a test wants them to
export function send(body, { ip, origin = ORIGIN, method = 'POST', path = '/api/feedback', type = 'application/json', raw } = {}) {
  const h = new Headers();
  h.set('CF-Connecting-IP', ip || `203.0.113.${(ipCounter++ % 250) + 1}`);
  if (origin) h.set('Origin', origin);
  if (type) h.set('Content-Type', type);
  const init = { method, headers: h };
  if (method !== 'GET' && method !== 'HEAD') init.body = raw ?? JSON.stringify(body);
  return exports.default.fetch(new Request(ORIGIN + path, init));
}
