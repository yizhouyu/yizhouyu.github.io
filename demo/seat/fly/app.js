// The interactive version of one airport (/demo/seat/<slug>/fly/): three chapters and a card. The airport is a parameter
// (<body data-ap="sfo">); its world, real tracks and numbers come from fly/<ap>/ (built by airports/fly_ground.py and fly_scene.py).
// New York keeps its own five-step page at /demo/seat/ (app.js); both share gl.js and cabin.js.
import { World, seatCamera, project, light, V } from '../gl.js?v=56acb3cb';
import { Cabin } from '../cabin.js?v=56acb3cb';
import * as E from './eng.js?v=56acb3cb';
import { landmarkMesh } from './lm.js?v=56acb3cb';
import { Wall } from './wall.js?v=56acb3cb';
import { T, fmt } from './i18n.js?v=56acb3cb';
import { PORTS } from './ports.js?v=56acb3cb';

const $ = id => document.getElementById(id), root = document.documentElement, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wait = ms => new Promise(r => setTimeout(r, ms)), mix = (a, b, k) => a + (b - a) * k;
const store = { get: k => { try { return localStorage.getItem('seat.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('seat.' + k, v); } catch { } } };
const AP = (document.body.dataset.ap || 'sfo').toLowerCase(), BASE = new URL(`./${AP}/`, import.meta.url).href, VQ = new URL(import.meta.url).search, // the stamp of this file (build/stamp.py) also stamps the airport's data
  PORT = PORTS.find(p => p.c.toLowerCase() === AP) || {};
const url = new URLSearchParams(location.search), hp = () => new URLSearchParams(location.hash.slice(1));
let lang = url.get('lang') || store.get('lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en'); if (!T[lang]) lang = 'en';
const t = () => T[lang], w = () => S.sc.text[lang], still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
const track = (n, v) => window.seatTrack && window.seatTrack(n, v);

const S = { ch: 1, sc: null, tr: null, sec: 0, speed: 0, until: 0, loop: null, done: null, hold: false, token: 0, open: { L: 0, R: 0 }, want: { L: 0, R: 0 }, glow: { L: 0, R: 0 }, hover: { L: 0, R: 0 }, look: { L: { yaw: 0, tilt: -4, fov: 30, uy: 0, ut: 0, uz: 1 }, R: { yaw: 0, tilt: -4, fov: 30, uy: 0, ut: 0, uz: 1 } }, pick: null, from: null, goals: [0, 0], done2: false, kind: 'A', dark: isDark() ? 1 : 0, flying: 0 };
window.__fly = S; S.E = E; S.rects = () => rect; S.bestAt = (tr, side) => bestAt(tr, side);
const cv = $('c'), wall = new Wall($('map')); let gl, world, cabin, dpr = 1, Wd = 0, Hd = 0, rect = { L: {}, R: {} }, scale = 1, slow = 0;
const el = () => (S.sc?.el || 0) * .3048;

// ---------- layout ----------
const phone = () => Wd < 760;
function layout() {
  Wd = innerWidth; Hd = innerHeight; const ph = phone(), top = ph ? 52 : 56, card = S.ch === 4, R = { L: {}, R: {} }; let y0, h, wd, gap;
  const headH = $('head').offsetHeight || 80;
  if (card) {
    if (ph) { wd = Math.min(Wd * .30, 130); h = wd * 1.3; gap = 26; y0 = top + 8; }
    else { h = Math.min(Hd * .50, 520, Wd * .38); wd = h * .70; gap = Math.max(52, Wd * .045); const x0 = Math.max(Wd * .05, 44); y0 = top + Math.max(24, (Hd - top - h) * .30); if (wd * 2 + gap > Wd * .52) { wd = (Wd * .52 - gap) / 2; h = wd / .7; } R.L = { cx: x0 + wd / 2, cy: y0 + h / 2, w: wd, h }; R.R = { cx: x0 + wd * 1.5 + gap, cy: y0 + h / 2, w: wd, h }; }
    if (ph) { R.L = { cx: Wd / 2 - gap / 2 - wd / 2, cy: y0 + h / 2, w: wd, h }; R.R = { cx: Wd / 2 + gap / 2 + wd / 2, cy: y0 + h / 2, w: wd, h }; }
  } else if (ph) { // the frames (8.5 % of the width round each window) keep 8 px from each other and from the words
    const mg = 18; wd = (Wd - mg * 2 - 8) / 2.17; gap = wd * .17 + 8; y0 = top + headH + wd * .085 + 8; const h1 = Math.min(wd * 1.36, Hd * (Hd < 700 ? .27 : .31)); h = Math.min(wd * 1.36, Hd * (Hd < 700 ? (S.ch === 2 ? .2 : .27) : S.ch === 2 ? .28 : .31));
    if (h < h1) { const w2 = h / (h1 / wd); gap += (wd - w2) * 1.1; wd = w2; y0 = top + headH + wd * .085 + 8; }   // a shorter window in chapter 2 is also narrower: the same shape as in chapter 1
    R.L = { cx: Wd / 2 - gap / 2 - wd / 2, cy: y0 + h / 2, w: wd, h }; R.R = { cx: Wd / 2 + gap / 2 + wd / 2, cy: y0 + h / 2, w: wd, h };
  } else {
    y0 = top + headH + clamp(Hd * .04, 18, 40); h = Math.max(200, Math.min(Hd * .55, 600, Hd - y0 - (S.ch === 3 ? 370 : 300))); gap = clamp(Wd * .27, 240, 520); wd = h * .70; if (wd * 2 + gap > Wd - 80) { wd = (Wd - 80 - gap) / 2; h = wd / .7; }
    R.L = { cx: Wd / 2 - gap / 2 - wd / 2, cy: y0 + h / 2, w: wd, h }; R.R = { cx: Wd / 2 + gap / 2 + wd / 2, cy: y0 + h / 2, w: wd, h };
  }
  rect = R; S.gap = gap; const bottom = R.L.cy + R.L.h / 2;
  for (const s of 'LR') { const r = R[s], b = $('w' + s), gr = r.w * .085; b.style.cssText = `left:${r.cx - r.w / 2 - gr}px;top:${r.cy - r.h / 2 - gr}px;width:${r.w + gr * 2}px;height:${r.h + gr * 2}px`; const p = $('p' + s); p.style.left = r.cx + 'px'; p.style.top = bottom + r.w * (ph ? .10 : .115) + 6 + 'px'; }
  $('head').style.cssText = card && !ph ? `top:${top + 6}px;left:auto;right:${Math.max(32, Wd * .04)}px;width:${Wd - R.R.cx - R.R.w / 2 - Math.max(44, Wd * .045) - Math.max(32, Wd * .04)}px;text-align:left` : `top:${top + (ph ? 2 : 6)}px`;
  const plB = Math.max(...['pL', 'pR'].map(q => $(q).getBoundingClientRect().bottom || bottom + 40)), f = $('foot'); f.hidden = card;
  f.style.cssText = ph ? `top:auto;bottom:${10}px` : `top:${plB + (Hd < 760 ? 10 : 22)}px`;
  const a = $('aisle'); if (ph) { const ft = f.getBoundingClientRect().top || Hd - 120, mid = (plB + ft) / 2; a.style.left = Wd / 2 + 'px'; a.style.top = mid + 'px'; S.band = [plB + 4, Math.max(plB + 20, ft - 6)]; } else { a.style.left = Wd / 2 + 'px'; a.style.top = R.L.cy + 'px'; S.band = null; }
  S.ringW = ph ? clamp((S.band[1] - S.band[0]) - 30 - ($('goals')?.offsetHeight || 0) - ($('sw') && !$('sw').hidden ? 48 : 0) - ($('cm') ? 44 : 0) - ($('nb') && !$('nb').hidden ? 28 : 0), 96, 190) : Math.round(clamp(gap - wd * .18, 170, 270));
  const q = $('tool'); if (card) { if (ph) q.style.cssText = `left:0;right:0;top:${plB + 8}px;bottom:0;padding:0 20px 24px`; else { const x = R.R.cx + R.R.w / 2 + Math.max(44, Wd * .045); q.style.cssText = `left:${x}px;right:${Math.max(32, Wd * .04)}px;top:${top + 16}px;bottom:16px`; } }
  const ring = document.querySelector('#aisle svg'); if (ring) { ring.setAttribute('width', S.ringW); ring.setAttribute('height', S.ringW); ringNames(); }
  const mb = $('mb'); if (mb) mb.style.width = Math.round(ph ? Wd - 48 : clamp(gap - wd * .12, 240, 360)) + 'px';
}
function resize() { layout(); dpr = Math.min(devicePixelRatio || 1, 2) * scale; cv.width = Math.round(Wd * dpr); cv.height = Math.round(Hd * dpr); }
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---------- the view ----------
let litC = null; const env = () => light(S.sc.story.az, S.sc.story.alt, performance.now() / 1000);
const aimAt = (p, side, x, y, z) => { const c = seatCamera(p, side), d = Math.hypot(x - p.x, y - p.y), v = V.norm([x - p.x, y - p.y, z - p.z - d * d / 14864000]); return { yaw: Math.atan2(V.dot(v, c.body.F), V.dot(v, c.body.R) * (side === 'L' ? -1 : 1)) * 57.2958, tilt: Math.asin(clamp(V.dot(v, c.body.U), -1, 1)) * 57.2958, d }; };
// the moment to show: the whole sight in one window if fly.json asks for it ('together'), else the airport pages' best moment
const bestAt = (tr, side) => (S.sc.together && E.together(tr, S.sc.sight, side, S.sc.together, steep())) ?? E.best(tr, S.sc.sight, side);
function targets() { const sc = S.sc; return [...sc.sight.map(q => ({ x: q[0], y: q[1], z: q[2] * .6, w: 3, km: 34 })), ...sc.lm.filter(m => m.rank >= 8 && m.ty !== 'label').map(m => ({ x: m.x, y: m.y, z: (m.z || 0) + m.top * .5, w: 1, km: 18, rank: m.rank }))]; }
const depOf = (p, m) => Math.atan2(p.z - m.z, m.d) * 57.3, steep = () => S.sc.steep || 40;   // fly.json 'steep': how far below the window the sight may sit (Waikiki, flown almost overhead)
function gaze(side, p, dt) {
  const lk = S.look[side], s = side === 'L' ? -1 : 1; let yaw, tilt, fov = 31, best = null;
  for (const m0 of targets()) { const r = E.relBearing(p, m0.x, m0.y), m = { ...m0, d: Math.hypot(m0.x - p.x, m0.y - p.y) }; if (Math.sign(r) !== s || Math.abs(r) < 28 || Math.abs(r) > 152 || m.d > m.km * 1000) continue; const sc = m.w / (m.d / 1000 + 2) * (depOf(p, m) > 32 ? .15 : 1); if (!best || sc > best.sc) best = { ...m, sc }; }
  // several points of the sight in this window (Waikiki and Diamond Head): aim between as many as the window is wide enough for
  const pts = best && best.w === 3 ? targets().filter(m => m.w === 3 || (m.rank >= 10 && Math.hypot(m.x - best.x, m.y - best.y) < 4000)).map(m => ({ ...m, r: E.relBearing(p, m.x, m.y), d: Math.hypot(m.x - p.x, m.y - p.y) })).filter(m => Math.sign(m.r) === s && Math.abs(m.r) >= 28 && Math.abs(m.r) <= 152 && m.d <= m.km * 1000 && depOf(p, m) <= steep()) : [];
  if (pts.length > 1) { const r = rect[side], asp = r && r.w ? r.w / r.h : .75, hx = 31 * asp / 1.3; const A = pts.map(m => aimAt(p, side, m.x, m.y, m.z)).sort((a, b) => a.yaw - b.yaw); let pick = null; const sc = g => g.length * 10 - (g[g.length - 1].yaw - g[0].yaw) / 100; for (let i = 0; i < A.length; i++) for (let j = i; j < A.length; j++) { const g = A.slice(i, j + 1); if (g[g.length - 1].yaw - g[0].yaw <= hx && (!pick || sc(g) > sc(pick))) pick = g; } const y0 = Math.min(...pick.map(a => a.yaw)), y1 = Math.max(...pick.map(a => a.yaw)), t0 = Math.min(...pick.map(a => a.tilt)), t1 = Math.max(...pick.map(a => a.tilt)); fov = clamp(Math.max(170 / (Math.min(...pick.map(m => m.d)) / 1000), (y1 - y0) * 1.3 / asp, (t1 - t0) * 1.5), 12, 36); yaw = (y0 + y1) / 2; tilt = (t0 + t1) / 2 - fov * .1 * Math.max(0, 1 - (t1 - t0) / 15); }
  else if (best) { const a = aimAt(p, side, best.x, best.y, best.z); fov = clamp(170 / (best.d / 1000), 12, 31); yaw = a.yaw; tilt = a.tilt - fov * .05; }
  else { const h = p.h / 57.2958, a = aimAt(p, side, p.x + Math.cos(h) * s * 30000, p.y - Math.sin(h) * s * 30000, el()); yaw = 0; tilt = a.tilt - fov * .08; }
  yaw = clamp(yaw, -55, 57); tilt = clamp(tilt, 8 - steep(), 18); const k = 1 - Math.exp(-dt * (S.speed > 20 ? 6 : 3)); lk.yaw += (yaw - lk.yaw) * k; lk.fov += (fov - lk.fov) * k; lk.tilt += (tilt - lk.tilt) * k;
  if (!lk.drag && S.speed > 0) { const b = 1 - Math.exp(-dt * .5); lk.uy -= lk.uy * b; lk.ut -= lk.ut * b; }
}
function snapGaze() { if (!S.tr) return; const p = E.pose(S.tr, S.sec, el()), sp = S.speed; for (const s of 'LR') { S.look[s].uy = S.look[s].ut = 0; S.look[s].uz = 1; gaze(s, p, 10); } S.speed = sp; }
const WING = { x: -9, z: -2.5, fov: 33, wy: -24 };
function camera(side, p, r = rect[side]) { const lk = S.look[side]; return seatCamera(p, side, clamp(lk.yaw + lk.uy, -60, 62), clamp(lk.tilt + lk.ut, 2 - steep(), 24), clamp(lk.fov * lk.uz, 6, 46), r.w / r.h, WING.wy); }
// is the city in this window right now? (amber glow, and what tests/fly_truth.mjs checks against the numbers)
function cityIn(side, p, cam) { if (cam) for (const [x, y, z] of S.sc.sight) { const q = project(cam, [x, y, z * .8]); if (q.z > 0 && q.z < 36000 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1) return true; } return false; }
S.cityIn = cityIn; S.camera = camera;

// ---------- frame ----------
let last = 0, frames = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000 || .016, dt = Math.min(.05, raw), simDt = Math.min(.5, raw); last = now;
  if (raw > 0 && world?.full) { acc += Math.min(raw, 1); frames++; if (frames === 40 || (frames >= 6 && acc > 1.2)) { const ms = acc / frames * 1000; frames = acc = 0; if (ms > 30 && scale > .4 && (S.open.L > .5 || S.open.R > .5)) { if (++slow > 1 || ms > 90) { scale = Math.max(.35, scale * (ms > 90 ? .6 : .8)); world.low = true; resize(); slow = 0; } } else slow = 0; } }
  for (const s of 'LR') { const o = S.open[s], q = S.want[s]; S.open[s] = still ? q : o + clamp(q - o, -dt * 1.7, dt * 1.7); S.hover[s] *= .9; }
  if (S.tr && S.speed && !S.hold) { S.sec += simDt * S.speed; if (S.loop && S.sec > S.loop[1]) S.sec = S.loop[0]; if (!S.loop && S.sec >= S.until) { S.sec = S.until; S.speed = 0; const d = S.done; S.done = null; d && d(); } bar(); }
  S.dark += ((isDark() ? 1 : 0) - S.dark) * Math.min(1, dt * 6); draw(dt);
}
function draw(dt) {
  if (!gl || !S.sc) return; const en = env(), p = S.tr ? E.pose(S.tr, S.sec, el()) : null; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const cams = {};
  for (const s of 'LR') { if (!p || !world) continue; gaze(s, p, dt); const r = rect[s]; if (S.open[s] < .01 || !r.w) continue; const cam = cams[s] = camera(s, p); world.draw(cam, [Math.round((r.cx - r.w / 2) * dpr), Math.round((Hd - r.cy - r.h / 2) * dpr), Math.round(r.w * dpr), Math.round(r.h * dpr)], en, { wing: WING, low: world.low }); }
  for (const s of 'LR') { const on = p && S.open[s] > .4 && cityIn(s, p, cams[s]) && seesNow(s, p); S.glow[s] += ((on ? 1 : 0) - S.glow[s]) * Math.min(1, dt * 3); }
  cabin.draw(Wd, Hd, dpr, 'LR'.split('').map(s => ({ ...rect[s], open: ease(S.open[s]), glow: S.glow[s], hover: S.hover[s], sky: en.haze })), { dark: S.dark, t: performance.now() / 1000, warm: [1, .70, .28] });
  S.cams = cams; labels(cams, p); mapFrame(p); if (!S.drawn && world?.ready) { S.drawn = true; document.body.classList.add('drawn'); }
}
const ease = x => x * x * (3 - 2 * x);
// a landing on which neither side sees the city: a window glows, and names its landmarks, only while the city is really in view from it (the airport pages' rule)
const seesNow = (s, p) => S.tr?.side !== '-' || !!E.sideAt(p, S.sc.sight)[s];
const pool = []; function labels(cams, p) {
  const out = []; if (p) for (const s of 'LR') { const cam = cams[s], r = rect[s]; if (!cam || S.open[s] < .9 || r.w < 110 || !seesNow(s, p)) continue; const c = [];
    for (const m of S.sc.lm) { if (m.id === 'bayeast') continue; const z = (m.z || 0) + m.top, q = project(cam, [m.x, m.y, z]), d = Math.hypot(m.x - p.x, m.y - p.y); if (q.z < 0 || d > 30000 || Math.abs(q.x) > .80 || q.y < -.75 || q.y > .55 || (E.relBearing(p, m.x, m.y) < 0 ? 'L' : 'R') !== s) continue; c.push({ id: m.id, name: m[lang], x: r.cx + q.x * r.w / 2, y: r.cy - q.y * r.h / 2, rk: m.rank + (m.id === S.lastLab?.[s] ? 1.5 : 0) }); }
    c.sort((a, b) => b.rk - a.rk); const used = []; for (const l of c) { if (used.length >= (r.w > 230 ? 2 : 1)) break; if (used.some(u => Math.abs(u.x - l.x) < 120)) continue; l.lift = 30 + used.length * 24; used.push(l); } if (used[0]) (S.lastLab = S.lastLab || {})[s] = used[0].id; for (const u of used) out.push({ ...u, r }); }
  while (pool.length < out.length) { const d = document.createElement('div'); d.append(document.createElement('span'), document.createElement('i')); $('labels').append(d); pool.push(d); }
  pool.forEach((d, i) => { const l = out[i]; if (!l) { d.style.opacity = 0; return; } d.style.opacity = 1; if (d.firstChild.textContent !== l.name) d.firstChild.textContent = l.name; const hw = d.offsetWidth / 2 + 14, x = clamp(l.x, l.r.cx - l.r.w / 2 + hw, l.r.cx + l.r.w / 2 - hw); d.style.left = x + 'px'; d.style.top = l.y - l.lift + 'px'; d.lastChild.style.height = l.lift - 4 + 'px'; d.lastChild.style.left = `calc(50% + ${l.x - x}px)`; });
}
// ---------- the map on the wall ----------
function textRects() { const o = [], add = r => { if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < Hd) o.push({ x: r.left, y: r.top, w: r.width, h: r.height }); }, text = e => { const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n; (n = tw.nextNode());) { if (!n.textContent.trim()) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) add(r); } for (const p of e.querySelectorAll('.pile')) { const k = [...p.children].map(c => c.getBoundingClientRect()); if (k.length) { const l = Math.min(...k.map(r => r.left)), t = Math.min(...k.map(r => r.top)); add({ left: l, top: t, width: Math.max(...k.map(r => r.right)) - l, height: Math.max(...k.map(r => r.bottom)) - t, bottom: Math.max(...k.map(r => r.bottom)) }); } } };
  for (const q of ['#h', '#p', '#say', '#pL', '#pR', '#boot', '#goals', '#tool', '.credit']) { const e = document.querySelector(q); if (!e || e.closest('[hidden]') || getComputedStyle(e).opacity === '0' || getComputedStyle(e).visibility === 'hidden') continue; text(e); }
  for (const e of document.querySelectorAll('#go button, #top > *:not(.sp), .plate .sh, #h button, #goals span, #sw:not([hidden]) button, #cm:not([hidden]) button')) if (getComputedStyle(e).visibility !== 'hidden') add(e.getBoundingClientRect()); if ($('bar').classList.contains('on')) add($('bar').getBoundingClientRect()); if (!$('tool').hidden) add($('tool').getBoundingClientRect());
  for (const e of document.querySelectorAll('#aisle .gl, #kn, #sw:not([hidden]) button, #mb, #mn, #nb:not([hidden])')) add(e.getBoundingClientRect()); const ring = document.querySelector('#aisle svg'); if (ring) { const r = ring.getBoundingClientRect(); o.push({ x: r.left + r.width * .06, y: r.top + r.height * .06, w: r.width * .88, h: r.height * .88, r: r.width * .44 }); } return o; }
