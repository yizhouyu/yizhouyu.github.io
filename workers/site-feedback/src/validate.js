// What a page may send, checked field by field. Anything not listed here is dropped, and anything malformed is refused
// with a short error code (the page turns the code into words in the visitor's language).
//
// The body (JSON, at most MAX_BODY bytes):
//   kind     general | visa_rule
//   page     home | trip | trip-make | vlogs | visa            (visa_rule: visa only)
//   view     { key: short code }  what the page showed: map, open place, identity … (never free text, never the # part)
//   lang     en | zh
//   ver      the page's asset version, hex                      (optional)
//   device   phone | tablet | desktop                          (optional)
//   message  what the visitor typed, up to 2000 characters     (general: required)
//   email    optional, only to reply
//   rule     visa_rule only: { identity, years, country, shown: { s, d, chk }, claimed: { s, d }, source, credit }
//   hp       the honeypot: an input people never see; must be empty
//   t        milliseconds between opening the form and pressing Send
//   token    the Turnstile token
export const MAX_BODY = 8192;
export const MAX_MESSAGE = 2000;
export const MIN_MS = 3000; // a person takes longer than this to open the form, type and send

const PAGES = ['home', 'trip', 'trip-make', 'vlogs', 'visa'];
// Who the visa page was answering for: 'vs' and 'gc' (a Chinese passport with a US visa / green card, the first names),
// else a passport's two-letter code, alone or with '-vs' / '-gc' (in, in-vs, ph-gc …). By shape, not by list, so that a
// new passport on the visa map needs no deploy here.
const IDENTITY = /^(vs|gc|[a-z]{2}(-(vs|gc))?)$/;
const GREEN_CARD = /(^|-)gc$/;
const SHOWN = ['free', 'voa', 'eta', 'visa', 'no', 'home', ''];   // the statuses the visa page uses
const CLAIMED = ['free', 'voa', 'eta', 'visa', 'no', 'unsure'];

export class Invalid extends Error {
  constructor(code) { super(code); this.code = code; }
}
const bad = code => { throw new Invalid(code); };

// Text a person typed: no control characters except new lines and tabs, Windows line ends made plain, trimmed
export function cleanText(v, max, code) {
  if (v == null || v === '') return null;
  if (typeof v !== 'string') bad(code);
  const s = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, '').trim();
  if (!s) return null;
  if ([...s].length > max) bad(code);
  return s;
}

export function cleanEmail(v) {
  const s = cleanText(v, 200, 'email');
  if (s == null) return null;
  if (!/^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/.test(s)) bad('email');
  return s;
}

export function cleanUrl(v) {
  const s = cleanText(v, 500, 'source');
  if (s == null) return null;
  let u;
  try { u = new URL(s); } catch { bad('source'); }
  if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) bad('source');
  return u.href;
}

// The view: up to 8 short codes. A value is a code, a number or true/false, never a sentence.
export function cleanView(v) {
  if (v == null) return null;
  if (typeof v !== 'object' || Array.isArray(v)) bad('view');
  const keys = Object.keys(v);
  if (keys.length > 8) bad('view');
  const out = {};
  for (const k of keys) {
    const x = v[k];
    if (!/^[a-z][a-z0-9_]{0,15}$/.test(k)) bad('view');
    if (x === null || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))) out[k] = x;
    else if (typeof x === 'string' && /^[A-Za-z0-9 ._+-]{0,40}$/.test(x)) out[k] = x;
    else bad('view');
  }
  return keys.length ? out : null;
}

function cleanRule(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) bad('rule');
  const identity = typeof r.identity === 'string' && IDENTITY.test(r.identity) ? r.identity : bad('rule');
  const years = r.years == null ? null : [0, 3].includes(r.years) && GREEN_CARD.test(identity) ? r.years : bad('rule');
  const country = typeof r.country === 'string' && /^[A-Z]{3}$/.test(r.country) ? r.country : bad('rule');
  const sh = r.shown && typeof r.shown === 'object' ? r.shown : {};
  const shown = {
    s: SHOWN.includes(sh.s ?? '') ? sh.s ?? '' : bad('rule'),
    d: cleanText(sh.d, 40, 'rule'),
    chk: sh.chk == null || sh.chk === '' ? null : /^\d{4}-\d{2}-\d{2}$/.test(sh.chk) ? sh.chk : bad('rule'),
  };
  const cl = r.claimed && typeof r.claimed === 'object' ? r.claimed : {};
  const claimed = {
    s: cl.s == null || cl.s === '' ? null : CLAIMED.includes(cl.s) ? cl.s : bad('claimed'),
    d: cl.d == null || cl.d === '' ? null : Number.isInteger(cl.d) && cl.d >= 1 && cl.d <= 3650 ? cl.d : bad('days'),
  };
  const credit = cleanText(r.credit, 40, 'credit');
  // a name for the public thanks list: no addresses, no links (it may be shown on the page)
  if (credit != null && (/[@\n]/.test(credit) || /:\/\/|www\.|\.(com|net|org|cn|io|dev|me|xyz)\b/i.test(credit))) bad('credit');
  return { identity, years, country, shown, claimed, source: cleanUrl(r.source), credit };
}

// The whole body: returns the row to store, or throws Invalid
export function checkFeedback(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) bad('body');
  const kind = ['general', 'visa_rule'].includes(b.kind) ? b.kind : bad('kind');
  const page = PAGES.includes(b.page) ? b.page : bad('page');
  if (kind === 'visa_rule' && page !== 'visa') bad('page');
  const lang = ['en', 'zh'].includes(b.lang) ? b.lang : bad('lang');
  const ver = b.ver == null || b.ver === '' ? null : typeof b.ver === 'string' && /^[0-9a-f]{4,16}$/.test(b.ver) ? b.ver : bad('ver');
  const device = b.device == null || b.device === '' ? null : ['phone', 'tablet', 'desktop'].includes(b.device) ? b.device : bad('device');
  const message = cleanText(b.message, MAX_MESSAGE, 'message');
  const email = cleanEmail(b.email);
  const view = cleanView(b.view);
  const rule = kind === 'visa_rule' ? cleanRule(b.rule) : null;
  if (kind === 'general' && (message == null || [...message].length < 2)) bad('message');
  if (kind === 'visa_rule' && message == null && rule.claimed.s == null) bad('empty');
  return { kind, page, lang, ver, device, message, email, view, rule };
}
