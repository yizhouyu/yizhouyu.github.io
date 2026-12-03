import { TRIPS } from './visited.js';
import { T } from './i18n.js';
import { decodeWorld, decodeStates, worldScene, usScene, km2, neighbours } from './geo.js';
import { createMap } from './map.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
const qs = new URLSearchParams(location.search);
const S = {
  lang: ['zh', 'en'].includes(qs.get('lang')) ? qs.get('lang') : (store.get('been.lang') || ((navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en')),
  view: qs.get('v') === 'us' ? 'us' : 'world',
  tog: qs.get('together') === '1', // only places the two of us went to together
  sel: qs.get('sel') || null,
};
if (!T[S.lang]) S.lang = 'en';
let t = T[S.lang];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.get('still') === '1';
const touch = matchMedia('(pointer: coarse)').matches;
const narrow = matchMedia('(max-width: 760px)');

// Canvas colours. The page chrome uses the site's tokens (style.css); the foil and the reveal colours live here.
const THEMES = {
  light: {
    name: 'light', sea: '#EEF1F6', border: 'rgba(255,255,255,.92)', ink: '#0B0D12', halo: '#FFFFFF', frame: '#C3C9D4', dotRing: '#FFFFFF',
    foil: ['#C6A04A', '#EBD793', '#B88E3A', '#F4E6B6', '#C29A45', '#E3C97F', '#B38937'], speck: 0.17, glow: 0,
    pal: ['#1E45FF', '#EE4A2E', '#0C9B6A', '#D4329A', '#7A3FF2', '#0892AB'],
  },
  dark: {
    name: 'dark', sea: '#0A0B0E', border: 'rgba(10,11,14,.95)', ink: '#F3F5F9', halo: '#0A0B0E', frame: '#2E333D', dotRing: '#0A0B0E',
    foil: ['#6A5120', '#A98839', '#56411A', '#C6A555', '#6E5522', '#9B7C35', '#4E3B17'], speck: 0.24, glow: 12,
    pal: ['#6F8BFF', '#FF7A5C', '#3DDC97', '#FF6FC1', '#A98BFF', '#35C9DD'],
  },
};
const themeName = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const FONT = '"Archivo","PingFang SC","Hiragino Sans GB","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif';
// Natural Earth shapes that are not in the country list
const EXTRA = { 'Somaliland': '索马里兰', 'N. Cyprus': '北塞浦路斯', 'S. Geo. and the Is.': '南乔治亚和南桑威奇群岛', 'Fr. S. Antarctic Lands': '法属南部领地', 'Heard I. and McDonald Is.': '赫德岛和麦克唐纳群岛', 'Indian Ocean Ter.': '印度洋领地', 'Siachen Glacier': '锡亚琴冰川' };

/* ---------- model ---------- */
const P = new Map();          // place id -> { id, zh, en, kind: 'country' | 'state', un, ab }
const scenes = {};            // world, us
let map = null, landAll = 0;
const trips = TRIPS.map((r, i) => {
  const o = Object.assign({ i }, r);
  if (!Array.isArray(r.where)) { o.by = r.where; o.where = Object.keys(r.where); } // a trip with its own words for each place
  o.key = r.home ? '0000-00' : r.when ? (r.when.length === 4 ? r.when + '-00' : r.when) : '9999-99';
  return o;
});
const isUs = id => id.startsWith('US-');
const visitsAll = id => trips.filter(r => id === 'USA' ? r.where.some(isUs) : r.where.includes(id)).sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : a.i - b.i);
const cache = new Map();
// st: has either of us been; tog: did we go together at least once;
// kind: 'tog' together | 'each' both of us, never together | 'me' | 'wife' only one of us
function info(id) {
  if (cache.has(id)) return cache.get(id);
  const v = visitsAll(id), tog = v.some(r => !r.who && !r.home), who = new Set(v.filter(r => r.who).map(r => r.who));
  const kind = tog ? 'tog' : v.some(r => r.home && !r.who) || who.size > 1 ? 'each' : v.length ? v[0].who : null;
  const o = { st: v.length ? 1 : 0, tog, kind, v, first: v.length ? v[0].key : '9999-99' };
  cache.set(id, o); return o;
}
const shown = id => { const o = info(id); return !!o.st && (!S.tog || o.tog); };
const visits = id => info(id).v.filter(r => !S.tog || (!r.who && !r.home));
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
// What to say about trip `r` on the card of place `id`: only what was in that place.
// A card that covers several of the trip's places (the United States on the world map) names each one.
function what(r, id) {
  if (!r.by) return r[S.lang];
  if (r.by[id]) return r.by[id][S.lang];
  return r.where.map(w => name(w) + (S.lang === 'zh' ? '：' : ': ') + r.by[w][S.lang]).join(S.lang === 'zh' ? '；' : '; ');
}
function vlogs(r, id) {
  if (!r.by) return r.vlog ? [r.vlog] : [];
  if (r.by[id]) return r.by[id].vlog || r.vlog ? [r.by[id].vlog || r.vlog] : [];
  return [...new Set(r.where.map(w => r.by[w].vlog || r.vlog).filter(Boolean))];
}

function build(world, places, states) {
  for (const p of places) P.set(p.id, Object.assign({ kind: 'country' }, p));
  for (const s of states.states) P.set(s.id, { id: s.id, zh: s.zh, en: s.en, ab: s.ab, kind: 'state' });
  const bad = [...new Set(trips.flatMap(r => r.where))].filter(id => !P.has(id));
  if (bad.length) console.warn('visited.js: unknown place codes', bad);
  const byN = new Map(places.filter(p => p.n).map(p => [p.n, p.id]));
  const wg = decodeWorld(world), sg = decodeStates(states);
  const pidOf = g => byN.get(g.key) || (g.name === 'Kosovo' ? 'XKX' : '');
  const w = worldScene(wg);
  w.feats.forEach((f, i) => { f.pid = pidOf(wg[i]); f.km2 = km2(wg[i]); landAll += f.km2; });
  colourize(w.feats, neighbours(wg));
  const terr = wg.filter(g => ['PRI', 'VIR'].includes(pidOf(g)));
  const u = usScene(sg, terr);
  for (const f of u.feats) f.pid = isUs(f.key) ? f.key : byN.get(f.key);
  const adj = neighbours(sg), at = new Map(u.feats.map((f, i) => [f.key, i]));
  colourize(u.feats, u.feats.map(f => { const i = sg.findIndex(g => g.key === f.key); return i < 0 ? new Set() : new Set([...adj[i]].map(j => at.get(sg[j].key))); }));
  scenes.world = w; scenes.us = u;
  for (const sc of [w, u]) sc.byPid = new Map(sc.feats.filter(f => f.pid).map(f => [f.pid, f]));
}
// Give every visited shape a colour index that differs from its visited neighbours.
function colourize(feats, adj) {
  const n = THEMES.light.pal.length;
  const order = feats.map((f, i) => i).filter(i => feats[i].pid && info(feats[i].pid).st).sort((a, b) => info(feats[a].pid).first < info(feats[b].pid).first ? -1 : info(feats[a].pid).first > info(feats[b].pid).first ? 1 : a - b);
  let turn = 0;
  for (const i of order) {
    const used = new Set([...adj[i]].map(j => feats[j] && feats[j].ci).filter(c => c != null));
    let c = turn % n, tries = 0;
    while (used.has(c) && tries++ < n) c = (c + 1) % n;
    feats[i].ci = c; turn++;
  }
}

/* ---------- numbers ---------- */
function stats() {
  // every number is given two ways: `all` = either of us has been, `together` = we went together; `n` is the one on screen
  const sc = scenes[S.view], any = sc.feats.filter(f => f.pid && info(f.pid).st), tog = any.filter(f => info(f.pid).tog), lit = S.tog ? tog : any;
  if (S.view === 'world') {
    const un = lit.filter(f => P.get(f.pid).un).length;
    return { n: lit.length, all: any.length, together: tog.length, un, pct: (un / 193 * 100).toFixed(1), land: Math.round(lit.reduce((a, f) => a + f.km2, 0) / landAll * 100) };
  }
  const state = f => isUs(f.pid) && f.pid !== 'US-DC', n = lit.filter(state).length;
  return { n, all: any.filter(state).length, together: tog.filter(state).length, pct: Math.round(n / 50 * 100), extra: lit.filter(f => !state(f)).sort((a, b) => info(a.pid).first < info(b.pid).first ? -1 : 1).map(f => name(f.pid)) };
}

/* ---------- drawing the page ---------- */
function mapStyle() {
  const th = THEMES[themeName()];
  return {
    theme: th, font: FONT, touch,
    state: f => f.pid && shown(f.pid) ? 1 : 0,
    color: f => th.pal[f.ci || 0],
    label: (f, short) => short ? (P.get(f.pid).ab || '') : fname(f),
  };
}
function head(count) {
  const s = stats();
  $('#num').textContent = count == null ? s.n : count;
  $('#unit').textContent = t.unit[S.view] + (S.tog ? t.unitTog : '');
  $('#sub').textContent = S.view === 'world' ? t.subWorld(s, S.tog) : t.subUs(s, S.tog);
}
function rows() {
  const sc = scenes[S.view];
  return sc.feats.filter(f => f.pid && shown(f.pid)).map(f => f.pid)
    .sort((a, b) => { const x = info(a), y = info(b); return x.first < y.first ? -1 : x.first > y.first ? 1 : name(a).localeCompare(name(b)); });
}
function dateLine(id) {
  const v = visits(id), dated = v.filter(r => !r.home && when(r)), mixed = ['tog', 'each'].includes(info(id).kind);
  const bits = [];
  if (v.some(r => r.home)) bits.push(t.tag.home);
  if (dated.length > 6) bits.push(when(dated[0]) + ' – ' + when(dated[dated.length - 1]) + ' · ' + t.times(dated.length));
  else for (const r of dated) bits.push(when(r) + (r.who && mixed ? (S.lang === 'zh' ? '（' + whoTag(r) + '）' : ' (' + whoTag(r) + ')') : ''));
  return bits.join(t.sep);
}
function list() {
  const ol = $('#list'); ol.textContent = '';
  const ids = rows(), th = THEMES[themeName()], sc = scenes[S.view];
  ol.setAttribute('aria-label', t.listLabel);
  if (!ids.length) ol.append(el('li', 'none', t.empty));
  for (const id of ids) {
    const o = info(id), f = sc.byPid.get(id), open = S.sel === id;
    const li = el('li', 'row' + (open ? ' open' : '')); li.dataset.id = id;
    const b = el('button', 'rh'); b.type = 'button'; b.setAttribute('aria-expanded', open ? 'true' : 'false');
    const sw = el('i', 'sw'); sw.style.setProperty('--c', th.pal[f.ci || 0]);
    const nm = el('span', 'rn', name(id));
    if (o.kind !== 'tog') nm.append(el('small', 'tag', t.tag[o.kind]));
    if (S.view === 'us' && !isUs(id)) nm.append(el('small', 'tag', t.tag.terr));
    b.append(sw, nm, el('span', 'rd', dateLine(id)), el('span', 'chev'));
    b.onclick = () => select(open ? null : id, true);
    li.append(b);
    if (open) li.append(detail(id));
    ol.append(li);
  }
  $('#only').hidden = !scenes[S.view].feats.some(f => f.pid && info(f.pid).st && !info(f.pid).tog);
  $('#onlyt').textContent = t.only;
  $('#onlyc').checked = S.tog;
}
function detail(id) {
  const d = el('div', 'rb'), v = visits(id);
  if (id === 'USA') {
    const st = scenes.us.feats.filter(f => isUs(f.pid) && shown(f.pid));
    const p = el('p', 'sum', t.usSummary(st.filter(f => f.pid !== 'US-DC').length, st.some(f => f.pid === 'US-DC')) + (S.lang === 'zh' ? '。' : '. '));
    const go = el('button', 'go', t.openUs); go.type = 'button'; go.onclick = () => setView('us');
    p.append(go); d.append(p);
  }
  const ol = el('ol', 'trips');
  for (const r of v) {
    const li = el('li');
    const w = el('b', 'when', when(r));
    if (whoTag(r)) w.append(el('small', 'tag', whoTag(r)));
    li.append(w, el('span', 'what', what(r, id)));
    for (const u of vlogs(r, id)) { const a = el('a', 'vl', t.vlog + ' ↗'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; li.append(a); }
    ol.append(li);
  }
  d.append(ol);
  return d;
}
function pickNote(f) {
  const p = $('#pick');
  if (!f || (f.pid && shown(f.pid))) { p.hidden = true; return; }
  const o = f.pid ? info(f.pid) : null;
  p.textContent = '';
  p.append(el('b', '', fname(f)), el('span', '', o && o.st ? t.notTogether : t.notYet));
  const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); x.onclick = () => select(null);
  p.append(x); p.hidden = false;
}
let picked = null; // the shape under the last tap (may be a place we have not been to)
function select(id, fly, feat) {
  const sc = scenes[S.view];
  picked = feat || (id ? sc.byPid.get(id) : null) || null;
  S.sel = picked ? (picked.pid || null) : null;
  map.setSel(picked);
  list(); pickNote(picked); url();
  if (picked && fly) {
    const b = picked.sbox, mx = Math.max((b[2] - b[0]) * 0.3, 14), my = Math.max((b[3] - b[1]) * 0.3, 14);
    map.flyTo([b[0] - mx, b[1] - my, b[2] + mx, b[3] + my]);
  }
  if (picked && S.sel && shown(S.sel)) { const li = $('#list .row.open'); if (li) li.scrollIntoView({ block: narrow.matches ? 'start' : 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }
  else if (picked) $('#side').scrollTop = 0;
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
  $('#home').textContent = t.home; $('#aboutb').textContent = t.about; $('#lang').textContent = t.lang;
  $('#theme').setAttribute('aria-label', t.themeLabel); $('#theme').title = t.themeLabel;
  $('#kicker').textContent = t.kicker; $('#h').textContent = t.title;
  $('#tabs').setAttribute('aria-label', t.tabsLabel);
  for (const v of ['world', 'us']) { const b = $('#t-' + v); b.textContent = t.tabs[v]; b.setAttribute('aria-selected', S.view === v ? 'true' : 'false'); b.classList.toggle('on', S.view === v); }
  $('#zi').setAttribute('aria-label', t.zoomIn); $('#zo').setAttribute('aria-label', t.zoomOut); $('#zh').setAttribute('aria-label', t.zoomHome);
  $('#map').setAttribute('aria-label', t.mapLabel[S.view]);
}
function update() { texts(); head(); list(); legend(); pickNote(picked); map.setStyle(mapStyle()); map.refit(true); url(); }
function url() {
  const q = new URLSearchParams();
  if (S.view !== 'world') q.set('v', S.view);
  if (S.sel) q.set('sel', S.sel);
  if (S.tog) q.set('together', '1');
  if (qs.get('lang') || store.get('been.lang')) q.set('lang', S.lang);
  for (const k of ['theme', 'still']) if (qs.get(k)) q.set(k, qs.get(k));
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
}
function play(total) {
  if (reduced) return;
  const sc = scenes[S.view];
  const order = sc.feats.filter(f => f.pid && shown(f.pid)).sort((a, b) => info(a.pid).first < info(b.pid).first ? -1 : info(a.pid).first > info(b.pid).first ? 1 : 0);
  head(0);
  map.play(order, total);
}
function setView(v) {
  if (v === S.view) return;
  S.view = v; S.sel = null; picked = null;
  map.setScene(scenes[v]);
  update(); play(1500);
}

/* ---------- start ---------- */
async function start() {
  texts();
  $('#load').textContent = t.loading;
  let data;
  try {
    data = await Promise.all(['data/world.json', 'data/places.json', 'data/us-states.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })));
  } catch (e) { $('#load').textContent = t.failed; console.error(e); return; }
  build(...data);
  if (S.sel && !(P.has(S.sel) && scenes[S.view].byPid.has(S.sel))) S.sel = null;
  if (S.sel && info(S.sel).st && !info(S.sel).tog) S.tog = false; // a link to a place only one of us has been must be able to show it
  const tip = $('#tip');
  map = createMap($('#map'), {
    reduced,
    pad: () => narrow.matches ? { t: 10, r: 10, b: Math.max(48, $('#legend').offsetHeight + 16), l: 10 } : { t: 72, r: 30, b: 76, l: 30 },
    onPick: f => { tip.hidden = true; if (!f) select(null); else select(f.pid, false, f); },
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
  map.setScene(scenes[S.view]);
  $('#load').hidden = true;
  update();
  if (S.sel) select(S.sel, true); else play(2600);

  $('#t-world').onclick = () => setView('world'); $('#t-us').onclick = () => setView('us');
  $('#zi').onclick = () => map.zoom(1.6); $('#zo').onclick = () => map.zoom(1 / 1.6); $('#zh').onclick = () => map.home();
  $('#onlyc').onchange = e => { S.tog = e.target.checked; if (S.sel && !shown(S.sel)) { S.sel = null; picked = null; map.setSel(null); } update(); };
  $('#lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; store.set('been.lang', S.lang); update(); if ($('#about').open) about(); };
  $('#theme').onclick = () => { const n = themeName() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; store.set('theme', n); update(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => update());
  narrow.addEventListener('change', () => map.refit());
  const about = () => { $('#aboutbody').innerHTML = t.aboutHtml; $('#aboutx').setAttribute('aria-label', t.close); };
  $('#aboutb').onclick = () => { about(); $('#about').showModal(); };
  $('#aboutx').onclick = () => $('#about').close();
  $('#about').addEventListener('click', e => { if (e.target === $('#about')) $('#about').close(); });
  document.fonts && document.fonts.ready.then(() => map.redraw());
  window.__been = { S, scenes, info, stats, map, P }; // for tests
}
start();