function mapView() {
  const sc = S.sc, L = rect.L, ph = phone(); let px, py, s, clip, corner, cx = sc.mapc[0], cy = sc.mapc[1];
  if (S.ch === 2) { cx = sc.airport[0] / 1000; cy = sc.airport[1] / 1000; }
  if (S.ch === 4) { if (ph) { clip = [0, 0, 0, 0]; px = py = 0; s = 1; corner = []; } else { const y = L.cy + L.h / 2 + 58, x1 = rect.R.cx + rect.R.w / 2 + 20; clip = [0, y, x1, Hd - y]; px = (L.cx + rect.R.cx) / 2; py = y + (Hd - y) / 2; s = Math.min((Hd - y) / (sc.span * .8), x1 / sc.span / 1.1); corner = [[px, Hd - 18]]; } }
  else if (ph) { const y = S.band[0], ft = S.ch === 2 ? S.band[1] : Math.min(S.band[1], ...[...document.querySelectorAll('#say,#go button,#bar.on')].filter(e => e.innerText?.trim() || e.id === 'bar').map(e => e.getBoundingClientRect()).filter(r => r.height > 2 && r.top > y).map(r => r.top - 14)), y1 = Math.max(y, ft); clip = [0, y, Wd, Math.max(0, y1 - y)]; px = Wd / 2; py = (y + y1) / 2; s = Math.min(Wd / sc.span * .9, (y1 - y) / (sc.span * .62)); if (S.ch === 2) s = S.ringW / 2 / 16; else { const city = sc.names.find(n => n[3] === 'city'); if (city) { const a = sc.airport[1] / 1000, c = city[2] / 1000; s = Math.min(s, Math.max(1, y1 - y - 64) / Math.max(1, Math.abs(c - a))); cy = (a + c) / 2; py = (y + y1) / 2 + 6; } } corner = []; }
  else { clip = [0, 0, Wd, Hd]; px = Wd / 2; py = L.cy; const free = (S.gap || 300) - L.w * .2; s = S.ch === 2 ? S.ringW / 2 / 16 : clamp(free / sc.span, 5, 16); corner = [[Wd / 2, L.cy + L.h / 2 + 2], [Wd / 2, L.cy - L.h / 2 - 8]]; }
  return { px, py, s, x: cx, y: cy, clip, corner };
}
function mapFrame(p) {
  if (!wall.land) return; const st = getComputedStyle(root), N = w().names, names = S.sc.names.map(([k, x, y, kind]) => [N[k], x, y, kind]).concat([[N.ap, ...S.sc.airport, 'ap']]);
  wall.set(mapView(), Wd, Hd, Math.min(2, devicePixelRatio || 1), [rect.L, rect.R].filter(r => r.w), textRects(), { dark: S.dark, ink: st.getPropertyValue('--ink').trim(), soft: st.getPropertyValue('--soft').trim(), warm: st.getPropertyValue('--warm').trim(), north: t().north, ten: t().ten }, names);
  const show = p && S.tr && (S.ch > 1 || S.pick); let fl = null;
  if (show) { const cones = []; for (const s of 'LR') { if (S.open[s] < .2) continue; const lk = S.look[s], r = rect[s], half = Math.max(8, Math.atan(Math.tan(clamp(lk.fov * lk.uz, 6, 46) / 114.6) * r.w / r.h) * 57.3), yw = clamp(lk.yaw + lk.uy, -60, 62); cones.push({ dir: p.h + (s === 'L' ? -90 + yw : 90 - yw), half, open: Math.min(1, S.open[s]), hot: S.glow[s] > .5 }); } fl = S.ch === 2 ? { tr: S.tr, p, cones: [], noPlane: true } : { tr: S.tr, p, cones }; } // chapter 2: the plane on the ring is the only plane
  wall.draw(fl); S.wall = wall;
}

