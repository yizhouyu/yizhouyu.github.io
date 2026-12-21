// The page of the sun calculator. Everything is worked out in the browser; nothing typed here is sent anywhere.
import { flight, toUtc, wall, guessMinutes, distance } from './flightsun.js?v=fb996d12';
const $ = s => document.querySelector(s), track = (n, v) => window.seatTrack && window.seatTrack(n, v);
const J = await (await fetch('airports.json?v=fb996d12')).json(), A = J.a.map(a => ({ id: a[0], city: a[1], name: a[2], land: a[3], ll: [a[4], a[5]], tz: J.tz[a[6]], big: a[7] })), BY = Object.fromEntries(A.map(a => [a.id, a]));
const PAGES = JSON.parse($('#pages').textContent); // airports that have a page of their own: {SEA: ['seattle', 'Seattle', 'land', 'take-off']}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff ]+/g, ' ').replace(/\s+/g, ' ').trim();
const ALIAS = { JFK: 'new york nyc kennedy 纽约 肯尼迪', LGA: 'new york nyc 纽约 拉瓜迪亚', EWR: 'new york nyc newark 纽约 纽瓦克', LAX: 'la los angeles 洛杉矶', SFO: 'sf bay area 旧金山 三藩', SEA: 'seatac 西雅图', LAS: 'vegas 拉斯维加斯', HNL: 'hawaii oahu waikiki 夏威夷 檀香山', LHR: 'london heathrow 伦敦 希思罗', LGW: 'london gatwick 伦敦', STN: 'london', LTN: 'london', LCY: 'london city', DXB: '迪拜', SYD: '悉尼', SIN: 'changi 新加坡', HND: 'tokyo 东京 羽田', NRT: 'tokyo 东京 成田', PEK: 'beijing 北京 首都', PKX: 'beijing 北京 大兴', PVG: 'shanghai 上海 浦东', SHA: 'shanghai 上海 虹桥', HKG: 'hong kong 香港', TPE: 'taipei 台北', ICN: 'seoul 首尔', GMP: 'seoul 首尔', CDG: 'paris 巴黎', ORY: 'paris', CAN: '广州', SZX: '深圳', CTU: '成都', TFU: '成都', BOS: '波士顿', ORD: 'chicago 芝加哥', MDW: 'chicago', IAD: 'washington dc 华盛顿', DCA: 'washington dc', BWI: 'washington', DFW: 'dallas', DAL: 'dallas', IAH: 'houston', HOU: 'houston', KIX: 'osaka 大阪', ITM: 'osaka', DEL: 'delhi', BOM: 'bombay', KUL: 'kl', MEX: 'cdmx', YYZ: 'toronto', YVR: 'vancouver', EZE: 'buenos aires', GRU: 'sao paulo', GIG: 'rio', FRA: 'frankfurt', OGG: 'maui hawaii', KOA: 'big island hawaii', LIH: 'kauai hawaii' };
for (const a of A) { a.k = norm([a.city, a.name, a.land, ALIAS[a.id] || ''].join(' ')); a.c = norm(a.city + ' ' + (ALIAS[a.id] || '')); }
const HUB = 'ATL LAX DFW DEN ORD JFK LAS MCO MIA CLT SEA SFO PHX EWR IAH BOS MSP FLL LGA DTW PHL HNL LHR DXB SYD SIN CDG AMS FRA IST HND HKG ICN BKK PVG PEK MAD BCN FCO MEL DEL BOM YYZ YVR MEX GRU'.split(' ');
export function search(q) {
  const n = norm(q); if (!n) return [];
  return A.map(a => { let s = 0; if (a.id.toLowerCase() === n) s = 100; else if (a.c.startsWith(n) || a.c.includes(' ' + n)) s = 50; else if (/[\u4e00-\u9fff]/.test(n) && a.c.includes(n)) s = 50; else if (n.split(' ').every(w => a.k.split(' ').some(x => x.startsWith(w)))) s = 25; else if (n.length > 2 && a.id.toLowerCase().startsWith(n)) s = 20; else if (n.length > 3 && a.k.includes(n)) s = 10; return s && { a, s: s + (a.big ? 6 : 0) + (HUB.includes(a.id) ? 9 : 0) }; }).filter(Boolean).sort((x, y) => y.s - x.s || (x.a.id < y.a.id ? -1 : 1)).slice(0, 8).map(x => x.a);
}
const label = a => `${a.city} (${a.id})`, st = { from: null, to: null, min: 0, own: false };
function combo(id) {
  const inp = $('#' + id), ul = $('#' + id + 'l'); let L = [], cur = 0;
  const close = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const draw = () => { ul.replaceChildren(...L.map((a, i) => { const li = document.createElement('li'); li.id = id + 'o' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === cur); const b = document.createElement('b'), d = document.createElement('span'), s = document.createElement('small'); b.textContent = a.id; d.textContent = a.city; s.textContent = a.name + ', ' + a.land; d.append(s); li.append(b, d); li.addEventListener('pointerdown', e => { e.preventDefault(); take(a); }); return li; })); ul.hidden = !L.length; inp.setAttribute('aria-expanded', String(!!L.length)); if (L.length) { inp.setAttribute('aria-activedescendant', id + 'o' + cur); ul.children[cur].scrollIntoView({ block: 'nearest' }); } };
  const take = a => { st[id] = a; inp.value = label(a); st.own = false; close(); calc(true); };
  inp.addEventListener('input', () => { st[id] = null; L = search(inp.value); cur = 0; draw(); $('#err').textContent = inp.value.trim().length > 2 && !L.length ? 'No airport by that name. Try the city or the three-letter code on your ticket.' : ''; });
  inp.addEventListener('focus', () => inp.select());
  inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!L.length) return; e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : L.length - 1)) % L.length; draw(); } else if (e.key === 'Enter') { e.preventDefault(); if (!ul.hidden && L[cur]) take(L[cur]); } else if (e.key === 'Escape') close(); });
  inp.addEventListener('blur', () => { if (!st[id] && inp.value.trim()) { const a = search(inp.value)[0]; if (a) take(a); } close(); });
  return take;
}
combo('from'); combo('to');
const dur = m => { const h = Math.floor(m / 60), k = Math.round(m % 60); return h ? k ? `${h} h ${k} min` : `${h} h` : `${k} min`; };
const clock = (ms, tz) => { const w = wall(ms, tz); return `${w.hh % 12 || 12}:${String(w.mm).padStart(2, '0')} ${w.hh < 12 ? 'am' : 'pm'}`; };
const SIDE = { L: 'left', R: 'right' }; let last = null;
function parts() { const d = $('#date').value.split('-').map(Number), t = $('#time').value.split(':').map(Number); return d.length === 3 && d[0] > 1900 && t.length === 2 && !d.concat(t).some(isNaN) ? [...d, ...t] : null; }
function calc(user) {
  const p = parts(), { from, to } = st, err = $('#err');
  if (!from || !to || !p) { $('#out').hidden = true; if (from && to && !p) err.textContent = 'Pick a date and a take-off time.'; return; }
  if (from === to) { $('#out').hidden = true; err.textContent = 'Those are the same airport. Pick two different ones.'; return; }
  err.textContent = ''; const km = distance(from.ll, to.ll);
  if (!st.own) { st.min = guessMinutes(km); $('#fh').value = Math.floor(st.min / 60); $('#fm').value = st.min % 60; }
  const t0 = toUtc(...p, from.tz), f = flight(from.ll, to.ll, t0, st.min); last = { f, t0 };
  const { L, R, N, D } = f.n, s = f.shade, h = $('#res'), say = $('#ressay'), way = `${from.city} to ${to.city}`;
  const show = { L: Math.round(100 * L / st.min), R: Math.round(100 * R / st.min) };
  h.textContent = s === 'L' || s === 'R' ? `Sit on the ${SIDE[s]} to stay out of the sun` : s === '=' ? 'Both sides get about the same sun' : D > .9 * st.min ? 'It is dark: no sun on either side' : 'Hardly any sun through either window';
  const more = s === 'L' ? [R, L] : [L, R];
  say.textContent = s === 'L' || s === 'R' ? `${way}: the ${SIDE[s === 'L' ? 'R' : 'L']} side has the sun for about ${dur(more[0])} of ${dur(st.min)}, the ${SIDE[s]} side for ${more[1] < 1 ? 'none of it' : 'about ' + dur(more[1])}.` : s === '=' ? `${way}: about ${dur(L)} on the left and ${dur(R)} on the right.` : `${way}, ${dur(st.min)} in the air${N > 20 ? `; for ${dur(N)} the sun is over the roof, the nose or the tail` : ''}.`;
  for (const k of 'LR') { const w = $('#w' + k); w.classList.toggle('lit', show[k] > 0); w.style.setProperty('--g', Math.min(1, show[k] / 60)); $('#m' + k).textContent = dur(Math.round(f.n[k])); }
  $('#sun-ev').replaceChildren(...f.ev.slice(0, 4).map(e => { const li = document.createElement('li'), a = Math.abs(e.rel), where = a < 20 ? 'straight ahead' : a > 160 ? 'right behind the tail' : `on the ${SIDE[e.side]}`; li.textContent = `${e.what === 'sunset' ? 'Sunset' : 'Sunrise'} ${where}, about ${dur(e.i)} after take-off (${clock(t0 + e.i * 6e4, from.tz)} ${from.city} time).`; return li; }));
  const line = $('#line'); line.replaceChildren(...f.runs.filter(r => r.to > r.from || f.runs.length === 1).map(r => { const i = document.createElement('i'); i.className = r.side; i.style.flex = `${Math.max(1, r.to - r.from)} 1 0`; return i; }));
  $('#t0').textContent = clock(t0, from.tz) + ' ' + from.id; $('#t1').textContent = clock(t0 + st.min * 6e4, to.tz) + ' ' + to.id;
  const sc = $('#scrub'); sc.max = st.min; sc.value = Math.round(st.min / 2); turn();
  const pg = PAGES[to.id], n = $('#next'); n.hidden = !pg; if (pg) { n.querySelector('p').textContent = pg[2]; const a = n.querySelector('a'); a.href = '../' + pg[0] + '/'; a.textContent = `Views into ${pg[1]} →`; }
  $('#out').hidden = false; if (user) track('sun_result', [s === '=' ? 'same' : s === '-' ? 'none' : s === 'L' ? 'left' : 'right']);
}
function turn() { // the plane from above, nose up, with the sun where it stands at the chosen minute
  if (!last) return; const i = +$('#scrub').value, m = last.f.points[Math.min(i, last.f.points.length - 1)], r = m.rel * Math.PI / 180, up = m.side !== 'D', k = 78 * Math.max(.18, Math.cos(Math.max(0, m.alt) * Math.PI / 180));
  const s = $('#sundot'); s.setAttribute('cx', 100 + k * Math.sin(r)); s.setAttribute('cy', 100 - k * Math.cos(r)); s.style.opacity = up ? 1 : .22; $('#ray').setAttribute('d', up ? `M${100 + (k - 14) * Math.sin(r)} ${100 - (k - 14) * Math.cos(r)}L100 100` : 'M0 0');
  $('#dialsay').textContent = `${dur(i)} after take-off (${clock(last.t0 + i * 6e4, st.from.tz)} in ${st.from.city}): ` + (m.side === 'D' ? 'the sun is down.' : m.side === 'N' ? (Math.abs(m.rel) < 90 && m.alt < 60 ? 'the sun is nearly straight ahead.' : m.alt < 60 ? 'the sun is nearly behind.' : 'the sun is high over the roof.') : `the sun is on the ${SIDE[m.side]}, ${m.alt < 10 ? 'low, right in the eyes' : m.alt < 35 ? 'fairly low' : 'high'} (${Math.max(0, Math.round(m.alt))}° up).`);
}
$('#scrub').addEventListener('input', turn);
for (const id of ['date', 'time']) $('#' + id).addEventListener('change', () => calc(true));
for (const id of ['fh', 'fm']) $('#' + id).addEventListener('change', () => { const m = (+$('#fh').value || 0) * 60 + (+$('#fm').value || 0); if (m >= 20 && m <= 1200) { st.min = Math.round(m); st.own = true; calc(true); } else { $('#err').textContent = 'Flight time: between 20 minutes and 20 hours.'; } });
const set = (from, to, time, date) => { st.from = BY[from] || null; st.to = BY[to] || null; st.own = false; $('#from').value = st.from ? label(st.from) : ''; $('#to').value = st.to ? label(st.to) : ''; if (time) $('#time').value = time; if (date) $('#date').value = date; };
$('#swap').addEventListener('click', () => { const { from, to } = st; if (from && to) { set(to.id, from.id); calc(true); } });
document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => { const [f, t, h] = b.dataset.try.split(' '); set(f, t, h); calc(true); $('#out').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }));
$('#copy').addEventListener('click', async e => { const h = [st.from.id, st.to.id, $('#date').value, $('#time').value.replace(':', ''), st.own ? st.min : ''].filter(Boolean).join('.'), u = location.origin + location.pathname + '?utm_source=share&utm_medium=link#' + h, b = e.currentTarget; try { await navigator.clipboard.writeText(u); b.textContent = 'Link copied'; } catch { prompt('Copy this link', u); } track('copy_link', ['sun']); setTimeout(() => { b.textContent = 'Copy link to this flight'; }, 1800); });
// start: tomorrow, 9 am; a shared link (#JFK.LAX.2026-12-22.0900) or #to=SEA from an airport page fills the form
const tm = new Date(Date.now() + 864e5); $('#date').value = `${tm.getFullYear()}-${String(tm.getMonth() + 1).padStart(2, '0')}-${String(tm.getDate()).padStart(2, '0')}`;
const h = (window.__seatHash || '').replace(/^#/, ''), m = h.match(/^([A-Z]{3})\.([A-Z]{3})(?:\.(\d{4}-\d\d-\d\d))?(?:\.(\d\d)(\d\d))?(?:\.(\d{2,4}))?$/), to = h.match(/^to=([A-Z]{3})$/);
if (m) { set(m[1], m[2], m[4] ? m[4] + ':' + m[5] : '', m[3]); if (m[6] >= 20 && m[6] <= 1200) { st.min = +m[6]; st.own = true; $('#fh').value = Math.floor(st.min / 60); $('#fm').value = st.min % 60; } } else if (to && BY[to[1]]) { set('', to[1]); $('#from').focus({ preventScroll: true }); } else set('JFK', 'LAX', '09:00');
calc(false); window.__ready = true; window.__sun = { search, st };
