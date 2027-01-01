// Step 3: cut the bowl of rice from step 1 in half: where do the waves leave their heat, and how fast does it spread inward?
// Waves come in through every surface (the bowl lets them through) and fade as they would into a deep
// flat layer: power ~ exp(-depth / Dp), Dp from the food's dielectric data (phys.js). Then heat spreads by conduction
// (2-D on the cut, 1 mm grid). Simplified on purpose and said in About: near edges and corners real fields add up unevenly.
import * as T from './three.module.min.js?v=2050941a';
import { makeBowl } from './props.js?v=2050941a';
import { FOODS, dp, depthFor, THERM } from './phys.js?v=2050941a';
import { color as tcol, STOPS, barCSS } from './step2.js?v=2050941a';

const X0 = -60, NX = 120, NZ = 100; // section grid: x -60..60 mm, z 0..100 mm, 1 mm cells
const HEAT_S = 120, STAND_S = 180, WATTS = 720; // 2 minutes at 720 W in the food (90 % of 800 W), then 3 minutes standing
const START = { rice: 4 }; // the same bowl as step 1, this time straight from the fridge
const KIND = { rice: 'bowl' };
let S = null, grp, bowl, face, faceTex, faceCv, frontHalf, sc_ = null;
export function reset() { S = { phase: 'ready', food: 'rice', cutT: 0, stand: 0, T: null, grid: {} }; if (face) place(); }
reset();
// --- shape on the cut (mm): the bowl as in props.js
const lerpProf = (pts, z) => { for (let i = 1; i < pts.length; i++) if (z <= pts[i][1]) { const [r0, z0] = pts[i - 1], [r1, z1] = pts[i], f = (z - z0) / Math.max(1e-6, z1 - z0); return r0 + (r1 - r0) * f; } return pts[pts.length - 1][0]; };
const BOWL_OUT = [[38, 0], [39, 6], [43, 8], [50, 22], [55, 42], [57.5, 60], [57, 62]], BOWL_IN = [[0, 6], [20, 6.5], [36, 12], [46, 32], [52, 56], [53, 61.5]];
function cellKind(kind, x, z) { // 0 air, 1 food, 2 container (ceramic)
  const r = Math.abs(x);
  if (kind === 'bowl') { if (z > 62) return 0; const ro = lerpProf(BOWL_OUT, z); if (z < 6) return r < 38 ? 2 : 0; const ri = lerpProf(BOWL_IN, z); if (r < ri) { const top = 60 - 10 * Math.pow(Math.min(1, r / 52.5), 2.4); /* the same mound as the rice drawn in props.js (6.0 cm in the middle, 5.0 at the edge) */ return z < top ? 1 : 0; } return r < ro ? 2 : 0; }
  return 0;
}
function build(food) { // mask, distance to the food's surface, power shape
  const kind = KIND[food], f = FOODS[food], D = dp(f.e1, f.e2), m = new Uint8Array(NX * NZ), edge = [];
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) m[k * NX + i] = cellKind(kind, X0 + i + .5, k + .5);
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { if (m[k * NX + i] !== 1) continue; const nb = [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]; if (nb.some(([a, b]) => a < 0 || b < 0 || a >= NX || b >= NZ || m[b * NX + a] !== 1)) edge.push([X0 + i + .5, k + .5]); }
  const d = new Float32Array(NX * NZ), P = new Float32Array(NX * NZ); let sum = 0, n = 0;
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const p = k * NX + i; if (m[p] !== 1) continue; const x = X0 + i + .5, z = k + .5; let best = 1e9; for (const [ex, ez] of edge) { const q = (ex - x) ** 2 + (ez - z) ** 2; if (q < best) best = q; } d[p] = Math.max(0, Math.sqrt(best) - .5); P[p] = Math.exp(-d[p] / D); sum += P[p]; n++; }
  return { kind, m, d, P, D, mean: sum / n, n };
}
function grid(food) { return S.grid[food] || (S.grid[food] = build(food)); }
// temperatures: heat 2 minutes (power shaped as P, scaled to WATTS over the volume the cut stands for), then stand
const SER = {};
function series(food) { // temperatures after heating, then every 6 s of standing (cached)
  if (SER[food]) return SER[food];
  const g = grid(food), th = THERM.rice;
  const rc = th.rho * th.cp, al = th.k / rc * 1e6, vol = 330e-6; // m3 of rice
  const q0 = WATTS / vol / g.mean; // W/m3 at the surface
  const Tm = new Float32Array(NX * NZ).fill(START[food]); const dt = .8 / (4 * al), m = g.m;
  const stepC = (h, src) => { const o = Tm.slice(); for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const p = k * NX + i; if (m[p] !== 1) continue; let s = 0, c = 0; for (const q of [i > 0 ? p - 1 : -1, i < NX - 1 ? p + 1 : -1, p - NX, p + NX]) if (q >= 0 && q < NX * NZ && m[q] === 1) { s += o[q]; c++; } let v = o[p] + al * h * (s - c * o[p]); if (src) v += q0 * g.P[p] * h / rc; Tm[p] = Math.min(100, v); } };
  const run = (secs, src) => { let t = 0; while (t < secs - 1e-9) { const h = Math.min(dt, secs - t); stepC(h, src); t += h; } };
  run(HEAT_S, true); const out = [Tm.slice()]; for (let t = 6; t <= STAND_S; t += 6) { run(6, false); out.push(Tm.slice()); }
  return (SER[food] = out);
}
const simulate = (food, standS) => { const a = series(food); return a[Math.min(a.length - 1, Math.round(standS / 6))]; };
const RES = {};
export function result(food) { // numbers for the words and the tests
  if (RES[food]) return RES[food];
  const g = grid(food), a = simulate(food, 0), b = simulate(food, STAND_S); let cold0 = 1e9, cold1 = 1e9, hot0 = -1e9; for (let p = 0; p < a.length; p++) if (g.m[p] === 1) { cold0 = Math.min(cold0, a[p]); cold1 = Math.min(cold1, b[p]); hot0 = Math.max(hot0, a[p]); }
  // how deep the 'warm' front (10 C above the start) reaches, after heating and after standing
  const depthOf = (Tm) => { let best = 0; for (let p = 0; p < Tm.length; p++) if (g.m[p] === 1 && Tm[p] > START[food] + 10) best = Math.max(best, g.d[p]); return best; };
  return (RES[food] = { D: g.D, half: depthFor(g.D, .5), most: depthFor(g.D, .95), cold0, cold1, hot0, warm0: depthOf(a), warm1: depthOf(b), start: START[food] });
}
// the pixels of the depth line where half of the waves are used up (the 95 % depth, 2.7 cm, is deeper than the middle of the rice,
// so it is only in the words): a smooth contour of the depth field, dashed, with a light halo; computed once
const LINES = {};
function lines(food, W, H, sx, sz) {
  if (LINES[food]) return LINES[food];
  const g = grid(food), r = result(food), D = g.d, M = g.m, idx = [], ink = [];
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const gi = X / sx - .5, gk = NZ - 1 - (Y / sz - .5), i = Math.floor(gi), k = Math.floor(gk); if (i < 0 || k < 0 || i >= NX - 1 || k >= NZ - 1) continue;
    const p = k * NX + i; if (M[p] !== 1 || M[p + 1] !== 1 || M[p + NX] !== 1 || M[p + NX + 1] !== 1) continue; const fx = gi - i, fk = gk - k;
    const v = D[p] * (1 - fx) * (1 - fk) + D[p + 1] * fx * (1 - fk) + D[p + NX] * (1 - fx) * fk + D[p + NX + 1] * fx * fk;
    const e = Math.abs(v - r.half) * sx; if (e > 3.4 || (X + Y) % 24 >= 14) continue; idx.push(Y * W + X); ink.push(e < 1.6 ? 1 : 0); }
  return (LINES[food] = { idx: Int32Array.from(idx), ink: Uint8Array.from(ink) });
}
const foodRGB = { rice: [236, 231, 218] };
function paint() {
  const g = grid(S.food), gx = faceCv.getContext('2d'), img = gx.createImageData(NX, NZ), T_ = S.phase !== 'ready' ? S.T : null, base = foodRGB[S.food];
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const p = k * NX + i, q = (NZ - 1 - k) * NX + i, m = g.m[p]; let c = [0, 0, 0], a = 0;
    if (m === 2) { const x = Math.abs(X0 + i + .5), z = k + .5; c = z < 1.6 || lerpProf(BOWL_OUT, z) - x < 1.8 ? [53, 85, 122] : [243, 240, 233]; a = 255; } /* white body, blue glaze outside (as the bowl in props.js) */
    else if (m === 1) { a = 255; c = T_ ? tcol(T_[p]).map((v, j) => v * .86 + base[j] * .14) : base; }
    img.data[q * 4] = c[0]; img.data[q * 4 + 1] = c[1]; img.data[q * 4 + 2] = c[2]; img.data[q * 4 + 3] = a; }
  const tmp = document.createElement('canvas'); tmp.width = NX; tmp.height = NZ; tmp.getContext('2d').putImageData(img, 0, 0);
  const W = faceCv.width, H = faceCv.height, sx = W / NX, sz = H / NZ; gx.clearRect(0, 0, W, H); gx.imageSmoothingEnabled = true; gx.filter = `blur(${(sx * .6).toFixed(1)}px)`; gx.drawImage(tmp, 0, 0, W, H); gx.filter = 'none'; /* soften the grid cells: no stair steps at the edges */
  // the depth line: where half of the waves are used up
  if (S.phase !== 'ready') { const L = lines(S.food, W, H, sx, sz), id = gx.getImageData(0, 0, W, H), px = id.data;
    for (let j = 0; j < L.idx.length; j++) { const q = L.idx[j] * 4; if (L.ink[j]) { px[q] = px[q + 1] = px[q + 2] = 255; } else { px[q] *= .35; px[q + 1] *= .35; px[q + 2] *= .35; } }
    gx.putImageData(id, 0, 0); }
  faceTex.needsUpdate = true;
}
export function init(sc) {
  sc_ = sc; grp = new T.Group(); grp.visible = false; sc.tray.tray.add(grp); grp.position.set(0, .2, 0);
  bowl = makeBowl(sc.M, { cut: true }); grp.add(bowl); // the back half, with the cut face in front of it
  faceCv = document.createElement('canvas'); faceCv.width = NX * 5; faceCv.height = NZ * 5; faceTex = new T.CanvasTexture(faceCv); faceTex.colorSpace = T.SRGBColorSpace; faceTex.anisotropy = 8;
  face = new T.Mesh(new T.PlaneGeometry(NX / 10, NZ / 10), new T.MeshStandardMaterial({ map: faceTex, roughness: .7, transparent: true, alphaTest: .5, side: T.DoubleSide })); face.position.set(0, NZ / 20, .01); face.receiveShadow = true; grp.add(face);
  frontHalf = new T.Group(); frontHalf.add(makeBowl(sc.M)); grp.add(frontHalf);
  place();
}
function place() { frontHalf.position.z = 0; frontHalf.visible = S.phase === 'ready'; face.visible = S.phase !== 'ready'; S.T = null; paint(); sc_.mark(); } // whole bowl until the visitor cuts it
export function show(sc, on) { if (grp) grp.visible = on; if (on && sc) { sc.S.spin = 0; sc.tray.tray.rotation.y = 0; aim(); } }
function aim() { if (!grp) return; grp.rotation.y = Math.atan2(-.75, .55); } // the cut faces the camera (step 3's view direction)
export function act(a, api) {
  if (a === 's3cut') { if (S.phase !== 'ready') return; api.first('inside'); S.phase = 'cutting'; S.T = simulate(S.food, 0); paint(); S.cutT = performance.now(); face.visible = true; api.snd.cut(); api.track('cut_food', { food: S.food }, [S.food]); api.render(); }
  else if (a === 's3stand') { if (S.phase !== 'cut') return; S.phase = 'standing'; S.stand = performance.now(); S.T = simulate(S.food, 0); paint(); api.track('stand_food', { food: S.food }, [S.food]); api.render(); }
}
export function tick(now, dt, api) {
  if (S.phase === 'cutting') { const f = Math.min(1, (now - S.cutT) / (api.reduce ? 1 : 750)); frontHalf.position.z = 9 * f * f; frontHalf.children.forEach((c) => c.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = 1 - f; } })); api.sc.mark(); if (f >= 1) { S.phase = 'cut'; frontHalf.visible = false; frontHalf.position.z = 0; frontHalf.children.forEach((c) => c.traverse((o) => { if (o.material) o.material.opacity = 1; })); api.track('finish_step', { step: 'inside' }, ['inside']); api.render(); } }
  if (S.phase === 'standing') { const f = Math.min(1, (now - S.stand) / (api.reduce ? 1 : 3000)); S.T = simulate(S.food, STAND_S * f); paint(); api.sc.mark(); S.standF = f; if (f >= 1) { S.phase = 'stood'; api.render(); } }
}
export function words(t, { len, tu }) {
  const w = t.s3, r = result(S.food), fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m);
  if (S.phase === 'ready' || S.phase === 'cutting') return { ask: w.ask, say: w.sayR, acts: S.phase === 'ready' ? `<button class="btn primary" data-a="s3cut">${w.cut}</button>` : '', note: '' };
  let say = fill(w.reach, { h: len(r.half), m: len(r.most) });
  const acts = S.phase === 'cut' ? `<button class="btn primary" data-a="s3stand">${w.wait}</button>` : S.phase === 'stood' ? `<button class="btn primary" data-a="next">${w.next}</button>` : '';
  if (S.phase === 'stood') { const th = THERM.rice, dd = Math.sqrt(th.k / (th.rho * th.cp) * 1e6 * STAND_S); say = r.cold1 - r.cold0 < 1 ? fill(w.still, { d: len(dd), a: tu(+r.cold0.toFixed(1)) }) : fill(w.waited, { d: len(dd), a: tu(+r.cold0.toFixed(1)), b: tu(+r.cold1.toFixed(1)) }); }
  return { ask: w.doneT, say: '<p>' + say + '</p>', acts, note: '' };
}
export function overlay(now, api) {
  const el = document.getElementById('legend'); if (!api.sc || S.phase === 'ready' || S.phase === 'cutting') { el.hidden = true; return; } el.hidden = false;
  const t = api.L().s3, h = `<div class="lt">${S.phase === 'stood' || S.phase === 'standing' ? t.heatS : t.heat}</div><div class="lbar" style="background:linear-gradient(90deg,${barCSS()})"></div><div class="lticks">${STOPS.map(([c]) => `<span>${api.deg(c)}</span>`).join('')}</div><div class="lrow2"><span class="dl a"></span>${t.half}</div>`;
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
}