// ---------- words ----------
const mmss = s => { s = Math.max(0, Math.round(s / 10) * 10); const m = Math.floor(s / 60), r = s % 60; return lang === 'zh' ? (m ? `${m} 分${r ? ' ' + r + ' 秒' : '钟'}` : s + ' 秒') : (m ? `${m} min${r ? ' ' + r + ' s' : ''}` : s + ' s'); };
const cl = s => lang === 'zh' ? String(s).split(/(?<=[，。：？！])/).map(m => `<span class="cl">${m}</span>`).join('') : String(s).split(/(?<=[.?!,:])\s/).map(m => `<span class="cl">${m}</span>`).join(' ');
const say = (h, q) => { $('say').innerHTML = (h || '') + (q ? `<span class="q">${q}</span>` : ''); };
const go = (...b) => { const g = $('go'); g.textContent = ''; for (const x of b) { if (!x) continue; const e = document.createElement('button'); e.className = x.cls || 'btn'; e.textContent = x.t; e.onclick = x.f; if (x.id) e.id = x.id; g.append(e); } };
function head(p) { const c = w().city; $('h').innerHTML = `<span class="cl">${S.ch === 3 && S.kind === 'D' ? t().off : t().land}</span> <button type="button" id="apb" aria-haspopup="dialog">${c}<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`; $('apb').onclick = () => ports('title'); $('p').innerHTML = p ? cl(p) : ''; }
const list = a => a.length < 2 ? a.join('') : lang === 'zh' ? a.join('、') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function plates(fn) { for (const s of 'LR') $('p' + s).innerHTML = fn(s); }
const seatPlate = s => `<b>${s === 'L' ? t().seatL : t().seatR}</b> <span class="st">${s === 'L' ? t().seatLs : t().seatRs}</span>`;
function shades(on) { for (const s of 'LR') { const p = $('p' + s); let b = p.querySelector('.sh'); if (!on) { b?.remove(); continue; } if (!b) { b = document.createElement('button'); b.className = 'sh'; b.onclick = () => tap(s); p.append(b); } b.textContent = S.want[s] > .5 ? t().shClose : t().shOpen; } }

