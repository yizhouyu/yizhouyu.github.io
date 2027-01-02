import { T, LANGS, tr, placeName, stayText, guessLang } from './i18n.js?v=371cf66d';
import { RANK, IDS, ID, PASS, DOCS, idOf, st as rule, byYears, firstIdentity, langFor, catOf, kindOf, maybeKind } from './model.js?v=371cf66d';
import { CONFIG } from './passports.js?v=371cf66d';
import { createMap, project, W as MW, H as MH } from './map.js?v=371cf66d';
import { track, visit } from './track.js?v=371cf66d';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// "Post on X" (next to the result and in every place card). Off since 2026-12-05 at the owner's request; set to true to bring it back:
// the buttons, their links and the share_x event all come with it (the sentences are in i18n.js: shareX, xOne, xCmp, xPlace).
const SHARE_X = false;
const CATS = ['free', 'voa', 'eta', 'visa', 'no'];
const REGS = ['all', 'na', 'carib', 'sa', 'eu', 'as', 'me', 'af', 'oc'];
const REGBOX = { na: [-168, 7, -52, 72], carib: [-91, 9, -58, 28], sa: [-83, -56, -33, 13], eu: [-25, 34, 45, 71], as: [60, -11, 150, 55], me: [25, 12, 63, 43], af: [-20, -36, 53, 38], oc: [110, -48, 180, 22] };
const NOFLAG = { TWN: 1 }; // follows the naming the page uses: no separate flag here
const compact = () => matchMedia('(max-width: 820px), (max-height: 520px)').matches;
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

const qs = new URLSearchParams(location.search);
const pick = (v, list, d) => list.includes(v) ? v : d;
// who the visitor is: the address, else what they chose here before, else a guess from the browser's languages, else the default (model.js)
const browserLang = guessLang(navigator.language);
const first = firstIdentity({ query: qs, stored: store.get('visa.id'), languages: navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language], pageLang: qs.get('lang') || store.get('visa.lang') || browserLang });
const S = {
  lang: pick(qs.get('lang') || store.get('visa.lang') || (/^(address|stored)$/.test(first.how) ? langFor(first.id, browserLang) : browserLang), Object.keys(LANGS), 'en'),
  langSet: !!(qs.get('lang') || store.get('visa.lang')), // the address or the visitor said which language: from then on a passport no longer changes it
  id: first.id,
  preset: first.how === 'guess' || first.how === 'default' ? first.how : '', // opened on an identity chosen for the visitor: say so until one is picked
  y: qs.get('y') === '3' || (first.how === 'stored' && store.get('visa.y') === '3') ? 3 : 0,
  cmp: pick(qs.get('cmp'), IDS, null),
  reg: pick(qs.get('r'), REGS, 'all'),
  cat: pick(qs.get('c'), CATS.concat(['loss', 'maybe', 'easy', 'walk', 'later', 'home']), null),
  sel: qs.get('sel') || null,
  q: '',
};
S.home = DOCS(ID[S.id].pass).length ? ID[S.id].pass : ''; // the passport whose documents a place card compares
if (S.cmp === S.id) S.cmp = null;
const SITE_URL = 'https://yizhouyu.dev/demo/visa/', ISSUES = 'https://github.com/yizhouyu/yizhouyu.github.io', X_HANDLE = 'yizhou_yu';
// how the visitor came in, counted once (before sync() rewrites the address): a shared link carries state, a plain one does not
visit({ lang: S.lang, entry: ['id', 'y', 'cmp', 'r', 'c', 'sel'].some(k => qs.has(k)) ? 'state' : 'plain' });
const yearsFor = id => !!id && ID[id].doc === 'gc' && (!DATA || DATA.places.some(p => byYears(p, id))); // does the time the card was held change anything for this identity?
const years = (...ids) => ids.some(yearsFor) ? (S.y >= 3 ? '3plus' : 'under3') : '';
const idKey = (id = S.id) => id + (years(id) ? '_' + years(id) : ''); // which identity, with the green-card years where they matter
const ctx = () => ({ identity: S.id, gc_years: years(S.id, S.cmp), compare: S.cmp || 'none' });
const full = id => t.ids[id] + (yearsFor(id) ? t.paren(S.y >= 3 ? t.y3 : t.y0) : '');
let t = T[S.lang], DATA = null, map = null, byId = new Map(), byFeat = new Map(), points = [], theme = {};
const touch = matchMedia('(pointer: coarse)').matches;

/* ---------- model ---------- */
const st = (p, id) => rule(p, id, S.y);
const lab = (s, short) => s.chip ? tr(s.chip, S.lang) : kindOf(s) ? (short ? t.ekS : t.ek)[kindOf(s)] : (short ? t.catShort : t.cat)[s.s]; // one place's result: an 'eta' says eVisa or ETA
function delta(p) { // from S.cmp to S.id
  const a = st(p, S.cmp), b = st(p, S.id);
  if (RANK[b.s] < RANK[a.s]) return { kind: 'gain', a, b };
  if (RANK[b.s] > RANK[a.s]) return { kind: 'loss', a, b };
  if (b.maybe && b.maybe !== a.maybe && RANK[b.maybe] < RANK[a.s]) return { kind: 'maybe', a, b };
  if (byYears(p, S.id) && S.y < p[S.id].minYears && RANK[p[S.id].s] < RANK[a.s]) return { kind: 'later', a, b };
  return { kind: 'same', a, b };
}
const NAMES = Object.keys(LANGS); // a place is found by its name in any of the page's languages
const inScope = p => (S.reg === 'all' || p.r === S.reg);
const catHit = s => !S.cat || (S.cat === 'easy' ? RANK[s.s] >= 0 && RANK[s.s] <= 2 : S.cat === 'walk' ? RANK[s.s] >= 0 && RANK[s.s] <= 1 : S.cat === 'maybe' ? !!s.maybe : s.s === S.cat);
const kindHit = d => !S.cat || (d.kind === 'gain' ? (S.cat === 'easy' ? RANK[d.b.s] <= 2 : S.cat === 'walk' ? RANK[d.b.s] <= 1 : d.b.s === S.cat) : d.kind === S.cat);
function tally() {
  const ps = DATA.places.filter(inScope);
  if (!S.cmp) {
    const n = { free: 0, voa: 0, eta: 0, visa: 0, no: 0, home: 0, maybe: 0 };
    for (const p of ps) { const s = st(p, S.id); n[s.s]++; if (s.maybe) n.maybe++; }
    n.easy = n.free + n.voa + n.eta; n.walk = n.free + n.voa;
    return n;
  }
  const g = { free: 0, voa: 0, eta: 0, visa: 0, no: 0, home: 0, total: 0 }; let loss = 0, maybe = 0, later = 0;
  for (const p of ps) { const d = delta(p); if (d.kind === 'gain') { g[d.b.s]++; g.total++; } else if (d.kind === 'loss') loss++; else if (d.kind === 'maybe') maybe++; else if (d.kind === 'later') later++; }
  return { g, loss, maybe, later };
}
const name = p => placeName(p, S.lang);
function dur(d) {
  return stayText(d, S.lang);
}

/* ---------- theme ---------- */
function readTheme() {
  const c = getComputedStyle(document.documentElement), v = n => c.getPropertyValue(n).trim();
  theme = { sea: v('--sea'), seaLine: v('--sea-line'), coast: v('--coast'), seaLabel: v('--sea-label'), border: v('--border'), ink: v('--ink'), halo: v('--halo'), labelOn: v('--label'), labelInv: v('--label-inv'),
    ghost: v('--blank'), blankLine: v('--blank-line'), nodata: v('--blank'), loss: v('--c-loss'), hatch: v('--hatch'), sel: v('--sel'), selKey: v('--sel-key'), shadow: v('--shadow'), hover: v('--hover'), press: v('--press'),
    free: v('--c-free'), voa: v('--c-voa'), eta: v('--c-eta'), visa: v('--c-visa'), no: v('--c-no'), home: v('--c-home') };
}
function styleFor(p) {
  if (!p) return { fill: theme.nodata, skip: true };
  const picked = p.id === S.sel;
  if (S.cmp) {
    const d = delta(p);
    if (d.kind === 'same' || (!kindHit(d) && !picked)) return picked ? { fill: theme[d.b.s] } : { fill: theme.ghost, skip: true };
    if (d.kind === 'gain') return { fill: theme[d.b.s] };
    if (d.kind === 'loss') return { fill: theme.loss };
    if (d.kind === 'later') return { fill: theme.ghost, hatch: theme[p[S.id].s] };
    return { fill: theme.ghost, hatch: theme.loss };
  }
  const s = st(p, S.id);
  if (s.s === 'home') return { fill: theme.home };
  if (!catHit(s) && !picked) return { fill: theme.ghost, skip: true };
  return { fill: theme[s.s], hatch: s.maybe ? theme.hatch : null, soft: true };
}
function restyle() {
  readTheme();
  map.setStyle({
    theme, touch, points, font: getComputedStyle(document.body).fontFamily, lang: S.lang,
    known: f => byFeat.has(f), of: f => styleFor(byFeat.get(f)), ofPoint: pt => styleFor(byId.get(pt.id)), label: pt => name(byId.get(pt.id)),
  });
}
function selObj() {
  const p = byId.get(S.sel); if (!p) return null;
  const pt = points.find(q => q.id === p.id);
  // the capital(s): a star each, named after the place name; a city-state has none (its own dot is the capital); Hong Kong, Macao, Taiwan have no entry
  const cap = p.cap && p.cap.k !== 'self' ? p.cap.c.map(c => ({ at: project(c.ll[0], c.ll[1]), label: tr(c, S.lang) + (c.r ? t.paren(tr(c.r, S.lang)) : '') })) : [];
  return { pid: p.id, path: pt.f ? pt.f.path : null, label: name(p), lx: pt.x, ly: pt.y, cap };
}

