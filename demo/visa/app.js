import { T } from './i18n.js';
import { createMap, project } from './map.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const RANK = { home: -1, free: 0, voa: 1, eta: 2, visa: 3, no: 4 };
const IDS = ['cn', 'gc', 'us', 'sg'], CATS = ['free', 'voa', 'eta', 'visa', 'no'];
const REGS = ['all', 'na', 'carib', 'sa', 'eu', 'as', 'me', 'af', 'oc'];
const REGBOX = { na: [-168, 7, -52, 72], carib: [-91, 9, -58, 28], sa: [-83, -56, -33, 13], eu: [-25, 34, 45, 71], as: [60, -11, 150, 55], me: [25, 12, 63, 43], af: [-20, -36, 53, 38], oc: [110, -48, 180, 22] };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

const qs = new URLSearchParams(location.search);
const pick = (v, list, d) => list.includes(v) ? v : d;
const S = {
  lang: pick(qs.get('lang') || store.get('visa.lang') || ((navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'), ['zh', 'en'], 'en'),
  id: pick(qs.get('id'), IDS, 'gc'),
  y: qs.get('y') === '3' ? 3 : 0,
  cmp: pick(qs.get('cmp'), IDS, null),
  reg: pick(qs.get('r'), REGS, 'all'),
  cat: pick(qs.get('c'), CATS.concat(['loss', 'maybe', 'easy', 'walk', 'later']), null),
  sel: qs.get('sel') || null,
  q: '',
};
if (S.cmp === S.id) S.cmp = null;
let t = T[S.lang], DATA = null, map = null, byId = new Map(), byFeat = new Map(), points = [], theme = {};
const touch = matchMedia('(pointer: coarse)').matches;

/* ---------- model ---------- */
function st(p, id) {
  const base = (e, bid, extra) => Object.assign({ conf: 'wiki', base: bid, maybe: e.uv || '', uvBase: !!e.uv }, e, extra);
  if (id !== 'gc') return base(p[id], id);
  const b = p.cn;
  if (p.id === 'USA') return { s: 'home', d: '', note: [], src: [], conf: 'wiki', gcHome: true, base: 'cn' };
  const g = p.gc;
  if (!g) return base(b, 'cn', { gcNone: true });
  const under = !!(g.minYears && S.y < g.minYears);
  const gs = under ? g.under.s : g.s;
  if (g.conf === 'unsure') return base(b, 'cn', { maybe: gs, uvBase: false, g });
  if (RANK[gs] < RANK[b.s] || (gs === b.s && g.d && !under)) return { s: gs, d: under ? '' : g.d, note: [], src: [], conf: g.conf, g, viaGc: true };
  return base(b, 'cn', { g });
}
function delta(p) { // from S.cmp to S.id
  const a = st(p, S.cmp), b = st(p, S.id);
  if (b.s === 'home') return { kind: 'same', a, b }; // going home is not a destination gained
  if (RANK[b.s] < RANK[a.s]) return { kind: 'gain', a, b };
  if (RANK[b.s] > RANK[a.s]) return { kind: 'loss', a, b };
  if (b.maybe && b.maybe !== a.maybe && RANK[b.maybe] < RANK[a.s]) return { kind: 'maybe', a, b };
  if (S.id === 'gc' && S.y < 3 && p.gc && p.gc.minYears && p.gc.conf !== 'unsure' && RANK[p.gc.s] < RANK[a.s]) return { kind: 'later', a, b };
  return { kind: 'same', a, b };
}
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
const name = p => S.lang === 'zh' ? p.zh : p.en;
function dur(d) {
  if (!d) return '';
  return d.replace(/up to /i, t.upto).replace(/(\d+)\s*days?/gi, (m, n) => t.days(n)).replace(/(\d+)\s*months?/gi, (m, n) => t.months(n))
    .replace(/(\d+)\s*weeks?/gi, (m, n) => t.weeks(n)).replace(/(\d+)\s*years?/gi, (m, n) => t.years(n));
}

/* ---------- theme ---------- */
function readTheme() {
  const c = getComputedStyle(document.documentElement), v = n => c.getPropertyValue(n).trim();
  theme = { sea: v('--sea'), border: v('--border'), ink: v('--ink'), halo: v('--bg'), label: v('--ink2'), dotRing: v('--border'), ghost: v('--ghost'), nodata: v('--nodata'), loss: v('--loss'),
    free: v('--free'), voa: v('--voa'), eta: v('--eta'), visa: v('--visa'), no: v('--no'), home: v('--home') };
}
function styleFor(p) {
  if (!p) return { fill: theme.nodata };
  if (S.cmp) {
    const d = delta(p);
    if (d.kind === 'same' || !kindHit(d)) return { fill: theme.ghost, skip: true };
    if (d.kind === 'gain') return { fill: theme[d.b.s] };
    if (d.kind === 'loss') return { fill: theme.loss };
    if (d.kind === 'later') return { fill: theme.ghost, hatch: theme[p.gc.s] };
    return { fill: theme.ghost, hatch: theme.loss };
  }
  const s = st(p, S.id);
  if (!catHit(s)) return { fill: theme.ghost, skip: true };
  return { fill: theme[s.s], hatch: s.maybe ? theme.loss : null };
}
function restyle() {
  readTheme();
  map.setStyle({
    theme, touch, points, font: getComputedStyle(document.body).fontFamily,
    known: f => byFeat.has(f), of: f => styleFor(byFeat.get(f)), ofPoint: pt => styleFor(byId.get(pt.id)), label: pt => name(byId.get(pt.id)),
  });
}
function selObj() {
  const p = byId.get(S.sel); if (!p) return null;
  const pt = points.find(q => q.id === p.id);
  return { pid: p.id, path: pt.f ? pt.f.path : null, label: name(p), lx: pt.x, ly: pt.y };
}

/* ---------- UI ---------- */
function setText() {
  document.documentElement.lang = S.lang === 'zh' ? 'zh-Hans' : 'en';
  document.title = t.title + (S.lang === 'zh' ? ' · Passports and a green card' : ' · 护照和绿卡能去哪儿');
  $('#home').textContent = t.home; $('#aboutb').textContent = t.about; $('#lang').textContent = t.lang;
  $('#theme').title = t.theme; $('#theme').setAttribute('aria-label', t.theme);
  $('#h').textContent = t.h; $('#warn').textContent = t.warn; $('#map').setAttribute('aria-label', t.mapLabel);
  $('#zi').title = t.zoomIn; $('#zo').title = t.zoomOut; $('#zh').title = t.zoomHome;
  $('#zi').setAttribute('aria-label', t.zoomIn); $('#zo').setAttribute('aria-label', t.zoomOut); $('#zh').setAttribute('aria-label', t.zoomHome);
  $('#q').placeholder = t.search; $('#q').setAttribute('aria-label', t.search);
  $('#share').textContent = t.share; $('#save').textContent = t.save;
  $('#yl').textContent = t.yrs; $('#y0').textContent = t.y0; $('#y3').textContent = t.y3; $('#cl').textContent = t.cmp;
}
function renderControls() {
  const ids = $('#ids'); ids.textContent = '';
  for (const id of IDS) {
    const b = el('button', 'id' + (S.id === id ? ' on' : ''), t.ids[id]);
    b.dataset.id = id; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', S.id === id);
    b.onclick = () => { if (S.cmp === id) S.cmp = null; S.id = id; S.cat = null; update(); };
    ids.append(b);
  }
  $('#yrs').hidden = !(S.id === 'gc' || S.cmp === 'gc');
  $('#y0').classList.toggle('on', S.y < 3); $('#y3').classList.toggle('on', S.y >= 3);
  $('#y0').setAttribute('aria-pressed', S.y < 3); $('#y3').setAttribute('aria-pressed', S.y >= 3);
  const sel = $('#cmpsel'); sel.textContent = '';
  const o0 = el('option', '', t.cmpNone); o0.value = ''; sel.append(o0);
  for (const id of IDS) if (id !== S.id) { const o = el('option', '', t.cmpFrom(t.idShort[id])); o.value = id; sel.append(o); }
  sel.value = S.cmp || '';
  const pr = $('#presets'); pr.textContent = '';
  for (const key of Object.keys(t.presets)) {
    const [a, b] = key.split('>');
    const btn = el('button', 'preset' + (S.cmp === a && S.id === b ? ' on' : ''), t.presets[key]);
    btn.dataset.k = key;
    btn.onclick = () => { if (S.cmp === a && S.id === b) S.cmp = null; else { S.cmp = a; S.id = b; } S.cat = null; update(); };
    pr.append(btn);
  }
}
function renderLegend() {
  const n = tally(), sum = $('#sum'), lg = $('#legend'), qk = $('#quick'); lg.textContent = ''; qk.textContent = '';
  const toggle = key => () => { S.cat = S.cat === key ? null : key; update(); };
  const row = (key, color, label, count, hatch) => {
    const b = el('button', 'lg' + (S.cat === key ? ' on' : ''));
    const sw = el('i', 'sw' + (hatch ? ' hatch' : '')); sw.style.setProperty('--c', color);
    b.append(sw, el('span', 'lgt', label), el('b', '', String(count)));
    b.dataset.k = key; b.setAttribute('aria-pressed', S.cat === key);
    b.onclick = toggle(key);
    lg.append(b);
  };
  const quick = (key, label, count) => {
    const b = el('button', 'chip qk' + (S.cat === key ? ' on' : ''), label + ' ' + count);
    b.dataset.k = key; b.setAttribute('aria-pressed', S.cat === key); b.onclick = toggle(key); qk.append(b);
  };
  if (!S.cmp) {
    sum.innerHTML = t.sumOne(n);
    quick('easy', t.qEasy, n.easy); quick('walk', t.qWalk, n.walk);
    for (const c of CATS) row(c, `var(--${c})`, t.cat[c], n[c]);
    if (n.maybe) row('maybe', 'var(--loss)', t.legendHatch, n.maybe, true);
  } else {
    const A = t.idShort[S.cmp], B = t.idShort[S.id];
    sum.innerHTML = t.sumCmp(esc(A), esc(B), n.g, n.loss, n.maybe, n.later);
    for (const c of CATS) if (n.g[c]) row(c, `var(--${c})`, t.better(B) + ' · ' + t.cat[c], n.g[c]);
    if (n.later) row('later', 'var(--free)', t.later, n.later, true);
    if (n.maybe) row('maybe', 'var(--loss)', t.maybe, n.maybe, true);
    if (n.loss) row('loss', 'var(--loss)', t.better(A), n.loss);
  }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderRegions() {
  const r = $('#regs'); r.textContent = '';
  for (const k of REGS) {
    const b = el('button', 'chip' + (S.reg === k ? ' on' : ''), t.regions[k]);
    b.dataset.r = k; b.setAttribute('aria-pressed', S.reg === k);
    b.onclick = () => { S.reg = k; update(); flyRegion(); };
    r.append(b);
  }
}
function flyRegion() {
  if (S.reg === 'all') { map.home(); return; }
  const b = REGBOX[S.reg], xs = [], ys = [];
  for (const lon of [b[0], (b[0] + b[2]) / 2, b[2]]) for (const lat of [b[1], (b[1] + b[3]) / 2, b[3]]) { const p = project(lon, lat); xs.push(p[0]); ys.push(p[1]); }
  map.flyTo([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 16);
}
function listRows() {
  const q = S.q.trim().toLowerCase();
  let ps = DATA.places.filter(p => inScope(p) && (!q || p.zh.toLowerCase().includes(q) || p.en.toLowerCase().includes(q) || p.id.toLowerCase() === q));
  const cmpName = (a, b) => name(a).localeCompare(name(b), S.lang === 'zh' ? 'zh-Hans-u-co-pinyin' : 'en');
  if (S.cmp) {
    const order = { gain: 0, later: 1, maybe: 2, loss: 3 };
    return ps.map(p => ({ p, d: delta(p) })).filter(r => r.d.kind !== 'same' && kindHit(r.d))
      .sort((x, y) => order[x.d.kind] - order[y.d.kind] || (x.d.kind === 'gain' ? RANK[x.d.b.s] - RANK[y.d.b.s] : 0) || cmpName(x.p, y.p));
  }
  return ps.map(p => ({ p, s: st(p, S.id) })).filter(r => r.s.s !== 'home' && catHit(r.s))
    .sort((x, y) => RANK[x.s.s] - RANK[y.s.s] || cmpName(x.p, y.p));
}
function tags(p, s) { // short markers on a list row: conditions, unverified, secondary, older data differs
  const out = [];
  if (s.maybe) out.push(['unsure', t.tagUnsure]);
  else if (s.viaGc && s.conf === 'secondary') out.push(['sec', t.tagSecondary]);
  if (s.viaGc && s.conf !== 'secondary') out.push(['cond', t.tagCond]);
  if (!s.viaGc && s.g && !s.maybe) out.push(['cond', s.g.minYears && S.y < s.g.minYears ? t.tagLater : t.tagCond]);
  if (S.id === 'gc' && !s.g && p.gcn && p.gcn.conf) out.push(['cond', t.tagCond]);
  if (s.x && !s.maybe) out.push(['diff', t.tagDiff]);
  if (s.inh || s.via) out.push(['cond', t.tagNote]);
  return out;
}
function renderList() {
  const rows = listRows(), ol = $('#list'); ol.textContent = '';
  $('#cnt').textContent = t.count(rows.length);
  if (!rows.length) { ol.append(el('li', 'none', t.none)); return; }
  let group = null;
  const frag = document.createDocumentFragment();
  const A = S.cmp && t.idShort[S.cmp], B = t.idShort[S.id];
  for (const r of rows) {
    const key = S.cmp ? r.d.kind + (r.d.kind === 'gain' ? r.d.b.s : '') : r.s.s;
    if (key !== group) {
      group = key;
      const label = S.cmp ? (r.d.kind === 'gain' ? t.better(B) + ' · ' + t.cat[r.d.b.s] : r.d.kind === 'loss' ? t.better(A) : r.d.kind === 'later' ? t.later : t.maybe) : t.cat[r.s.s];
      frag.append(el('li', 'grp', label));
    }
    const li = el('li'), b = el('button', 'row' + (S.sel === r.p.id ? ' on' : ''));
    b.dataset.id = r.p.id;
    const s = S.cmp ? r.d.b : r.s, kind = S.cmp ? r.d.kind : '';
    const hatch = s.maybe || kind === 'later';
    const sw = el('i', 'sw' + (hatch ? ' hatch' : ''));
    sw.style.setProperty('--c', kind === 'loss' || s.maybe ? 'var(--loss)' : `var(--${kind === 'later' ? r.p.gc.s : s.s})`);
    if (hatch) sw.style.setProperty('--c2', `var(--${s.s})`);
    const nm = el('span', 'nm', name(r.p));
    for (const [cls, txt] of tags(r.p, s)) nm.append(el('em', 'tag t-' + cls, txt));
    b.append(sw, nm);
    const meta = S.cmp
      ? `${t.catShort[r.d.a.s]} → ${kind === 'maybe' ? t.catShort[s.maybe] + '?' : kind === 'later' ? t.catShort[r.p.gc.s] : t.catShort[s.s]}${kind === 'gain' && s.d ? ' · ' + dur(s.d) : ''}`
      : dur(s.d);
    b.append(el('span', 'mt', meta));
    b.onclick = () => select(r.p.id, true);
    li.append(b); frag.append(li);
  }
  ol.append(frag);
}
function badge(conf) { return el('span', 'badge b-' + conf, t.conf[conf]); }
function linkList(srcs) {
  const ul = el('ul', 'srcl');
  for (const s of srcs) {
    const li = el('li');
    if (s.u) { const a = el('a', '', s.t); a.href = s.u; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); } else li.textContent = s.t;
    ul.append(li);
  }
  return ul;
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
function renderDetail() {
  const d = $('#detail'), p = byId.get(S.sel);
  $('#browse').hidden = !!p; d.hidden = !p;
  if (!p) { d.textContent = ''; return; }
  d.textContent = '';
  const s = st(p, S.id);
  const back = el('button', 'back', t.back); back.id = 'back'; back.onclick = () => select(null);
  d.append(back);
  d.append(el('h2', 'pn', name(p)), el('p', 'pn2', S.lang === 'zh' ? p.en : p.zh));
  const line = el('p', 'stline');
  const chip = el('span', 'cat'); const sw = el('i', 'sw'); sw.style.setProperty('--c', `var(--${s.s})`); chip.append(sw, el('span', '', t.cat[s.s]));
  line.append(chip);
  if (s.d) line.append(el('span', 'stay', t.stay + ' ' + dur(s.d)));
  d.append(line);
  d.append(el('p', 'idline', t.ids[S.id] + (S.id === 'gc' ? ' · ' + (S.y >= 3 ? t.y3 : t.y0) : '')));
  if (s.s !== 'home') d.append(el('p', 'concl', t.concl(t.cat[s.s], dur(s.d), { gc: !!s.viaGc, secondary: !!s.viaGc && s.conf === 'secondary', maybe: s.maybe ? t.catShort[s.maybe] : '', uvBase: !!s.uvBase,
    later: !!(S.id === 'gc' && p.gc && p.gc.minYears && S.y < p.gc.minYears && p.gc.conf !== 'unsure') }) + (S.id === 'gc' && !s.g && p.gcn && p.gcn.conf ? t.seeBelow : '')));
  const say = txt => d.append(el('p', 'say', txt));
  if (s.s === 'home') say(s.gcHome ? t.homeGc : S.id === 'us' ? t.homeUs : S.id === 'sg' ? t.homeSg : t.homeCn);
  if (s.via === 'schengen') say(t.viaSchengen);
  if (s.via === 'agency') say(t.viaAgency);
  if (s.inh) say(t.inh(name(byId.get(s.inh))));
  // green-card rule
  if (S.id === 'gc' && p.id !== 'USA') {
    const g = p.gc, sec = el('section', 'gc');
    const h = el('h3', '', t.gcApplies + ' '); if (g) h.append(badge(g.conf)); sec.append(h);
    if (g) {
      const ul = el('ul', 'cond');
      for (const l of (S.lang === 'zh' ? g.zh : g.en).concat(g.under ? (S.lang === 'zh' ? g.under.zh : g.under.en) : [])) ul.append(el('li', '', l));
      sec.append(ul, el('p', 'fine', t.confLong[g.conf]), linkList(g.src), el('p', 'fine', t.chk(g.chk)));
    } else if (p.gcn) {
      const ul = el('ul', 'cond'); for (const l of (S.lang === 'zh' ? p.gcn.zh : p.gcn.en)) ul.append(el('li', '', l));
      if (p.gcn.conf) h.append(badge(p.gcn.conf));
      sec.append(ul, linkList(p.gcn.src), el('p', 'fine', t.chk(p.gcn.chk || DATA.meta.checked)));
    } else sec.append(el('p', 'fine', t.gcNoRule));
    d.append(sec);
  }
  // base passport row
  if (s.s !== 'home' || !s.gcHome) {
    const bid = S.id === 'gc' ? 'cn' : S.id, b = p[bid];
    if (b && b.s !== 'home') {
      const sec = el('section', 'base');
      const h = el('h3', '', t.ids[bid] + ' '); h.append(badge('wiki')); sec.append(h);
      const l2 = el('p', 'baseline'); const c2 = el('span', 'cat'); const s2 = el('i', 'sw'); s2.style.setProperty('--c', `var(--${b.s})`); c2.append(s2, el('span', '', t.cat[b.s])); l2.append(c2);
      if (b.d) l2.append(el('span', 'stay', t.stay + ' ' + dur(b.d)));
      sec.append(l2);
      if (b.t) sec.append(el('p', 'fine', t.wikiRow + ': ' + b.t));
      if (b.x) sec.append(el('p', b.uv ? 'conflict' : 'conflict soft', b.uv ? t.uvNote(b.t, b.x) : t.xNote(b.t || t.cat[b.s], b.x)));
      const nz = S.lang === 'zh' && b.nz;
      if (nz) { const ul = el('ul', 'cond'); for (const n of nz) ul.append(el('li', '', n)); sec.append(el('p', 'fine key', t.keyPts), ul); }
      if (b.note && b.note.length) {
        const det = el('details', 'notes'); det.open = !nz; det.append(el('summary', '', t.notes));
        const ul = el('ul', 'cond en'); ul.lang = 'en'; for (const n of b.note) ul.append(el('li', '', n)); det.append(ul); sec.append(det);
      }
      const w = DATA.meta.wiki[bid];
      const srcs = [{ t: 'Wikipedia: ' + w.title, u: w.url }].concat((b.src || []).map(u => ({ t: host(u), u })));
      if (b.x) srcs.push({ t: DATA.meta.pi.title, u: DATA.meta.pi.url });
      sec.append(el('p', 'fine', t.confLong.wiki), linkList(srcs), el('p', 'fine', t.chk(DATA.meta.checked)));
      d.append(sec);
    }
  }
  // all four
  const four = el('section', 'four'); four.append(el('h3', '', t.four));
  for (const id of IDS) {
    const q = st(p, id), b = el('button', 'frow' + (id === S.id ? ' on' : ''));
    const sw4 = el('i', 'sw' + (q.maybe ? ' hatch' : '')); sw4.style.setProperty('--c', q.maybe ? 'var(--loss)' : `var(--${q.s})`);
    if (q.maybe) sw4.style.setProperty('--c2', `var(--${q.s})`);
    b.append(sw4, el('span', 'nm', t.idShort[id]), el('span', 'mt', t.catShort[q.s] + (q.d ? ' · ' + dur(q.d) : '') + (q.maybe ? ' ?' : '')));
    b.onclick = () => { if (S.cmp === id) S.cmp = null; S.id = id; S.cat = null; update(); };
    four.append(b);
  }
  d.append(four, el('p', 'warn2', t.warn));
}
function select(id, fromList) {
  S.sel = id && byId.has(id) ? id : null;
  renderDetail(); renderList(); map.setSel(selObj()); sync();
  $('#side').scrollTop = 0;
  if (S.sel) {
    const pt = points.find(q => q.id === S.sel), v = map.state(), sc = map.screen(pt.x, pt.y);
    const size = pt.f ? Math.sqrt(pt.f.area) * v.k : 0;
    const off = sc[0] < 40 || sc[1] < 40 || sc[0] > v.cw - 40 || sc[1] > v.ch - 40;
    if (fromList && (off || size < 26)) {
      const r = pt.f ? Math.max(18, Math.sqrt(pt.f.area) * 2.2) : 18;
      map.flyTo([pt.x - r, pt.y - r, pt.x + r, pt.y + r], 30);
    }
    if (fromList && matchMedia('(max-width: 820px)').matches) $('#back').focus({ preventScroll: true });
  }
}
function sync() {
  const q = new URLSearchParams();
  if (S.id !== 'gc') q.set('id', S.id);
  if (S.y >= 3) q.set('y', '3');
  if (S.cmp) q.set('cmp', S.cmp);
  if (S.reg !== 'all') q.set('r', S.reg);
  if (S.cat) q.set('c', S.cat);
  if (S.sel) q.set('sel', S.sel);
  if (qs.get('lang') || store.get('visa.lang')) q.set('lang', S.lang);
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
}
function update() {
  t = T[S.lang];
  document.documentElement.classList.toggle('cmp', !!S.cmp);
  setText(); renderControls(); renderLegend(); renderRegions(); renderList(); renderDetail();
  restyle(); map.setSel(selObj()); sync();
}

/* ---------- boot ---------- */
async function boot() {
  setText();
  $('#cnt').textContent = t.loading;
  let world;
  try {
    [DATA, world] = await Promise.all([fetch('data/visa.json').then(r => r.json()), fetch('data/world.json').then(r => r.json())]);
  } catch (e) { $('#cnt').textContent = t.loadErr; return; }
  for (const p of DATA.places) byId.set(p.id, p);
  map = createMap($('#map'), world, {
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onPick: h => { const p = h && (h.point ? byId.get(h.point.id) : byFeat.get(h.feat)); select(p ? p.id : null); },
    onHover: (h, pos) => {
      const p = h && (h.point ? byId.get(h.point.id) : byFeat.get(h.feat)), tip = $('#tip');
      map.setHover(h && h.feat && p ? h.feat : null);
      $('#map').style.cursor = p ? 'pointer' : '';
      if (!p) { tip.hidden = true; return; }
      const s = st(p, S.id);
      tip.textContent = name(p) + ' · ' + t.catShort[s.s] + (s.d ? ' ' + dur(s.d) : '') + (s.maybe ? ' ?' : '');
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
  document.documentElement.classList.add('ready');

  $('#y0').onclick = () => { S.y = 0; update(); };
  $('#y3').onclick = () => { S.y = 3; update(); };
  $('#cmpsel').onchange = e => { S.cmp = e.target.value || null; S.cat = null; update(); };
  $('#q').oninput = e => { S.q = e.target.value; renderList(); };
  $('#zi').onclick = () => map.zoom(1.6); $('#zo').onclick = () => map.zoom(1 / 1.6);
  $('#zh').onclick = () => { S.reg = 'all'; update(); map.home(); };
  $('#lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; store.set('visa.lang', S.lang); update(); if ($('#about').open) fillAbout(); };
  $('#theme').onclick = () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const nx = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nx; store.set('visa.theme', nx); restyle();
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => restyle());
  const fillAbout = () => { $('#aboutbody').innerHTML = t.aboutHtml; $('#aboutx').textContent = '×'; $('#aboutx').setAttribute('aria-label', S.lang === 'zh' ? '关闭' : 'Close'); };
  $('#aboutb').onclick = () => { fillAbout(); $('#about').showModal(); };
  $('#aboutx').onclick = () => $('#about').close();
  $('#about').addEventListener('click', e => { if (e.target === $('#about')) $('#about').close(); });
  $('#share').onclick = async () => {
    const b = $('#share');
    try { await navigator.clipboard.writeText(location.href); } catch (e) { const i = el('input'); i.value = location.href; document.body.append(i); i.select(); try { document.execCommand('copy'); } catch (x) { } i.remove(); }
    b.textContent = t.copied; setTimeout(() => { b.textContent = t.share; }, 1400);
  };
  $('#save').onclick = () => {
    map.redraw();
    $('#map').toBlob(b => { if (!b) return; const a = el('a'); a.href = URL.createObjectURL(b); a.download = 'visa-map-' + S.id + (S.cmp ? '-vs-' + S.cmp : '') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sel && !$('#about').open) select(null); });
  window.__visa = { S, st, delta, tally, select, map, data: DATA };
}
boot();