// ---------- flying ----------
function fly(tr, from, to, speed) { S.tr = tr; S.sec = from; S.until = to; S.speed = speed; S.loop = null; S.hold = false; snapGaze(); return new Promise(r => S.done = r); }
function loop(tr, a, b, speed, at) { S.tr = tr; S.sec = at ?? a; S.loop = [a, b]; S.speed = speed; S.done = null; snapGaze(); }
const trk = k => S.sc.tracks[k] && E.decode(S.sc.tracks[k]);
const loopBest = (tr, side) => { const m = bestAt(tr, side); loop(tr, Math.max(0, m - 30), Math.min(tr.T, m + 36), 1.6, m - 6); };
function bar() { const b = $('bar'), on = S.flying && S.tr; b.classList.toggle('on', !!on); if (!on) return; const k = clamp((S.sec - S.from) / (S.until - S.from), 0, 1); $('fill').style.width = k * 100 + '%'; $('pl').style.left = k * 100 + '%'; const left = S.tr.T - S.sec; $('say').textContent = S.tr.k === 'A' ? (left <= 1 ? t().landed : fmt(t().toLand, { t: mmss(left) })) : fmt(t().sinceOff, { t: mmss(S.sec) }); }

// ---------- chapters ----------
function setCh(n, opt = {}) {
  S.ch = n; S.token++; S.flying = 0; S.loop = null; S.speed = 0; S.done = null; S.pick = null; S.hold = false; S.want.L = S.want.R = 0; S.choose = null; S.canTap = false;
  document.body.className = 'ch' + n + (S.drawn ? ' drawn' : '') + (gl ? '' : ' nogl'); $('tool').hidden = n !== 4; $('foot').hidden = n === 4; $('aisle').innerHTML = ''; say(''); go(); shades(false); $('bar').classList.remove('on'); dots();
  track('fly_step', [AP, n]); ({ 1: ch1, 2: () => ch2(opt.from), 3: ch3, 4: card })[n](); resize(); hash();
}
function hash() { const h = new URLSearchParams(); h.set('s', S.ch); if (S.ch === 2 && S.from && S.from !== S.sc.start) h.set('from', S.from); history.replaceState(null, '', location.pathname + location.search + '#' + h); }
function dots() { const d = $('dots'); d.innerHTML = ''; for (let i = 1; i <= 3; i++) { const l = document.createElement('li'); if (i < S.ch) l.className = 'on'; if (i === S.ch) l.className = 'now'; d.append(l); } d.setAttribute('aria-label', fmt(t().ch, { n: Math.min(3, S.ch) })); }
const skip = () => ({ t: t().skip, cls: 'txt', f: () => setCh(4) });
// 1. guess a side
function ch1() {
  head(w().c1); plates(seatPlate); const tr = trk('A.' + S.sc.start), win = tr.side, m = bestAt(tr, win); S.c1 = { tr, win, a: clamp(Math.min(m - 70, tr.T - 170), 0, tr.T - 60) }; S.tr = tr; S.sec = S.c1.a; snapGaze(); S.choose = guess; go(skip());
}
async function guess(s) {
  if (S.pick || !S.sc) return; S.pick = s; S.choose = null; const tk = S.token, { tr, win, a } = S.c1; S.want[s] = 1; $('p').innerHTML = ''; go({ t: t().skipLand, cls: 'txt', f: () => { S.sec = tr.T - 1; } }); S.flying = 1; S.from = a;
  await fly(tr, a, tr.T + 6, 11); if (tk !== S.token) return; S.flying = 0; $('bar').classList.remove('on');
  const ok = s === win; track('fly_guess', [AP, ok ? 'right' : 'wrong']); const sec = E.seen(tr, S.sc.sight)[win];
  if (ok) say(`<b>${cl(fmt(t().c1ok, { t: mmss(sec), side: win === 'L' ? t().sideL : t().sideR }))}</b>`);
  else say(`<b>${cl(t().c1no)}</b>`);
  S.want.L = S.want.R = 1; S.canTap = true; shades(true); loopBest(tr, win);
  go({ t: (S.sc.mode === 'wind' ? t().n1w : S.sc.mode === 'month' ? t().n1m : t().n1), f: () => setCh(2) }, { t: t().again, cls: 'txt', f: () => { S.token++; const k = S.token; S.flying = 1; S.from = a; go({ t: (S.sc.mode === 'wind' ? t().n1w : S.sc.mode === 'month' ? t().n1m : t().n1), f: () => setCh(2) }); fly(tr, a, tr.T + 6, 11).then(() => { if (k === S.token) { S.flying = 0; $('bar').classList.remove('on'); loopBest(tr, win); } }); } });
  $('go').firstChild.focus({ preventScroll: true });
}
// 2. change the one thing that decides it: where you come from (wind ring and month bar: later airports, same chapter)
function ch2(f0) {
  const WIND = S.sc.mode === 'wind', MONTH = S.sc.mode === 'month'; head(WIND ? t().c2w : MONTH ? t().c2m : t().c2p); S.goals = [0, 0]; S.done2 = false; S.canTap = true; S.want.L = S.want.R = 1; shades(true);
  if (!['from', 'wind', 'month'].includes(S.sc.mode)) throw new Error('chapter 2 control for ' + S.sc.mode + ' is not built yet');
  if (MONTH) mbar(); else ring(); const g = S.sc.from.some(q => q.id === f0) || (f0 === 'calm' && S.sc.calm) ? f0 : S.sc.start; S.from = null; setFrom(g, true); goals(); go(skip());
}
const fromAt = deg => { deg = (deg % 360 + 360) % 360; let best = null; for (const g of S.sc.from) for (const [lo, hi] of g.b) { const inn = lo < hi ? deg >= lo && deg < hi : deg >= lo || deg < hi; if (inn) return g.id; const d = Math.min(...[lo, hi].map(v => Math.abs(((deg - v) % 360 + 540) % 360 - 180))); if (!best || d < best.d) best = { id: g.id, d }; } return best.id; };
const midOf = id => { const g = S.sc.from.find(q => q.id === id), [lo, hi] = g.b.reduce((a, b) => (((b[1] - b[0]) + 360) % 360 > ((a[1] - a[0]) + 360) % 360 ? b : a)); return (lo + ((hi - lo + 360) % 360) / 2) % 360; };
// the month bar (Singapore): twelve months in a row, drag or tap along it; the chosen month's name under it
function mbar() {
  const ids = S.sc.from.map(g => g.id); $('aisle').innerHTML = `<div class="mbar hit" id="mb" tabindex="0" role="slider" aria-label="${t().c2mlab}" aria-valuemin="1" aria-valuemax="12">${ids.map(id => `<span class="mm" data-g="${id}">${w().fromI[id]}</span>`).join('')}</div><div class="mname" id="mn"></div><div class="sw" id="sw" role="group" hidden></div><div class="goals" id="goals"></div><div class="nb" id="nb" hidden></div>`;
  const mb = $('mb'), at = e => { const r = mb.getBoundingClientRect(); setFrom(ids[clamp(Math.floor((e.clientX - r.left) / r.width * ids.length), 0, ids.length - 1)]); };
  let d = false; mb.addEventListener('pointerdown', e => { d = true; mb.setPointerCapture(e.pointerId); at(e); }); mb.addEventListener('pointermove', e => d && at(e)); for (const n of ['pointerup', 'pointercancel']) mb.addEventListener(n, () => { d = false; });
  mb.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); setFrom(ids[(ids.indexOf(S.from) + k + ids.length) % ids.length]); });
}
function ring() {
  const R = 104, arc = (a0, a1, r) => { const p = a => [Math.sin(a / 57.2958) * r, -Math.cos(a / 57.2958) * r], [x0, y0] = p(a0), [x1, y1] = p(a1), big = ((a1 - a0 + 360) % 360) > 180 ? 1 : 0; return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${big} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  let segs = '', labs = ''; for (const g of S.sc.from) { for (const [lo, hi] of g.b) segs += `<path class="seg" data-g="${g.id}" d="${arc(lo + 1.5, hi - 1.5, R)}"/>`; const m = midOf(g.id), x = Math.sin(m / 57.2958) * (R + 34), y = -Math.cos(m / 57.2958) * (R + 34), cy = Math.cos(m / 57.2958), base = cy > .4 ? 'text-after-edge' : cy < -.4 ? 'text-before-edge' : 'central'; labs += `<text class="gl" data-g="${g.id}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" style="text-anchor:${Math.abs(x) < 20 ? 'middle' : x > 0 ? 'start' : 'end'};dominant-baseline:${base}">${w().from[g.id]}</text>`; }
  $('aisle').innerHTML = `<svg class="dial from live hit" viewBox="-132 -132 264 264" width="${S.ringW}" height="${S.ringW}" tabindex="0" role="slider" aria-label="${S.sc.mode === 'wind' ? t().c2wlab : t().c2lab}"><circle class="ring" r="${R}"/>${segs}${labs}<circle class="apt" r="5"/><g id="kn">${S.sc.mode === 'wind' ? '<path class="gust" d="M-8 14 v14 M0 16 v20 M8 14 v14"/><circle class="wk" r="11"/>' : '<path class="pl" d="M0 -11 l2.6 5 v5 l10 7 v3 l-10 -3 v6 l3.6 2.6 v2.2 l-6.2 -1.6 l-6.2 1.6 v-2.2 l3.6 -2.6 v-6 l-10 3 v-3 l10 -7 v-5z"/>'}</g><circle r="${R + 30}" fill="transparent"/></svg>${S.sc.calm ? `<div class="sw" id="cm"><button type="button" class="chip" data-g="calm" aria-pressed="false">${w().from.calm}</button></div>` : ''}<div class="sw" id="sw" role="group" hidden></div><div class="goals" id="goals"></div><div class="nb" id="nb" hidden></div>`;
  const cb = document.querySelector('#cm button'); if (cb) cb.onclick = () => { setFrom('calm'); knob(); };
  const sv = $('aisle').firstElementChild, set = (e, end) => { const r = sv.getBoundingClientRect(), deg = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 57.2958; S.knob = deg; setFrom(fromAt(deg)); if (end) { S.knob = null; knob(); } else knob(deg); };
  let d = false; sv.addEventListener('pointerdown', e => { d = true; sv.setPointerCapture(e.pointerId); set(e); }); sv.addEventListener('pointermove', e => d && set(e)); for (const n of ['pointerup', 'pointercancel']) sv.addEventListener(n, e => { if (d) set(e, true); d = false; });
  sv.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); const ids = [...S.sc.from].sort((a, b) => midOf(a.id) - midOf(b.id)).map(g => g.id), i = ids.indexOf(S.from); setFrom(ids[(i + k + ids.length) % ids.length]); knob(); });
}
// the names round the ring keep 13 px on screen whatever the ring's size; when they do not all fit, only the chosen one shows, inside the ring
const NAMEPX = 13, px2u = () => 264 / (S.ringW || 264);
function ringNames() {
  const sv = document.querySelector('#aisle svg.dial.from'); if (!sv) return; const u = px2u(); sv.classList.remove('only');
  for (const e of sv.querySelectorAll('.gl')) e.style.fontSize = NAMEPX * u + 'px';
  const R = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right + 4 && a.right + 4 > b.left && a.top < b.bottom + 3 && a.bottom + 3 > b.top, L = [...sv.querySelectorAll('.gl')].map(R);
  const other = [...document.querySelectorAll('#goals span, #sw:not([hidden]) button, #cm button, #pL > *, #pR > *, #h, #p, #say, #go button, #wL, #wR')].map(R).filter(r => r.width > 1 && r.height > 1);
  const fits = L.every((r, i) => r.left >= 6 && r.right <= Wd - 6 && !L.some((q, j) => j !== i && hit(r, q)) && !other.some(q => hit(r, q)));
  if (!fits) sv.classList.add('only'); centreName();
}
function centreName() {
  const sv = document.querySelector('#aisle svg.dial.from'); if (!sv) return; let t = sv.querySelector('.rn'); if (!sv.classList.contains('only')) { t?.remove(); return; }
  if (!t) { t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('class', 'rn'); sv.querySelector('.apt').after(t); }
  let name = (w().fromC || w().from)[S.from] || ''; const u = px2u(), fs = NAMEPX * u; t.style.fontSize = fs + 'px'; t.textContent = name; t.setAttribute('x', 0); t.setAttribute('y', 34);
  const room = 2 * Math.sqrt(104 * 104 - 46 * 46) - 24; if (t.getComputedTextLength() > room && w().fromC) { name = w().from[S.from] || name; t.textContent = name; } if (t.getComputedTextLength() > room) { const sp = [...name].map((c, i) => c === ' ' ? i : -1).filter(i => i > 0).sort((x, y) => Math.abs(x - name.length / 2) - Math.abs(y - name.length / 2))[0], m = /^(.+?[,、，])\s*(.+)$/.exec(name) || (sp ? [null, name.slice(0, sp), name.slice(sp + 1)] : [null, name.slice(0, Math.ceil(name.length / 2)), name.slice(Math.ceil(name.length / 2))]); t.textContent = ''; [m[1], m[2]].forEach((x, i) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); s.setAttribute('x', 0); s.setAttribute('y', 26 + i * fs * 1.15); s.textContent = x; t.append(s); }); }
}
function knob(deg) { const mb = $('mb'); if (mb) { for (const e of mb.querySelectorAll('[data-g]')) e.classList.toggle('on', e.dataset.g === S.from); const nm = (w().fromC || w().from)[S.from] || ''; mb.setAttribute('aria-valuenow', S.from); mb.setAttribute('aria-valuetext', nm); $('mn').textContent = nm; return; } const g = $('kn'); if (!g) return; const calm = S.from === 'calm' && deg == null, a = calm ? 0 : deg ?? midOf(S.from); g.style.display = calm ? 'none' : ''; g.setAttribute('transform', S.sc.mode === 'wind' ? `rotate(${a}) translate(0 -104)` : `rotate(${a}) translate(0 -104) rotate(180)`); document.querySelector('#cm button')?.setAttribute('aria-pressed', String(S.from === 'calm')); for (const e of document.querySelectorAll('#aisle [data-g]')) e.classList.toggle('on', e.dataset.g === S.from); const sv = g.ownerSVGElement; sv.setAttribute('aria-valuetext', (w().fromC || w().from)[S.from]); centreName(); }
// a place where both sides happen often: the majority side flies first; two small buttons swap to the other real flight, and a goal counts only for the side actually watched
const goalSide = q => (/^([LR]) /.exec(q.test) || [])[1];   // N (neither side) and E (nearly even) count for either side
// a month is never counted (ANALYTICS.md): fly_pick says only 'month' for the month bar
function setFrom(g, init) {
  if (g === S.from) return; S.from = g; const n = S.sc.num['A.' + g], win = E.winner(n), oth = win === 'L' ? 'R' : 'L', nei = E.shown(n) === '-'; S.alt = !nei && S.sc.tracks[`A.${g}.${oth}`] && Math.min(n[0], n[1]) >= 20 ? oth : null;
  plates(s => `<b>${s === 'L' ? t().seatL : t().seatR}</b><span class="big ${s === win && !nei ? 'hot' : ''}">${n[s === 'L' ? 0 : 1]}%</span>`); shades(true); knob(); const nb = $('nb'); if (nb) { nb.hidden = !nei; nb.textContent = nei ? fmt(t().neither, { n: n[3] }) : ''; }
  const sw = $('sw'); if (sw) { sw.hidden = !S.alt; sw.innerHTML = S.alt ? 'LR'.split('').map(s => `<button type="button" class="chip" data-s="${s}" aria-pressed="false">${s === 'L' ? t().seatL : t().seatR} ${n[s === 'L' ? 0 : 1]}%</button>`).join('') : ''; for (const b of sw.querySelectorAll('button')) b.onclick = () => showSide(b.dataset.s); }
  if (!init) { track('fly_pick', [AP, S.sc.mode === 'month' ? 'month' : g]); hash(); } showSide(nei ? '-' : win, init);
}
function showSide(side, init) {
  const g = S.from, n = S.sc.num['A.' + g], win = E.winner(n), tr = trk(side === win || side === '-' ? 'A.' + g : `A.${g}.${side}`); if (!tr) return; S.shown = side;
  for (const b of document.querySelectorAll('#sw button')) b.setAttribute('aria-pressed', String(b.dataset.s === side));
  const tk = S.token, set = () => loopBest(tr, tr.side); if (init) set(); else { const keep = { ...S.want }; S.want.L = S.want.R = 0; setTimeout(() => { if (tk !== S.token || S.from !== g || S.shown !== side) return; set(); S.want.L = keep.L; S.want.R = keep.R; }, still ? 10 : 480); }
  if (!init) { S.sc.goals.forEach((q, i) => { if (q.ids.includes(g) && (!goalSide(q) || goalSide(q) === side)) S.goals[i] = 1; }); goals(); }
  if (!S.done2) say(S.alt ? cl(t().c2both) : ''); layout();
}
function goals() { const e = $('goals'); if (!e) return; if (S.goals[0] && S.goals[1] && !S.done2) { S.done2 = true; head(''); say(`<b>${cl(w().why2)}</b>`); go({ t: t().n2, f: () => setCh(3) }); requestAnimationFrame(layout); } e.innerHTML = w().goals.map((x, i) => `<span class="${S.goals[i] ? 'ok' : ''}">${x}</span>`).join(''); }
// 3. book one seat for 100 real flights; take-off is a second, optional try
function ch3() { book('A'); }
function book(k) {
  S.kind = k; S.pick = null; S.want.L = S.want.R = 0; S.canTap = false; head(k === 'A' ? (S.sc.mode === 'wind' ? t().c3w : S.sc.mode === 'month' ? t().c3m : t().c3p) : fmt(t().c3d, { city: w().city })); say(''); go(k === 'A' ? skip() : null);
  plates(s => `${seatPlate(s)}<span class="pc" id="pc${s}"></span><div class="pile ${s}"></div>`); const tr = k === 'A' ? trk('A.' + S.sc.start) : trk('D.any'); S.tr = tr; S.sec = k === 'A' ? Math.max(0, tr.T - 200) : 40; snapGaze(); S.choose = s => booked(k, s);
}
async function booked(k, s) {
  if (S.pick) return; S.pick = s; S.choose = null; const tk = S.token, n = S.sc.num[k + '.any'], win = E.winner(n); S.hover[s] = 1; track('fly_book', [AP, k === 'A' ? 'landing' : 'takeoff', s === win ? 'right' : 'wrong']);
  const seq = [...Array(n[0]).fill('L'), ...Array(n[1]).fill('R'), ...Array(100 - n[0] - n[1]).fill('O')]; let seed = 7; for (let i = seq.length - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1);[seq[i], seq[j]] = [seq[j], seq[i]]; }
  const pile = { L: document.querySelector('.pile.L'), R: document.querySelector('.pile.R') }, cnt = { L: 0, R: 0 }; let i = 0;
  for (const q of seq) { if (tk !== S.token) return; i++; if (q !== 'O') { pile[q].append(document.createElement('i')); $('pc' + q).textContent = ++cnt[q]; } $('say').textContent = `${i} / 100`; if (i % 2 === 0 && !still) await wait(26); } if (tk !== S.token) return;
  S.want[win] = 1; S.canTap = true; const tr = S.tr; loopBest(tr, tr.side);
  say(`<b>${cl((Math.abs(n[0] - n[1]) < 10 ? t().c3even : s === win ? t().c3ok : t().c3no) + ' ' + fmt(t().c3r, { n: n[s === 'L' ? 0 : 1], L: n[0], R: n[1], B: n[2] }))}</b>`, k === 'D' ? cl(w().dep) : '');
  go({ t: t().n3, f: () => setCh(4) }, k === 'A' && S.sc.num['D.any'] && S.sc.tracks['D.any'] ? { t: t().retry, cls: 'txt', f: () => { S.token++; track('fly_retry', [AP]); book('D'); layout(); } } : null);
}
// the card: one sentence, three buttons, the numbers page; the rest under More
function card() {
  head(''); $('h').innerHTML = ''; const n = S.sc.num['A.any'], win = E.winner(n), tr = trk('A.' + S.sc.start); S.want.L = S.want.R = 1; S.canTap = true; loopBest(tr, tr.side);
  plates(s => `<b>${s === 'L' ? t().seatL : t().seatR}</b>`); shades(true);
  $('tool').innerHTML = `<div class="cardx"><p class="kick">${t().card} · <button type="button" class="apb2" id="apb">${w().city}<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></p><h2>${cl(w().card)}</h2><p class="sub">${cl(w().sub)}</p>
  <div class="row"><button class="btn ghost" id="b-save">${t().save}</button><button class="btn ghost" id="b-link">${t().link}</button><button class="btn ghost" id="b-ports">${t().change}</button></div>
  <p class="num"><a href="../" id="b-num" data-ev="read_numbers/${AP}">${t().numbers}</a></p>
  <details class="more"><summary>${t().more}</summary><p><button class="txt" id="b-watch">${t().watch}</button><button class="txt" id="b-how">${t().how}</button><a class="txt" href="../../sun/#to=${S.sc.ap}" data-ev="open_sun/fly_${AP}">${t().sun}</a><button class="txt" id="b-again">${t().restart}</button></p></details></div>`;
  $('apb').onclick = () => ports('card'); $('b-save').onclick = saveCard; $('b-link').onclick = copyLink; $('b-ports').onclick = () => ports('card'); $('b-how').onclick = about; $('b-again').onclick = () => setCh(1);
  $('b-watch').onclick = () => { track('watch_flight', [AP]); S.token++; const k = S.token; S.want.L = S.want.R = 1; fly(tr, Math.max(0, tr.T - 330), tr.T + 6, 12).then(() => { if (k === S.token) loopBest(tr, tr.side); }); };
}
async function copyLink() { const b = $('b-link'), u = location.origin + location.pathname + '?utm_source=share&utm_medium=link#s=4'; try { await navigator.clipboard.writeText(u); } catch { const i = document.createElement('input'); i.value = u; document.body.append(i); i.select(); try { document.execCommand('copy'); } catch { } i.remove(); } b.textContent = t().copied; track('copy_link', ['fly_' + AP]); setTimeout(() => { b.textContent = t().link; }, 1600); }
async function saveCard() {
  track('save_card', [AP]); const n = S.sc.num['A.any'], tr = trk('A.' + S.sc.start), side = tr.side, K = document.createElement('canvas'); K.width = 1200; K.height = 1500; const x = K.getContext('2d'), dk = isDark(), ink = dk ? '#e9eef4' : '#1f2a36', soft = dk ? '#a3b0bf' : '#4b5968';
  x.fillStyle = dk ? '#10141b' : '#e4e9ee'; x.fillRect(0, 0, 1200, 1500); const font = (q, s) => `${q} ${s}px Figtree,"PingFang SC","Noto Sans SC",sans-serif`; try { await document.fonts.load(font(300, 40)); } catch { }
  const W = 620, H = 860, off = document.createElement('canvas');
  if (world?.ready) { const keep = [cv.width, cv.height], os = S.sec, m = bestAt(tr, side); S.sec = m; S.tr = tr; snapGaze(); const p = E.pose(tr, m, el()), lk = S.look[side], cam = seatCamera(p, side, lk.yaw, lk.tilt, lk.fov, W / H, WING.wy); cv.width = W; cv.height = H; world.draw(cam, [0, 0, W, H], env(), { wing: WING }); off.width = W; off.height = H; off.getContext('2d').drawImage(cv, 0, 0); cv.width = keep[0]; cv.height = keep[1]; S.sec = os; resize(); }
  const bx = 70, by = 200, rr = (px, py, ww, hh, r) => { x.beginPath(); x.roundRect(px, py, ww, hh, r); }; rr(bx - 26, by - 26, W * .78 + 52, H * .78 + 52, 235); x.fillStyle = dk ? '#1c232d' : '#f2f4f6'; x.fill(); rr(bx, by, W * .78, H * .78, 210); x.save(); x.clip(); if (off.width) x.drawImage(off, bx, by, W * .78, H * .78); else { x.fillStyle = '#8fb0cc'; x.fill(); } x.restore(); x.lineWidth = 10; x.strokeStyle = '#f0a93a'; rr(bx, by, W * .78, H * .78, 210); x.stroke();
  const wrap = (s, px, py, mw, lh) => { const ch = lang === 'zh' ? [...s] : s.split(/(?<= )/); let l = ''; for (const c of ch) { if (x.measureText(l + c).width > mw && l) { x.fillText(l, px, py); py += lh; l = c; } else l += c; } x.fillText(l, px, py); return py + lh; };
  x.fillStyle = soft; x.font = font(400, 30); x.fillText(t().card, 70, 110); x.textAlign = 'right'; x.fillText(w().city, 1130, 110); x.textAlign = 'left';
  let y = 280; x.fillStyle = dk ? '#f2b657' : '#9a5b00'; x.font = font(300, 64); y = wrap(w().card, 640, y, 500, 78); x.fillStyle = ink; x.font = font(400, 30); y = wrap(w().sub, 640, y + 16, 500, 44);
  x.fillStyle = soft; y = wrap(fmt(t().c3r, { n: Math.max(n[0], n[1]), L: n[0], R: n[1], B: n[2] }).replace(/^[^.。]*[.。]\s*/, ''), 640, y + 24, 500, 44);
  x.fillStyle = soft; x.font = font(400, 24); x.fillText('yizhouyu.dev/demo/seat/' + S.sc.slug + '/fly/ · adsb.lol (ODbL) · ESA WorldCover · OpenStreetMap', 70, 1440);
  K.toBlob(b => { const u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = `seat-${AP}.png`; document.body.append(l); l.click(); l.remove(); S.saved = b.size; setTimeout(() => URL.revokeObjectURL(u), 4000); }, 'image/png');
}
function about() { track('open_about', [AP]); const d = $('about'); d.innerHTML = `<h2>${t().aboutH}</h2>${[...t().about, ...(S.sc.borrow?.length ? [fmt(t().aboutB, { months: list(S.sc.borrow.map(m => (w().fromC || w().from)[m])) })] : [])].map(p => `<p>${fmt(p, { city: w().city, days: S.sc.days, n: (S.sc.n.A + S.sc.n.D).toLocaleString('en-US'), src: 'ESA WorldCover, Terrain Tiles on AWS, OpenStreetMap' })}</p>`).join('')}<form method="dialog"><button class="btn">${t().close}</button></form>`; d.showModal(); }
// other airports: the ones with a 3D version first, then the ones with numbers only
function ports(from) {
  const d = $('airports'), fly = PORTS.filter(p => p.fly), rest = PORTS.filter(p => !p.fly), name = p => p[lang] || p.en;
  d.innerHTML = `<form method="dialog"><button class="x" aria-label="${t().close}">×</button></form><h2 tabindex="-1">${t().pick}</h2><ul class="apl">${[{ c: 'NYC', href: '../../', en: T.en.ny, zh: T.zh.ny, sub: t().nyx }, ...fly.map(p => ({ ...p, href: `../../${p.slug}/fly/` }))].map(p => `<li><a href="${p.href}" data-ev="switch_airport/${AP}/${p.c.toLowerCase()}"${p.c.toLowerCase() === AP ? ' aria-current="page"' : ''}><b>${name(p)}</b>${p.sub ? `<span>${p.sub}</span>` : ''}</a></li>`).join('')}</ul><p class="fine">${t().other}</p><p class="rest">${rest.map(p => `<a href="../../${p.slug}/" data-ev="open_airport/${p.c.toLowerCase()}">${name(p)}</a>`).join(' · ')}</p>`;
  d.showModal(); d.querySelector('h2').focus({ focusVisible: false }); track('open_airports', [from, lang]);
}
$('airports').onclick = e => { if (e.target === $('airports')) $('airports').close(); };