/* ---------- UI ---------- */
function setText() {
  document.documentElement.lang = LANGS[S.lang].html;
  document.title = t.pageTitle; const desc = t.pageDesc(CONFIG.passports.map(p => t.P[p.id]));
  for (const [sel, val] of [['meta[name="description"]', desc], ['meta[property="og:title"]', t.pageTitle], ['meta[property="og:description"]', desc]]) { const m = document.querySelector(sel); if (m) m.setAttribute('content', val); }
  $('#home').textContent = t.home; $('#aboutb').textContent = t.about; $('#fbb').textContent = t.feedback; langButton();
  $('#theme').title = t.theme; $('#theme').setAttribute('aria-label', t.theme);
  $('#h').textContent = t.h; $('#warnt').textContent = narrow820() ? t.warnShort : t.warnTop; $('#warnmore').textContent = t.warnMore; $('#map').setAttribute('aria-label', t.mapLabel);
  $('#zi').title = t.zoomIn; $('#zo').title = t.zoomOut; $('#zh').title = t.zoomHome;
  $('#zi').setAttribute('aria-label', t.zoomIn); $('#zo').setAttribute('aria-label', t.zoomOut); $('#zh').setAttribute('aria-label', t.zoomHome);
  $('#q').placeholder = t.search; $('#q').setAttribute('aria-label', t.search);
  const sx = $('#sharex'); if (sx) sx.textContent = t.shareX; $('#lgt').textContent = $('#stage').classList.contains('lgopen') ? t.lgClose : t.lgOpen; $('#credit').replaceChildren(...credit().childNodes);
  for (const b of document.querySelectorAll('.act-share')) b.textContent = t.share; for (const b of document.querySelectorAll('.act-save')) b.textContent = t.save;
  $('#yl').textContent = narrow820() && t.yrsS ? t.yrsS : t.yrs; $('#y0').textContent = t.y0S || t.y0; $('#y3').textContent = t.y3S || t.y3;
  $('#yinfo').title = t.yInfo; $('#yinfo').setAttribute('aria-label', t.yInfo);
  $('#passl').textContent = t.passL; $('#docl').textContent = t.docL; $('#cmpl').textContent = t.cmpL; $('#regl').textContent = t.regL;
  const mp = $('#maps'); mp.textContent = t.mapsLead; for (const [i, [h, l]] of [['/trip/', t.mapTrip], ['/vlogs/', t.mapVlogs]].entries()) { if (i) mp.append(' · '); const a = el('a', '', l); a.href = h; mp.append(a); }
  { mp.append(' · '); const a = el('a', '', t.byPlace); const h = hubFor(ID[S.id].pass); a.href = h.url; if (h.other) a.append(t.inEnglish); mp.append(a); } // the static page per destination (crawlable)
}
// the search pages of a passport (one per destination) in the page language where they exist, else the English ones, else those of the default passport
function hubFor(pass) {
  const p = PASS[pass].pages ? PASS[pass] : PASS[ID[CONFIG.default].pass], L = p.pages.langs.includes(S.lang) ? S.lang : 'en';
  return { url: '/demo/visa/' + (L === 'en' ? '' : L + '/') + ((p.pages.dirs || {})[L] || p.pages.dir) + '/', other: L !== S.lang, name: t.P[p.id].n };
}
// two languages: one button that says the other; more: the button steps to a list
const nextLang = () => { const k = Object.keys(LANGS); return k[(k.indexOf(S.lang) + 1) % k.length]; };
function langButton() {
  const b = $('#lang'), k = Object.keys(LANGS);
  if (k.length === 2) { b.textContent = LANGS[nextLang()].btn; return; }
  let s = $('#langsel');
  if (!s) { b.hidden = true; s = el('select'); s.id = 'langsel'; for (const x of k) s.append(Object.assign(el('option', '', LANGS[x].btn), { value: x, lang: LANGS[x].html })); s.onchange = () => setLang(s.value); b.after(s); }
  s.value = S.lang; s.setAttribute('aria-label', 'Language');
}
function setLang(L) { S.lang = L; S.langSet = true; store.set('visa.lang', L); track('switch_lang', { to: L }, [L]); update(); if ($('#about').open) fillAbout(); }
function remember() { store.set('visa.id', S.id); store.set('visa.y', S.y >= 3 ? '3' : '0'); } // only in this browser; never sent
function chooseId(id) { // a new identity (or the compared one becoming the main one): count it, and the pair when comparing
  const changed = id !== S.id || S.cmp === id;
  if (S.cmp === id) S.cmp = null;
  if (!S.langSet && ID[id].pass !== ID[S.id].pass) S.lang = langFor(id, browserLang);
  S.id = id; S.cat = null; S.preset = ''; if (DOCS(ID[id].pass).length) S.home = ID[id].pass; remember();
  if (!changed) return;
  track('pick_identity', { identity: id, passport: ID[id].pass, document: ID[id].doc || 'none', gc_years: years(id) }, [idKey(id)]);
  if (S.cmp) noteCompare();
}
// another passport: keep what the visitor said about US papers where the new one has the same choice (once they said it), else its own start
function choosePass(pass) { const said = !S.preset && ID[S.id].doc; chooseId(said && PASS[pass].docs[said] ? idOf(pass, said) : pass); }
function noteCompare() { track('compare', { from: S.cmp, to: S.id, gc_years: years(S.id, S.cmp) }, [S.cmp, idKey(S.id)]); }
function renderControls() {
  // step 1: the passport (a list, so another one costs no room); step 2: what the holder has from the US, for the passports where that was looked into
  const me = ID[S.id], ps = $('#passsel'), ds = $('#docs'); ps.textContent = '';
  for (const p of CONFIG.passports) ps.append(Object.assign(el('option', '', t.P[p.id].c), { value: p.id }));
  ps.value = me.pass;
  const fl = $('#passflag'), src = 'flags/' + byId.get(PASS[me.pass].iso).a2 + '.svg'; if (fl.getAttribute('src') !== src) fl.src = src;
  // a passport without that choice says why, in its place (Spain, Singapore, Canada, France: visa-free almost everywhere; the US: its citizens need neither)
  const nd = !DOCS(me.pass).length && PASS[me.pass].nodocs; $('#docrow').hidden = !DOCS(me.pass).length && !nd; ds.textContent = '';
  ds.hidden = !!nd; $('#nodocs').hidden = !nd; $('#nodocs').textContent = nd ? t.noDocs[nd] : '';
  if (!nd && !$('#docrow').hidden) for (const doc of [''].concat(DOCS(me.pass))) {
    const id = idOf(me.pass, doc), b = el('button', S.id === id ? 'on' : '', t.docPick[doc]);
    b.type = 'button'; b.dataset.id = id; b.title = t.ids[id]; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', S.id === id);
    b.onclick = () => { clearSearch(true); chooseId(id); update(); };
    ds.append(b);
  }
  // the language came with the passport: say so, with one click back to the browser's own
  const al = $('#autolang'); al.hidden = S.langSet || S.lang === browserLang; al.textContent = '';
  if (!al.hidden) { const b = el('button', '', LANGS[browserLang].name); b.type = 'button'; b.lang = LANGS[browserLang].html; b.onclick = () => setLang(browserLang); al.append(t.autoLang + ' ', b); }
  $('#prenote').hidden = !S.preset; $('#prenote').textContent = S.preset ? t.preNote(t.ids[S.id], S.preset === 'guess') : '';
  $('#yrs').hidden = !years(S.id, S.cmp);
  $('#y0').classList.toggle('on', S.y < 3); $('#y3').classList.toggle('on', S.y >= 3);
  $('#y0').setAttribute('aria-pressed', S.y < 3); $('#y3').setAttribute('aria-pressed', S.y >= 3);
  const yid = [S.id, S.cmp].find(yearsFor), yn = yid ? DATA.places.filter(p => byYears(p, yid)).map(p => ({ name: name(p), years: p[yid].minYears, cat: t.catShort[p[yid].s] })) : []; // the places that depend on the years held, from the data
  $('#yinfo').hidden = !yn.length; $('#ynote').textContent = yn.length ? t.yNote(yn) : ''; // the sentence opens from the (i) next to the switch, over the panel
  if ($('#yrs').hidden || !yn.length) yInfo(false);
  $('#vsnote').hidden = ![S.id, S.cmp].some(id => id && ID[id].doc === 'vs'); $('#vsnote').textContent = t.vsNote;
  const cs = $('#cmpsel'); cs.textContent = '';
  cs.append(Object.assign(el('option', '', t.cmpNone), { value: 'none' }));
  // the same passport with another document first, then the other passports, one group each
  for (const p of [PASS[me.pass]].concat(CONFIG.passports.filter(p => p.id !== me.pass))) {
    const ids = IDS.filter(id => ID[id].pass === p.id && id !== S.id); if (!ids.length) continue;
    const g = ids.length > 1 ? el('optgroup') : cs; if (g !== cs) { g.label = t.P[p.id].n; cs.append(g); }
    for (const id of ids) g.append(Object.assign(el('option', '', t.idShort[id]), { value: id }));
  }
  cs.value = S.cmp || 'none';
  cs.classList.toggle('set', !!S.cmp);
}
function yInfo(open) { const n = $('#ynote'); n.hidden = !open; $('#yinfo').setAttribute('aria-expanded', open); $('#yinfo').classList.toggle('on', open); }
function setCompare(id) { // from the 'compare with' list
  const v = id === 'none' ? null : id; if (v === S.cmp) return;
  clearSearch(true); S.cmp = v; S.cat = null; if (S.cmp) noteCompare(); update();
}
// one plain sentence for "visa on arrival", "eVisa" and "e-authorisation" (t.gloss) where the word first appears; shown = the ones this panel already explained.
// terms(s) = the words one result uses: an 'eta' result of known kind needs only its own (ev or ea), the category needs both
const terms = s => s.chip ? [] : s.s === 'voa' ? ['voa'] : s.s === 'eta' ? (kindOf(s) ? [kindOf(s)] : ['ev', 'ea']) : [];
let oldCss = false; // a page cached from before the bar held the sentences: they go under the summary
const glossInBar = () => !oldCss && !narrow820() && !matchMedia('(max-height: 520px)').matches;
function gloss(keys, shown, inline) { // inline: spans, for the bar under the map (a <p>)
  const G = t.gloss(), box = el(inline ? 'span' : 'div', 'gloss');
  for (const c of ['voa', 'ev', 'ea']) if (keys.includes(c) && !(shown && shown.has(c))) {
    if (shown) shown.add(c);
    const p = el(inline ? 'span' : 'p', inline ? 'gp' : ''); p.dataset.k = c; p.append(el('b', '', G[c][0]), t.sp + G[c][1]); box.append(p);
  }
  return box.children.length ? box : null;
}
// with a US visa: where the green card would do better or worse than the visa (the map turns some places beige and gives no reason otherwise)
function docDiff() {
  const I = ID[S.id], gc = I.doc === 'vs' && PASS[I.pass].docs.gc, box = $('#docdiff'); if (!gc) return;
  const up = [], down = [];
  for (const p of DATA.places) {
    const a = st(p, gc), b = st(p, S.id); if (a.s === 'home' || b.s === 'home') continue;
    if (RANK[b.s] < RANK[a.s]) up.push(p); else if (RANK[b.s] > RANK[a.s]) down.push(p);
  }
  if (!up.length && !down.length) return;
  const big = ps => ps.sort((x, y) => ((y._f && y._f.area) || 0) - ((x._f && x._f.area) || 0) || name(x).localeCompare(name(y), LANGS[S.lang].collate)).map(name); // the big ones first: those are what the map shows
  box.textContent = t.docDiff(t.idShort[gc], big(up), big(down)); box.hidden = false;
}
function renderLegend() {
  $('#docdiff').hidden = true; $('#qwho').textContent = '';
  const n = tally(), sum = $('#sum'), lg = $('#legend'), qk = $('#quick'); lg.textContent = ''; qk.textContent = ''; $('#glossp').textContent = ''; $('#warng').textContent = '';
  // what each colour means is a line in the key itself (t.catDo), not sentences far below it; #warng and #glossp stay empty (kept for pages cached before)
  const toggle = key => () => { clearSearch(); S.cat = S.cat === key ? null : key; if (S.cat) track('use_filter', { filter: S.cat, compare: S.cmp ? 'yes' : 'no' }, [S.cat]); update(); };
  const row = (key, color, label, count, hatch) => {
    const b = el('button', 'lg' + (S.cat === key ? ' on' : ''));
    const sw = el('i', 'sw' + (hatch ? ' hatch' + (S.cmp ? ' cmp' : '') : '')); sw.style.setProperty('--c', color);
    b.append(sw, el('span', 'lgt', key === 'eta' ? label.replace('/', '/\u200b') : label), el('b', '', String(count))); // "电子签/电子许可" breaks after the slash only
    const todo = (narrow ? t.catDoS : t.catDo)?.[key]; // what you do for it, always shown (no hover): the words alone did not explain themselves
    if (todo && CATS.includes(key) && (!S.cmp || key !== 'visa')) { b.append(el('span', 'lgd', todo)); b.classList.add('cat4'); }
    b.dataset.k = key; b.setAttribute('aria-pressed', S.cat === key);
    b.onclick = toggle(key);
    lg.append(b);
  };
  const info = (color, label, cls = '') => { const r = el('div', 'lg note' + cls); const sw = el('i', 'sw'); sw.style.setProperty('--c', color); r.append(sw, el('span', 'lgt', label)); lg.append(r); };
  const quick = (key, label, count, sub) => {
    const b = el('button', 'chip qk' + (S.cat === key ? ' on' : '')); // a tick box in front: readers took the plain boxes for captions
    b.append(el('i', 'qbox'), el('span', 'qt', label + ' ' + count), el('small', '', sub)); b.title = sub;
    b.dataset.k = key; b.setAttribute('aria-pressed', S.cat === key); b.onclick = toggle(key); qk.append(b);
  };
  const head = label => lg.append(el('div', 'lg head', label));
  const narrow = narrow820(); lg.classList.toggle('cmp', !!S.cmp);
  const dotRow = () => { const r = el('div', 'lg note pair'); r.append(el('i', 'dotico'), el('span', 'lgt', narrow ? t.legendDotS : t.legendDot)); lg.append(r); };
  if (!S.cmp) {
    const I = ID[S.id]; // who: the passport and the US document are named here, since on a phone the pickers are below the first screen
    sum.innerHTML = t.sumOne(n, t.P[I.pass], I.doc ? t.docName[I.doc] : '', years(S.id) ? t.heldY(S.y) : '');
    docDiff();
    $('#qwho').textContent = t.ids[S.id] + (yearsFor(S.id) ? t.paren(t.heldY(S.y)) : '') + (S.lang === 'zh' ? '：' : ':'); // phones: the count sentence is below the steps, so the buttons say whose numbers they are
    quick('easy', t.qEasy, n.easy, t.qEasySub); quick('walk', t.qWalk, n.walk, t.qWalkSub);
    for (const c of CATS) row(c, `var(--${c})`, narrow ? t.catShort[c] : t.cat[c], n[c]);
    if (n.maybe) row('maybe', 'var(--visa)', narrow ? t.legendUnsureS : t.legendHatch, n.maybe, true);
    info('var(--home)', t.legendHome, ' pair'); // home and the dot share one line on a wide screen: the key stays low on the map
    dotRow();
    if (S.cat) { const r = el('div', 'lg note blank'); const sw = el('i', 'sw'); sw.style.setProperty('--c', 'var(--blank)'); r.append(sw, el('span', 'lgt', narrow ? t.legendOutS : t.legendOut)); lg.append(r); }
    const hit = c => !S.cat || S.cat === c || (S.cat === 'easy' && ['free', 'voa', 'eta'].includes(c)) || (S.cat === 'walk' && ['free', 'voa'].includes(c));
    for (const b of lg.querySelectorAll('.lg[data-k]')) b.classList.toggle('dim', !hit(b.dataset.k));
  } else {
    // two plain groups: where B is easier (by what you get), where A is easier (one colour)
    const A = t.idShort[S.cmp], B = t.idShort[S.id];
    sum.innerHTML = t.sumCmp(esc(A), esc(B), n.g, n.loss, n.maybe, n.later);
    head(t.better(B));
    for (const c of CATS.concat(['home'])) if (n.g[c]) row(c, `var(--${c})`, c === 'visa' ? (narrow ? t.gainVisaS : t.gainVisa) : c === 'home' ? (ID[S.id].doc === 'vs' ? t.inHand : t.catShort.home) : t.catShort[c], n.g[c]);
    if (n.later) row('later', 'var(--free)', narrow ? t.laterS : t.later, n.later, true);
    if (n.maybe) row('maybe', 'var(--loss)', narrow ? t.legendUnsureS : t.maybe, n.maybe, true);
    head(t.better(A) + (n.loss ? '' : t.zero));
    if (n.loss) row('loss', 'var(--loss)', t.lossAll, n.loss);
    const r = el('div', 'lg note blank'); const sw = el('i', 'sw'); sw.style.setProperty('--c', 'var(--blank)'); r.append(sw, el('span', 'lgt', t.same)); lg.append(r);
  }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderRegions() {
  const r = $('#regsel'); r.textContent = '';
  for (const k of REGS) r.append(Object.assign(el('option', '', t.regions[k]), { value: k }));
  r.value = S.reg;
  r.classList.toggle('set', S.reg !== 'all');
}
function setRegion(k) { clearSearch(); if (S.reg !== k) track('pick_region', { region: k }, [k]); S.reg = k; update(); flyRegion(); }
function place() {
  const lg = $('#legend'), w = $('#warn'), phone = narrow820();
  // phones: the two buttons and the key (each colour with what you do) come first, then the notice and the two steps, all on the first screen;
  // the count sentence and the comparison line follow the steps
  const qk = $('#quick'), qw = $('#qwho');
  if (phone && lg.parentNode.id !== 'browse') { $('#h').after(qw, qk, lg, w); }
  if (!phone && lg.parentNode.id !== 'stage') { $('#zoom').before(lg); $('#stage').append(w); $('#glossp').after(qw, qk); }
}
let searching = false, missed = false, missTimer = 0; // one search = from the first letter until a result is opened or the box is emptied
function clearSearch(goHome) { // a leftover search term makes the next click look broken
  searching = missed = false;
  if (!S.q) return;
  S.q = ''; $('#q').value = ''; S.fromSearch = false; document.documentElement.classList.remove('searching');
  if (goHome) { if (S.reg === 'all') map.home(); else flyRegion(); }
}
function flyRegion() {
  if (S.reg === 'all') { map.home(); return; }
  const b = REGBOX[S.reg], xs = [], ys = [];
  for (const lon of [b[0], (b[0] + b[2]) / 2, b[2]]) for (const lat of [b[1], (b[1] + b[3]) / 2, b[3]]) { const p = project(lon, lat); xs.push(p[0]); ys.push(p[1]); }
  map.flyTo([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 16);
}
const isSchengen = q => /申根|schengen/i.test(q);
const fold = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // "mexico" finds México, "panama" Panamá
function searchHits(q) { // every place whose name, code or alias matches; best match first
  q = fold(q);
  if (isSchengen(q)) return DATA.meta.schengen.map(id => ({ p: byId.get(id), score: 0, via: '', group: 'schengen' }));
  const out = [];
  for (const p of DATA.places) {
    let best = 9, via = '';
    const test = (str, isAlias) => {
      const v = fold(str); let sc = 9;
      // Latin text matches at the start of a word only ("uk" must not find Phuket); Chinese matches anywhere
      if (v === q) sc = 0; else if (v.startsWith(q)) sc = 1;
      else if (q.length > 1 && (/[^\x00-\x7f]/.test(q) ? v.includes(q) : new RegExp('(^|[\\s\\-(,.\'’])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(v))) sc = 2;
      if (sc < best) { best = sc; via = isAlias && !NAMES.some(L => fold(placeName(p, L)).includes(v)) ? str : ''; }
    };
    for (const L of NAMES) test(placeName(p, L)); if (p.id.toLowerCase() === q) best = Math.min(best, 0);
    for (const al of p.al || []) test(al, true);
    if (best < 9) out.push({ p, score: best, via });
  }
  return out.sort((x, y) => x.score - y.score || name(x.p).length - name(y.p).length);
}
function listRows() {
  const q = S.q.trim().toLowerCase();
  const cmpName = (a, b) => name(a).localeCompare(name(b), LANGS[S.lang].collate);
  if (q) return searchHits(q).map(h => Object.assign({ p: h.p, via: h.via, found: true }, S.cmp ? { d: delta(h.p) } : { s: st(h.p, S.id) }));
  const ps = DATA.places.filter(inScope);
  if (S.cmp) {
    const order = { gain: 0, later: 1, maybe: 2, loss: 3 };
    return ps.map(p => ({ p, d: delta(p) })).filter(r => r.d.kind !== 'same' && kindHit(r.d))
      .sort((x, y) => order[x.d.kind] - order[y.d.kind] || (x.d.kind === 'gain' ? (RANK[x.d.b.s] + 6) % 6 - (RANK[y.d.b.s] + 6) % 6 : 0) || cmpName(x.p, y.p));
  }
  return ps.map(p => ({ p, s: st(p, S.id) })).filter(r => r.s.s !== 'home' && catHit(r.s))
    .sort((x, y) => RANK[x.s.s] - RANK[y.s.s] || cmpName(x.p, y.p));
}
function tags(p, s) { // at most one marker per row: unverified > conditions > end date
  const D = ID[S.id].doc ? ID[S.id] : null;
  if (s.maybe) return [['unsure', t.tagUnsure]];
  if (s.viaGc && s.conf === 'secondary') return [['sec', t.tagSecondary(t.docShort[D.doc])]];
  if (s.viaGc && !s.chip) return [['cond', t.tagCond]];
  if (!s.viaGc && s.g) return [['cond', s.g.minYears && S.y < s.g.minYears ? t.tagLater : t.tagCond]];
  if (D && !s.g && p[D.note] && p[D.note].k === 'info') return [['cond', t.tagCond]];
  if (s.inh || s.via || s.cc) return [['cond', t.tagCond]];
  if (s.lim && s.lim.until) return [['lim', t.tagUntil(s.lim.until)]];
  return [];
}
function renderList() {
  const rows = listRows(), ol = $('#list'); ol.textContent = '';
  const q = S.q.trim();
  $('#cnt').textContent = q ? t.countFound(rows.length) : S.cmp || S.cat ? t.countFound(rows.length) : t.count(rows.length);
  if (!rows.length) { ol.append(el('li', 'none', q ? t.noneQ(q) : t.none)); return; }
  let group = null;
  const frag = document.createDocumentFragment();
  const A = S.cmp && t.idShort[S.cmp], B = t.idShort[S.id];
  if (S.cmp) frag.append(el('li', 'cmphead', t.cmpHead(A, B)));
  if (q) { if (isSchengen(q)) frag.append(el('li', 'gnote', (st(byId.get('FRA'), S.id).s === 'visa' ? t.schengenLine : t.schengenFree)(t.P[ID[S.id].pass]))); frag.append(el('li', 'grp', t.found)); }
  for (const r of rows) {
    const s = S.cmp ? r.d.b : r.s, kind = S.cmp ? r.d.kind : '';
    if (!q) {
      const key = S.cmp ? kind + (kind === 'gain' ? s.s : '') : s.s;
      if (key !== group) {
        group = key;
        frag.append(el('li', 'grp', S.cmp ? (kind === 'gain' ? t.better(B) + ' · ' + (s.s === 'visa' ? t.gainVisa : s.chip ? lab(s) : s.s === 'home' ? t.catShort.home : t.cat[s.s]) : kind === 'loss' ? t.better(A) : kind === 'later' ? t.later : t.maybe) : t.cat[s.s]));
      }
    }
    const li = el('li'), b = el('button', 'row' + (S.sel === r.p.id ? ' on' : ''));
    b.dataset.id = r.p.id;
    const hatch = s.maybe || kind === 'later';
    const sw = el('i', 'sw' + (hatch ? ' hatch' + (kind ? ' cmp' : '') : ''));
    sw.style.setProperty('--c', kind === 'loss' || kind === 'maybe' ? 'var(--loss)' : `var(--${kind === 'later' ? r.p[S.id].s : s.s})`);
    const nm = el('span', 'nm', name(r.p));
    for (const [cls, txt] of tags(r.p, s)) nm.append(el('em', 'tag t-' + cls, txt));
    if (r.found) {
      const notes = [];
      if (r.via) notes.push(t.partOf(r.via, name(r.p)));
      if (S.reg !== 'all' && r.p.r !== S.reg) notes.push(t.outside(t.regions[r.p.r]));
      if (notes.length) nm.append(el('span', 'sub', notes.join(' · ')));
    }
    b.append(sw, nm);
    const meta = s.s === 'home' && !S.cmp ? lab(s)
      : S.cmp ? (kind === 'same' ? (lab(r.d.a, true) === lab(s, true) ? t.sameAs(lab(s, true) + (s.d ? ' ' + dur(s.d) : '')) : t.same + ' · ' + lab(r.d.a, true) + ' → ' + lab(s, true)) : `${lab(r.d.a, true)} → ${kind === 'maybe' ? t.catShort[s.maybe] + '?' : kind === 'later' ? lab({ s: r.p[S.id].s, ek: r.p[S.id].ek }, true) : lab(s, true)}${kind === 'gain' && s.d ? ' · ' + dur(s.d) : ''}`)
      : (q || s.chip || kindOf(s) ? lab(s, true) + (s.d ? ' · ' : '') : '') + dur(s.d); // in the eVisa-or-ETA group each row says which
    b.append(el('span', 'mt', meta));
    b.onclick = () => select(r.p.id, true);
    li.append(b); frag.append(li);
  }
  ol.append(frag);
}
function coverage(id) { // per-region table for the About layer, counted from the data itself
  const cols = ['official', 'secondary', 'unsure', 'none', 'free', 'unchecked'], wrap = el('div', 'covwrap'), tb = el('table', 'cov');
  const head = el('tr'); head.append(el('th', '', t.cov.region), el('th', '', t.cov.n)); for (const c of cols) head.append(el('th', '', t.cov[c])); head.append(el('th', '', t.cov.diff)); tb.append(head);
  const tot = { n: 0, diff: 0 }; for (const c of cols) tot[c] = 0;
  for (const r of REGS.slice(1).concat(['*'])) {
    const row = { n: 0, diff: 0 }; for (const c of cols) row[c] = 0;
    if (r !== '*') for (const p of DATA.places) if (p.r === r) {
      row.n++; if (p[ID[id].pass].x) row.diff++;
      const kk = p[ID[id].kind], k = kk === 'rule' ? (p[id].conf === 'firsthand' ? 'official' : p[id].conf) : kk;
      if (k in row) row[k]++;
    }
    const src = r === '*' ? tot : row, tr = el('tr');
    tr.append(el('td', '', r === '*' ? t.cov.total : t.regions[r]), el('td', '', String(src.n))); for (const c of cols) tr.append(el('td', '', String(src[c] || '·'))); tr.append(el('td', '', String(src.diff || '·')));
    tb.append(tr);
    if (r !== '*') { tot.n += row.n; tot.diff += row.diff; for (const c of cols) tot[c] += row[c]; }
  }
  wrap.append(tb); return wrap;
}
async function copyLink(btn, label, scope) {
  track('copy_link', Object.assign({ scope }, ctx()), [scope]);
  const href = shareUrl(scope === 'place' ? 'place_link' : 'link');
  try { await navigator.clipboard.writeText(href); } catch (e) { const i = el('input'); i.value = href; document.body.append(i); i.select(); try { document.execCommand('copy'); } catch (x) { } i.remove(); }
  btn.textContent = t.copied; setTimeout(() => { btn.textContent = label; }, 1400);
}
function saveImage() { // the map with a title, who it is for, the legend with numbers, and the address
  track('save_image', ctx());
  map.redraw();
  const src = $('#map'), W = 1600, pad = 56, cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
  // crop to the map itself: the stage is taller than the world and its bottom is covered by the notice
  const stt = map.state(), sc = src.width / stt.cw, x0 = Math.max(0, stt.tx - 14), y0 = Math.max(0, stt.ty - 14);
  const x1 = Math.min(stt.cw, stt.tx + MW * stt.k + 14), y1 = Math.min(stt.ch - $('#warn').offsetHeight, stt.ty + MH * stt.k + 14);
  const mh = Math.round((W - 2 * pad) * (y1 - y0) / (x1 - x0)), rows = [...document.querySelectorAll('#legend .lg')];
  const font = getComputedStyle(document.body).fontFamily, lh = 42, meas = el('canvas').getContext('2d');
  // legend flows left to right; a group heading starts a new line
  const items = []; let cx = pad, line = 0;
  for (const r of rows) {
    const sw = r.querySelector('.sw'), b = r.querySelector('b'), lt = r.querySelector('.lgt');
    const isHead = r.classList.contains('head'), dot = r.querySelector('.dotico');
    const text = isHead ? r.textContent + ':' : (lt ? lt.textContent : r.textContent) + (b ? '  ' + b.textContent : '');
    meas.font = (isHead ? '600' : '400') + ' 26px ' + font;
    const w = meas.measureText(text).width + (isHead ? 0 : 38) + 34;
    if ((isHead && cx > pad) || cx + w > W - pad) { line++; cx = pad; }
    items.push({ x: cx, line, text, sw, isHead, dot: !!dot, hatch: sw && sw.classList.contains('hatch'), col: sw ? getComputedStyle(sw).getPropertyValue('--c').trim().replace(/var\((--[a-z]+)\)/, (m, n) => v(n)) : '' });
    cx += w;
  }
  const legH = (line + 1) * lh, H = pad + 180 + mh + 30 + legH + 86;
  const c = el('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = v('--bg'); g.fillRect(0, 0, W, H);
  g.fillStyle = v('--ink'); g.textBaseline = 'alphabetic'; g.font = '600 52px ' + font; g.fillText(t.saveTitle, pad, pad + 52);
  g.fillStyle = v('--ink2'); g.font = '400 30px ' + font;
  g.fillText(S.cmp ? t.saveVs(t.ids[S.cmp], t.ids[S.id]) : t.ids[S.id] + (years(S.id) ? ' · ' + (S.y >= 3 ? t.y3 : t.y0) : ''), pad, pad + 104);
  g.font = '400 26px ' + font; g.fillStyle = v('--ink'); g.fillText($('#sum').textContent, pad, pad + 146, W - 2 * pad);
  g.drawImage(src, x0 * sc, y0 * sc, (x1 - x0) * sc, (y1 - y0) * sc, pad, pad + 170, W - 2 * pad, mh);
  g.strokeStyle = v('--line'); g.lineWidth = 2; g.strokeRect(pad, pad + 170, W - 2 * pad, mh);
  const ly0 = pad + 180 + mh + 30;
  for (const it of items) {
    const x = it.x, y = ly0 + it.line * lh;
    g.textAlign = 'left';
    if (it.isHead) { g.fillStyle = v('--ink'); g.font = '600 26px ' + font; g.fillText(it.text, x, y + 21); continue; }
    if (it.dot) { g.beginPath(); g.arc(x + 12, y + 12, 8, 0, 6.2832); g.strokeStyle = v('--muted'); g.lineWidth = 2.5; g.stroke(); g.fillStyle = v('--ink'); g.font = '400 26px ' + font; g.fillText(it.text, x + 38, y + 21); continue; }
    g.fillStyle = it.col; g.fillRect(x, y, 24, 24); g.strokeStyle = v('--line'); g.lineWidth = 2; g.strokeRect(x, y, 24, 24);
    if (it.hatch) { g.strokeStyle = v('--bg'); g.lineWidth = 3; for (let k = -24; k < 24; k += 9) { g.beginPath(); g.moveTo(x + Math.max(0, k), y + Math.max(0, -k)); g.lineTo(x + Math.min(24, k + 24), y + Math.min(24, 24 - k)); g.stroke(); } }
    g.fillStyle = v('--ink'); g.font = '400 26px ' + font; g.fillText(it.text, x + 38, y + 21);
  }
  g.fillStyle = v('--ink2'); g.font = '400 24px ' + font; g.fillText(t.warnTop, pad, H - 62, W - 2 * pad - 590);
  g.textAlign = 'right'; g.fillStyle = v('--ink'); g.font = '600 26px ' + font; g.fillText('yizhouyu.dev/demo/visa  ·  @' + X_HANDLE, W - pad, H - 62);
  c.toBlob(async b => {
    if (!b) return;
    const fname = 'visa-map-' + S.id + (S.cmp ? '-vs-' + S.cmp : '') + '.png';
    window.__lastSave = { w: W, h: H, bytes: b.size, legend: items.map(i => i.text) };
    const say = (txt, ms) => { for (const btn of document.querySelectorAll('.act-save')) { btn.textContent = txt; clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = t.save; }, ms); } };
    try { // in-app browsers often ignore a download link: hand the picture to the system share sheet when it takes files
      const file = new File([b], fname, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        say(t.sharing, 60000); // the sheet is the system's; the button says what happened instead of looking dead
        await navigator.share({ files: [file] }); say(t.shared, 1600); return;
      }
    } catch (e) { if (e && e.name === 'AbortError') { say(t.save, 0); return; } }
    say(t.saved, 1600);
    const a = el('a'); a.href = URL.createObjectURL(b); a.download = fname; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}
function badge(conf) { return el('span', 'badge b-' + conf, t.conf[conf]); }
function linkList(srcs) {
  const ul = el('ul', 'srcl');
  for (const s of srcs) {
    const li = el('li');
    const title = s[LANGS[S.lang].title] || s.t; // source titles follow the page language where a version exists
    if (s.u) { const a = el('a', '', title); a.href = s.u; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); } else li.textContent = title;
    ul.append(li);
  }
  return ul;
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
// "★ Capital · Warsaw". Several capitals say what each does; a city-state says that it is one; a territory says "首府".
function capLine(p) {
  const k = p.cap, L = S.lang;
  return '★ ' + t.capital(k.k, k.c.length) + ' · ' + k.c.map(c => tr(c, L) + (c.r ? t.paren(tr(c.r, L)) : '')).join(' · ') + (k.k === 'self' ? t.paren(t.cityState) : '');
}
function renderDetail() {
  const d = $('#detail'), p = byId.get(S.sel);
  d.hidden = !p; $('#browse').inert = !!p; $('#browse').setAttribute('aria-hidden', p ? 'true' : 'false');
  if (!p) { d.textContent = ''; return; }
  d.textContent = '';
  const s = st(p, S.id);
  const back = el('button', 'back', t.back); back.id = 'back'; back.onclick = () => { const fs = S.fromSearch; S.fromSearchBack = fs; select(null); S.fromSearchBack = false; if (fs) { clearSearch(true); renderList(); } };
  const grp = el('div', 'dgrp');
  if (SHARE_X) { const px = el('a', 'back copy actx', t.shareX); px.id = 'sharexp'; px.target = '_blank'; px.rel = 'noopener noreferrer'; px.href = xHref(p.id); grp.append(px); }
  const bar = el('div', 'dbar'); bar.append(back, grp); d.append(bar);
  const pn = el('h2', 'pn');
  if (p.a2 && !NOFLAG[p.id]) { const fl = el('img', 'flag'); fl.src = 'flags/' + p.a2 + '.svg'; fl.alt = ''; fl.width = 28; fl.height = 21; fl.loading = 'lazy'; fl.onerror = () => fl.remove(); pn.append(fl); }
  pn.append(document.createTextNode(name(p)));
  d.append(pn);
  if (LANGS[S.lang].under) d.append(el('p', 'pn2', p.en)); // the English name helps when booking; the English page shows no Chinese at all
  if (p.cap) d.append(el('p', 'capl', capLine(p))); // "★ Capital · Warsaw"; no entry, no line (Hong Kong, Macao, Taiwan, a few territories)
  const line = el('p', 'stline');
  const chip = el('span', 'cat'); const sw = el('i', 'sw'); sw.style.setProperty('--c', `var(--${s.s})`); chip.append(sw, el('span', '', lab(s)));
  line.append(chip);
  if (s.d) line.append(el('span', 'stay', t.stay + ' ' + dur(s.d)));
  d.append(line);
  // the card takes the place of the list and its count sentence, so it explains its own words (each once), except those the bar under the map shows beside it
  const glossed = new Set([...$('#warng').querySelectorAll('[data-k]')].map(e => e.dataset.k)), g1 = gloss(terms(s), glossed); if (g1) d.append(g1);
  d.append(el('p', 'idline', t.ids[S.id] + (years(S.id) ? ' · ' + (S.y >= 3 ? t.y3 : t.y0) : '')));
  const L = S.lang, D = ID[S.id].doc ? ID[S.id] : null, P = t.P[ID[S.id].pass], dn = D ? t.docName[D.doc] : '', dnote = D ? p[D.note] : null, dkind = D ? p[D.kind] : '';
  const later = byYears(p, S.id) && S.y < p[S.id].minYears;
  let lastChk = '', lastConf = ''; const chkOnce = c => c === lastChk ? [] : (lastChk = c, [el('p', 'fine', t.chk(c))]); // two sections read on the same day: the date once
  const confOnce = c => c === lastConf ? [] : (lastConf = c, [el('p', 'fine', c)]); // and "I read the official page below" once
  const chipFirst = !!(s.chip && s.g); // the doc section below then leaves out its first line, which is this sentence
  if (s.s !== 'home' || s.chip) { // the first sentence adds to the line above (why, what to carry, until when), never repeats it
    const c1 = (chipFirst ? tr(s.g, L)[0] : !s.viaGc && s.cc && !s.maybe ? tr(s.cc, L)
      : t.concl(kindOf(s) ? t.ek[kindOf(s)] : t.cat[s.s], dur(s.d), { gc: !!s.viaGc, doc: D ? D.doc : '', dn, P, secondary: !!s.viaGc && s.conf === 'secondary', maybe: s.maybe ? (maybeKind(s) ? t.ekS[maybeKind(s)] : t.catShort[s.maybe]) : '', uvBase: !!s.uvBase, x: !!s.x, lim: !s.viaGc && s.lim ? tr(s.lim, L) : '', later }))
      + (D && !s.g && dnote && dnote.k === 'info' ? t.seeBelow : '');
    if (c1.trim()) d.append(el('p', 'concl', c1.trim()));
  }
  const say = txt => d.append(el('p', 'say', txt));
  if (s.s === 'home' && !s.chip) say(s.gcHome ? t.homeGc : DOCS(ID[S.id].pass).length ? t.homeOn(P) : t.homeHere);
  if (s.via === 'schengen') say(t.viaSchengen);
  if (s.via === 'agency') say(t.viaAgency);
  if (s.inh) say(t.inh(name(byId.get(s.inh))));
  // document column (green card or US visa): a concession, a checked 'no', already visa-free, or not looked into
  if (D && (s.s !== 'home' || s.chip) && p.id !== PASS[D.pass].iso) {
    const g = p[S.id], n = dnote, sec = el('section', 'gc');
    const h = el('h3', '', (g ? t.docApplies(dn) : t.dk(dn, n && n.k === 'info' && dkind !== 'free' ? 'info' : dkind)) + ' '); sec.append(h);
    const lines = (arr) => { const ul = el('ul', 'cond'); for (const l of arr) ul.append(el('li', '', l)); return ul; };
    if (g) {
      h.append(badge(g.conf));
      sec.append(lines(tr(g, L).slice(chipFirst && s.g === g ? 1 : 0).concat(g.under ? tr(g.under, L) : [])));
      if (g.need) {
        const dl = el('dl', 'need');
        for (const k of ['cls', 'multi', 'used', 'valid']) dl.append(el('dt', '', t.need[k]), el('dd', '', tr(g.need[k], L)));
        sec.append(el('p', 'fine key', t.needH), dl);
      }
      sec.append(...confOnce(t.confLong[g.conf]), linkList(g.src), ...chkOnce(g.chk));
    } else {
      if (dkind === 'free') sec.append(el('p', 'fine', t.dkFreeLong(dn, P)));
      if (dkind === 'unchecked') sec.append(el('p', 'fine', t.dkUncheckedLong(D.doc, P)));
      if (n) {
        if (n.conf) h.append(badge(n.conf));
        sec.append(lines(tr(n, L)), linkList(n.src), ...chkOnce(n.chk || DATA.meta.checked));
      }
    }
    d.append(sec);
  }
  // base passport row
  if (s.s !== 'home' || !s.gcHome) {
    const bid = ID[S.id].pass, b = p[bid], w = DATA.meta.wiki[bid], bchk = (b && b.cc && b.cc.chk) || w.chk;
    if (b && b.s !== 'home') {
      const sec = el('section', 'base');
      const h = el('h3', '', t.ids[bid] + ' '); h.append(badge(b.cc && b.cc.conf ? b.cc.conf : 'wiki')); sec.append(h);
      const l2 = el('p', 'baseline'); const c2 = el('span', 'cat'); const s2 = el('i', 'sw'); s2.style.setProperty('--c', `var(--${b.s})`); c2.append(s2, el('span', '', kindOf(b) ? t.ek[kindOf(b)] : t.cat[b.s])); l2.append(c2);
      if (b.d) l2.append(el('span', 'stay', t.stay + ' ' + dur(b.d)));
      sec.append(l2);
      const g2 = gloss(terms(b), glossed); if (g2) sec.append(g2);
      if (b.uv) sec.append(el('p', 'conflict', t.stricter));
      const nz = LANGS[L].notes && b[LANGS[L].notes]; // hand-written notes in this language
      const det = el('details', 'notes'); det.append(el('summary', '', t.details));
      const above = s.viaGc && (s.conf === 'official' || s.conf === 'firsthand');
      if (nz) { const ul = el('ul', 'cond'); for (const n of nz) ul.append(el('li', '', n)); if (above) det.append(el('p', 'fine key', t.keyOld), ul); else sec.append(ul); }
      const quiet = LANGS[L].quiet, bt = quiet ? (!b.uv && kindOf(b) ? t.ek[kindOf(b)] : t.cat[b.uv || b.s]) : b.t || t.cat[b.s], bx = b.x && (quiet ? t.cat[catOf(b.x)] : b.x); // a language that leaves out the tables' English wording says what it means
      if (b.t && !quiet) det.append(el('p', 'fine', t.wikiRow + ': ' + b.t));
      if (b.x) det.append(el('p', 'conflict soft', b.uv ? t.uvNote(bt, bx) : t.xNote(bt, bx)));
      const bnote = b.note ? [...new Set(b.note)] : []; // the source table repeats a note now and then
      const shownNotes = !nz && !above && bnote.length && LANGS[L].own ? 3 : 0; // the first three notes are in the section itself: the details list only the rest
      if (bnote.length > shownNotes && !quiet) { const ul = el('ul', 'cond en'); ul.lang = 'en'; for (const n of bnote.slice(shownNotes)) ul.append(el('li', '', n)); det.append(el('p', 'fine key', t.notes), ul); }
      if (shownNotes) { const ul = el('ul', 'cond'); for (const n of bnote.slice(0, 3)) ul.append(el('li', '', n)); sec.append(ul); }
      const srcs = (b.cc && b.cc.src ? b.cc.src : []).concat([{ t: 'Wikipedia: ' + w.title, u: w.url }], (b.src || []).map(u => ({ t: host(u), u })));
      if (b.x) srcs.push({ t: DATA.meta.pi.title, u: DATA.meta.pi.url });
      sec.append(...confOnce(b.cc && b.cc.conf === 'official' ? t.confLong.official : t.confLong.wiki), linkList(srcs), ...chkOnce(bchk));
      if (det.children.length > 1) sec.append(det);
      d.append(sec);
    }
  }
  // all four
  const four = el('section', 'four'); four.append(el('h3', '', t.four));
  // the visitor's passport with each document, then the passports kept as a yardstick (refs); every passport alone when none with documents was picked
  const fourCats = [];
  const mine = S.home ? IDS.filter(id => ID[id].pass === S.home).concat(CONFIG.refs) : CONFIG.passports.map(p => p.id);
  for (const id of mine) {
    const q = st(p, id), b = el('button', 'frow' + (id === S.id ? ' on' : ''));
    const sw4 = el('i', 'sw' + (q.maybe ? ' hatch' : '')); sw4.style.setProperty('--c', `var(--${q.s})`);
    if (q.maybe) sw4.style.setProperty('--c2', `var(--${q.s})`);
    b.dataset.id = id;
    b.append(sw4, el('span', 'nm', t.idShort[id]), el('span', 'mt', lab(q, true) + (q.d ? ' · ' + dur(q.d) : '') + (q.maybe ? ' ?' : '')));
    b.onclick = () => { chooseId(id); update(); };
    four.append(b); fourCats.push(...terms(q));
  }
  const g3 = gloss(fourCats, glossed); if (g3) four.append(g3);
  d.append(four, el('p', 'warn2', t.warnTop));
  // "This rule changed?": the feedback dialog for this passport x place (the GitHub issue stays as a link inside it)
  const rp = el('p', 'report'), rb = el('button', '', t.report); rb.type = 'button';
  rb.onclick = () => { track('report_error', Object.assign({ code: p.id }, ctx()), [p.id]); feedback(p, s); };
  rp.append(rb); d.append(rp, credit());
}
// The feedback dialog (/assets/feedback.js, shared with the other pages, loaded on the first click). With a place it is
// the rule report: identity, years, place and what the card says go with it, never the address or anything typed elsewhere.
function feedback(p, s) {
  const ver = new URL(import.meta.url).searchParams.get('v') || '';
  const idl = full(S.id);
  const view = { identity: S.id, years: S.y >= 3 ? 3 : 0, region: S.reg };
  if (S.cmp) view.compare = S.cmp;
  if (S.sel) view.place = S.sel;
  const o = { page: 'visa', lang: S.lang, ver, view, where: [t.fbWhere, idl, S.sel ? name(byId.get(S.sel)) : ''].filter(Boolean).join(' · '),
    track: (n, q) => track(n, Object.assign(q, ctx()), [q.kind]) };
  if (p) {
    let chk = s.chk || (s.g && s.g.chk) || (s.cc && s.cc.chk) || DATA.meta.wiki[ID[S.id].pass].chk; if (!/^\d{4}-\d{2}-\d{2}$/.test(chk || '')) chk = '';
    Object.assign(o, {
      rule: { identity: S.id, years: years(S.id) ? (S.y >= 3 ? 3 : 0) : null, country: p.id, shown: { s: s.s, d: String(s.d || '').slice(0, 40), chk } },
      context: [idl + ' → ' + name(p), t.fbSays + lab(s) + (s.d && s.s !== 'home' ? ' · ' + dur(s.d) : '') + (chk ? t.fbChk(chk) : '')],
      choices: ['free', 'voa', 'eta', 'visa', 'no'].map(k => [k, t.catShort[k]]).concat([['unsure', t.fbUnsure]]),
      issueUrl: reportUrl(p, s),
    });
  }
  // if the shared dialog is not there (a local test server, or the site not yet updated), the rule report falls back to the GitHub issue
  import('/assets/feedback.js').then(m => m.openFeedback(o), () => { if (o.issueUrl) window.open(o.issueUrl, '_blank', 'noopener'); });
}
// a pre-filled GitHub issue (no server of ours): the place, the identity, what the card says and its sources, then room for what the reporter knows
function reportUrl(p, s) {
  const d = $('#detail'), L = [], idl = full(S.id);
  const title = t.reportTitle(name(p), idl);
  const shown = [];
  const c = d.querySelector('.concl'); if (c) shown.push('> ' + c.textContent.trim());
  for (const sec of d.querySelectorAll('section.gc, section.base')) {
    const h = sec.querySelector('h3'); if (h) shown.push('', '**' + h.textContent.trim() + '**');
    for (const li of sec.querySelectorAll('ul.cond li')) shown.push('- ' + li.textContent.trim());
    for (const a of sec.querySelectorAll('.srcl a')) shown.push('- ' + a.textContent.trim() + ': ' + a.href);
    const k = sec.querySelector('.srcl + p.fine'); if (k) shown.push(k.textContent.trim());
  }
  const head = t.reportHead(name(p), p.id, idl, lab(s), SITE_URL + '?' + stateQuery(true, true)), tail = t.reportTail;
  // GitHub takes about 8 KB of address; Chinese costs 9 bytes a character, so drop lines from the end of the quoted part until it fits
  const make = () => 'https://github.com/yizhouyu/yizhouyu.github.io/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(head + '\n' + shown.join('\n') + '\n' + tail);
  let u = make(); while (u.length > 7000 && shown.length > 3) { shown.pop(); u = make(); }
  return u;
}
function credit() { const q = el('p', 'credit'); q.append(document.createTextNode(t.madeBy + ' ')); const a = el('a', '', '@' + X_HANDLE); a.href = 'https://x.com/' + X_HANDLE; a.target = '_blank'; a.rel = 'noopener noreferrer'; q.append(a); return q; }
function select(id, fromList) {
  const prev = S.sel;
  S.sel = id && byId.has(id) ? id : null;
  document.documentElement.classList.remove('searching');
  S.fromSearch = !!(S.sel && fromList && S.q.trim());
  if (S.sel && S.sel !== prev) {
    track('open_place', { code: S.sel, identity: S.id, gc_years: years(S.id), via: S.fromSearch ? 'search' : fromList ? 'list' : 'map' }, [S.sel, idKey()]);
    if (S.fromSearch) { track('search_pick', { code: S.sel }, [S.sel]); searching = missed = false; clearTimeout(missTimer); }
  }
  renderDetail(); renderList(); map.setSel(selObj()); sync();
  if (S.sel) $('#detail').scrollTop = 0;
  if (S.sel) {
    const pt = points.find(q => q.id === S.sel), v = map.state(), sc = map.screen(pt.x, pt.y);
    const size = pt.f ? Math.sqrt(pt.f.area) * v.k : 0;
    const off = sc[0] < 40 || sc[1] < 40 || sc[0] > v.cw - 40 || sc[1] > v.ch - 40;
    if (fromList && (off || size < 26)) {
      const r = pt.f ? Math.max(18, Math.sqrt(pt.f.area) * 2.2) : 18, box = [pt.x - r, pt.y - r, pt.x + r, pt.y + r];
      for (const c of selObj().cap) if (Math.hypot(c.at[0] - pt.x, c.at[1] - pt.y) < 4 * r) { box[0] = Math.min(box[0], c.at[0] - 12); box[1] = Math.min(box[1], c.at[1] - 12); box[2] = Math.max(box[2], c.at[0] + 12); box[3] = Math.max(box[3], c.at[1] + 12); } // the capital too, when it lies off to the side (Tarawa, Funafti)
      map.flyTo(box, 30);
    }
    if (fromList && matchMedia('(max-width: 820px)').matches) $('#back').focus({ preventScroll: true });
  }
}
function stateQuery(pinLang, share) {
  const q = new URLSearchParams();
  if (share || S.id !== CONFIG.default || !S.preset) q.set('id', S.id); // left out only on the untouched default view: an old address without an identity means the default
  if (S.y >= 3) q.set('y', '3');
  if (S.cmp) q.set('cmp', S.cmp);
  if (S.reg !== 'all') q.set('r', S.reg);
  if (S.cat) q.set('c', S.cat);
  if (S.sel) q.set('sel', S.sel);
  if (pinLang || qs.get('lang') || store.get('visa.lang')) q.set('lang', S.lang);
  return q;
}
// the address of the current view for someone else; utm_* says it came from a share (the owner's own posts use their own utm_*)
function shareUrl(medium, toX) {
  const q = stateQuery(toX, true); q.set('utm_source', 'share'); q.set('utm_medium', medium);
  return (toX ? SITE_URL : location.origin + location.pathname) + '?' + q;
}
function sync() {
  const s = stateQuery().toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  const x = $('#sharex'); if (x && DATA) x.href = xHref(null);
}
// "Post on X": the intent address opens X's own compose box with this text and link; nothing is read from the visitor
function xMessage(pid) {
  const reg = S.reg !== 'all' ? t.regions[S.reg] : '', idl = full(S.id);
  const num = c => String(c);
  if (pid) { const p = byId.get(pid), s = st(p, S.id); return { scope: 'place', text: t.xPlace(name(p), idl, lab(s), s.d && s.s !== 'home' ? dur(s.d) : '') }; }
  const n = tally();
  if (S.cmp) return { scope: 'compare', text: t.xCmp(t.idShort[S.cmp], t.idShort[S.id], num(n.g.total), num(n.loss), reg) };
  return { scope: 'view', text: t.xOne(idl, num(n.easy), num(n.free), num(n.voa), num(n.eta), reg) };
}
function xHref(pid) {
  const m = xMessage(pid);
  return 'https://x.com/intent/post?text=' + encodeURIComponent(m.text) + '&url=' + encodeURIComponent(shareUrl('x', true));
}
function update() {
  t = T[S.lang];
  document.documentElement.classList.toggle('cmp', !!S.cmp);
  place(); setText(); renderControls(); renderLegend(); renderRegions(); renderList(); renderDetail();
  restyle(); map.setSel(selObj()); sync();
  if (narrow820()) map.refit();
}
const narrow820 = () => matchMedia('(max-width: 820px)').matches;

function fillAbout() { // the two tables follow the passport on show (the default one when it has no US documents to add)
  const pass = DOCS(ID[S.id].pass).length ? ID[S.id].pass : ID[CONFIG.default].pass, all = CONFIG.passports, hubs = all.filter(p => p.pages).map(p => hubFor(p.id));
  $('#aboutbody').innerHTML = t.aboutHtml({ passes: all.map(p => t.P[p.id].n), docPasses: all.filter(p => DOCS(p.id).length).map(p => t.P[p.id].a || t.P[p.id].n), gc: t.ids[idOf(pass, 'gc')], vs: t.ids[idOf(pass, 'vs')], total: DATA.places.length,
    wiki: all.map(p => ({ url: DATA.meta.wiki[p.id].url, name: t.P[p.id].n, chk: DATA.meta.wiki[p.id].chk })), hubs });
  for (const dc of ['gc', 'vs']) { const cv = $('#cov-' + dc); if (cv) cv.replaceWith(coverage(idOf(pass, dc))); }
  $('#aboutx').textContent = '×'; $('#aboutx').setAttribute('aria-label', t.close);
  // the readers thanked for a reported change (names as text, only those the owner approved)
  if (DATA.meta.thanks && DATA.meta.thanks.length) $('#aboutbody').append(el('p', 'src', t.thanksLine(DATA.meta.thanks)));
  // the last line of About: feedback (every width; the top-bar button is there only from 900 px)
  const f = el('p', 'fbl'), b = el('button', '', t.feedback); b.type = 'button'; b.onclick = () => { $('#about').close(); feedback(); };
  f.append(t.fbLine + t.sp, b); $('#aboutbody').append(f);
}

/* ---------- boot ---------- */
async function boot() {
  // a browser may still hold an older index.html (cached a few minutes) with this script: add what it lacks
  if (!$('#warng')) { const w = $('#warn'), l = el('span'), g = el('span'); l.id = 'warnl'; g.id = 'warng'; l.append(...w.childNodes); w.append(g, l); oldCss = getComputedStyle(l).display !== 'block'; }
  if (!$('#glossp')) { const g = el('div'); g.id = 'glossp'; $('#sumrow').after(g); }
  if (!$('#qwho')) { const g = el('p'); g.id = 'qwho'; $('#quick').before(g); }
  if (!$('#docdiff')) { const g = el('p'); g.id = 'docdiff'; g.hidden = true; $('#sumrow').after(g); }
  if (SHARE_X) { const a = el('a', 'actx'); a.id = 'sharex'; a.target = '_blank'; a.rel = 'noopener noreferrer'; $('#acts').append(a); }
  setText();
  $('#cnt').textContent = t.loading;
  let world;
  try {
    [DATA, world] = await Promise.all([fetch('data/visa.json?v=371cf66d').then(r => r.json()), fetch('data/world.json?v=371cf66d').then(r => r.json())]);
  } catch (e) { $('#cnt').textContent = t.loadErr; return; }
  for (const p of DATA.places) { byId.set(p.id, p); for (const k of IDS.filter(id => ID[id].doc).map(id => ID[id].note)) if (p[k] && p[k].ref) p[k] = Object.assign({}, DATA.meta.groups[p[k].ref], { k: p[k].k }); }
  map = createMap($('#map'), world, {
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    inset: () => narrow820() ? [0, 0] : [0, $('#warn').offsetHeight],
    top: () => narrow820(), // phones: the world sits at the top of the strip, the zoom buttons at the bottom left over open sea
    onPick: h => { const p = h && (h.point ? byId.get(h.point.id) : byFeat.get(h.feat)), id = p && p.id !== S.sel ? p.id : null, fs = S.fromSearch; select(id); if (!id && fs) { clearSearch(true); renderList(); } },
    onHover: (h, pos) => {
      const p = h && (h.point ? byId.get(h.point.id) : byFeat.get(h.feat)), tip = $('#tip');
      map.setHover(h && h.feat && p ? h.feat : null);
      $('#map').style.cursor = p ? 'pointer' : '';
      if (!p || p.id === S.sel) { tip.hidden = true; return; }
      const s = st(p, S.id);
      tip.textContent = name(p) + ' · ' + lab(s, true) + (s.d ? ' ' + dur(s.d) : '') + (s.maybe ? ' ?' : '');
      tip.hidden = false; tip.style.left = Math.min(pos[0] + 14, map.state().cw - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(6, pos[1] - 30) + 'px';
    },
  });
  const byNum = new Map(DATA.places.filter(p => p.n).map(p => [p.n, p]));
  for (const f of map.feats) {
    const p = f.id ? byNum.get(f.id) : f.name === 'Kosovo' ? byId.get('XKX') : null;
    if (p) { byFeat.set(f, p); p._f = f; }
  }
  points = DATA.places.map(p => {
    const f = p._f || null, xy = f && f.area > 0.4 ? f.c : (p.ll ? project(p.ll[0], p.ll[1]) : (f ? f.c : [0, 0]));
    return { id: p.id, x: xy[0], y: xy[1], f };
  });
  if (S.sel && !byId.has(S.sel)) S.sel = null;
  update();
  if (S.reg !== 'all') setTimeout(flyRegion, 60);
  new ResizeObserver(() => { // --warnh: the notice line only (the key and the zoom sit above it); the map keeps clear of the whole bar (inset)
    const w = $('#warn'), wl = $('#warnl'), inBar = w.parentNode.id === 'stage' && $('#warng').childElementCount;
    $('#stage').style.setProperty('--warnh', (inBar ? w.offsetHeight - wl.offsetTop + 9 : w.offsetHeight) + 'px'); map.refit(); }).observe($('#warn'));
  document.documentElement.classList.add('ready');

  const setYears = y => { if (S.y !== y) track('pick_gc_years', { gc_years: y >= 3 ? '3plus' : 'under3', compare: S.cmp ? 'yes' : 'no' }, [y >= 3 ? '3plus' : 'under3']); S.y = y; if (!S.preset) remember(); update(); };
  $('#y0').onclick = () => setYears(0); $('#y3').onclick = () => setYears(3);
  $('#q').oninput = e => {
    S.q = e.target.value; renderList(); if (document.documentElement.classList.contains('searching')) toSearch();
    if (!S.q.trim()) { searching = missed = false; clearTimeout(missTimer); return; }
    if (!searching) { searching = true; track('search_start'); } // the words typed are never sent, only that a search happened
    clearTimeout(missTimer);
    missTimer = setTimeout(() => { if (!missed && S.q.trim() && !listRows().length) { missed = true; track('search_no_match'); } }, 900);
  };
  // short landscape screens (a big phone on its side): the key is one folded bar, closed until asked for
  $('#lgt').onclick = () => { const o = $('#stage').classList.toggle('lgopen'); $('#lgt').setAttribute('aria-expanded', o); $('#lgt').textContent = o ? t.lgClose : t.lgOpen; };
  $('#zi').onclick = () => map.zoom(1.6); $('#zo').onclick = () => map.zoom(1 / 1.6);
  $('#zh').onclick = () => { clearSearch(); S.reg = 'all'; S.sel = null; S.fromSearch = false; update(); map.home(); };
  $('#lang').onclick = () => setLang(nextLang());
  $('#passsel').onchange = e => { clearSearch(); choosePass(e.target.value); update(); if (!S.sel) flyRegion(); }; // a new passport: the whole map (or the chosen region), so the change shows
  $('#theme').onclick = () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const nx = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nx; store.set('theme', nx); try { localStorage.removeItem('visa.theme'); } catch (e) { } restyle();
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => restyle());
  $('#fbb').onclick = () => feedback();
  const openAbout = from => () => { track('open_about', { from }, [from]); fillAbout(); $('#about').showModal(); };
  $('#aboutb').onclick = openAbout('nav'); $('#warnmore').onclick = openAbout('notice');
  $('#aboutx').onclick = () => $('#about').close();
  // clicks that leave the page: a source link in a place card, the report link, the author's X page, the repository
  const outbound = e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    if (a.closest('.srcl') && S.sel) track('open_source', { code: S.sel, identity: S.id, host: host(a.href) }, [S.sel]);
    else if (a.closest('.credit')) track('follow_x', { where: a.closest('#detail') ? 'place' : a.closest('#about') ? 'about' : 'page' });
    else if (a.classList.contains('actx')) track('share_x', Object.assign({ scope: a.id === 'sharexp' ? 'place' : xMessage(null).scope }, ctx()), [a.id === 'sharexp' ? 'place' : xMessage(null).scope]);
    else if (a.classList.contains('gh')) track('open_github', { where: 'about' });
  };
  document.addEventListener('click', outbound); document.addEventListener('auxclick', e => { if (e.button === 1) outbound(e); });
  $('#about').addEventListener('click', e => { if (e.target === $('#about')) $('#about').close(); });
  $('#share').onclick = () => copyLink($('#share'), t.share, S.sel ? 'place' : 'view'); // one 'copy link' per screen: in the top bar, for the view or the open place
  $('#cmpsel').onchange = e => setCompare(e.target.value);
  $('#regsel').onchange = e => setRegion(e.target.value);
  $('#yinfo').onclick = e => { e.stopPropagation(); yInfo($('#ynote').hidden); };
  document.addEventListener('click', e => { if (!$('#ynote').hidden && !e.target.closest('#ynote')) yInfo(false); });
  for (const b of document.querySelectorAll('.act-save')) b.onclick = saveImage;
  // phones: while searching, give the list the whole screen so results are not under the keyboard
  const toSearch = () => { const side = $('#side'); side.scrollTop += $('#find').getBoundingClientRect().top - side.getBoundingClientRect().top - 8; };
  $('#q').addEventListener('focus', () => { if (narrow820()) { document.documentElement.classList.add('searching'); requestAnimationFrame(toSearch); setTimeout(toSearch, 120); } });
  $('#q').addEventListener('blur', () => setTimeout(() => { if (!S.q.trim()) { document.documentElement.classList.remove('searching'); map.refit(); } }, 250));
  matchMedia('(max-width: 820px)').addEventListener('change', () => { update(); map.refit(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ynote').hidden) { yInfo(false); $('#yinfo').focus(); return; } if (e.key === 'Escape' && S.sel && !$('#about').open) { const fs = S.fromSearch; select(null); if (fs) { clearSearch(true); renderList(); } } });
  window.__visa = { shareX: SHARE_X, reportUrl: () => S.sel ? reportUrl(byId.get(S.sel), st(byId.get(S.sel), S.id)) : null, S, st, delta, tally, select, map, data: DATA, styleFor, theme: () => theme, set: (id, y) => { S.id = id; S.y = y || 0; S.cmp = null; S.preset = ''; if (DOCS(ID[id].pass).length) S.home = ID[id].pass; update(); } };
}
boot();
