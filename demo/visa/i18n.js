// Languages and strings. To add a language (Spanish, Portuguese, Vietnamese …): write lang/<code>.js, import it here, add a line to LANGS,
// and put its place names in data/raw/cldr_<code>.json (build_data.py picks them up). Every string or data line it lacks falls back to English, so it can arrive in parts.
import { CONFIG } from './passports.js?v=84079e4c';
import { ID } from './model.js?v=84079e4c';
import zh from './lang/zh.js?v=84079e4c';
import en from './lang/en.js?v=84079e4c';

// btn = what the language button says when it leads here; html = the lang attribute; match = browser languages; collate = sort order;
// title = the key of a source title written in this language; notes = the key of hand-written notes on a passport row in this language;
// own = the source tables' own notes are in this language; under = show the English place name under the local one; sep = between items of a list
export const LANGS = {
  zh: { btn: '中文', html: 'zh-Hans', match: ['zh'], collate: 'zh-Hans-u-co-pinyin', title: 'tz', notes: 'nz', under: true, sep: '、' },
  en: { btn: 'EN', html: 'en', match: ['en'], collate: 'en', title: 'te', own: true, sep: ', ' },
};
export const T = { zh, en: { ...en } };
for (const L in T) if (L !== 'en') T[L] = { ...en, ...T[L] };

// a text the data holds in several languages
export const tr = (o, L) => o == null ? '' : o[L] != null ? o[L] : o.en;

// names of the identities, built from the passport list: t.P = one passport's names, t.ids = full, t.idShort = brief, t.idTiny = a tag
for (const L in T) {
  const t = T[L]; t.P = {}; t.ids = {}; t.idShort = {}; t.idTiny = {};
  for (const p of CONFIG.passports) t.P[p.id] = { n: tr(p.name, L), a: p.adj[L] || (L === 'zh' ? '' : p.adj.en), c: tr(p.country, L) };
  for (const id in ID) { const P = t.P[ID[id].pass], d = ID[id].doc; t.ids[id] = t.idFull(P, d); t.idShort[id] = t.idBrief(P, d); t.idTiny[id] = t.idTag(P, d); }
}

// the page language on a first visit: the browser's first language, English when it is none of ours
export const guessLang = tag => { const l = (tag || 'en').toLowerCase(); return Object.keys(LANGS).find(k => LANGS[k].match.some(m => l === m || l.startsWith(m + '-'))) || 'en'; };
