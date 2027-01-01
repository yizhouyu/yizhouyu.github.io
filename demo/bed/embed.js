// The live picture on the question pages: same bed, same numbers as the main page, already set to the question.
// The still image stays until the 3D picture is ready, and for good if there is no WebGL.
import * as M from './model.js?v=e301c947';
import { T } from './i18n.js?v=e301c947';
import { track } from './track.js?v=e301c947';
import { caption } from './caption.js?v=e301c947';
const t = T.en, fig = document.querySelector('.fig'), box = fig.querySelector('.stage'), ctl = fig.querySelector('.ctl'), cap = fig.querySelector('figcaption'), s = M.parse('?' + fig.dataset.q), base = new URL('.', import.meta.url).pathname;
const el = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, half = v => Math.round(v * 2 - 1e-6) / 2, inch = v => half(v) + '″';
let stage, night = null, on = false, clock = 0; const beds = (fig.dataset.beds || '').split(',').filter(Boolean), adds = (fig.dataset.add || '').split(',').filter(Boolean), rooms = (fig.dataset.rooms || '').split(',').filter(Boolean), tallness = (fig.dataset.heights || '').split(',').filter(Boolean).map(Number), NIGHT = 18000;
function say() {
  cap.textContent = caption(s, t.beds, 'len' in fig.dataset);
  fig.querySelector('.full').href = base + '?' + M.query(s);
}
function draw() {
  ctl.textContent = ''; const seg = el('span', 'seg'); const b = (x, p, f) => { const e = el('button', '', x); e.type = 'button'; e.setAttribute('aria-pressed', !!p); e.onclick = f; return e; };
  if (beds.length > 1) { for (const id of beds) seg.append(b(t.beds[id], s.bed === id, () => { if (s.vs === id) s.vs = s.bed; s.bed = id; track('pick_bed', { bed: id }, [id]); go(); })); ctl.append(seg); }
  if (rooms.length > 1) { const g = el('span', 'seg'); for (const r of rooms) g.append(b(r.replace('x', '×'), s.room === r, () => { s.room = r; s.turn = false; track('pick_room', { room: r }, [r]); go(); })); ctl.append(g); }
  if (tallness.length) { const g = el('span', 'seg'); for (const h of tallness) g.append(b(`${Math.floor(h / 12)}′${h % 12}″`, s.h[0] === h, () => { s.h[0] = h; track('set_height', { kind: 'person' }, ['person']); go(); })); ctl.append(g); }
  if (fig.dataset.view) { const g = el('span', 'seg'); g.append(b(t.over, !s.side, () => { s.side = false; go(); }), b(t.sideby, s.side, () => { s.side = true; go(); })); ctl.append(g); }
  const A = { c: ['Cat', () => s.cats, () => { s.cats = s.cats ? 0 : 1; }], d: ['Dog', () => s.dogs.length, () => { s.dogs = s.dogs.length ? [] : ['l']; }], k: ['Kid', () => s.kids.length, () => { s.kids = s.kids.length ? [] : [M.KID]; }], p: ['2nd person', () => s.h.length > 1, () => { s.h = s.h.length > 1 ? [s.h[0]] : [s.h[0], 64]; }] };
  for (const k of adds) { const e = b((A[k][1]() ? '− ' : '+ ') + A[k][0], A[k][1](), () => { A[k][2](); track('add_sleeper', { kind: A[k][0] }, [k]); go(); }); e.className = 'tog'; ctl.append(e); }
  if (fig.dataset.night) { const p = b(on ? 'Skip' : 'Sleep one night', false, () => on ? end(false) : play()); p.className = 'pri'; p.removeAttribute('aria-pressed'); ctl.append(p); }
}
function go() { on = false; night = null; box.classList.remove('dim'); clockEl.hidden = true; draw(); say(); stage.set(s); }
const clockEl = el('p', 'clk'); clockEl.hidden = true; box.append(clockEl);
function play() { const q = { ...s, vs: '', room: '' }; s.vs = ''; s.side = false; s.room = ''; stage.set(q, true); night = M.night(q, 1 + Math.floor(Math.random() * 9999)); stage.play(night); stage.nd = 0.24; clock = 0; on = true; clockEl.hidden = false; track('play_night', { bed: s.bed }, [s.bed, 'page']); draw(); cap.textContent = t.resnote; }
function frame(dt) { if (!on) return; clock += dt; const h = Math.min(M.HOURS, clock / NIGHT * M.HOURS), q = Math.min(47, Math.floor(h * 6)); stage.seek(h); clockEl.textContent = t.am(Math.floor(q / 6), q % 6 * 10); if (h >= M.HOURS) end(true); }
function end(whole) { on = false; const v = M.tally(s, night), pc = M.percents(v.map(x => x.share)); stage.hold = true; stage.avg = pc.map(x => x / 100); stage.seek(4.6); clockEl.hidden = true; draw(); cap.textContent = night.who.map((w, i) => `${t.who[w.id]} ${pc[i]}%`).join(', ') + '. ' + t.resnote; }
const start = () => Promise.all([import('./stage.js?v=e301c947'), import('./bodies.js?v=e301c947').then(B => B.warm(M.sleepers(s)))]).then(([{ Stage }]) => {
  stage = new Stage(box, { fmt: inch, name: id => t.beds[id], fall: (e, short) => short ? t.fallS[e.kind] : t.fall[e.kind](t.the[e.id]), dims: (w, l) => [t.dimW(inch(w)), t.dimL(inch(l))], inset: [10, 10, 12, 10], maxPR: 2, len: 'len' in fig.dataset, bg: '#FFFFFF', onFrame: frame, onDrag: () => track('drag_view', {}, []) }); stage.set(s, true); stage.warmup().then(() => requestAnimationFrame(() => requestAnimationFrame(() => { const i = box.querySelector('picture'); if (i) { i.classList.add('off'); setTimeout(() => i.remove(), 400); } fig.classList.add('ready'); }))); draw(); say(); window.__bed = { stage, s, M };
}).catch(() => { ctl.hidden = true; });
say(); let begun = false; const io = new IntersectionObserver(e => { if (e[0].isIntersecting && !begun) { begun = true; io.disconnect(); (window.requestIdleCallback || setTimeout)(start, { timeout: 1200 }); } }, { rootMargin: '200px' });
if (document.readyState === 'complete') io.observe(box); else window.addEventListener('load', () => io.observe(box));
document.querySelectorAll('.rel a,.full').forEach(a => a.addEventListener('click', () => track('open_page', { page: a.classList.contains('full') ? 'main' : 'question' }, [a.classList.contains('full') ? 'main' : a.getAttribute('href').replace(/^.*?([a-z0-9-]+)\/?$/, '$1')])));