// ---------- windows: tap or pull a shade; drag to look around ----------
function tap(s) { if (S.choose) return S.choose(s); if (!S.canTap) return; S.want[s] = S.want[s] > .5 ? 0 : 1; shades(true); }
for (const s of 'LR') { const b = $('w' + s); let st = null;
  b.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY, uy: S.look[s].uy, ut: S.look[s].ut, moved: false, open: S.want[s] > .5 }; b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', e => { S.hover[s] = 1; if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (Math.hypot(dx, dy) > 7) st.moved = true; if (!st.moved) return; if (!st.open) { if (dy < -14) { tap(s); st = null; } } else { const lk = S.look[s], k = lk.fov * lk.uz / rect[s].h; lk.drag = true; lk.uy = clamp(st.uy + dx * k * (s === 'L' ? -1 : 1), -60, 60); lk.ut = clamp(st.ut + dy * k, -25, 20); } });
  b.addEventListener('pointerup', () => { S.look[s].drag = false; if (st && !st.moved && (S.choose || S.want[s] < .5)) tap(s); st = null; });
  b.addEventListener('pointercancel', () => { S.look[s].drag = false; st = null; });
  b.addEventListener('click', e => { if (e.detail === 0) tap(s); });
  b.addEventListener('wheel', e => { if (S.want[s] < .5) return; e.preventDefault(); S.look[s].uz = clamp(S.look[s].uz * Math.exp(e.deltaY * .0012), .4, 1.6); }, { passive: false }); }
