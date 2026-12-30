import { TRIPS, HOME } from './visited.js?v=c3c1dedf';
import { T } from './i18n.js?v=c3c1dedf';
import { decodeWorld, decodeStates, worldScene, usScene, cnScene, km2, contextPath, graticule } from './geo.js?v=c3c1dedf';
import { createMap } from './map.js?v=c3c1dedf';
import * as M from './mine.js?v=c3c1dedf';
import { SITE } from './site.js?v=c3c1dedf';
import { track, visit, configured } from './track.js?v=c3c1dedf';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
const qs = new URLSearchParams(location.search);
// Three modes. 'own': the map of the trips in visited.js (no # in the address). 'make' (#make): a visitor makes a map of
// their own, kept as a draft in this browser. 'view' (#m=…): someone's shared map, read-only. The # part never reaches a server.
// A short link (<site>/m/<id>, only where site.js has shortLinks) is a shared map too: its server put the map into the page.
const LINKED = M.linkedMap();
const KEYIN = LINKED && SITE.shortLinks ? M.takeKey() : null; // a private edit link (<site>/m/<id>#k=<token>): its #k= leaves the address at once
const OWN = !!(LINKED && SITE.shortLinks && (M.loadLink() || {}).id === LINKED.id); // this browser made that short link: it may edit it
const shared = LINKED ? LINKED.st : M.decode(location.hash);
const MODE = shared ? 'view' : /^#make$/.test(location.hash) ? 'make' : 'own';
let MINE = MODE === 'view' ? shared : MODE === 'make' ? M.loadDraft() : null; // { duo, a, b, marks: Map(place -> 1 | 2 | 3) }
const S = {
  lang: ['zh', 'en'].includes(qs.get('lang')) ? qs.get('lang') : (store.get('been.lang') || ((navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en')),
  view: ['us', 'cn'].includes(qs.get('v')) ? qs.get('v') : LINKED && ['us', 'cn'].includes(LINKED.view) ? LINKED.view : 'world',
  me: qs.get('who') !== 'wife', wife: qs.get('who') !== 'me',           // whose places are on the map: both people by default (?who=me, ?who=wife)
  only: ['both', 'me', 'wife'].includes(qs.get('only')) ? qs.get('only') : '', // one kind only, chosen in the legend: both of us | only me | only my wife
  year: /^\d{4}$/.test(qs.get('y') || '') ? qs.get('y') : '',           // '' = all time
  sel: qs.get('sel') || null,
};
if (!T[S.lang]) S.lang = 'en';
if (MINE) { S.year = ''; S.sel = null; if (MODE === 'make') { S.me = S.wife = true; S.only = ''; } }
let t = T[S.lang];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.get('still') === '1';
const touch = matchMedia('(pointer: coarse)').matches;
const narrow = matchMedia('(max-width: 760px), (max-height: 559px)'); // one column: phones, and any short screen (a phone on its side)
const short = matchMedia('(max-width: 760px) and (max-height: 700px)'); // a small phone held upright (iPhone SE, 664 high in an in-app browser): the head is made smaller

// Every colour is a CSS variable in style.css (two palettes, light and dark); the canvas reads them from there.
if (qs.get('pal') === 'morandi') document.documentElement.dataset.palette = 'morandi';
const themeName = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
function readTheme() {
  const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue('--' + n).trim(), dark = themeName() === 'dark';
  const f = [1, 2, 3, 4].map(i => v('foil-' + i));
  return {
    name: themeName() + (document.documentElement.dataset.palette || ''), dark,
    sea: v('sea'), seaLine: v('sea-line'), coast: v('coast'), seaLabel: v('sea-label'), blank: v('blank'), blankLine: v('blank-line'),
    border: v('border'), halo: v('halo'), label: v('label'), ink: v('ink'), bg: v('bg'),
    line: v('line'), muted: v('muted'), accent: v('accent'),
    sel: v('sel'), selKey: v('sel-key'), shadow: v('shadow'), hover: v('hover'), press: v('press'),
    both: v('w-both'), me: v('w-me'), wife: v('w-wife'),
    foil: [f[0], f[1], f[2], f[3], f[0], f[1], f[2]], speck: dark ? 0.09 : 0.045,
  };
}
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue","PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Source Han Sans SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
// Natural Earth shapes that are not in the country list
const EXTRA = { 'France (overseas)': '法国海外省', 'Somaliland': '索马里兰', 'N. Cyprus': '北塞浦路斯', 'S. Geo. and the Is.': '南乔治亚和南桑威奇群岛', 'Fr. S. Antarctic Lands': '法属南部领地', 'Heard I. and McDonald Is.': '赫德岛和麦克唐纳群岛', 'Indian Ocean Ter.': '印度洋领地', 'Siachen Glacier': '锡亚琴冰川' };

/* ---------- model ---------- */
const P = new Map();          // place id -> { id, zh, en, kind: 'country' | 'state' | 'province', un, ab }
let AL = {};                  // place id -> other names people use (data/aliases.json), only for matching what is typed
const scenes = {};            // world, us, cn
let map = null, landAll = 0;
const trips = TRIPS.map((r, i) => {
  const o = Object.assign({ i }, r);
  if (!Array.isArray(r.where)) { o.by = r.where; o.where = Object.keys(r.where); } // a trip with its own words for each place
  o.key = r.home ? '0000-00' : r.when ? (r.when.length === 4 ? r.when + '-00' : r.when) : '9999-99';
  return o;
});
const isUs = id => id.startsWith('US-');
// A state, a province or a US territory also counts for its country on the world map.
// Hong Kong, Macao and Taiwan are drawn as part of China, as on the map of China's provinces.
const TERR = { PRI: 'USA', VIR: 'USA', HKG: 'CHN', MAC: 'CHN', TWN: 'CHN' };
const parent = id => isUs(id) ? 'USA' : id.startsWith('CN-') ? 'CHN' : TERR[id] || null;
const visitsAll = id => trips.filter(r => r.where.some(w => w === id || parent(w) === id)).sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : a.i - b.i);
const cache = new Map();
// kind of a set of visits: 'tog' we went together | 'each' both of us have been, not together | 'me' | 'wife' one of us
function kindOf(v) {
  if (!v.length) return null;
  const who = new Set(v.filter(r => r.who).map(r => r.who));
  return v.some(r => !r.who && !r.home) ? 'tog' : v.some(r => r.home && !r.who) || who.has('both') || (who.has('me') && who.has('wife')) ? 'each' : v[0].who;
}
// A visitor's own map: two bits a place (1 the first person, 2 the second, 3 both); one person: only the first bit
const bits = id => { const b = MINE.marks.get(id) || 0; return MINE.duo ? b : b & 1; };
const KIND = [null, 'me', 'wife', 'tog'];
function info(id) { // all time: used for colours and the order of the opening animation
  if (MINE) return { st: bits(id) ? 1 : 0, kind: KIND[bits(id)], v: [], first: '' };
  if (cache.has(id)) return cache.get(id);
  const v = visitsAll(id), o = { st: v.length ? 1 : 0, kind: kindOf(v), v, first: v.length ? v[0].key : '9999-99' };
  cache.set(id, o); return o;
}
// What counts right now: the chosen year (a trip counts for every year it touched; undated rows only for "all time")
const inYear = r => !S.year || (!r.home && !!r.when && r.when.slice(0, 4) <= S.year && (r.to || r.when).slice(0, 4) >= S.year);
const curCache = new Map();
function cur(id) {
  if (MINE) return { v: [], kind: KIND[bits(id)] };
  const key = id + '|' + S.year;
  if (!curCache.has(key)) { const v = info(id).v.filter(inYear); curCache.set(key, { v, kind: kindOf(v) }); }
  return curCache.get(key);
}
// The three kinds a place can be, which are also the three colours: both of us (together or not), only me, only my wife
const cat = id => { const k = cur(id).kind; return !k ? null : k === 'tog' || k === 'each' ? 'both' : k; };
// On the map: the places of whoever is switched on (both people by default: everything, in three colours),
// narrowed to one kind when one is picked in the legend
const shown = id => { const c = cat(id); return !!c && (c === 'both' || S[c]) && (!S.only || S.only === c); };
// newest first; where we grew up leads, visits without a date come last
const visits = id => { const v = cur(id).v; return v.filter(r => r.home).concat(v.filter(r => !r.home && r.when).reverse(), v.filter(r => !r.home && !r.when)); };
const name = id => { const p = P.get(id); return p ? p[S.lang] : id; };
const fname = f => f.pid ? name(f.pid) : (S.lang === 'zh' && EXTRA[f.name]) || f.name;

function when(r) {
  if (r.home) return t.tag.home;
  if (!r.when) return r.about ? r.about[S.lang] : '';
  const [y, m] = r.when.split('-').map(Number);
  if (r.to) { const [y2, m2] = r.to.split('-').map(Number); return t.range(y, m, y2, m2); }
  return t.ym(y, m);
}
const whoTag = r => r.home ? '' : t.tag[r.who || 'tog'];
// On a phone the page scrolls as a whole and the map stays in a strip under the top bar: size that strip to the map.
function fitStage() {
  if (document.activeElement === $('#sq')) return; // while someone types in the search, a keyboard that resizes the page must not resize the map strip
  const st = $('#stage');
  for (const k in scenes) scenes[k].focus = narrow.matches && scenes[k].main ? scenes[k].main : null;
  if (!narrow.matches || document.body.classList.contains('cover')) { st.style.height = ''; return; }
  const sc = scenes[S.view], b = sc.focus || [0, 0, sc.W, sc.H], w = st.clientWidth - 16, h = w * (b[3] - b[1]) / (b[2] - b[0]) + $('#legend').offsetHeight + 14;
  // on a short screen the map itself (without the key under it) is a third of the screen's height, whatever the head takes
  st.style.height = Math.round(short.matches ? $('#legend').offsetHeight + innerHeight / 3 : Math.max(150, Math.min(h, innerHeight * (innerHeight < 700 ? 0.3 : S.view === 'cn' ? 0.46 : 0.4)))) + 'px';
  document.documentElement.style.setProperty('--strip', st.style.height);
}
function build(world, places, states, china, capitals, aliases) {
  AL = aliases;
  for (const p of places) P.set(p.id, Object.assign({ kind: 'country' }, p));
  for (const s of states.states) P.set(s.id, { id: s.id, zh: s.zh, en: s.en, ab: s.ab, kind: 'state' });
  for (const s of china.provinces) P.set(s.id, { id: s.id, zh: s.zh, en: s.en, kind: 'province' });
  const bad = [...new Set(trips.flatMap(r => r.where))].filter(id => !P.has(id));
  if (bad.length) console.warn('visited.js: unknown place codes', bad);
  const byN = new Map(places.filter(p => p.n).map(p => [p.n, p.id]));
  const wg = decodeWorld(world), sg = decodeStates(states);
  // A country whose shape in the base map carries far-off territories: only the part inside the box counts as that country.
  // (France comes with French Guiana, Reunion and the Caribbean departments; lighting them would say we had been to South America.)
  for (const [key, box] of Object.entries({ 250: [-6, 41, 10, 52] })) {
    const i = wg.findIndex(g => g.key === key); if (i < 0) continue;
    const g = wg[i], inside = p => p[0].every(q => q[0] >= box[0] && q[0] <= box[2] && q[1] >= box[1] && q[1] <= box[3]);
    wg.push({ key: '', name: g.name + ' (overseas)', polys: g.polys.filter(p => !inside(p)) });
    wg[i] = Object.assign({}, g, { polys: g.polys.filter(inside) });
  }
  const pidOf = g => byN.get(g.key) || (g.name === 'Kosovo' ? 'XKX' : '');
  const w = worldScene(wg);
  // Puerto Rico and the US Virgin Islands are separate shapes in the base map: on the world map they are part of the United States
  w.feats.forEach((f, i) => { const id = pidOf(wg[i]); f.pid = TERR[id] || id; f.part = !!TERR[id]; f.km2 = km2(wg[i]); landAll += f.km2; });
  // a country that comes as several shapes (Australia and its reef islands): the largest is the country, the rest go with it
  const main = new Map();
  for (const f of w.feats) if (f.pid && !f.part && (!main.has(f.pid) || f.area > main.get(f.pid).area)) main.set(f.pid, f);
  for (const f of w.feats) if (f.pid && !f.part && main.get(f.pid) !== f) f.part = true;
  const terr = wg.filter(g => TERR[pidOf(g)] === 'USA');
  const u = usScene(sg, terr);
  for (const f of u.feats) f.pid = isUs(f.key) ? f.key : byN.get(f.key);
  const cg = decodeStates(china), c = cnScene(cg, china.dash, china.q);
  for (const f of c.feats) f.pid = f.key;
  // a city that is its own state or province has no separate capital to mark
  for (const id of ['US-DC', 'CN-BJ', 'CN-TJ', 'CN-SH', 'CN-CQ', 'CN-HK', 'CN-MO']) { const f = (isUs(id) ? u : c).feats.find(f => f.pid === id); if (f) f.cap = null; }
  // the capital or capitals of every country and territory on the world map (data/capitals.json); a shape that is only part of
  // another (Puerto Rico, Hong Kong, the other pieces of Australia) has none of its own, and Western Sahara has no agreed one
  const noCode = { 'Somaliland': 'SOL', 'N. Cyprus': 'CYN' };
  for (const f of w.feats) {
    const c = f.part ? null : capitals[f.pid || noCode[f.name]];
    if (c) f.cap = { list: c.c.map(x => ({ at: w.project(x.ll[0], x.ll[1]), zh: x.zh, en: x.en, r: x.r, label: x.r ? { zh: x.zh + '（' + x.r.zh + '）', en: x.en + ' (' + x.r.en + ')' } : null })), kind: c.k || '', self: c.k === 'self' };
  }
  // base map extras: graticule and ocean names (world), neighbouring land and nearby waters (US, China)
  w.grat = graticule(w.project, 30);
  const pt = (sc, lon, lat, zh, en) => { const q = sc.project(lon, lat); return { zh, en, x: q[0], y: q[1] }; };
  w.waters = [[-128, 6, '太平洋', 'PACIFIC'], [166, 31, '太平洋', 'PACIFIC'], [-40, 30, '大西洋', 'ATLANTIC'], [80, -27, '印度洋', 'INDIAN'], [-152, 77.5, '北冰洋', 'ARCTIC'], [22, -60, '南冰洋', 'SOUTHERN']].map(o => pt(w, o[0], o[1], o[2], [o[3], 'OCEAN']));
  const near = (lon0, lon1, lat0, lat1) => (g, ring) => ring.some(p => p[0] > lon0 && p[0] < lon1 && p[1] > lat0 && p[1] < lat1);
  u.context = contextPath(wg.filter(g => ['Canada', 'Mexico', 'Cuba', 'Bahamas', 'Guatemala', 'Belize', 'Haiti', 'Dominican Rep.', 'Jamaica'].includes(g.name)), u.project, near(-140, -50, 14, 62));
  // the US map: the main map fills the width, so the Pacific has room off California only when the screen is wide and short;
  // otherwise it goes in the open sea under the Alaska and Hawaii insets (a list: the first that fits is drawn, see map.js)
  const fr = Object.fromEntries(u.frames.map(f => [f.id, f.box]));
  u.waters = [
    [pt(u, -126.3, 37.5, '太平洋', ['PACIFIC', 'OCEAN']), pt(u, -123.2, 32.6, '太平洋', ['PACIFIC', 'OCEAN']), { zh: '太平洋', en: ['PACIFIC', 'OCEAN'], x: (fr.ak[0] + fr.hi[2]) / 2, y: fr.hi[3] + 34 }],
    [pt(u, -71.5, 31.5, '大西洋', ['ATLANTIC', 'OCEAN']), pt(u, -75, 30.5, '大西洋', ['ATLANTIC', 'OCEAN'])],
    pt(u, -89.5, 26.2, '美国湾', ['GULF OF', 'AMERICA']),
  ];
  u.watersOffLand = true; // a sea name on the US map is dropped when it would cover any land, a state or a neighbour
  c.context = contextPath(wg.filter(g => !['China', 'Taiwan', 'Hong Kong', 'Macao'].includes(g.name)), c.project, near(60, 150, 0, 60));
  c.waters = [pt(c, 123.4, 35.3, '黄海', ['YELLOW', 'SEA']), pt(c, 125.3, 29.2, '东海', ['EAST CHINA', 'SEA']), pt(c, 114.6, 16.8, '南海', ['SOUTH CHINA', 'SEA']), pt(c, 131.5, 23.5, '太平洋', ['PACIFIC', 'OCEAN'])];
  u.dotsAll = c.dotsAll = true;
  scenes.world = w; scenes.us = u; scenes.cn = c;
  for (const sc of [w, u, c]) sc.byPid = new Map(sc.feats.filter(f => f.pid && !f.part).map(f => [f.pid, f]));
}
/* ---------- numbers ---------- */
function stats() {
  // `n` counts what is on the map now; `both`, `me`, `wife` count each kind in the chosen year, whatever is switched on;
  // `together` is how many of the both-of-us places we went to on the same trip
  const sc = scenes[S.view], unit = S.view === 'us' ? (f => isUs(f.pid) && f.pid !== 'US-DC') : (f => !f.part);
  const all = sc.feats.filter(f => f.pid && cat(f.pid)), lit = all.filter(f => shown(f.pid)), counted = lit.filter(unit);
  const o = { n: counted.length, together: counted.filter(f => cur(f.pid).kind === 'tog').length };
  // (a person who is switched off has no places on the map: that kind counts 0)
  for (const c of ['both', 'me', 'wife']) o[c] = c === 'both' || S[c] ? all.filter(f => unit(f) && cat(f.pid) === c).length : 0;
  o.shownBoth = counted.filter(f => cat(f.pid) === 'both').length;
  if (S.view === 'world') { const un = counted.filter(f => P.get(f.pid).un).length; o.pct = (un / 193 * 100).toFixed(1); const land = lit.reduce((a, f) => a + f.km2, 0) / landAll * 100; o.land = land < 1 ? '<1' : Math.round(land); } // ('<1': "under 1%", never "about 0%")
  else if (S.view === 'cn') o.pct = Math.round(o.n / 34 * 100);
  else { o.pct = Math.round(o.n / 50 * 100); o.extra = lit.filter(f => !f.part && !unit(f)).sort((a, b) => info(a.pid).first < info(b.pid).first ? -1 : 1).map(f => name(f.pid)); }
  o.view = S.only || (S.me && S.wife ? 'all' : S.me ? 'mine' : 'hers');
  return o;
}

/* ---------- drawing the page ---------- */
function mapStyle() {
  const th = readTheme();
  return {
    theme: th, font: FONT, touch, lang: S.lang,
    bottom: narrow.matches ? $('#legend').offsetHeight : 0, // on a phone the key covers the lower edge of the canvas: that part is not the map
    covers: () => { // what floats over the map (the key, the zoom buttons, the way back), in canvas pixels: a sea name never goes under it
      const m = $('#map').getBoundingClientRect();
      return ['#legend', '#zoom', '#home'].map(s => $(s)).filter(e => e && e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => [r.left - m.left, r.top - m.top, r.right - m.left, r.bottom - m.top]);
    },
    state: f => f.pid && shown(f.pid) ? 1 : 0,
    color: f => th[cat(f.pid)],
    label: (f, short) => short ? (P.get(f.pid).ab || '') : fname(f),
  };
}
const unitOf = (v, n) => (n === 1 && t.unit1 && t.unit1[v]) || t.unit[v]; // "1 country & territory", not "1 countries & territories"
function head(count) {
  const s = stats();
  $('#num').textContent = count == null ? s.n : count;
  $('#unit').textContent = unitOf(S.view, count == null ? s.n : count) + (S.year ? ' · ' + S.year : '');
  if (MINE) {
    const n = names(), sub = $('#sub');
    if (MODE === 'make' && remixNote && M.hasPrev()) { // after "Copy & edit", or a private edit link: the map they had before can come back, until the first mark
      sub.textContent = ''; sub.append((remixNote === 'claim' ? t.mine.claimedAside : t.mine.remixed) + ' ');
      const r = el('button', 'go', t.mine.restore); r.type = 'button'; r.id = 'restore'; r.onclick = () => { MINE = M.restorePrev(); remixNote = ''; mkKey = ''; if (SITE.shortLinks) { clearTimeout(SL.timer); SL.link = M.loadLink(); SL.sent = M.encode(MINE); } update(); }; sub.append(r);
      return;
    }
    sub.textContent = s.n ? t.mine.sub(S.view, s, n.duo) : MODE === 'make' ? t.mine.start(n.duo) : ''; return;
  }
  $('#sub').textContent = (S.year ? t.inYear(S.year) : '') + t.sub(S.view, s, !!S.year, short.matches);
  if (document.body.classList.contains('cover')) { // the link-preview picture: the key in three lines instead of the sentence
    const p = $('#sub'); p.textContent = '';
    for (const c of ['both', 'me', 'wife']) { const l = el('span', 'ck'); l.append(el('i', 'sw w-' + c), T.zh.legend[c] + ' ' + s[c]); p.append(l); }
  }
}
const lastKey = id => { const d = visits(id).filter(r => r.when).map(r => r.to || r.when).sort(); return d.length ? d[d.length - 1] : ''; };
function rows() {
  // places we went to together first, then the rest; in each group the most recent visit first, undated last
  const sc = scenes[S.view];
  return sc.feats.filter(f => f.pid && !f.part && shown(f.pid)).map(f => f.pid)
    .sort((a, b) => { const ka = lastKey(a), kb = lastKey(b); const rank = { tog: 0, each: 1, me: 2, wife: 3 }; return (rank[cur(a).kind] - rank[cur(b).kind]) || (ka > kb ? -1 : ka < kb ? 1 : name(a).localeCompare(name(b))); });
}
// The videos of a row or of one place of it, as [{ url, zh, en }]: `vlogs` (several, each with a short title) when it has any,
// otherwise the one `vlog` (a video or a playlist), otherwise none
const eps = o => { const l = o && Array.isArray(o.vlogs) ? o.vlogs.map(v => typeof v === 'string' ? { url: v } : v).filter(v => v && v.url) : []; return l.length ? l : o && o.vlog ? [{ url: o.vlog }] : []; };
// What one visit says on the card of `id`, as [{ text, vlogs }]: only what was in that place.
// On a country's card every part starts with the name of its state, province or territory.
function parts(r, id) {
  const colon = S.lang === 'zh' ? '：' : ': ';
  const own = w => r.by ? r.by[w][S.lang] : r[S.lang], link = w => { const l = r.by ? eps(r.by[w]) : []; return l.length ? l : eps(r); };
  if (r.where.includes(id)) return [{ text: own(id), vlogs: link(id) }];
  return r.where.filter(w => parent(w) === id && shown(w)).map(w => ({ w, text: name(w) + (own(w) ? colon + own(w) : ''), vlogs: link(w) }));
}
const bare = r => !when(r) && !r.by && !r[S.lang] && !eps(r).length; // a row that says only who has been where
// The links to the videos of one part of a card. One video: "Watch the vlog ↗". Several: "Watch the vlogs:" and one link for each,
// with its short title; more than four: the first three and "N more", which shows the rest in place (the card stays short).
function vlogLinks(l) {
  const a = (v, text) => { const x = el('a', 'vl', text + ' ↗'); x.href = v.url; x.target = '_blank'; x.rel = 'noopener'; return x; };
  if (l.length === 1) return a(l[0], t.vlog);
  const box = el('span', 'vls'), dot = () => el('span', 'vd', ' · ');
  box.append(el('span', 'vlh', t.vlogs));
  const one = (v, i) => { const x = a(v, v[S.lang] || t.vlogN(i + 1)); x.setAttribute('aria-label', t.vlog + ': ' + (v[S.lang] || t.vlogN(i + 1))); return x; };
  const first = l.length > 4 ? 3 : l.length;
  l.slice(0, first).forEach((v, i) => { if (i) box.append(dot()); box.append(one(v, i)); });
  if (first < l.length) {
    const b = el('button', 'go vmore', t.vlogMore(l.length - first)); b.type = 'button';
    b.onclick = () => { const rest = l.slice(first).flatMap((v, i) => i ? [dot(), one(v, first + i)] : [one(v, first + i)]); b.replaceWith(...rest); rest[0].focus(); }; // (the dot before the button stays)
    box.append(dot(), b);
  }
  return box;
}
// rows worth a line on the card of `id`: on a place's own card a bare row adds nothing; on a country's card it names
// its states or provinces, unless every one of them already has a fuller row
const covered = id => { const c = new Set(); for (const r of visits(id)) if (!bare(r)) for (const w of r.where) c.add(w); return c; };
function lines(id) {
  const v = visits(id), c = covered(id), mine = r => !r.who || r.who === 'both' || S[r.who]; // a row of the person who is switched off is left out of a country's card
  return v.filter(r => r.where.includes(id) ? !bare(r) && (!parent(r.where[0]) && !scenes[S.view].byPid.get(id) ? true : scenes.world.byPid.get(id) && (id === 'USA' || id === 'CHN') ? mine(r) : true)
    : r.where.some(w => parent(w) === id && shown(w)) && !(bare(r) && r.where.filter(w => parent(w) === id && shown(w)).every(w => c.has(w))));
}
function dateLine(id) {
  if (S.view === 'world' && (id === 'USA' || id === 'CHN')) { // a country with its own map: how much of it, not a list of dates
    const v2 = id === 'USA' ? 'us' : 'cn', st = scenes[v2].feats.filter(f => shown(f.pid) && (v2 === 'cn' || (isUs(f.pid) && f.pid !== 'US-DC'))), n = c => st.filter(f => cat(f.pid) === c).length;
    return (visits(id).some(r => r.home) ? t.tag.home + ' · ' : '') + t.summary(v2, n('both'), n('me'), n('wife'), v2 === 'us' && shown('US-DC'));
  }
  const v = visits(id), dated = v.filter(r => !r.home && when(r)), mixed = ['tog', 'each'].includes(cur(id).kind);
  const bits = v.some(r => r.home) ? [t.tag.home] : [];
  if (dated.length > 6) bits.push(when(Object.assign({}, dated[dated.length - 1], { to: null })) + ' – ' + when(Object.assign({}, dated[0], { to: null })) + ' · ' + t.times(dated.length));
  else for (const r of dated) bits.push(when(r) + (r.who && mixed ? (S.lang === 'zh' ? '（' + whoTag(r) + '）' : ' (' + whoTag(r) + ')') : ''));
  // the place is in the colour of both of us because of a row with no date (each of us has been): say so, or the line names
  // only the trips one of us made ("Oct–Nov 2026 (I went)") under the colour of both
  if (dated.length && cur(id).kind === 'each' && kindOf(v.filter(r => r.home || when(r))) !== 'each') bits.push(t.eachToo);
  return bits.join(t.sep);
}
const tags = id => { // the small labels after a name: home, a place only one of us has been, a US territory
  const o = cur(id), out = [];
  if (MINE) return S.view === 'us' && !isUs(id) ? [t.tag.terr] : [];
  if (o.v.some(r => r.home && !r.who)) out.push(t.tag.home); else if (o.kind === 'me' || o.kind === 'wife') out.push(t.tag[o.kind]);
  if (S.view === 'us' && !isUs(id)) out.push(t.tag.terr);
  return out;
};
const second = id => MINE ? '' : dateLine(id) || (cur(id).kind === 'each' ? t.eachNote : ''); // the line under a name
function list() { // the rows never change size: selecting one only marks it; its details open in the card, over the list
  if (MODE === 'make') return mkList();
  const ol = $('#list'); ol.textContent = '';
  const ids = rows();
  ol.setAttribute('aria-label', t.listLabel);
  if (!ids.length) ol.append(el('li', 'none', t.empty));
  for (const id of ids) {
    const li = el('li', 'row' + (S.sel === id ? ' on' : '')); li.dataset.id = id;
    const b = el('button', 'rh'); b.type = 'button'; b.setAttribute('aria-pressed', S.sel === id ? 'true' : 'false');
    const nm = el('span', 'rn', name(id));
    for (const g of tags(id)) nm.append(el('small', 'tag', g));
    b.append(el('i', 'sw w-' + cat(id)), nm, el('span', 'rd', second(id)));
    b.onclick = () => { if (performance.now() - lastPick > 450) { const open = S.sel !== id; select(open ? id : null, true); if (open) track('open_place', { code: id, view: S.view, via: 'list' }, [id]); } };
    li.append(b);
    ol.append(li);
  }
}
// The details of the selected place, laid over the list (a sheet over the lower part of the screen on a phone):
// nothing on the page moves or scrolls when it opens or closes.
function card() {
  const c = $('#card'), id = S.sel;
  if (MINE || !id || !shown(id)) { c.hidden = true; c.textContent = ''; delete c.dataset.id; return; }
  const f = scenes[S.view].byPid.get(id), same = c.dataset.id === id, top = c.scrollTop;
  c.textContent = ''; c.dataset.id = id;
  const h = el('div', 'ch'), nm = el('h2', 'cn');
  if (S.view === 'world' && flag(id)) nm.append(flag(id));
  nm.append(name(id));
  for (const g of tags(id)) nm.append(el('small', 'tag', g));
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = closeCard;
  // on a phone the sheet starts small, just under the map; this button stretches it to the top bar and back
  const up = el('button', 'tall', tall ? '⌄' : '⌃'); up.type = 'button'; up.setAttribute('aria-label', tall ? t.collapse : t.expand); up.onclick = () => { tall = !tall; card(); };
  h.append(el('i', 'sw w-' + cat(id)), nm, up, x); c.append(h);
  if (second(id)) c.append(el('p', 'rd', second(id)));
  if (f.cap) c.append(el('p', 'rc', capLine(f)));
  c.append(detail(id));
  c.hidden = false; placeCard(); c.scrollTop = same ? top : 0;
}
// The capital line of a card: "★ Capital · Warsaw". Several capitals say what each does; a city-state says that it is one.
const paren = s => S.lang === 'zh' ? '（' + s + '）' : ' (' + s + ')';
function capLine(f, brief) { // brief: with several capitals, the names only (the bar over the list is one line; the map labels say what each does)
  const k = f.cap, names = k.list.map(c => c[S.lang] + (c.r && !(brief && k.list.length > 1) ? paren(c.r[S.lang]) : '')).join(' · ');
  return '★\u00A0' + t.capital(S.view, k.kind, k.list.length) + '\u00A0·\u00A0' + names + (k.self ? paren(t.cityState) : ''); // (\u00A0: the star, the word and the dot stay together, so that a wrapped card never leaves "★ Capital ·" at the end of a line)
}
let tall = false;
function placeCard() { // on a phone the sheet covers the key under the map and the list, wherever the page is scrolled to; the map stays in view
  const c = $('#card'), bar = $('#top').getBoundingClientRect().bottom;
  c.style.top = !narrow.matches ? '' : Math.round(tall ? bar : Math.max(bar, $('#stage').getBoundingClientRect().bottom - $('#legend').offsetHeight)) + 'px';
}
function flag(id) { // the flag of a country, from data/flags (not for states and provinces)
  const p = P.get(id);
  if (!p || !p.a2) return null;
  const i = el('img', 'flag'); i.src = 'data/flags/' + p.a2 + '.svg'; i.alt = ''; i.width = 24; i.height = 18; i.loading = 'lazy';
  return i;
}
function filters() {
  if (MINE) { // no years on a visitor's map; the two people are filters only on a shared map of two
    const n = names(); $('#p-me span').textContent = n.A; $('#p-wife span').textContent = n.B;
    $('#p-wife svg').innerHTML = $('#p-me svg').innerHTML; // the same plain figure for both people: the second icon (with hair) is for the author's own map only
    for (const p of ['me', 'wife']) { const b = $('#p-' + p); b.classList.toggle('on', S[p]); b.setAttribute('aria-pressed', S[p] ? 'true' : 'false'); }
    $('#who').setAttribute('aria-label', t.whoLabel); $('#year').hidden = true;
    $('#filters').hidden = MODE === 'make'; $('#who').hidden = !n.duo; $('#filters').classList.toggle('alone', !n.duo); $('#mk').hidden = MODE !== 'make';
    return;
  }
  $('#who').hidden = false; $('#filters').classList.remove('alone');
  for (const p of ['me', 'wife']) {
    const b = $('#p-' + p), last = S[p] && !S[p === 'me' ? 'wife' : 'me'];
    b.classList.toggle('on', S[p]); b.setAttribute('aria-pressed', S[p] ? 'true' : 'false'); b.querySelector('span').textContent = t.person[p];
    if (last) { b.setAttribute('aria-disabled', 'true'); b.title = t.lastOn; } else { b.removeAttribute('aria-disabled'); b.removeAttribute('title'); }
  }
  $('#who').setAttribute('aria-label', t.whoLabel);
  // only the years that have something to show on this map for whoever is switched on
  const keep = S.year, years = [];
  for (const y of [...new Set(trips.filter(r => r.when).flatMap(r => { const a = +r.when.slice(0, 4), b = +(r.to || r.when).slice(0, 4), o = []; for (let i = a; i <= b; i++) o.push(String(i)); return o; }))].sort().reverse()) {
    // (on the world map a year counts only if we went somewhere other than the country we live in)
    S.year = y; if (scenes[S.view].feats.some(f => f.pid && !f.part && shown(f.pid) && (S.view !== 'world' || f.pid !== HOME))) years.push(y);
  }
  // a single year is no choice: the map of China had only 2026 (most of its rows have no date), and picking it hid nearly all
  // of the map as if nothing else had happened there; the list of years shows only when there are two or more
  if (years.length < 2) years.length = 0;
  S.year = years.includes(keep) ? keep : '';
  const sel = $('#year'); sel.textContent = '';
  for (const y of [''].concat(years)) { const o = el('option', '', y || t.allTime); o.value = y; sel.append(o); }
  sel.value = S.year; sel.setAttribute('aria-label', t.yearLabel); sel.hidden = !years.length;
}
function detail(id) {
  const d = el('div', 'rb');
  if (S.view === 'world' && (id === 'USA' || id === 'CHN')) { // a country that has its own map
    const v2 = id === 'USA' ? 'us' : 'cn', p = el('p', 'sum');
    const go = el('button', 'go', t.open[v2]); go.type = 'button'; go.onclick = () => setView(v2);
    p.append(go); d.append(p);
  }
  const ol = el('ol', 'trips');
  const cov = covered(id), all = lines(id), few = S.view === 'world' && scenes.world.byPid.get(id) && (id === 'USA' || id === 'CHN') && !more && all.length > 6;
  for (const r of few ? all.slice(0, 5) : all) {
    const li = el('li');
    const w = el('b', 'when', when(r));
    if (whoTag(r)) w.append(el('small', 'tag', whoTag(r)));
    li.append(w);
    for (const p of parts(r, id).filter(p => !(bare(r) && p.w && cov.has(p.w)))) { // a bare row does not repeat a place that has a fuller row
      const seg = el('span', 'seg');
      if (p.text) seg.append(el('span', 'what', p.text));
      if (p.vlogs.length) seg.append(vlogLinks(p.vlogs));
      li.append(seg);
    }
    ol.append(li);
  }
  d.append(ol);
  if (few) { const b = el('button', 'go all', t.showAll(all.length)); b.type = 'button'; b.onclick = () => { more = true; card(); }; d.append(b); }
  return d;
}
function pickNote(f) { // the bar above the list is always there: a hint, or the place just tapped that is not on the map
  if (MINE) return minePick(f);
  const p = $('#pick'); p.textContent = '';
  if (!f || (f.pid && shown(f.pid))) { p.append(el('span', 'hint', t.hint)); return; }
  const o = f.pid ? info(f.pid) : null;
  // Two lines in the one bar, whose height never changes: the place and what is true of it, and under it the capital as one piece
  // ("★ Capital · Montgomery" never shares a line with the words above and is never broken in the middle; if the bar is too narrow
  // the end of the names is cut, and the whole text is in the title).
  const msg = el('span', 'pmsg'), l1 = el('span', 'pline');
  if (S.view === 'world' && f.pid && flag(f.pid)) l1.append(flag(f.pid)); // (the flag belongs to the first line, so that the capital under it has the whole width)
  l1.append(el('b', '', fname(f)), ' ', el('span', 'pst', o && o.st ? t.notHere : t.notYet)); msg.append(l1);
  if (f.cap) msg.append(el('span', 'pcap', capLine(f, true)));
  msg.title = fname(f) + ' · ' + (o && o.st ? t.notHere : t.notYet) + (f.cap ? '\n' + capLine(f, true) : '');
  p.append(msg);
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = closeCard;
  p.append(x);
}
let picked = null; // the shape under the last tap (may be a place we have not been to)
// The click that follows a touch on the map must not land on whatever is under the finger afterwards: ignore it.
let lastPick = 0;
let more = false; // a country's long card is showing every trip, not just the latest five
// where the map was before a place flew it in, and how many times the visitor had moved it then: closing the place's card (its
// × or Esc) flies back there, unless the visitor has moved the map since (then it stays where they put it)
let before = null;
function closeCard() {
  const b = before; select(null);
  if (b && map.moves() === b.n) map.flyView(b.v);
}
function select(id, fly, feat) { // nothing scrolls and nothing changes size: the map keeps its place, the list keeps its rows
  const sc = scenes[S.view];
  more = false;
  picked = feat || (id ? sc.byPid.get(id) : null) || null;
  if (!picked) before = null;
  else if (fly && !before) before = { v: map.getView(), n: map.moves() };
  S.sel = picked ? (picked.pid || null) : null;
  map.setSel(picked);
  list(); card(); pickNote(picked); url();
  if (picked && fly) {
    const b = picked.sbox.slice(); // the main landmass, and the capital too when it lies outside it (Tarawa, Funafuti)
    if (picked.cap && !picked.cap.self) for (const c of picked.cap.list) { b[0] = Math.min(b[0], c.at[0]); b[1] = Math.min(b[1], c.at[1]); b[2] = Math.max(b[2], c.at[0]); b[3] = Math.max(b[3], c.at[1]); }
    const mx = Math.max((b[2] - b[0]) * 0.3, 14), my = Math.max((b[3] - b[1]) * 0.3, 14);
    map.flyTo([b[0] - mx, b[1] - my, b[2] + mx, b[3] + my]);
  }
}
function legend() { // the key is also the numbers and a filter: tap a kind to see only that kind
  const s = stats(), lg = $('#legend'), words = MINE ? mineWords() : narrow.matches && t.legendShort ? t.legendShort : t.legend; lg.textContent = ''; lg.classList.remove('two');
  // two rows on a phone (kinds and the zoom buttons; notes and replay), one line on a desktop
  const l1 = el('div', 'l1'), l2 = el('div', 'l2');
  for (const c of MODE === 'make' && !asked ? [] : MINE && !MINE.duo ? ['me'] : ['both', 'me', 'wife']) { // (making, before the first answer: nobody yet, only "Not yet")
    if (MODE === 'make') { const b = el('span', 'lg'); b.append(el('i', 'sw w-' + c), el('span', 'lw', words[c]), ' ', el('b', '', String(s[c]))); l1.append(b); continue; } // the key, not a filter, while making
    const b = el('button', 'lg' + (S.only === c ? ' on' : '') + (c !== 'both' && !S[c] ? ' off' : '')); b.type = 'button'; b.setAttribute('aria-pressed', S.only === c ? 'true' : 'false');
    b.append(el('i', 'sw w-' + c), MINE ? el('span', 'lw', words[c]) : words[c], ' ', el('b', '', String(s[c])));
    b.onclick = () => { S.only = S.only === c ? '' : c; if (S.only && S.only !== 'both' && !S[S.only]) { S.me = S.wife = true; } if (S.only) track('use_filter', { filter: S.only, view: S.view }, [S.only]); refilter(); };
    l1.append(b);
  }
  const foil = el('span', 'lg note'); foil.append(el('i', 'sw foil'), words.foil);
  if (MODE === 'make') { l1.append(foil); lg.append(l1); fitKey(lg, l1, foil); return; } // making: one row, the key only (nothing to play again on a map being made)
  l2.append(foil);
  const r = el('button', 'replay', '↺'); r.append(el('span', '', ' ' + t.replay)); r.type = 'button'; r.setAttribute('aria-label', t.replay); r.title = t.replay; r.onclick = () => { track('replay_map', { view: S.view }, [S.view]); play(2400); }; r.hidden = reduced;
  l2.append(r);
  lg.append(l1, l2);
  if (MINE) fitKey(lg, l1, null);
}
// A visitor's key on a phone: the names are never cut short. One row if it fits; making, the same row without "Not yet" (the gold of
// the map says it); else the kinds in two rows. It depends on the names and the language only (a count has room for three digits),
// so marking a place never changes it.
function fitKey(lg, l1, foil) {
  if (!narrow.matches) return;
  const over = () => { const r = l1.getBoundingClientRect(), end = r.right - parseFloat(getComputedStyle(l1).paddingRight); return [...l1.children].some(c => c.getBoundingClientRect().right > end + 0.5); };
  if (!over()) return;
  if (foil) { foil.remove(); if (!over()) return; l1.append(foil); }
  lg.classList.add('two');
}
function refilter() { if (S.sel && !shown(S.sel)) { S.sel = null; picked = null; before = null; map.setSel(null); } update(); }
function texts() {
  t = T[S.lang];
  document.documentElement.lang = S.lang === 'zh' ? 'zh-Hans' : 'en';
  document.title = t.title; // the page's own language only (the addresses of link previews keep both, in index.html)
  const meta = (sel, v) => { const m = document.querySelector(sel); if (m) m.setAttribute('content', v); };
  meta('meta[name=description]', t.desc); meta('meta[property="og:title"]', t.title); meta('meta[property="og:description"]', t.desc);
  const home = $('#home'); home.textContent = '← ' + (MODE === 'make' ? t.mine.back : location.hostname); // making: the way back is the map of this page
  if (MODE === 'make') home.href = location.pathname;
  const more = $('#more'); more.textContent = ''; // links to the site's other maps (site.js moreMaps), after "Make your own map"
  for (const x of moreMaps()) { const a = el('a', '', x[S.lang] || x.en); a.href = x.href; more.append(' · ', a); }
  const xp = $('#xpost'); xp.hidden = !SITE.shareX || !!MINE; xp.textContent = t.shareX;
  const fb = $('#fbb'); fb.hidden = !feedbackOn(); fb.textContent = t.feedback;
  const cr = $('#credit'); cr.hidden = !SITE.credit; cr.textContent = '';
  if (SITE.credit) { const a = el('a', '', '@' + SITE.credit.handle); a.href = SITE.credit.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; cr.append(t.madeBy + ' ', a); } $('#aboutb').textContent = t.about; $('#share').textContent = t.share; $('#srca').textContent = t.source + ' →'; $('#lang').textContent = t.lang;
  $('#theme').setAttribute('aria-label', t.themeLabel); $('#theme').title = t.themeLabel;
  const cover = document.body.classList.contains('cover');
  $('#kicker').textContent = cover ? location.hostname : t.kicker; $('#h').textContent = cover ? T.zh.title : t.title; $('#h2').textContent = cover ? T.en.title : '';
  $('#tabs').setAttribute('aria-label', t.tabsLabel);
  // the way in to "make your own", on the first screen (the maker and a shared map have their own); a map already started in this
  // browser: "Continue your map · 2" (how many places it has marked)
  const draft = MODE === 'own' && M.hasDraft() ? M.loadDraft() : null;
  const mc = $('#mkcta'); mc.hidden = MODE !== 'own' || cover; mc.textContent = draft ? '' : t.makeCta; mc.removeAttribute('aria-label');
  if (draft) { const n = draft.marks.size; mc.append(el('span', 'lf', t.makeGoOn(n)), el('span', 'ls', t.makeGoOnShort(n))); mc.setAttribute('aria-label', t.makeGoOn(n)); }
  fitCta();
  if (draft) $('#srca').textContent = t.sourceGoOn + ' →';
  $('#sq').placeholder = t.search.ph[S.view]; $('#sq').setAttribute('aria-label', t.search.ph[S.view]);
  $('#srchgo').setAttribute('aria-label', t.search.open); $('#srchgo').title = t.search.open; $('#sx').setAttribute('aria-label', t.search.clear);
  const has = v => !MINE || MODE === 'make' || v === 'world' || M.LISTS[M.VERSION][LIST[v]].some(id => bits(id)); // a shared map: only the maps with something on them
  $('#tabs').hidden = !['us', 'cn'].some(has);
  for (const v of ['world', 'us', 'cn']) { const b = $('#t-' + v); b.hidden = !has(v); b.textContent = t.tabs[v]; b.setAttribute('aria-selected', S.view === v ? 'true' : 'false'); b.classList.toggle('on', S.view === v); }
  $('#zi').setAttribute('aria-label', t.zoomIn); $('#zo').setAttribute('aria-label', t.zoomOut); $('#zh').setAttribute('aria-label', t.zoomHome);
  $('#map').setAttribute('aria-label', t.mapLabel[S.view]);
  if (MINE) {
    const n = names(), m = t.mine, h = mineTitle();
    // (before the first answer the map has nobody on it: "Make your own map"; a shared map says that it is somebody else's)
    $('#kicker').textContent = MODE === 'view' ? m.kickerView : asked ? m.kickerMake : t.kicker; $('#h').textContent = h;
    $('#h').classList.toggle('plain', n.a || n.b); // typed names stay as they were typed: not in capitals, in the type of the page
    document.title = h; $('#share').textContent = m.copy; $('#src').hidden = true; fitTitle();
    $('#share').hidden = MODE === 'make'; // making: "Copy link" is only in the bar at the bottom
    mineTexts();
  }
}
// "Continue your map · 2" stays beside the tabs: where it would go under them (a phone, the narrow panel of a computer), the short words
function fitCta() {
  const mc = $('#mkcta'); mc.classList.remove('short');
  if (mc.hidden || !mc.querySelector('.ls')) return;
  const mid = e => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
  if (Math.abs(mid(mc) - mid($('#tabs'))) > 2) mc.classList.add('short');
}
function update() { curCache.clear(); texts(); filters(); head(); list(); card(); legend(); pickNote(picked); fitStage(); map.setStyle(mapStyle()); map.refit(true); url(); if (pop) renderPop(); if (SL.link) shortSoon(); }
// site.js feedback: the site's own feedback dialog (a module with openFeedback, e.g. yizhouyu.dev's /assets/feedback.js), loaded on the
// first click. It gets the map (world / us / cn), the open place's code, the mode and the language: never names, marks or the # part.
const feedbackOn = () => !!(SITE.feedback && typeof SITE.feedback.module === 'string' && SITE.feedback.module);
function feedback() {
  if (!feedbackOn()) return;
  const view = { map: S.view, mode: MODE }, where = [t.fbWhere[MODE] || t.fbWhere.own, t.fbMap[S.view]];
  if (S.sel && P.has(S.sel)) { view.place = S.sel; if (MODE === 'own') where.push(P.get(S.sel)[S.lang] || S.sel); }
  import(SITE.feedback.module).then(m => m.openFeedback({ page: MODE === 'own' ? 'trip' : 'trip-make', lang: S.lang, view, where: where.join(' · '),
    track: (n, p) => track(n, p, [p.kind]) }), () => { });
}
const moreMaps = () => (Array.isArray(SITE.moreMaps) ? SITE.moreMaps : []).filter(x => x && x.href && (x.en || x.zh));
function url() {
  const q = new URLSearchParams();
  if (S.view !== 'world') q.set('v', S.view);
  if (S.sel) q.set('sel', S.sel);
  if (!S.me || !S.wife) q.set('who', S.me ? 'me' : 'wife');
  if (S.only) q.set('only', S.only);
  if (S.year) q.set('y', S.year);
  if (qs.get('lang') || store.get('been.lang')) q.set('lang', S.lang);
  for (const k of ['theme', 'still', 'cover', 'pal', 'utm_source', 'utm_medium', 'utm_campaign']) if (qs.get(k)) q.set(k, qs.get(k)); // (the campaign marks stay until GoatCounter has read them)
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + (MODE === 'make' ? '#make' : MODE === 'view' ? location.hash : ''));
  xLink();
}
// The address that is passed on: the map as it is now, in the language shown, marked as a shared link (utm_source=share) so that
// visits that come from a shared link can be told from the rest. The theme and the preview switches stay behind.
function shareUrl(medium) {
  const q = new URLSearchParams(location.search);
  for (const k of ['theme', 'still', 'cover', 'pal', 'notrack', 'utm_source', 'utm_medium', 'utm_campaign']) q.delete(k);
  q.set('lang', S.lang); q.set('utm_source', 'share'); q.set('utm_medium', medium);
  return location.origin + location.pathname + '?' + q;
}
// "Post on X": X's own compose box opens with this text and link; nothing is read from the visitor and nothing leaves the page before the press
function xLink() {
  const a = $('#xpost'); if (!a || !map) return;
  a.href = 'https://x.com/intent/post?text=' + encodeURIComponent(T[S.lang].xText(S.view, stats(), S.year)) + '&url=' + encodeURIComponent(shareUrl('x'));
}
function play(total) {
  if (reduced) return;
  const sc = scenes[S.view];
  const order = sc.feats.filter(f => f.pid && shown(f.pid)).sort((a, b) => (a.part ? 1 : 0) - (b.part ? 1 : 0)).sort((a, b) => info(a.pid).first < info(b.pid).first ? -1 : info(a.pid).first > info(b.pid).first ? 1 : 0);
  map.play(order, total); // only the colours come in one by one: the number above stays the final one (counting up from 0 showed
  // numbers the line under it did not say, "6 states" beside "29 states", Muse 2026-12-14)
}
function setView(v) {
  if (v === S.view) return;
  track('switch_view', { to: v, from: S.view }, [v]);
  closePop(true);
  S.view = v; S.sel = null; picked = null; before = null;
  fitStage();
  map.setScene(scenes[v]);
  update(); play(1500);
}

/* ---------- search: find a place of the map that is showing ---------- */
// A place as the matcher reads it (mine.js findPlaces): its names, its codes (US-CA is also CA, CN-SC also SC, JPN also JP) and its aliases.
const finder = id => { const p = P.get(id); return { id, names: [p.zh, p.en], codes: [id, id.replace(/^(US|CN)-/, ''), p.ab, p.a2], aliases: AL[id] || [] }; };
// The hits for a typed text, best first: the places this map draws. A place that is drawn as part of another (Hong Kong on the
// world map) leads to the one it is part of, with its own name beside it, unless that one is a hit itself.
function searchHits(q) {
  const sc = scenes[S.view], to = new Map();
  for (const id of P.keys()) { const dest = sc.byPid.has(id) ? id : S.view === 'world' && TERR[id] && sc.byPid.has(TERR[id]) ? TERR[id] : null; if (dest) to.set(id, dest); }
  const hits = M.findPlaces(q, [...to.keys()].map(finder)), direct = new Set(hits.filter(h => to.get(h.id) === h.id).map(h => h.id)), seen = new Set(), out = [];
  for (const h of hits) {
    const id = to.get(h.id);
    if ((id !== h.id && direct.has(id)) || seen.has(id)) continue;
    seen.add(id); out.push({ id, via: id === h.id ? '' : name(h.id) });
  }
  return out;
}
const srch = { hits: [], act: 0, searching: false }; // searching: from the first letter until a place is picked or the box is emptied (counted once)
function searchUi() {
  const box = $('#srch'), inp = $('#sq'), res = $('#sres');
  const fit = () => { // the list stays inside what is visible: under the box and above the keyboard (the page itself never moves)
    if (res.hidden) return;
    const vv = window.visualViewport, bottom = vv ? vv.offsetTop + vv.height : innerHeight;
    res.style.maxHeight = Math.max(96, Math.min(innerHeight * 0.6, bottom - res.getBoundingClientRect().top - 10)) + 'px';
  };
  const mark = () => { [...res.children].forEach((li, i) => { li.classList.toggle('on', i === srch.act); li.setAttribute('aria-selected', i === srch.act ? 'true' : 'false'); }); const a = res.children[srch.act]; if (srch.hits.length && a) { inp.setAttribute('aria-activedescendant', a.id); a.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant'); };
  const render = () => {
    const q = inp.value.trim();
    box.classList.toggle('has', !!inp.value);
    res.textContent = ''; srch.hits = q ? searchHits(q) : []; srch.act = 0;
    res.hidden = !q; inp.setAttribute('aria-expanded', q ? 'true' : 'false');
    if (!q) { inp.removeAttribute('aria-activedescendant'); return; }
    if (!srch.hits.length) { const li = el('li', 'none', t.search.none); li.setAttribute('role', 'presentation'); res.append(li); }
    srch.hits.forEach((h, i) => {
      const li = el('li', 'so'), on = shown(h.id), o = info(h.id);
      li.id = 'so-' + i; li.setAttribute('role', 'option'); li.dataset.id = h.id;
      li.append(el('i', 'sw ' + (on ? 'w-' + cat(h.id) : 'foil')), el('span', 'sn', name(h.id)), el('span', 'sv', h.via || (on ? '' : o.st ? t.search.outside : t.notYet)));
      res.append(li);
    });
    fit(); mark();
  };
  const close = () => { // the box is emptied and folded away; nothing of the search is left behind
    srch.searching = false; inp.value = ''; render(); box.classList.remove('open'); $('#srchgo').setAttribute('aria-expanded', 'false'); inp.blur();
  };
  const pick = id => {
    const f = scenes[S.view].byPid.get(id); if (!f) return;
    close(); lastPick = performance.now();
    select(id, true, f); // the same as tapping the place on the map, and the map flies there
    track('open_place', { code: id, view: S.view, via: 'search' }, [id]);
    track('search_pick', { code: id, view: S.view }, [id]); // the place only: what was typed is never sent
  };
  const open = () => { box.classList.add('open'); $('#srchgo').setAttribute('aria-expanded', 'true'); inp.focus(); };
  $('#srchgo').onclick = open;
  inp.addEventListener('input', () => {
    if (inp.value.trim() && !srch.searching) { srch.searching = true; track('search_start', { view: S.view }, [S.view]); } // that a search began; never the words
    if (!inp.value.trim()) srch.searching = false;
    render();
  });
  inp.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return; // a Chinese or Japanese input method is still choosing its characters: its Enter and Esc are not ours
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (srch.hits.length) { srch.act = (srch.act + (e.key === 'ArrowDown' ? 1 : srch.hits.length - 1)) % srch.hits.length; mark(); } return; }
    if (e.key === 'Enter') { e.preventDefault(); if (srch.hits[srch.act]) pick(srch.hits[srch.act].id); }
  });
  inp.addEventListener('focus', () => { box.classList.add('open'); fit(); });
  inp.addEventListener('blur', () => setTimeout(() => { if (!box.contains(document.activeElement)) close(); }, 120)); // tapping anywhere else folds it away
  res.addEventListener('pointerdown', e => e.preventDefault()); // a tap on a result must not take the focus off the box first
  res.addEventListener('click', e => { const li = e.target.closest('li.so'); if (li) pick(li.dataset.id); });
  res.addEventListener('mousemove', e => { const li = e.target.closest('li.so'); if (li && li !== res.children[srch.act]) { srch.act = [...res.children].indexOf(li); mark(); } });
  $('#sx').addEventListener('pointerdown', e => e.preventDefault());
  $('#sx').onclick = () => { if (inp.value) { inp.value = ''; srch.searching = false; render(); inp.focus(); } else close(); };
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
  addEventListener('resize', fit);
}

