import { TRIPS } from './visited.js?v=8f657f29';
import { T } from './i18n.js?v=8f657f29';
import { decodeWorld, decodeStates, worldScene, usScene, cnScene, km2, neighbours } from './geo.js?v=8f657f29';
import { createMap } from './map.js?v=8f657f29';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
const qs = new URLSearchParams(location.search);
const S = {
  lang: ['zh', 'en'].includes(qs.get('lang')) ? qs.get('lang') : (store.get('been.lang') || ((navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en')),
  view: ['us', 'cn'].includes(qs.get('v')) ? qs.get('v') : 'world',
  who: ['me', 'wife'].includes(qs.get('who')) ? qs.get('who') : 'both', // both of us (default) | only me | only my wife
  year: /^\d{4}$/.test(qs.get('y') || '') ? qs.get('y') : '',           // '' = all time
  sel: qs.get('sel') || null,
};
if (!T[S.lang]) S.lang = 'en';
let t = T[S.lang];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.get('still') === '1';
const touch = matchMedia('(pointer: coarse)').matches;
const narrow = matchMedia('(max-width: 760px), (max-height: 559px)'); // one column: phones, and any short screen (a phone on its side)

// Canvas colours. The page chrome uses the site's tokens (style.css); the foil and the reveal colours live here.
const THEMES = {
  light: {
    name: 'light', sea: '#EEF1F6', border: 'rgba(255,255,255,.92)', ink: '#0B0D12', halo: '#FFFFFF', frame: '#C3C9D4', dash: '#9AA2B1', dotRing: '#FFFFFF',
    foil: ['#C6A04A', '#EBD793', '#B88E3A', '#F4E6B6', '#C29A45', '#E3C97F', '#B38937'], speck: 0.17, glow: 0,
    pal: ['#1E45FF', '#EE4A2E', '#0C9B6A', '#D4329A', '#7A3FF2', '#0892AB', '#1F2937', '#65A30D'],
  },
  dark: {
    name: 'dark', sea: '#0A0B0E', border: 'rgba(10,11,14,.95)', ink: '#F3F5F9', halo: '#0A0B0E', frame: '#2E333D', dash: '#5A616E', dotRing: '#0A0B0E',
    foil: ['#6A5120', '#A98839', '#56411A', '#C6A555', '#6E5522', '#9B7C35', '#4E3B17'], speck: 0.24, glow: 12,
    pal: ['#6F8BFF', '#FF7A5C', '#3DDC97', '#FF6FC1', '#A98BFF', '#35C9DD', '#E5E7EB', '#B4E04B'],
  },
};
const themeName = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const FONT = '"Archivo","PingFang SC","Hiragino Sans GB","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif';
// Natural Earth shapes that are not in the country list
const EXTRA = { 'France (overseas)': '法国海外省', 'Somaliland': '索马里兰', 'N. Cyprus': '北塞浦路斯', 'S. Geo. and the Is.': '南乔治亚和南桑威奇群岛', 'Fr. S. Antarctic Lands': '法属南部领地', 'Heard I. and McDonald Is.': '赫德岛和麦克唐纳群岛', 'Indian Ocean Ter.': '印度洋领地', 'Siachen Glacier': '锡亚琴冰川' };

/* ---------- model ---------- */
const P = new Map();          // place id -> { id, zh, en, kind: 'country' | 'state' | 'province', un, ab }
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
function info(id) { // all time: used for colours and the order of the opening animation
  if (cache.has(id)) return cache.get(id);
  const v = visitsAll(id), o = { st: v.length ? 1 : 0, kind: kindOf(v), v, first: v.length ? v[0].key : '9999-99' };
  cache.set(id, o); return o;
}
// What counts right now: the chosen year (a trip counts for every year it touched; undated rows only for "all time")
const inYear = r => !S.year || (!r.home && !!r.when && r.when.slice(0, 4) <= S.year && (r.to || r.when).slice(0, 4) >= S.year);
const curCache = new Map();
function cur(id) {
  const key = id + '|' + S.year;
  if (!curCache.has(key)) { const v = info(id).v.filter(inYear); curCache.set(key, { v, kind: kindOf(v) }); }
  return curCache.get(key);
}
// ...and the chosen view: places both of us have been to (together or not), or only one of us
const shown = id => { const k = cur(id).kind; return S.who === 'both' ? k === 'tog' || k === 'each' : k === S.who; };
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
  const st = $('#stage');
  for (const k in scenes) scenes[k].focus = narrow.matches && scenes[k].main ? scenes[k].main : null;
  if (!narrow.matches || document.body.classList.contains('cover')) { st.style.height = ''; return; }
  const sc = scenes[S.view], b = sc.focus || [0, 0, sc.W, sc.H], w = st.clientWidth - 20, h = w * (b[3] - b[1]) / (b[2] - b[0]) + $('#legend').offsetHeight + 26;
  st.style.height = Math.round(Math.max(150, Math.min(h, innerHeight * (innerHeight < 700 ? 0.3 : S.view === 'cn' ? 0.42 : 0.36)))) + 'px';
  document.documentElement.style.setProperty('--strip', st.style.height);
}
function build(world, places, states, china) {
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
  colourize(w.feats, neighbours(wg));
  for (const f of w.feats) if (f.part) f.ci = main.get(f.pid).ci;
  const terr = wg.filter(g => TERR[pidOf(g)] === 'USA').map(g => Object.assign({}, g, { meta: { cap: (states.terr || {})[pidOf(g)] } }));
  const u = usScene(sg, terr);
  for (const f of u.feats) f.pid = isUs(f.key) ? f.key : byN.get(f.key);
  const adj = neighbours(sg), at = new Map(u.feats.map((f, i) => [f.key, i]));
  colourize(u.feats, u.feats.map(f => { const i = sg.findIndex(g => g.key === f.key); return i < 0 ? new Set() : new Set([...adj[i]].map(j => at.get(sg[j].key))); }));
  const cg = decodeStates(china), c = cnScene(cg, china.dash, china.q);
  for (const f of c.feats) f.pid = f.key;
  colourize(c.feats, neighbours(cg));
  u.dotsAll = c.dotsAll = true;
  scenes.world = w; scenes.us = u; scenes.cn = c;
  for (const sc of [w, u, c]) sc.byPid = new Map(sc.feats.filter(f => f.pid && !f.part).map(f => [f.pid, f]));
}
// Give every visited shape a colour index: never the colour of a visited neighbour, and the colour used least so far,
// so that two places share a colour only when there are more places than colours. Colours carry no meaning.
function colourize(feats, adj) {
  const n = THEMES.light.pal.length, used = new Array(n).fill(0);
  // the largest shapes choose first, so the ones the eye compares across the map get different colours
  const order = feats.map((f, i) => i).filter(i => feats[i].pid && !feats[i].part && info(feats[i].pid).st).sort((a, b) => feats[b].area - feats[a].area);
  for (const i of order) {
    const near = new Set([...adj[i]].map(j => feats[j] && feats[j].ci).filter(c => c != null));
    let best = -1;
    for (let c = 0; c < n; c++) if (!near.has(c) && (best < 0 || used[c] < used[best])) best = c;
    if (best < 0) best = used.indexOf(Math.min(...used));
    feats[i].ci = best; used[best]++;
  }
}

/* ---------- numbers ---------- */
function stats() {
  // `n` counts what is lit: the chosen view in the chosen year; `together` is how many of those we went to together
  const sc = scenes[S.view], every = sc.feats.filter(f => f.pid && shown(f.pid)), lit = every.filter(f => !f.part);
  const together = f => cur(f.pid).kind === 'tog';
  if (S.view === 'world') {
    const un = lit.filter(f => P.get(f.pid).un).length;
    return { n: lit.length, together: lit.filter(together).length, un, pct: (un / 193 * 100).toFixed(1), land: Math.round(every.reduce((a, f) => a + f.km2, 0) / landAll * 100) };
  }
  if (S.view === 'cn') return { n: lit.length, together: lit.filter(together).length, pct: Math.round(lit.length / 34 * 100) };
  const state = f => isUs(f.pid) && f.pid !== 'US-DC', st = lit.filter(state);
  return { n: st.length, together: st.filter(together).length, pct: Math.round(st.length / 50 * 100), extra: lit.filter(f => !state(f)).sort((a, b) => info(a.pid).first < info(b.pid).first ? -1 : 1).map(f => name(f.pid)) };
}

/* ---------- drawing the page ---------- */
function mapStyle() {
  const th = THEMES[themeName()];
  return {
    theme: th, font: FONT, touch,
    state: f => f.pid && shown(f.pid) ? 1 : 0,
    color: f => th.pal[f.ci || 0],
    label: (f, short) => short ? (P.get(f.pid).ab || '') : fname(f),
    cap: f => f.cap[S.lang],
  };
}
function head(count) {
  const s = stats();
  $('#num').textContent = count == null ? s.n : count;
  $('#unit').textContent = t.unit[S.view] + (S.who === 'both' ? '' : ' · ' + t.who[S.who]) + (S.year ? ' · ' + S.year : '');
  $('#sub').textContent = (S.year ? t.inYear(S.year) : '') + t.sub[S.view](s, S.who, !!S.year);
}
const lastKey = id => { const d = visits(id).filter(r => r.when).map(r => r.to || r.when).sort(); return d.length ? d[d.length - 1] : ''; };
function rows() {
  // places we went to together first, then the rest; in each group the most recent visit first, undated last
  const sc = scenes[S.view];
  return sc.feats.filter(f => f.pid && !f.part && shown(f.pid)).map(f => f.pid)
    .sort((a, b) => { const ka = lastKey(a), kb = lastKey(b); return ((cur(b).kind === 'tog') - (cur(a).kind === 'tog')) || (ka > kb ? -1 : ka < kb ? 1 : name(a).localeCompare(name(b))); });
}
// What one visit says on the card of `id`, as [{ text, vlog }]: only what was in that place.
// On a country's card every part starts with the name of its state, province or territory.
function parts(r, id) {
  const colon = S.lang === 'zh' ? '：' : ': ';
  const own = w => r.by ? r.by[w][S.lang] : r[S.lang], link = w => (r.by ? r.by[w].vlog : null) || r.vlog || null;
  if (r.where.includes(id)) return [{ text: own(id), vlog: link(id) }];
  return r.where.filter(w => parent(w) === id).map(w => ({ w, text: name(w) + (own(w) ? colon + own(w) : ''), vlog: link(w) }));
}
const bare = r => !when(r) && !r.by && !r[S.lang] && !r.vlog; // a row that says only who has been where
// rows worth a line on the card of `id`: on a place's own card a bare row adds nothing; on a country's card it names
// its states or provinces, unless every one of them already has a fuller row
const covered = id => { const c = new Set(); for (const r of visits(id)) if (!bare(r)) for (const w of r.where) c.add(w); return c; };
function lines(id) {
  const v = visits(id), c = covered(id);
  return v.filter(r => !bare(r) || (!r.where.includes(id) && !r.where.filter(w => parent(w) === id).every(w => c.has(w))));
}
const expandable = id => lines(id).length > 0;
function dateLine(id) {
  if (S.view === 'world' && (id === 'USA' || id === 'CHN')) { // a country with its own map: how much of it, not a list of dates
    const st = scenes[id === 'USA' ? 'us' : 'cn'].feats.filter(f => shown(f.pid));
    const text = id === 'USA' ? t.usSummary(st.filter(f => isUs(f.pid) && f.pid !== 'US-DC').length, st.some(f => f.pid === 'US-DC')) : t.cnSummary(st.length);
    return (visits(id).some(r => r.home) ? t.tag.home + ' · ' : '') + text;
  }
  const v = visits(id), dated = v.filter(r => !r.home && when(r)), mixed = ['tog', 'each'].includes(cur(id).kind);
  const bits = v.some(r => r.home) ? [t.tag.home] : [];
  if (dated.length > 6) bits.push(when(Object.assign({}, dated[dated.length - 1], { to: null })) + ' – ' + when(Object.assign({}, dated[0], { to: null })) + ' · ' + t.times(dated.length));
  else for (const r of dated) bits.push(when(r) + (r.who && mixed ? (S.lang === 'zh' ? '（' + whoTag(r) + '）' : ' (' + whoTag(r) + ')') : ''));
  return bits.join(t.sep);
}
function list() {
  const ol = $('#list'); ol.textContent = '';
  const ids = rows(), th = THEMES[themeName()], sc = scenes[S.view];
  ol.setAttribute('aria-label', t.listLabel);
  if (!ids.length) ol.append(el('li', 'none', t.empty));
  for (const id of ids) {
    const o = cur(id), f = sc.byPid.get(id), can = expandable(id), open = S.sel === id && can;
    const li = el('li', 'row' + (open ? ' open' : '') + (S.sel === id ? ' on' : '') + (can ? '' : ' flat')); li.dataset.id = id;
    const b = el('button', 'rh'); b.type = 'button';
    if (can) b.setAttribute('aria-expanded', open ? 'true' : 'false');
    const sw = el('i', 'sw'); sw.style.setProperty('--c', th.pal[f.ci || 0]);
    const nm = el('span', 'rn', name(id));
    if (S.view === 'world' && flag(id)) nm.append(flag(id));
    if (o.v.some(r => r.home && !r.who)) nm.append(el('small', 'tag', t.tag.home));
    else if (o.kind !== 'tog') nm.append(el('small', 'tag', t.tag[o.kind]));
    if (S.view === 'us' && !isUs(id)) nm.append(el('small', 'tag', t.tag.terr));
    b.append(sw, nm, el('span', 'rd', dateLine(id)));
    if (can) b.append(el('span', 'chev'));
    b.onclick = () => { if (performance.now() - lastPick > 450) select(S.sel === id ? null : id, true); };
    li.append(b);
    if (open) li.append(detail(id));
    ol.append(li);
  }
}
function flag(id) { // the flag of a country, from data/flags (not for states and provinces)
  const p = P.get(id);
  if (!p || !p.a2) return null;
  const i = el('img', 'flag'); i.src = 'data/flags/' + p.a2 + '.svg'; i.alt = ''; i.width = 24; i.height = 18; i.loading = 'lazy';
  return i;
}
function filters() {
  for (const b of document.querySelectorAll('#who button')) { const on = b.dataset.who === S.who; b.textContent = t.who[b.dataset.who]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }
  $('#who').setAttribute('aria-label', t.whoLabel);
  const sel = $('#year'), years = [...new Set(trips.filter(r => r.when).flatMap(r => { const a = +r.when.slice(0, 4), b = +(r.to || r.when).slice(0, 4), o = []; for (let y = a; y <= b; y++) o.push(String(y)); return o; }))].sort().reverse();
  sel.textContent = '';
  for (const y of [''].concat(years)) { const o = el('option', '', y || t.allTime); o.value = y; sel.append(o); }
  sel.value = S.year; sel.setAttribute('aria-label', t.yearLabel);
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
      if (p.vlog) { const a = el('a', 'vl', t.vlog + ' ↗'); a.href = p.vlog; a.target = '_blank'; a.rel = 'noopener'; seg.append(a); }
      li.append(seg);
    }
    ol.append(li);
  }
  d.append(ol);
  if (few) { const b = el('button', 'go all', t.showAll(all.length)); b.type = 'button'; b.onclick = () => { more = true; list(); }; d.append(b); }
  return d;
}
function pickNote(f) {
  const p = $('#pick');
  if (!f || (f.pid && shown(f.pid))) { p.hidden = true; return; }
  const o = f.pid ? info(f.pid) : null;
  p.textContent = '';
  if (S.view === 'world' && f.pid && flag(f.pid)) p.append(flag(f.pid));
  p.append(el('b', '', fname(f)), el('span', '', o && o.st ? t.notHere : t.notYet));
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = () => select(null);
  p.append(x); p.hidden = false;
}
let picked = null; // the shape under the last tap (may be a place we have not been to)
// A tap on the map scrolls the page (phone), and the click that follows the touch would then land on the list: ignore it.
let lastPick = 0;
let more = false; // a country's long card is showing every trip, not just the latest five
function select(id, fly, feat, quiet) { // quiet: do not scroll the page (a link that opens on a place still starts at the title)
  const sc = scenes[S.view];
  more = false;
  picked = feat || (id ? sc.byPid.get(id) : null) || null;
  S.sel = picked ? (picked.pid || null) : null;
  map.setSel(picked);
  list(); pickNote(picked); url();
  if (picked && fly) {
    const b = picked.sbox, mx = Math.max((b[2] - b[0]) * 0.3, 14), my = Math.max((b[3] - b[1]) * 0.3, 14);
    map.flyTo([b[0] - mx, b[1] - my, b[2] + mx, b[3] + my]);
  }
  if (quiet) return;
  if (picked && S.sel && shown(S.sel)) { const li = $('#list .row.on'); if (li) li.scrollIntoView({ block: narrow.matches ? 'start' : 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }
  else if (picked) { $('#side').scrollTop = 0; if (narrow.matches) $('#pick').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); }
}
function legend() {
  const th = THEMES[themeName()], lg = $('#legend'); lg.textContent = '';
  const item = (cls, text, c) => { const s = el('span', 'lg'); const i = el('i', 'sw ' + cls); if (c) i.style.setProperty('--c', c); s.append(i, text); return s; };
  lg.append(item('multi', t.legend.lit), item('foil', t.legend.foil));
  const r = el('button', 'replay', '↺'); r.append(el('span', '', ' ' + t.replay)); r.type = 'button'; r.setAttribute('aria-label', t.replay); r.title = t.replay; r.onclick = () => play(2400); r.hidden = reduced;
  lg.append(r);
  for (const [k, v] of Object.entries({ '--p0': th.pal[0], '--p1': th.pal[1], '--p2': th.pal[2], '--f0': th.foil[0], '--f1': th.foil[1], '--f2': th.foil[3] })) document.documentElement.style.setProperty(k, v);
}
function texts() {
  t = T[S.lang];
  document.documentElement.lang = S.lang === 'zh' ? 'zh-Hans' : 'en';
  document.title = t.title + ' · ' + t.other;
  $('#home').textContent = '← ' + location.hostname; $('#aboutb').textContent = t.about; $('#share').textContent = t.share; $('#srca').textContent = t.source + ' ↗'; $('#lang').textContent = t.lang;
  $('#theme').setAttribute('aria-label', t.themeLabel); $('#theme').title = t.themeLabel;
  $('#kicker').textContent = document.body.classList.contains('cover') ? t.other : t.kicker; $('#h').textContent = t.title;
  $('#tabs').setAttribute('aria-label', t.tabsLabel);
  for (const v of ['world', 'us', 'cn']) { const b = $('#t-' + v); b.textContent = t.tabs[v]; b.setAttribute('aria-selected', S.view === v ? 'true' : 'false'); b.classList.toggle('on', S.view === v); }
  $('#zi').setAttribute('aria-label', t.zoomIn); $('#zo').setAttribute('aria-label', t.zoomOut); $('#zh').setAttribute('aria-label', t.zoomHome);
  $('#map').setAttribute('aria-label', t.mapLabel[S.view]);
}
function update() { texts(); filters(); head(); list(); legend(); pickNote(picked); fitStage(); map.setStyle(mapStyle()); map.refit(true); url(); }
function url() {
  const q = new URLSearchParams();
  if (S.view !== 'world') q.set('v', S.view);
  if (S.sel) q.set('sel', S.sel);
  if (S.who !== 'both') q.set('who', S.who);
  if (S.year) q.set('y', S.year);
  if (qs.get('lang') || store.get('been.lang')) q.set('lang', S.lang);
  for (const k of ['theme', 'still', 'cover']) if (qs.get(k)) q.set(k, qs.get(k));
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
}
function play(total) {
  if (reduced) return;
  const sc = scenes[S.view];
  const order = sc.feats.filter(f => f.pid && shown(f.pid)).sort((a, b) => (a.part ? 1 : 0) - (b.part ? 1 : 0)).sort((a, b) => info(a.pid).first < info(b.pid).first ? -1 : info(a.pid).first > info(b.pid).first ? 1 : 0);
  head(0);
  map.play(order, total);
}
function setView(v) {
  if (v === S.view) return;
  S.view = v; S.sel = null; picked = null;
  fitStage();
  map.setScene(scenes[v]);
  update(); play(1500);
}

/* ---------- start ---------- */
async function start() {
  if (qs.get('cover') === '1') document.body.classList.add('cover'); // the picture for link previews
  texts();
  $('#load').textContent = t.loading;
  let data;
  try {
    data = await Promise.all(['data/world.json?v=8f657f29', 'data/places.json?v=8f657f29', 'data/us-states.json?v=8f657f29', 'data/cn-provinces.json?v=8f657f29'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })));
  } catch (e) { $('#load').textContent = t.failed; console.error(e); return; }
  build(...data);
  if (S.sel && !(P.has(S.sel) && scenes[S.view].byPid.has(S.sel))) S.sel = null;
  if (S.sel && info(S.sel).st && !shown(S.sel)) { S.year = ''; S.who = ['me', 'wife'].includes(info(S.sel).kind) ? info(S.sel).kind : 'both'; } // a link to a place must be able to show it
  const tip = $('#tip');
  map = createMap($('#map'), {
    reduced,
    pad: () => narrow.matches ? { t: 10, r: 10, b: Math.max(48, $('#legend').offsetHeight + 16), l: 10 } : { t: 72, r: 30, b: 76, l: 30 },
    onPick: f => { // a tap on the selected place, or on the sea, takes the selection off
      lastPick = performance.now(); tip.hidden = true;
      if (f && f.part) f = scenes[S.view].byPid.get(f.pid);
      if (!f || f === picked) select(null); else select(f.pid, false, f);
    },
    onHover: (f, p) => {
      map.setHover(f || null);
      if (!f || !p) { tip.hidden = true; return; }
      const ok = f.pid && shown(f.pid);
      tip.textContent = fname(f) + (ok ? '' : ' · ' + t.notYet);
      tip.hidden = false;
      const w = tip.offsetWidth, st = map.state();
      tip.style.left = Math.max(6, Math.min(st.cw - w - 6, p[0] + 14)) + 'px'; tip.style.top = Math.max(6, p[1] - 30) + 'px';
    },
    onIntro: (done, total) => head(done < 0 ? null : Math.round(stats().n * done / total)),
  });
  fitStage();
  map.setScene(scenes[S.view]);
  $('#load').hidden = true;
  update();
  if (S.sel) select(S.sel, true, null, true); else play(2600);

  for (const v of ['world', 'us', 'cn']) $('#t-' + v).onclick = () => setView(v);
  $('#zi').onclick = () => map.zoom(1.6); $('#zo').onclick = () => map.zoom(1 / 1.6); $('#zh').onclick = () => { select(null); map.home(); };
  const refilter = () => { if (S.sel && !shown(S.sel)) { S.sel = null; picked = null; map.setSel(null); } update(); };
  for (const b of document.querySelectorAll('#who button')) b.onclick = () => { S.who = b.dataset.who; refilter(); };
  $('#year').onchange = e => { S.year = e.target.value; refilter(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#about').open && picked) select(null); });
  $('#lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; store.set('been.lang', S.lang); update(); if ($('#about').open) about(); };
  $('#theme').onclick = () => { const n = themeName() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; store.set('theme', n); update(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => update());
  narrow.addEventListener('change', () => { fitStage(); map.refit(); });
  addEventListener('resize', () => { if (narrow.matches) fitStage(); });
  const about = () => { $('#aboutbody').innerHTML = t.aboutHtml; $('#aboutx').setAttribute('aria-label', t.close); };
  $('#aboutb').onclick = () => { about(); $('#about').showModal(); };
  $('#aboutx').onclick = () => $('#about').close();
  $('#share').onclick = () => { // the address already carries the map, the place and the switch
    const done = () => { $('#share').textContent = t.copied; setTimeout(() => { $('#share').textContent = t.share; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, () => {});
    else { const i = document.createElement('input'); i.value = location.href; document.body.append(i); i.select(); try { document.execCommand('copy'); done(); } catch (e) { } i.remove(); }
  };
  $('#about').addEventListener('click', e => { if (e.target === $('#about')) $('#about').close(); });
  document.fonts && document.fonts.ready.then(() => map.redraw());
  window.__been = { S, scenes, info, stats, map, P }; // for tests
}
start();