addEventListener('keydown', e => { if (e.target.closest?.('input,dialog,svg,button,a')) return; if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && S.choose) { e.preventDefault(); S.choose(e.key === 'ArrowLeft' ? 'L' : 'R'); } });

// ---------- chrome ----------
function words() { root.lang = lang === 'zh' ? 'zh-Hans' : 'en'; if (S.sc) document.title = fmt(t().title, { ap: w().city }); $('lang').textContent = t().lang; $('home').textContent = t().all; $('ports').textContent = t().ports; $('light').setAttribute('aria-label', lang === 'zh' ? '浅色 / 深色' : 'Light / dark'); if (S.sc) cv.setAttribute('aria-label', fmt(t().desc, { city: w().city })); for (const s of 'LR') $('w' + s).setAttribute('aria-label', s === 'L' ? t().seatL : t().seatR); }
$('ports').onclick = () => ports('top');
$('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); words(); track('switch_lang', [lang]); setCh(S.ch, { from: S.from }); };
$('light').onclick = () => { root.dataset.theme = isDark() ? 'light' : 'dark'; store.set('theme', root.dataset.theme); };

// ---------- start ----------
async function boot() {
  words(); $('boot').textContent = t().load; resize();
  let sc; try { sc = await (await fetch(BASE + 'scene.json' + VQ)).json(); } catch { $('boot').innerHTML = `${t().err} <a href="../">${PORT.en || ''}</a>`; return; }
  S.sc = sc; words(); wall.data(sc);
  gl = cv.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  const h = hp(), n = clamp(+(h.get('s') || 1) || 1, 1, 4);
  if (!gl) { document.body.classList.add('nogl'); cv.hidden = true; setCh(4); $('boot').textContent = t().noGL; return; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); $('boot').textContent = t().err; $('boot').style.opacity = 1; });
  cabin = new Cabin(gl); world = new World(gl, { wext: 2 * sc.inner, win: sc.inner - 768, oext: 2 * sc.outer, text: 2 * sc.outer, hdec: 'sq', hmax: sc.hmax, hmin: sc.hmin || 0, dry: sc.dry || 0, avg: sc.avg, avk: sc.avk, boxz: sc.boxz || 0, shade: 1, tpx: sc.tpx || 1024, hot: sc.hot, rw: new Float32Array(sc.rw), lm: landmarkMesh(sc.lm), holes: true, grids: [[-240000, 480000], [-sc.outer, 2 * sc.outer], [-sc.inner * 1.25, sc.inner * 2.5], ...(sc.fine ? [[-sc.fine, 2 * sc.fine]] : [])], files: { w: 'w.webp' + VQ, g: 'gb.webp' + VQ, o: 'o.webp' + VQ, t: 't.webp' + VQ, box: 'box.bin' + VQ, pol: 'pol.bin' + VQ } });
  window.__world = world; resize(); requestAnimationFrame(frame); setCh(n, { from: h.get('from') });
  try { await world.load(BASE); $('boot').style.opacity = 0; } catch (e) { console.warn(e); $('boot').textContent = t().err; }
  window.__ready = true;
}
boot();
