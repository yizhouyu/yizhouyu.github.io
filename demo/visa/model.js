// Which identities exist and what the entry rule is for one of them. Used by the page (app.js), by the search pages (build/pages.mjs) and by their tests.
// An identity = a passport, alone or with a US document ('vs' a US visa, 'gc' a US green card). The list comes from passports.js.
import { CONFIG } from './passports.js?v=a2e65673';
export const RANK = { home: -1, free: 0, voa: 1, eta: 2, visa: 3, no: 4 };
export const PASS = {}, ID = {}, IDS = [];
for (const p of CONFIG.passports) {
  PASS[p.id] = p; ID[p.id] = { id: p.id, pass: p.id, doc: '' }; IDS.push(p.id);
  for (const doc in p.docs) { const id = p.docs[doc]; ID[id] = { id, pass: p.id, doc, note: id + 'n', kind: id + 'k' }; IDS.push(id); }
}
export const idOf = (pass, doc) => (doc && PASS[pass].docs[doc]) || pass;
export const DOCS = pass => Object.keys(PASS[pass].docs);

// the rule for one place: y = years the green card has been held
export function st(p, id, y) {
  const I = ID[id], b = p[I.pass];
  const base = extra => Object.assign({ conf: 'wiki', base: I.pass, maybe: b.uv || '', uvBase: !!b.uv }, b, extra);
  if (!I.doc) return base();
  if (I.doc === 'gc' && p.id === 'USA') return { s: 'home', d: '', note: [], src: [], conf: 'wiki', gcHome: true, base: I.pass };
  const g = p[id];
  if (!g) return base();
  const under = !!(g.minYears && y < g.minYears);
  const gs = under ? g.under.s : g.s;
  if (g.conf === 'unsure') return base({ maybe: gs, uvBase: false, g });
  if (RANK[gs] < RANK[b.s] || (gs === b.s && g.d && !under)) return { s: gs, ek: under ? g.under.ek : g.ek, d: under ? '' : g.d, note: [], src: [], conf: g.conf, g, viaGc: true, chip: g.chip };
  return base({ g });
}
// a place whose rule for this identity depends on the years the card has been held
// an 'eta' result is an eVisa (ek = ev) or an electronic travel authorisation (ek = ea: ETA, eTA, ESTA…); the kind comes from build/eta_kinds.json
export const kindOf = s => s.s === 'eta' && (s.ek === 'ev' || s.ek === 'ea') ? s.ek : '';
// the same for an unverified claim (s.maybe = 'eta'): the kind the source's wording names, where the row has one
export const maybeKind = s => s.maybe === 'eta' && s.uvBase && (s.uek === 'ev' || s.uek === 'ea') ? s.uek : '';
export const byYears = (p, id) => !!(ID[id].doc === 'gc' && p[id] && p[id].minYears && p[id].conf !== 'unsure');

// The first view of a visitor who has not said who they are: an address that names an identity wins, then what this browser chose before, then a
// guess from the browser's languages, then the page's default. An address with any other state but no identity is an old link: there the
// identity left out has always meant the default, and so it stays (links shared before 2026-12-21 carry no id for it).
export function firstIdentity({ query, stored, languages, pageLang }) {
  const id = query.get('id'), std = { id: CONFIG.default, how: 'default' };
  if (ID[id]) return { id, how: 'address' };
  if (['id', 'y', 'cmp', 'r', 'c', 'sel'].some(k => query.has(k)) || query.get('utm_source') === 'share') return std;
  if (ID[stored]) return { id: stored, how: 'stored' };
  // the English fallback (guessAfter) is for a plain address only: any old link with a parameter in it (even just ?lang=en) keeps its old meaning; tracking tags are not state
  const plain = [...query.keys()].every(k => k.startsWith('utm_') || k === 'notrack');
  const g = guess(languages, pageLang, plain);
  return g ? { id: g, how: g === CONFIG.default ? 'default' : 'guess' } : std;
}
export function guess(languages, pageLang, after = true) { // 'en-IN' has the region -in; 'hi' is a language; 'es-mx' is a language in one country only; the first language that says something decides
  for (const l of languages || []) {
    const tag = String(l).toLowerCase().replace(/_/g, '-'), sub = tag.split('-');
    for (const p of CONFIG.passports) if (p.guess.some(g => g[0] === '-' ? sub.slice(1).includes(g.slice(1)) : g.includes('-') ? tag === g || tag.startsWith(g + '-') : sub[0] === g)) return p.start;
  }
  // nothing guessed from any language: the browser's first language alone may still say one (guessAfter: English -> the US passport; en-IN, en-CA, en-PH,
  // en-US with es-MX after it keep their own guess, and a browser that is Spanish or Chinese first keeps the page's default)
  const first = String((languages || [])[0] || '').toLowerCase().split(/[-_]/)[0];
  if (!after || (pageLang && pageLang !== first)) return null; // the page itself in another language (?lang=zh, a language picked before) keeps the default
  for (const p of CONFIG.passports) if ((p.guessAfter || []).includes(first)) return p.start;
  return null;
}
// The page language: an address that names one wins, then the one picked by hand here before; without either, a passport the visitor chose (or a link to it)
// brings its own language where it has one (Spanish for Mexico, Colombia, the Dominican Republic, Spain), else the browser's.
export const langFor = (id, browser) => PASS[ID[id].pass].lang || browser;
// what the older dataset's words mean, as one of the five categories (for the languages that do not show the English wording)
export const catOf = x => /^visa free/.test(x) ? 'free' : /arrival/.test(x) ? 'voa' : /^(e-visa|eta)/.test(x) ? 'eta' : /no admission/.test(x) ? 'no' : 'visa';