/* ---------- a visitor's own map ---------- */
// the two names as they show: what was typed, or the defaults in the language of the page
// (a, b: typed). Making, the defaults are the maker's own words (Me, My +1); a shared map is read by somebody else, so there they
// never say "me": "Ann & their +1", or Person A and Person B when no name was typed.
function names() {
  const m = t.mine, a = !!MINE.a, b = !!MINE.b, view = MODE === 'view';
  return { A: MINE.a || (view ? (b ? m.viewOther : m.viewA) : m.me), B: MINE.b || (view ? (a ? m.viewOther : m.viewB) : m.other), a, b, duo: MINE.duo, view, def: !a && !b };
}
const mineTitle = () => MODE === 'make' && !asked ? t.mine.untitled : t.mine.title(names());
// Making: the title keeps the height of the tallest one it can turn into with a tap (before the first answer, one person, two), so that
// answering the question or switching between one and two never moves the page (typing a name may)
function fitTitle() {
  const hh = $('#h'); if (MODE !== 'make' || !MINE) return;
  const now = hh.textContent, n = names(); let mx = 0;
  hh.style.minHeight = '';
  for (const s of [t.mine.untitled, t.mine.title(Object.assign({}, n, { duo: true })), t.mine.title(Object.assign({}, n, { duo: false }))]) { hh.textContent = s; mx = Math.max(mx, hh.getBoundingClientRect().height); }
  hh.textContent = now; hh.style.minHeight = mx + 'px';
}
// The one set of words for who has been, everywhere: the card, the list, the key, the note after a choice, the picture, the tooltip
function mineWords() {
  const n = names(), w = t.mine.word;
  return { both: w.both, me: n.duo ? n.A : w.solo, wife: n.B, foil: w.none };
}
function status(id) { const b = bits(id), w = mineWords(); return !b ? w.foil : !MINE.duo ? w.me : w[KIND[b] === 'tog' ? 'both' : KIND[b]]; }
const LIST = { world: 'w', us: 'u', cn: 'c' };
const editable = id => !!id && M.LISTS[M.VERSION][LIST[S.view]].includes(id);
// Making: a tap on a place opens a small card over the map, right above the place (#pop), with the choices of who has been.
// Choosing marks the place and closes the card; a tap outside it, Esc, a scroll or moving the map close it and mark nothing.
// `asked`: the first question (one person or two) has an answer; until then the card asks it too. A draft in this browser means yes.
let asked = true, pop = null; // pop: { f: the shape, pt: [x, y] where it was tapped, in the window }
function mark(id, b) { // set one place; a state or a province marks its country on the world map too (never takes it off)
  if (b) MINE.marks.set(id, b); else MINE.marks.delete(id);
  const par = parent(id);
  if (par && b) MINE.marks.set(par, (MINE.marks.get(par) || 0) | b);
  M.saveDraft(MINE); M.dropPrev(); remixNote = ''; if (SL.link) shortSoon();
  head(); legend(); map.setStyle(mapStyle()); mkSync(id); actsState();
  if (picked && picked.pid === id) pickNote(picked);
}
// One place in the list: who has been, as one small button. It opens the same card as a tap on the map (marking has one way, one look).
let shut = -1e9; // when a tap on a place's button closed its own card: the click that follows must not open it again
function chip(id) {
  const x = el('button', 'chip'); x.type = 'button'; x.dataset.mk = id; x.setAttribute('aria-haspopup', 'dialog');
  x.onclick = () => { if (performance.now() - shut < 600) return; const f = scenes[S.view].byPid.get(id); if (!f) return; select(id, false, f); openPop(f, null, x); };
  paint(x);
  return x;
}
function paint(x) { const id = x.dataset.mk, c = cat(id); x.textContent = ''; x.append(el('i', 'sw ' + (c ? 'w-' + c : 'foil')), el('span', 'cw', status(id))); x.classList.toggle('on', !!c); x.setAttribute('aria-label', name(id) + ' · ' + status(id)); }
const mkSync = id => { for (const x of document.querySelectorAll('#list .chip')) if (!id || x.dataset.mk === id) paint(x); };
let mkKey = '', remixNote = ''; // remixNote: 'remix' ("Copy & edit") or 'claim' (an edit link), when this browser's own map was put aside
function mkList() { // every place on this map, in the order of their names, each with who has been; marking one never moves a row
  const n = names(), q = ($('#findq') && $('#findq').value || '').trim().toLowerCase(), key = [S.view, S.lang, n.duo, n.A, n.B, q].join('|');
  if (key === mkKey) return mkSync();
  mkKey = key;
  const ol = $('#list'); ol.textContent = ''; ol.setAttribute('aria-label', t.mine.findLabel); ol.classList.toggle('q', !!q);
  const col = new Intl.Collator(S.lang === 'zh' ? 'zh-Hans-u-co-pinyin' : 'en'), sc = scenes[S.view];
  const all = M.LISTS[M.VERSION][LIST[S.view]].filter(id => sc.byPid.has(id) && P.has(id)), hit = q && new Set(M.findPlaces(q, all.map(finder)).map(h => h.id)); // the same matching as the search box
  const ids = all.filter(id => !q || hit.has(id)).sort((a, b) => col.compare(name(a), name(b)));
  if (!ids.length) ol.append(el('li', 'none', t.mine.noMatch));
  for (const id of ids) {
    const li = el('li', 'mrow'); li.dataset.id = id;
    const nm = el('span', 'mn', name(id)); nm.title = name(id);
    li.append(nm, chip(id));
    ol.append(li);
  }
}
function minePick(f) { // a shared map: the bar above the list says the place just tapped and who has been (making: the card over the map does)
  const p = $('#pick'); p.textContent = '';
  if (MODE === 'make') return;
  if (!f) { p.append(el('span', 'hint', t.mine.viewHint)); return; }
  if (S.view === 'world' && f.pid && flag(f.pid)) p.append(flag(f.pid));
  p.append(el('b', '', fname(f)), el('span', '', f.pid ? status(f.pid) : t.notYet));
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = closeCard;
  p.append(x);
}
function copy(text, done) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
  else { const i = document.createElement('input'); i.value = text; document.body.append(i); i.select(); try { document.execCommand('copy'); done(); } catch (e) { } i.remove(); }
}
const flash = btn => { const w = btn.textContent; btn.textContent = t.mine.copied; setTimeout(() => { if (btn.textContent === t.mine.copied) btn.textContent = w === t.mine.copied ? t.mine.copy : w; }, 1600); };
function copyLink(btn) {
  M.track('share_copy');
  copy(LINKED ? location.origin + location.pathname : M.shareUrl(MINE), () => flash(btn)); // (a short link's page: its own short address)
}
const siteUrl = () => (location.host + location.pathname.replace(/\/[^/]*$/, ''));
// The picture to post: drawn in the light theme whatever the page is in, from a second map of the same scene.
async function picture(panel) {
  try { await Promise.all(['900 120px Archivo', '700 20px Archivo'].map(f => document.fonts.load(f))); } catch (e) { }
  const html = document.documentElement, was = html.dataset.theme, sc = scenes[S.view], focus = sc.focus;
  const box = el('div'); box.style.cssText = 'position:fixed;left:-3000px;top:0;width:760px;height:630px;visibility:hidden';
  const cv = el('canvas'); cv.style.cssText = 'display:block;width:760px;height:630px'; box.append(cv); document.body.append(box);
  let pic;
  try {
    html.dataset.theme = 'light'; sc.focus = null;
    const st = mapStyle(), m2 = createMap(cv, { reduced: true, dpr: 2, pad: () => ({ t: 28, r: 28, b: 28, l: 28 }) });
    m2.setStyle(Object.assign({}, st, { cap: () => '' })); m2.setScene(sc); m2.redraw();
    pic = M.picture(Object.assign({ map: cv, th: st.theme, font: FONT, disp: 'Archivo,' + FONT, url: siteUrl() }, panel(st.theme)));
  } finally {
    if (was) html.dataset.theme = was; else delete html.dataset.theme;
    sc.focus = focus; box.remove(); map.setStyle(mapStyle()); // the shared shapes carry the colours of the last style: give the page its own back
  }
  return pic;
}
// The picture of the map as it is now: the map, the names, the number, the key and the address of the site (the same for "Save image" and "Post on X")
function minePicture() {
  const s = stats(), n = names(), w = mineWords();
  return picture(th => ({
    kicker: t.tabs[S.view], title: mineTitle(), num: s.n, unit: unitOf(S.view, s.n),
    key: (n.duo ? ['both', 'me', 'wife'] : ['me']).filter(k => s[k]).map(k => ({ col: th[k], text: w[k] + '  ' + s[k] })),
  }));
}
// the same picture as a PNG, made once for each look of the map (a second press, or the press after the finger went down, waits for nothing)
let pngKey = '', pngP = null;
function minePng() {
  const key = JSON.stringify([S.view, S.lang, MINE.duo, MINE.a, MINE.b, [...MINE.marks]]);
  if (key !== pngKey || !pngP) { pngKey = key; pngP = minePicture().then(c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png'))); pngP.catch(() => { pngKey = ''; }); }
  return pngP;
}
/* short links (site.js shortLinks): the one link button, "Get your link", sends the map and its picture to the site's server, which
   answers with <site>/m/<id> and a token that stays in this browser; after that, every change of the map updates the same link a few
   seconds later, until "Delete". The requests themselves are in mine.js. Nothing is sent before the button is pressed. When no short
   link can be made (offline, a refused map, a server that is down or full), the long link is copied instead and a note says so. */
const SL = { link: MODE === 'make' && SITE.shortLinks ? M.loadLink() : null, busy: false, saving: false, failed: false, again: false, timer: 0, sure: 0 };
const shortEnd = () => SITE.shortLinks.endpoint.replace(/\/$/, '');
// the picture of the link preview: the same as "Save image", at 1200 x 630 (half the size of the saved file)
async function shortPng() {
  try {
    const big = await minePicture(), c = el('canvas'); c.width = 1200; c.height = 630;
    c.getContext('2d').drawImage(big, 0, 0, 1200, 630);
    const png = await new Promise(ok => c.toBlob(ok, 'image/png'));
    return png && png.size <= 440 * 1024 ? png : null; // (a server takes at most 450 KB; without a picture the preview is the site's cover)
  } catch (e) { return null; }
}
async function shortLink(btn) {
  const m = t.mine;
  if (SL.link) { M.track('short_copy'); return copy(SL.link.url, () => flash(btn)); }
  if (SL.busy) return;
  if (!MINE.marks.size) return postNote(m.start(MINE.duo)); // (an empty map has nothing to share yet)
  SL.busy = true; btn.setAttribute('aria-busy', 'true'); shortRender();
  const sent = M.encode(MINE); let r = null;
  try { r = await M.sendLink(shortEnd(), null, { st: MINE, view: S.view, lang: S.lang, png: await shortPng() }); } catch (e) { }
  SL.busy = false; btn.removeAttribute('aria-busy');
  if (r && r.ok && r.data && r.data.id) {
    SL.link = { id: r.data.id, token: r.data.token, url: r.data.url }; SL.sent = sent; M.saveLink(SL.link); M.track('short_create');
    shortRender(); copy(SL.link.url, () => flash(btn));
    if (M.encode(MINE) !== sent) shortSoon(); // (a place marked while it was being made)
  } else { // no short link: the long link, which needs no server, is copied instead
    shortRender(); M.track('share_copy');
    copy(M.shareUrl(MINE), () => flash(btn)); postNote(r && r.status === 400 ? m.shortBad : m.shortFallback);
  }
}
// a change of the map: saved to the link 2.5 seconds after the last one (an empty map is not sent: the link keeps the last one)
function shortSoon() {
  if (!SL.link || M.encode(MINE) === SL.sent) return;
  clearTimeout(SL.timer); SL.timer = setTimeout(shortSave, 2500);
}
async function shortSave() {
  if (!SL.link || !MINE.marks.size) return;
  if (SL.saving) { SL.again = true; return; }
  const sent = M.encode(MINE), link = SL.link; let r = null;
  SL.saving = true; SL.failed = false; shortRender();
  try { r = await M.sendLink(shortEnd(), link, { st: MINE, view: S.view, lang: S.lang, png: await shortPng() }); } catch (e) { }
  SL.saving = false;
  if (r && r.ok) SL.sent = sent;
  else if (r && M.linkGone(r.status)) { if (SL.link === link) { SL.link = null; M.saveLink(null); postNote(t.mine.shortGone); } }
  else SL.failed = true;
  shortRender();
  if (SL.again) { SL.again = false; shortSoon(); }
}
function shortDelete(b) { // two taps, as "Start over"
  if (!SL.sure) { SL.sure = setTimeout(() => { SL.sure = 0; shortRender(); }, 3000); b.textContent = t.mine.shortDeleteSure; return; }
  clearTimeout(SL.sure); SL.sure = 0; clearTimeout(SL.timer);
  const link = SL.link;
  M.dropLink(shortEnd(), link).catch(() => false).then(ok => {
    if (ok && SL.link === link) { SL.link = null; M.saveLink(null); M.track('short_delete'); postNote(t.mine.shortDeleted); }
    else if (!ok) postNote(t.mine.shortDeleteFail);
    shortRender();
  });
}
// the button and the line under the buttons: before a link, what a short link does; after, the link, its state and "Delete"
function shortRender() {
  const b = $('#actshort'), line = $('#short'), m = t.mine; if (!b || !line) return;
  if (b.textContent !== m.copied) b.textContent = SL.busy ? m.shortMaking : SL.link ? m.shortCopy : m.shortGet;
  $('#acts .priv').hidden = !!SL.link; line.hidden = !SL.link; line.textContent = '';
  const ed = $('#editln'), fl = $('#fulllink'); if (fl) fl.hidden = !!SL.link; // (the full link is the way to upload nothing: a link made, it has no point)
  if (ed) { ed.hidden = !SL.link; ed.textContent = ''; }
  if (!SL.link) return;
  // this browser can change the link; the private edit link lets any other browser do the same: copy it, or send it to yourself
  if (ed) {
    const cp = el('button', '', m.editCopy); cp.type = 'button'; cp.id = 'editcopy'; cp.onclick = () => { M.track('short_edit_copy'); copy(M.editUrl(SL.link), () => flash(cp)); };
    const sd = el('button', '', m.editSend); sd.type = 'button'; sd.onclick = () => sendEdit();
    // one line each: the app's browser (if it is one), what this browser can do, and why and how to keep the edit link. Its button says
    // "Copy edit link", never just "Copy": beside the big "Copy link" it must not be taken for the link to share
    const sv = el('span', 'sv', m.saveEdit + (S.lang === 'zh' ? '' : ' ')); sv.append(cp, ' · ', sd); // (no space after a Chinese colon)
    if (inApp) ed.append(el('span', 'app', m.inApp));
    ed.append(el('span', 'ok', m.canEdit), sv);
  }
  const a = el('a', '', SL.link.url.replace(/^https?:\/\//, '')); a.href = SL.link.url; a.target = '_blank'; a.rel = 'noopener';
  line.append(a, el('span', '', '·'));
  if (SL.failed) { const r = el('button', '', m.shortRetry); r.type = 'button'; r.onclick = () => shortSave(); line.append(r); }
  else line.append(el('span', 'st', SL.saving ? m.shortSaving : m.shortLine));
  const d = el('button', '', SL.sure ? m.shortDeleteSure : m.shortDelete); d.type = 'button'; d.id = 'shortdel'; d.onclick = () => shortDelete(d);
  line.append(el('span', '', '·'), d);
}
// "Send to myself": a phone's share sheet (Notes, Mail, a chat with yourself), or else a new e-mail to fill in the address
function sendEdit() {
  const m = t.mine, body = m.mailBody(M.editUrl(SL.link), SL.link.url);
  M.track('short_edit_send');
  if (phone() && navigator.share) { navigator.share({ title: m.mailSubject, text: body }).catch(() => { }); return; }
  location.href = 'mailto:?subject=' + encodeURIComponent(m.mailSubject) + '&body=' + encodeURIComponent(body);
}
// Inside the browser of an app (X, WeChat, Xiaohongshu, Instagram, Facebook, TikTok, LINE): what is stored there stays in that app
const inApp = /\b(Twitter|FBAN|FBAV|Instagram|MicroMessenger|xhsdiscover|XiaoHongShu|musical_ly|BytedanceWebview|Line\/)/i.test(navigator.userAgent || '');
// A private edit link opened here: the page asks the server whether the token is right (an update with the map as it is, which
// changes nothing), then keeps it in this browser with the map as the draft, and opens the maker.
async function claimKey(token) {
  const m = t.mine, link = { id: LINKED.id, token, url: location.origin + location.pathname }, have = M.loadLink();
  let r = have && have.id === link.id && have.token === token ? { ok: true, mine: true } : null; // (this browser has it already: its own draft opens)
  if (!r) try { r = await M.sendLink(shortEnd(), link, { st: LINKED.st, view: LINKED.view || S.view, lang: LINKED.lang || S.lang, png: null }); } catch (e) { }
  if (r && r.ok) {
    if (!r.mine) { M.adopt(LINKED.st, link); M.track('short_claim'); }
    try { sessionStorage.setItem('been.claimed', !r.mine && M.hasPrev() ? 'aside' : '1'); } catch (e) { } // (aside: the map this browser had was put aside)
    return location.assign(new URL('#make', document.baseURI).href);
  }
  if (r && (r.status === 401 || r.status === 403)) return postNote(m.keyBad);
  const again = el('button', 'go', m.keyRetry); again.type = 'button'; again.onclick = () => { $('#toast').hidden = true; claimKey(token); };
  postNote(m.keyFail, again);
}
async function saveImage() {
  M.track('share_image');
  await M.download(await minePicture(), t.mine.file);
}
// A note at the foot of the screen, over everything (it moves nothing): a few words, and a link or a button when there is something to do
function postNote(msg, act) {
  let b = $('#toast');
  if (!b) { b = el('div'); b.id = 'toast'; b.setAttribute('role', 'status'); document.body.append(b); }
  clearTimeout(postNote.t); b.textContent = ''; b.append(el('span', '', msg));
  if (act) b.append(act);
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = () => { b.hidden = true; }; b.append(x);
  b.hidden = false;
  // it stays until it has been seen for a while (X opens in another tab: the note waits for the reader to come back)
  const wait = () => { postNote.t = setTimeout(() => { if (document.hidden) return wait(); b.hidden = true; }, 7000); };
  if (document.hidden) addEventListener('visibilitychange', function v() { if (!document.hidden) { removeEventListener('visibilitychange', v); wait(); } }); else wait();
}
const phone = () => matchMedia('(hover: none) and (pointer: coarse)').matches;
// "Post on X": a picture of the map, one short line, and the address of the maker (never the long link of this map: "Copy link" has that).
// On a phone the share sheet sends the picture and the words together (X is one of its apps). On a computer X's compose box cannot
// take a picture, so the picture goes on the clipboard to be pasted in (or into Downloads where that is not allowed), and a box on the
// page says so, with the button that opens X (so the note is read before the new tab hides this one).
let posting = false;
async function postX(btn) {
  if (posting) return;
  posting = true; btn.setAttribute('aria-busy', 'true');
  M.track('share_x');
  const m = t.mine, p = M.xPost(m.xLine(MINE.duo), M.makeUrl(), SITE.credit && SITE.credit.handle), png = minePng();
  try {
    if (phone() && navigator.canShare && window.File) {
      const blob = await png, file = new File([blob], m.file, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        const send = () => navigator.share({ files: [file], text: p.share });
        try { await send(); } catch (e) {
          // the picture took longer than the browser lets a press count: the next press shares at once
          if (e && e.name === 'NotAllowedError') { const go = el('button', 'go', m.xShare); go.type = 'button'; go.onclick = () => { $('#toast').hidden = true; send().catch(() => { }); }; postNote(m.xReady, go); }
        }
        return;
      }
    }
    // the clipboard is asked for at once, while the press still counts, and handed the picture when it is ready
    let copied;
    try {
      if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write || (ClipboardItem.supports && !ClipboardItem.supports('image/png'))) throw new Error('no image clipboard');
      copied = navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(() => true, () => false);
    } catch (e) { copied = Promise.resolve(false); }
    const ok = await copied;
    if (!ok) await M.download(await png, m.file);
    xBox(await png, ok, p.intent); // nothing has left the page yet: X opens from the box, where the note is seen
  } catch (e) { console.error(e); }
  finally { posting = false; btn.removeAttribute('aria-busy'); }
}
// On a computer: a small box over the page before X opens. The picture (small), what happened to it (copied: paste it with ⌘V or
// Ctrl+V; or downloaded: attach it), and one button that opens X's compose box in a new tab. Esc or × closes it; nothing moves.
function xBox(png, copied, intent) {
  let d = $('#xbox');
  if (!d) {
    d = el('dialog'); d.id = 'xbox';
    const x = el('button', 'x', '×'); x.type = 'button'; x.onclick = () => d.close();
    const a = el('a', 'pri'); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.onclick = () => d.close();
    d.append(x, el('h2'), el('img'), el('p'), a); document.body.append(d);
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); // (a click outside the box)
    d.addEventListener('close', () => { const i = d.querySelector('img'); if (i.src) URL.revokeObjectURL(i.src); i.removeAttribute('src'); });
  }
  const m = t.mine, key = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘V' : 'Ctrl+V', img = d.querySelector('img');
  d.querySelector('.x').setAttribute('aria-label', t.close); d.querySelector('h2').textContent = m.xTitle;
  img.src = URL.createObjectURL(png); img.alt = ''; img.width = 400; img.height = 210;
  d.querySelector('p').textContent = copied ? m.xCopied(key) : m.xSaved;
  const a = d.querySelector('a'); a.href = intent; a.textContent = m.xOpen;
  if (!d.open) d.showModal();
  a.focus();
}
// the link-preview picture of make/ (tools only: __been.coverMake() in a 1200x630 window)
async function coverMake(url) {
  const keep = MINE;
  MINE = M.blank();
  for (const [b, ids] of [[3, 'USA CHN JPN FRA ITA MEX CAN GBR ESP THA ISL'], [1, 'DEU KOR PER AUS EGY'], [2, 'GRC PRT VNM NOR MAR']]) for (const id of ids.split(' ')) MINE.marks.set(id, b);
  const z = T.zh, e = T.en;
  const pic = await picture(th => ({
    kicker: url || siteUrl(), url: '', title: z.mine.coverTitle, sub: e.mine.coverTitle.toUpperCase(),
    key: [['both', z.mine.word.both + ' · ' + e.mine.word.both], ['me', '我 · Me'], ['wife', 'Ta · My +1']].map(k => ({ col: th[k[0]], text: k[1] })),
  }));
  MINE = keep; if (map) map.setStyle(mapStyle());
  return pic.toDataURL('image/jpeg', 0.9);
}
// the parts of the page that only a visitor's map has: built once
function setupMine() {
  document.body.classList.add('mine', MODE === 'make' ? 'mk' : 'mv');
  const side = $('#side');
  if (MODE === 'view') {
    M.track(LINKED ? 'view_short' : 'view_shared');
    // (on a short link's page the maker is at the map page's own address, /trip/#make, not at this one)
    const goMake = () => { if (LINKED) location.assign(new URL('#make', document.baseURI).href); else location.hash = 'make'; };
    const cta = el('div'); cta.id = 'cta';
    const a = el('button', 'pri'); a.type = 'button'; a.id = 'ctamake'; a.onclick = goMake;
    const b = el('button'); b.type = 'button'; b.id = 'ctaremix';
    b.onclick = OWN ? goMake : () => { M.adopt(MINE); M.track('remix'); try { sessionStorage.setItem('been.remixed', '1'); } catch (e) { } goMake(); }; // (the maker of a short link edits the map itself: it is the draft in this browser)
    cta.append(a, b);
    if (LINKED && SITE.shortLinks && !OWN) cta.append(el('p', 'own', '')); // "Made this? Open your private edit link…": under a line, apart from "Copy & edit"
    side.prepend(cta);
    if (KEYIN) claimKey(KEYIN);
    return;
  }
  try { if (!sessionStorage.getItem('been.mo')) { sessionStorage.setItem('been.mo', '1'); M.track('make_open'); } remixNote = sessionStorage.getItem('been.remixed') === '1' ? 'remix' : ''; sessionStorage.removeItem('been.remixed'); const cl = sessionStorage.getItem('been.claimed'); if (cl) { sessionStorage.removeItem('been.claimed'); if (cl === 'aside') remixNote = 'claim'; setTimeout(() => postNote(t.mine.claimed)); } } catch (e) { M.track('make_open'); }
  asked = M.hasDraft();
  // the head of the panel: the first question (one person or two?), and once it is answered, in the same box of the same
  // height, the switch between the two with "Start over" beside it, and the names
  const mk = $('#mk'), q = el('div'), done = el('div');
  q.id = 'mkq'; done.id = 'mkset';
  const qa = el('div', 'qa'); q.append(el('p', 'q'), qa);
  for (const d of [false, true]) { const x = el('button'); x.type = 'button'; x.dataset.duo = d ? '1' : ''; x.onclick = () => answer(d); qa.append(x); }
  const row = el('div', 'mkrow'), seg = el('span', 'segs'); seg.setAttribute('role', 'radiogroup');
  for (const d of [false, true]) {
    const x = el('button'); x.type = 'button'; x.dataset.duo = d ? '1' : ''; x.setAttribute('role', 'radio');
    x.onclick = () => { if (MINE.duo === d) return; MINE.duo = d; M.saveDraft(MINE); mkKey = ''; update(); };
    seg.append(x);
  }
  const clear = el('button', 'go'); clear.type = 'button'; clear.id = 'mkclear';
  let sure = 0; clear.onclick = () => { // two taps: the marks, the names and the answer go; the first question comes back
    if (!sure) { sure = setTimeout(() => { sure = 0; clear.textContent = '↺ ' + t.mine.clear; }, 3000); clear.textContent = t.mine.clearSure; return; }
    clearTimeout(sure); sure = 0; clear.textContent = '↺ ' + t.mine.clear;
    closePop(true); MINE = M.blank(); M.dropDraft(); M.dropPrev(); remixNote = ''; asked = false; select(null); mkKey = ''; update();
  };
  row.append(seg, clear);
  const nms = el('div', 'nms'); done.append(row, nms); mk.append(q, done);
  if (SITE.shortLinks) { done.append(el('p', 'nmhint')); mk.classList.add('hint'); } // names go into the preview of a short link: say so under them
  for (const k of ['a', 'b']) {
    const w = el('label', 'nm'); w.id = 'nm-' + k;
    const i = el('input'); i.id = 'name-' + k; i.type = 'text'; i.maxLength = M.NAME_MAX * 2; i.autocomplete = 'off'; i.spellcheck = false; i.value = MINE[k];
    i.oninput = () => { MINE[k] = M.clean(i.value); M.saveDraft(MINE); update(); };
    i.onchange = () => { i.value = MINE[k]; };
    w.append(el('i', 'sw w-' + (k === 'a' ? 'me' : 'wife')), i); nms.append(w);
  }
  // the side: a search box over the list; at the end of the list the template and the credit; the actions at the bottom, and one line on privacy
  const find = el('div'); find.id = 'find';
  const fq = el('input'); fq.id = 'findq'; fq.type = 'search'; fq.autocomplete = 'off'; fq.oninput = () => { mkList(); findUp(); };
  // a phone: the bar at the bottom (and the keyboard) cover the lower part of the screen; when the first place found would be under
  // them, the box goes up to just under the map, with what it found below it (the list keeps a screen's height while searching)
  const findUp = () => {
    const r = $('#list').firstElementChild, acts = $('#acts'), vv = window.visualViewport; if (!narrow.matches || !r) return;
    const floor = Math.min(acts && !acts.classList.contains('empty') ? acts.getBoundingClientRect().top : innerHeight, vv ? vv.offsetTop + vv.height : innerHeight);
    const st = $('#stage'), cs = getComputedStyle(st), ceil = cs.position === 'sticky' ? parseFloat(cs.top) + st.offsetHeight : $('#top').getBoundingClientRect().bottom; // (on a phone the map stays at the top, under the top bar)
    if (r.getBoundingClientRect().bottom > floor - 8) scrollBy(0, fq.getBoundingClientRect().top - ceil - 8);
  };
  fq.addEventListener('focus', () => setTimeout(findUp, 350)); // (after the keyboard is up)
  find.append(fq); $('#list').before(find);
  const foot = el('p'); foot.id = 'mkfoot';
  const dev = el('a'); dev.id = 'mkdev'; dev.href = 'https://github.com/yizhouyu/scratch-map'; dev.target = '_blank'; dev.rel = 'noopener';
  foot.append(dev);
  if (SITE.credit) { const c = el('span'); c.id = 'mkcredit'; const a = el('a', '', '@' + SITE.credit.handle); a.href = SITE.credit.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.append(' · ', el('span', 'by'), ' ', a); foot.append(c); }
  const acts = el('div'); acts.id = 'acts';
  // one link button: "Copy link" (the long link), or with short links "Get your link" (the short one) in its place
  for (const [id, fn] of [SITE.shortLinks ? ['actshort', b => shortLink(b)] : ['actcopy', b => copyLink(b)], ['actimg', () => saveImage()], ['actx', b => postX(b)]]) {
    const b = el('button', id === 'actcopy' || id === 'actshort' ? 'pri' : ''); b.type = 'button'; b.id = id; b.onclick = () => fn(b); acts.append(b);
    if (id === 'actx') b.onpointerdown = () => { minePng().catch(() => { }); }; // the picture is started as the finger or the button goes down, so that it is ready by the press
  }
  acts.append(el('p', SITE.shortLinks ? 'priv wrap' : 'priv'));
  if (SITE.shortLinks) { const sl = el('p', 'priv'); sl.id = 'short'; sl.hidden = true; const ed = el('p', 'priv wrap'); ed.id = 'editln'; ed.hidden = true; acts.append(sl, ed); SL.sent = M.encode(MINE); } // (the map as it opens counts as saved: the next change is sent)
  if (SITE.shortLinks && SITE.shortLinks.fullLink) { // (optional, off) a quiet line of words under the buttons: the long link, nothing uploaded
    const fl = el('p', 'priv'), b = el('button'); fl.id = 'fulllink'; b.type = 'button'; b.onclick = () => copyLink(b); fl.append(b); acts.append(fl);
  }
  side.append(foot, acts);
  if (window.ResizeObserver) new ResizeObserver(() => document.body.style.setProperty('--acts-h', acts.offsetHeight + 'px')).observe(acts); // (a phone: the page keeps room for the bar)
  // the card over the map
  const pp = el('div'); pp.id = 'pop'; pp.hidden = true; pp.setAttribute('role', 'dialog');
  pp.addEventListener('keydown', e => { // Tab stays in the card; Esc closes it (the handler on the window)
    if (e.key !== 'Tab') return;
    const bs = [...pp.querySelectorAll('button')]; if (!bs.length) return;
    const k = bs.indexOf(document.activeElement), n = e.shiftKey ? (k <= 0 ? bs.length - 1 : k - 1) : (k + 1) % bs.length;
    e.preventDefault(); bs[n].focus({ preventScroll: true });
  });
  document.body.append(pp);
  pp.addEventListener('pointerdown', () => { if (pop) pop.down = true; });
  document.addEventListener('pointerdown', e => { // (a tap on the map is the map's own: another place moves the card there)
    if (!pop || pp.contains(e.target) || e.target === $('#map')) return;
    if (pop.from && pop.from.contains(e.target)) shut = performance.now(); // the button that opened it: a second tap closes it
    closePop();
  }, true);
  addEventListener('scroll', () => { if (pop) closePop(); }, { passive: true });
  side.addEventListener('scroll', () => { if (pop) closePop(); }, { passive: true }); // (a computer: the list scrolls in the panel)
}
// the answer to the first question, in the panel or in the card over the map
function answer(duo) {
  MINE.duo = duo; asked = true; M.saveDraft(MINE); mkKey = ''; update();
}
// pt: where the map was tapped (in the window); from: the button in the list that opened it (the card sits over that button instead)
function openPop(f, pt, from) { pop = { f, pt, from: from || null }; renderPop(); }
function closePop(keepSel) {
  if (!pop) return;
  const p = $('#pop'), had = p.contains(document.activeElement), from = pop.from;
  pop = null; p.hidden = true; p.textContent = '';
  if (had) (from && from.isConnected ? from : $('#map')).focus({ preventScroll: true });
  if (!keepSel) select(null);
}
// The card: the place (its flag on the world map), its capital on a line of its own, then "Who has been?" and one row of choices,
// in the words of the key and the list (Me · My +1 · Both, or the names). A choice is one line, never broken or cut: when the
// row has no room for them (long names on a phone), the choices go one under the other.
function renderPop() {
  const p = $('#pop'), f = pop.f, id = f.pid, n = names(), m = t.mine, w = mineWords(), can = !!id && editable(id), b = can ? bits(id) : 0;
  const focused = p.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  p.textContent = ''; p.setAttribute('aria-label', m.popLabel(fname(f)));
  // a press that began outside the card (the click that follows a tap on the map, when the card had to open over that spot) is not a choice
  const act = fn => e => { if (e.detail && pop && !pop.down) return; fn(); };
  const h = el('div', 'ph'), nm = el('b', 'pn');
  if (S.view === 'world' && id && flag(id)) nm.append(flag(id));
  nm.append(fname(f)); nm.title = fname(f); h.append(nm);
  if (can && asked && b) { const c = el('button', 'pclr'); c.append(el('i', 'sw foil'), w.foil); c.type = 'button'; c.dataset.k = 'clear'; c.onclick = act(() => choose(id, 0)); h.append(c); } // "Not yet": takes it off
  p.append(h);
  if (f.cap) p.append(el('p', 'pcap', capLine(f, true)));
  const row = el('div', 'prow');
  const label = x => el('span', 'pl', x);
  if (!can) p.append(el('p', 'pnote', m.cant));
  else if (!asked) { // the first question, here too: the answer goes to the panel as well, and the choices for this place follow
    p.append(el('p', 'pq', m.ask));
    for (const d of [false, true]) { const x = el('button', 'po'); x.type = 'button'; x.dataset.k = 'q' + (+d); x.append(label(d ? m.duo2 : m.solo1)); x.onclick = act(() => answer(d)); row.append(x); }
    p.append(row);
  } else {
    if (n.duo) p.append(el('p', 'pq', m.who)); // (one person: one choice, "Been", which needs no question)
    const opts = n.duo ? [[1, 'me', w.me], [2, 'wife', w.wife], [3, 'both', w.both]] : [[1, 'me', w.me]];
    for (const [k, c, words] of opts) {
      const x = el('button', 'po k' + k + (b === k ? ' on' : '')); x.type = 'button'; x.dataset.k = k; x.setAttribute('aria-pressed', b === k ? 'true' : 'false');
      x.append(el('i', 'sw w-' + c), label(words)); x.onclick = act(() => choose(id, k));
      row.append(x);
    }
    p.append(row);
  }
  p.append(el('i', 'parr'));
  p.hidden = false;
  if ([...row.children].some(x => { const l = x.querySelector('.pl'); return l && l.getBoundingClientRect().right > x.getBoundingClientRect().right - 8; })) row.classList.add('col'); // (8px: the label keeps clear of the border)
  placePop();
  const fb = (focused && p.querySelector(`button[data-k="${focused}"]`)) || p.querySelector('button[aria-pressed="true"]') || p.querySelector('.po');
  if (fb) fb.focus({ preventScroll: true });
}
// The card sits above the place, with an arrow to it; when there is no room above, under it; when neither fits, as close as it can.
// Always inside the window: under the top bar, above the bar at the bottom (phone), 8px from the sides, never over the panel (computer).
// Opened from the list: over the button in the list, inside the panel (computer) or the window (phone).
function placePop() {
  const p = $('#pop'); if (!pop || p.hidden) return;
  const w = p.offsetWidth, h = p.offsetHeight, A = 12, a = pop.from && pop.from.getBoundingClientRect();
  const zone = a ? (narrow.matches ? { left: 0, right: innerWidth } : $('#side').getBoundingClientRect()) : $('#stage').getBoundingClientRect();
  const acts = $('#acts'), floor = narrow.matches && acts && !acts.classList.contains('empty') ? acts.getBoundingClientRect().top : innerHeight;
  const top = $('#top').getBoundingClientRect().bottom + 8, bottom = Math.min(innerHeight, floor) - 8;
  const L = Math.max(8, zone.left + 8), R = Math.min(innerWidth, zone.right) - 8, px = a ? a.left + a.width / 2 : pop.pt[0], y0 = a ? a.top : pop.pt[1], y1 = a ? a.bottom : pop.pt[1];
  let y, dir = 'up';
  if (y0 - A - h >= top) y = y0 - A - h;
  else if (y1 + A + h <= bottom) { y = y1 + A; dir = 'down'; }
  else { y = Math.max(top, Math.min(bottom - h, y0 - h / 2)); dir = ''; }
  const x = Math.max(L, Math.min(R - w, px - w / 2));
  p.style.left = Math.round(x) + 'px'; p.style.top = Math.round(y) + 'px'; p.dataset.dir = dir;
  p.style.setProperty('--ax', Math.round(Math.max(16, Math.min(w - 16, px - x))) + 'px');
}
// a choice in the card: that is who has been now (the same choice again: nobody); the card closes and a note over the map says it
function choose(id, k) {
  mark(id, k && bits(id) === k ? 0 : k);
  closePop(); toast(id);
}
// a small note over the map after a choice: the place and who has been to it now; it fades by itself
let toastT = 0;
function toast(id) {
  const n = $('#mktoast'), c = cat(id);
  n.textContent = ''; n.append(el('i', 'sw ' + (c ? 'w-' + c : 'foil')), el('span', '', name(id) + ' · ' + status(id)));
  n.hidden = false; n.classList.remove('out');
  clearTimeout(toastT); toastT = setTimeout(() => n.classList.add('out'), 1800);
}
function mineTexts() { // the words of the parts above, in the language of the page
  const m = t.mine, set = (s, v) => { const e = $(s); if (e) e.textContent = v; };
  set('#ctamake', m.make); set('#ctaremix', OWN ? m.editOwn : m.remix); set('#cta .own', m.madeThis); set('.nmhint', m.nameHint);
  if (MODE !== 'make' || !$('#mkq')) return; // (not built yet: the first words go up before the map has loaded)
  $('#mkq').hidden = asked; $('#mkset').hidden = !asked;
  set('#mkq .q', m.ask);
  for (const x of $('#mkq .qa').children) x.textContent = x.dataset.duo ? m.duo2 : m.solo1;
  const seg = $('#mk .segs'); seg.setAttribute('aria-label', m.peopleLabel);
  for (const x of seg.children) { const d = !!x.dataset.duo; x.textContent = d ? m.duo2 : m.solo1; x.classList.toggle('on', d === MINE.duo); x.setAttribute('aria-checked', d === MINE.duo ? 'true' : 'false'); }
  if ($('#mkclear').textContent !== m.clearSure) set('#mkclear', '↺ ' + m.clear);
  $('#nm-b').hidden = !MINE.duo;
  for (const k of ['a', 'b']) {
    const i = $('#name-' + k); i.placeholder = k === 'a' ? m.me : m.other; i.setAttribute('aria-label', k === 'a' ? m.nameA : m.nameB);
    if (document.activeElement !== i) i.value = MINE[k]; // (after "Start over" or "Bring back mine")
  }
  $('#findq').placeholder = m.find; $('#findq').setAttribute('aria-label', m.findLabel);
  set('#mkdev', m.template + ' ↗'); set('#mkcredit .by', t.madeBy);
  set('#actcopy', m.copy); set('#actimg', m.image); set('#actx', m.post); set('#fulllink button', m.fullLink); shortRender();
  actsState();
}
// Nothing marked yet (or the first question not answered): nothing to share. The three buttons are off and the line under them says
// why; on a phone the bar is not shown at all (it would cover the first question), and slides up over the page at the first mark.
function actsState() {
  const a = $('#acts'); if (!a) return;
  const empty = !asked || (!MINE.marks.size && !SL.link); // (a short link already made keeps its bar: it can still be deleted)
  for (const b of a.querySelectorAll('#actcopy, #actimg, #actx, #actshort, #fulllink button')) b.disabled = empty;
  a.classList.toggle('empty', empty); a.querySelector('.priv').textContent = empty ? t.mine.empty : SITE.shortLinks ? t.mine.privacyShort : t.mine.privacy;
}

/* ---------- start ---------- */
async function start() {
  if (qs.get('cover') === '1') document.body.classList.add('cover'); // the picture for link previews
  if (MINE) document.body.classList.add('mine', MODE === 'make' ? 'mk' : 'mv'); // (before the map loads: the bar above it is in place from the start)
  texts();
  $('#load').textContent = t.loading;
  let data;
  try {
    data = await Promise.all(['data/world.json?v=c3c1dedf', 'data/places.json?v=c3c1dedf', 'data/us-states.json?v=c3c1dedf', 'data/cn-provinces.json?v=c3c1dedf', 'data/capitals.json?v=c3c1dedf', 'data/aliases.json?v=c3c1dedf'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })));
  } catch (e) { $('#load').textContent = t.failed; console.error(e); return; }
  build(...data);
  if (S.sel && !(P.has(S.sel) && scenes[S.view].byPid.has(S.sel))) S.sel = null;
  if (MINE) setupMine();
  if (S.sel && info(S.sel).st && !shown(S.sel)) { S.year = ''; S.only = ''; S.me = S.wife = true; } // a link to a place must be able to show it
  const tip = $('#tip');
  map = createMap($('#map'), {
    reduced,
    pad: () => narrow.matches ? { t: 8, r: 8, b: $('#legend').offsetHeight + 6, l: 8 } : { t: 72, r: 30, b: 76, l: 30 },
    onPick: (f, at) => { // a tap on the selected place, or on the sea, takes the selection off
      lastPick = performance.now(); tip.hidden = true;
      if (f && f.part) f = scenes[S.view].byPid.get(f.pid);
      if (MODE === 'make') { // making: a tap opens the card over the map for that place; nothing is marked until a choice in it
        if (!f || (pop && pop.f === f)) { closePop(); select(null); return; }
        const r = $('#map').getBoundingClientRect();
        select(f.pid, false, f); openPop(f, [r.left + at[0], r.top + at[1]]);
        return;
      }
      if (!f || f === picked) select(null); else { select(f.pid, false, f); if (f.pid) track('open_place', { code: f.pid, view: S.view, via: 'map' }, [f.pid]); }
    },
    onHover: (f, p) => {
      map.setHover(f || null);
      if (!f || !p || pop) { tip.hidden = true; return; } // (no name under the pointer while the card is open)
      const ok = f.pid && shown(f.pid);
      tip.textContent = fname(f) + (MINE && f.pid ? ' · ' + status(f.pid) : ok ? '' : ' · ' + t.notYet);
      tip.hidden = false;
      const w = tip.offsetWidth, st = map.state();
      tip.style.left = Math.max(6, Math.min(st.cw - w - 6, p[0] + 14)) + 'px'; tip.style.top = Math.max(6, p[1] - 30) + 'px';
    },
    onMove: () => { if (pop) closePop(); }, // dragging or zooming the map closes the card (the place moves away from it)
  });
  fitStage();
  map.setScene(scenes[S.view]);
  searchUi();
  $('#load').hidden = true;
  update();
  if (S.sel) select(S.sel, true); else play(2600);
  visit({ lang: S.lang, entry: MODE === 'make' ? 'maker' : MODE === 'view' ? 'shared' : ['v', 'sel', 'who', 'only', 'y'].some(k => qs.get(k)) ? 'state' : 'plain' });

  for (const v of ['world', 'us', 'cn']) $('#t-' + v).onclick = () => setView(v);
  $('#zi').onclick = () => map.zoom(1.6); $('#zo').onclick = () => map.zoom(1 / 1.6); $('#zh').onclick = () => { select(null); map.home(); };
  for (const p of ['me', 'wife']) $('#p-' + p).onclick = () => { // at least one person stays on: the last one cannot be switched off
    if (S[p] && !S[p === 'me' ? 'wife' : 'me']) return; // (it used to switch both back on, which also undid the year and the kind picked)
    S[p] = !S[p];
    track('toggle_person', { person: p, on: S[p] ? 'on' : 'off' }, [p, S[p] ? 'on' : 'off']); // the state after the press
    if (S.only && S.only !== 'both' && !S[S.only]) S.only = '';
    refilter();
  };
  $('#year').onchange = e => { S.year = e.target.value; track('pick_year', { year: S.year || 'all', view: S.view }, [S.year || 'all']); refilter(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#about').open) { if (pop) closePop(); else if (picked) closeCard(); } });
  $('#lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; store.set('been.lang', S.lang); track('switch_lang', { to: S.lang }, [S.lang]); update(); if ($('#about').open) about(); };
  $('#theme').onclick = () => { const n = themeName() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; store.set('theme', n); update(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => update());
  narrow.addEventListener('change', () => { closePop(); update(); map.refit(); });
  short.addEventListener('change', () => { update(); map.refit(); });
  addEventListener('resize', () => { fitCta(); fitTitle(); if (narrow.matches) fitStage(); placeCard(); if (pop) closePop(); });
  addEventListener('scroll', () => { if (!$('#card').hidden) placeCard(); }, { passive: true });
  const about = () => { // the names go in as text: escaped before they meet the markup of the About box
    const n = MINE && names(), esc = x => String(x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const mm = moreMaps().map(x => `<a href="${esc(x.href)}">${esc(x[S.lang] || x.en)}</a>`).join(' · ');
    $('#aboutbody').innerHTML = (MINE ? t.mine.aboutHtml(esc(n.A), esc(n.B), n.duo, !!SITE.shortLinks) : t.aboutHtml) + (mm ? `<p>${t.moreMaps}${S.lang === 'zh' ? '：' : ': '}${mm}</p>` : '') + (configured ? t.aboutStats : ''); $('#aboutx').setAttribute('aria-label', t.close);
    if (feedbackOn()) { // the last line of About: feedback (every width; the top-bar button is there only from 900 px)
      const f = el('p', 'fbl'), b = el('button', '', t.feedback); b.type = 'button'; b.onclick = () => { $('#about').close(); feedback(); };
      f.append(t.fbLine + (S.lang === 'zh' ? '' : ' '), b); $('#aboutbody').append(f);
    }
  };
  $('#fbb').onclick = () => feedback();
  $('#aboutb').onclick = () => { track('open_about', { from: 'nav' }, ['nav']); about(); $('#about').showModal(); };
  $('#aboutx').onclick = () => $('#about').close();
  $('#share').onclick = () => { // the address already carries the map, the place and the switch (a visitor's map: the link to share it)
    if (MINE) return copyLink($('#share'));
    track('copy_link', { scope: 'view' }, ['view']);
    copy(shareUrl('link'), () => { $('#share').textContent = t.copied; setTimeout(() => { $('#share').textContent = t.share; }, 1600); });
  };
  addEventListener('hashchange', () => { if (M.decode(location.hash) || /^#make$/.test(location.hash) || MODE !== 'own') location.reload(); });
  $('#about').addEventListener('click', e => { if (e.target === $('#about')) $('#about').close(); });
  // links that leave the page, and the buttons that pass the map on
  const outbound = e => {
    const a = e.target.closest && e.target.closest('a'); if (!a) return;
    if (a.classList.contains('vl')) track('open_vlog', { code: S.sel, view: S.view }, [S.sel]);
    else if (a.id === 'xpost') track('share_x', { scope: 'view', view: S.view }, ['view']);
    else if (a.closest('#credit, #mkcredit')) track('follow_x', { where: 'page' });
    else if (a.id === 'srca') track('make_your_own');
    else if (a.id === 'mkcta') track('make_your_own', { from: 'top' }, ['top']);
  };
  document.addEventListener('click', outbound); document.addEventListener('auxclick', e => { if (e.button === 1) outbound(e); });
  document.fonts && document.fonts.ready.then(() => { map.redraw(); fitCta(); fitTitle(); });
  window.__been = { S, scenes, info, cur, stats, map, P, select, MODE, mine: () => MINE, M, coverMake }; // for tests
}
start();
