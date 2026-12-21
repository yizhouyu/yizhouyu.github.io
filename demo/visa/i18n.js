// Languages and strings. To add a language (Portuguese, Vietnamese …): write lang/<code>.js, import it here, add a line to LANGS, put its place names in
// data/raw/cldr_<code>.json and the translations of the data's own sentences in build/lang/<code>.json (build_data.py picks both up). Whatever it lacks falls back to English.
import { CONFIG } from './passports.js?v=1e96d9b1';
import { ID } from './model.js?v=1e96d9b1';
import zh from './lang/zh.js?v=1e96d9b1';
import en from './lang/en.js?v=1e96d9b1';
import es from './lang/es.js?v=1e96d9b1';

// btn = what the language button says when it leads here; html = the lang attribute; match = browser languages; collate = sort order;
// title = the key of a source title written in this language; notes = the key of hand-written notes on a passport row in this language;
// own = the source tables' own notes are in this language; quiet = never show the tables' English wording, only what it means; under = show the English place
// name under the local one; sep = between items of a list; name = the language's name for itself; and = the last comma of a list in words
export const LANGS = {
  zh: { btn: '中文', name: '中文', html: 'zh-Hans', match: ['zh'], collate: 'zh-Hans-u-co-pinyin', title: 'tz', notes: 'nz', under: true, sep: '、', or: '或' },
  en: { btn: 'EN', name: 'English', html: 'en', match: ['en'], collate: 'en', title: 'te', own: true, sep: ', ' },
  es: { btn: 'ES', name: 'Español', html: 'es', match: ['es'], collate: 'es', title: 'te', notes: 'nes', quiet: true, sep: ', ', or: 'o' },
};
export const T = { zh, en: { ...en }, es };
for (const L in T) if (L !== 'en') T[L] = { ...en, ...T[L] };

// a text the data holds in several languages
export const tr = (o, L) => o == null ? '' : o[L] != null ? o[L] : o.en;
// the name of a place. Not tr(): on a place, p.es is the rule for the Spanish passport; the names in further languages are in p.nm
export const placeName = (p, L) => (p.nm && p.nm[L]) || (typeof p[L] === 'string' ? p[L] : p.en);

// names of the identities, built from the passport list: t.P = one passport's names, t.ids = full, t.idShort = brief, t.idTiny = a tag
for (const L in T) {
  const t = T[L]; t.P = {}; t.ids = {}; t.idShort = {}; t.idTiny = {};
  for (const p of CONFIG.passports) t.P[p.id] = { n: tr(p.name, L), a: p.adj[L] || (L === 'zh' ? '' : p.adj.en), c: tr(p.country, L) };
  for (const id in ID) { const P = t.P[ID[id].pass], d = ID[id].doc; t.ids[id] = t.idFull(P, d); t.idShort[id] = t.idBrief(P, d); t.idTiny[id] = t.idTag(P, d); }
}

// the page language on a first visit: the browser's first language, English when it is none of ours
// a length of stay as the data has it ("up to 90 days", "14 or 60 days", "14 days / 30 days") in the page language
export const stayText = (d, L) => {
  if (!d) return '';
  const t = T[L], or = LANGS[L].or;
  if (or) d = d.replace(/ or /g, L === 'zh' ? or : ` ${or} `);
  if (LANGS[L].quiet) d = d.replace(/(\d+) days \/ (\d+) days/, `$1 ${or} $2 days`).replace(' / ', ` ${or} `);
  return d.replace(/up to /i, t.upto).replace(/(\d+)\s*days?/gi, (m, n) => t.days(n)).replace(/(\d+)\s*months?/gi, (m, n) => t.months(n)).replace(/(\d+)\s*weeks?/gi, (m, n) => t.weeks(n)).replace(/(\d+)\s*years?/gi, (m, n) => t.years(n));
};
export const guessLang = tag => { const l = (tag || 'en').toLowerCase(); return Object.keys(LANGS).find(k => LANGS[k].match.some(m => l === m || l.startsWith(m + '-'))) || 'en'; };
