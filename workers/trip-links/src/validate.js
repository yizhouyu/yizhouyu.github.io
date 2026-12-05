// Checking what a browser sends before anything is stored. Rule: accept only the exact shapes the map page makes,
// and store our own clean copy (re-encoded), never the text as it came in.
//
// The map itself is decoded and re-encoded with trip/mine.js: the very file the map page uses (synced from the
// scratch-map repository), so the server and the page can never disagree about what a link means.
import { decode, encode, NAME_MAX, LISTS, VERSION } from '../../../trip/mine.js';

export const VIEWS = ['world', 'us', 'cn'];
export const LANGS = ['en', 'zh'];
export const MAX_IMAGE = 450 * 1024;          // the preview PNG, at most 450 KB
export const MAX_BODY = MAX_IMAGE + 16 * 1024; // the whole upload: the PNG plus a few short text fields
const MAX_STATE = 400;                         // the longest possible map is about 160 characters plus two names

// How long each of the three packed parts of the map can be: three places per character (see trip/mine.js).
const L = LISTS[VERSION];
const PART_MAX = ['w', 'u', 'c'].map(k => Math.ceil(L[k].length / 3));
// m=1.<world>.<US>.<China>, then optional &p=1 (one person) and &a=, &b= (the names, percent-encoded)
const STATE_SHAPE = /^m=1(?:\.[A-Za-z0-9_-]*){0,3}(?:&(?:p=1|a=[^&]*|b=[^&]*))*$/;
// Characters that have no business in a name: control and invisible formatting characters (some can reverse the text around them)
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
// A name that looks like a web address is refused: the link preview shows the names, and it must not advertise anything
const URLISH = /(:\/\/|www\.|https?:|\.(com|net|org|io|dev|app|xyz|top|site|link|info|biz|ru|cn|cc|tv|ly|gg|me|co|tk)\b)/i;

// Checks a name as it came in (before cleaning); returns an error message or null
export function nameProblem(raw) {
  if (raw == null || raw === '') return null;
  if (INVISIBLE.test(raw)) return 'A name cannot contain control or invisible characters.';
  if (/[<>]/.test(raw)) return 'A name cannot contain < or >.';
  if (URLISH.test(raw)) return 'A name cannot be a web address.';
  if (Array.from(raw.trim()).length > NAME_MAX) return `A name is at most ${NAME_MAX} characters.`;
  return null;
}

// state, view, lang (strings from the form) -> { ok: true, state, view, lang, map } or { ok: false, error }
// `state` in the result is the clean, re-encoded copy; `map` is the decoded map { duo, a, b, marks }.
export function checkMap({ state, view, lang }) {
  if (typeof state !== 'string' || state.length > MAX_STATE || !STATE_SHAPE.test(state)) return { ok: false, error: 'The map is not in the expected form.' };
  const parts = state.split('&')[0].slice(2).split('.').slice(1);
  if (parts.some((p, i) => p.length > PART_MAX[i])) return { ok: false, error: 'The map is not in the expected form.' };
  let q;
  try { q = new URLSearchParams(state); } catch (e) { return { ok: false, error: 'The map is not in the expected form.' }; }
  for (const k of ['a', 'b', 'p']) if (q.getAll(k).length > 1) return { ok: false, error: 'The map is not in the expected form.' };
  for (const k of ['a', 'b']) {
    const problem = nameProblem(q.get(k));
    if (problem) return { ok: false, error: problem };
  }
  if (!VIEWS.includes(view)) return { ok: false, error: 'Unknown view.' };
  if (!LANGS.includes(lang)) return { ok: false, error: 'Unknown language.' };
  const map = decode('#' + state);
  if (!map || map.marks.size === 0) return { ok: false, error: 'The map is empty: mark at least one place.' };
  return { ok: true, state: encode(map), view, lang, map };
}

// A PNG (as bytes) -> an error message, or null when it is a complete PNG of exactly 1200 × 630.
// Only the header and the last chunk are read: no decoding, so it costs almost no CPU.
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IEND = [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
export function imageProblem(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 45) return 'The picture is missing or too small.';
  if (bytes.length > MAX_IMAGE) return 'The picture is too large.';
  if (SIGNATURE.some((b, i) => bytes[i] !== b)) return 'The picture must be a PNG.';
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ihdr = String.fromCharCode(...bytes.subarray(12, 16));
  if (ihdr !== 'IHDR' || view.getUint32(16) !== 1200 || view.getUint32(20) !== 630) return 'The picture must be 1200 × 630.';
  const tail = bytes.subarray(bytes.length - 12);
  if (IEND.some((b, i) => tail[i] !== b)) return 'The picture is incomplete.';
  return null;
}
