// Step 3: cut a thick piece of food in half: where do the waves leave their heat, and how fast does it spread inward?
// Waves come in through every surface (the bowl, the mug and the glass let them through) and fade as they would into a deep
// flat layer: power ~ exp(-depth / Dp), Dp from the food's dielectric data (phys.js). Then heat spreads by conduction
// (2-D on the cut, 1 mm grid). Simplified on purpose and said in About: near edges and corners real fields add up unevenly.
import * as T from './three.module.min.js?v=1e6d6d51';
import { makeBowl, makeMug, makePlate } from './props.js?v=1e6d6d51';
import { FOODS, dp, depthFor, THERM } from './phys.js?v=1e6d6d51';
import { color as tcol, STOPS, barCSS } from './step2.js?v=1e6d6d51';

const X0 = -60, NX = 120, NZ = 100; // section grid: x -60..60 mm, z 0..100 mm, 1 mm cells
const HEAT_S = 120, STAND_S = 180, WATTS = 720; // 2 minutes at 720 W in the food (90 % of 800 W), then 3 minutes standing
const START = { beef: 4, rice: 4, water: 20, frozen: -18 };
const KIND = { beef: 'roast', frozen: 'roast', rice: 'bowl', water: 'mug' };
let S = null, grp, objs = {}, face, faceTex, faceCv, frontHalf, sc_ = null, meatPlate, shade;
export function reset() { S = { phase: 'ready', food: 'beef', cutT: 0, view: 'power', stand: 0, T: null, grid: {} }; }
reset();
// --- shapes on the cut (mm). roast: 110 across, 65 tall, rounded; bowl and mug as in props.js
const lerpProf = (pts, z) => { for (let i = 1; i < pts.length; i++) if (z <= pts[i][1]) { const [r0, z0] = pts[i - 1], [r1, z1] = pts[i], f = (z - z0) / Math.max(1e-6, z1 - z0); return r0 + (r1 - r0) * f; } return pts[pts.length - 1][0]; };
const BOWL_OUT = [[38, 0], [39, 6], [43, 8], [50, 22], [55, 42], [57.5, 60], [57, 62]], BOWL_IN = [[0, 6], [20, 6.5], [36, 12], [46, 32], [52, 56], [53, 61.5]];
function cellKind(kind, x, z) { // 0 air, 1 food, 2 container (ceramic)
  const r = Math.abs(x);
  if (kind === 'roast') { const R = 55, H = 65, c = 9; if (z > H || r > R) return 0; const dx = r - (R - c), dzT = z - (H - c), dzB = c - z; if (dx > 0 && dzT > 0 && dx * dx + dzT * dzT > c * c) return 0; if (dx > 0 && dzB > 0 && dx * dx + dzB * dzB > c * c) return 0; return 1; }
  if (kind === 'bowl') { if (z > 62) return 0; const ro = lerpProf(BOWL_OUT, z); if (z < 6) return r < 38 ? 2 : 0; const ri = lerpProf(BOWL_IN, z); if (r < ri) { const top = 60 - 10 * Math.pow(Math.min(1, r / 52.5), 2.4); /* the same mound as the rice drawn in props.js (6.0 cm in the middle, 5.0 at the edge) */ return z < top ? 1 : 0; } return r < ro ? 2 : 0; }
  if (kind === 'mug') { if (z > 95 || r >= 41) return 0; if (z < 6) return 2; if (r >= 36) return 2; return z < 61 ? 1 : 0; }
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
  const g = grid(food), th = THERM[food === 'rice' ? 'rice' : food === 'water' ? 'water' : 'beef'];
  const rc = th.rho * th.cp, al = th.k / rc * 1e6, vol = { roast: 618e-6, bowl: 330e-6, mug: 250e-6 }[g.kind]; // m3 of food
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
// the pixels of the two depth lines (where half, and where 95 %, of the waves are used up): smooth contours of the depth field,
// dashed / dotted, with a light halo; computed once per food
const LINES = {};
function lines(food, W, H, sx, sz) {
  if (LINES[food]) return LINES[food];
  const g = grid(food), r = result(food), D = g.d, M = g.m, idx = [], ink = [];
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const gi = X / sx - .5, gk = NZ - 1 - (Y / sz - .5), i = Math.floor(gi), k = Math.floor(gk); if (i < 0 || k < 0 || i >= NX - 1 || k >= NZ - 1) continue;
    const p = k * NX + i; if (M[p] !== 1 || M[p + 1] !== 1 || M[p + NX] !== 1 || M[p + NX + 1] !== 1) continue; const fx = gi - i, fk = gk - k;
    const v = D[p] * (1 - fx) * (1 - fk) + D[p + 1] * fx * (1 - fk) + D[p + NX] * (1 - fx) * fk + D[p + NX + 1] * fx * fk;
    for (const [dd, dash] of [[r.half, 1], [r.most, 0]]) { const e = Math.abs(v - dd) * sx; if (e > 3.4) continue; if (!(dash ? (X + Y) % 24 < 14 : (X + Y) % 10 < 4)) continue; idx.push(Y * W + X); ink.push(e < 1.6 ? 1 : 0); break; } }
  return (LINES[food] = { idx: Int32Array.from(idx), ink: Uint8Array.from(ink) });
}
const foodRGB = { beef: [150, 52, 46], frozen: [186, 150, 150], rice: [236, 231, 218], water: [196, 214, 220] };
function paint() {
  const g = grid(S.food), gx = faceCv.getContext('2d'), img = gx.createImageData(NX, NZ), T_ = S.food !== 'frozen' && S.phase !== 'ready' ? S.T : null, base = foodRGB[S.food];
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const p = k * NX + i, q = (NZ - 1 - k) * NX + i, m = g.m[p]; let c = [0, 0, 0], a = 0;
    if (m === 2) { c = [243, 240, 233]; a = 255; }
    else if (m === 1) { a = 255; c = T_ ? tcol(T_[p]).map((v, j) => v * .86 + base[j] * .14) : base; }
    img.data[q * 4] = c[0]; img.data[q * 4 + 1] = c[1]; img.data[q * 4 + 2] = c[2]; img.data[q * 4 + 3] = a; }
  const tmp = document.createElement('canvas'); tmp.width = NX; tmp.height = NZ; tmp.getContext('2d').putImageData(img, 0, 0);
  const W = faceCv.width, H = faceCv.height, sx = W / NX, sz = H / NZ; gx.clearRect(0, 0, W, H); gx.imageSmoothingEnabled = true; gx.filter = `blur(${(sx * .6).toFixed(1)}px)`; gx.drawImage(tmp, 0, 0, W, H); gx.filter = 'none'; /* soften the grid cells: no stair steps at the edges */
  if (S.food === 'beef' || S.food === 'frozen') { gx.globalCompositeOperation = 'source-atop'; gx.drawImage(grain(W, H), 0, 0); gx.globalCompositeOperation = 'source-over'; } // the meat's grain, faint, over the temperature colours
  // the two depth lines (power): where half, and where 95 %, of the waves are used up
  // the two depth lines: where half, and where 95 %, of the waves are used up (smooth contours of the depth field, dashed / dotted, with a light halo)
  if (S.phase !== 'ready') { const L = lines(S.food, W, H, sx, sz), id = gx.getImageData(0, 0, W, H), px = id.data;
    for (let j = 0; j < L.idx.length; j++) { const q = L.idx[j] * 4; if (L.ink[j]) { px[q] = px[q + 1] = px[q + 2] = 255; } else { px[q] *= .35; px[q + 1] *= .35; px[q + 2] *= .35; } }
    gx.putImageData(id, 0, 0); }
  faceTex.needsUpdate = true;
}
let grainCv = null;
function grain(W, H) { // fine muscle fibres seen on a cut, drawn once (multiplies the colours only slightly, so they still read as temperatures)
  if (grainCv && grainCv.width === W) return grainCv; grainCv = document.createElement('canvas'); grainCv.width = W; grainCv.height = H; const g = grainCv.getContext('2d'); let s = 17; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round'; for (let i = 0; i < W * H / 900; i++) { const x = rnd() * W, y = rnd() * H, l = 10 + rnd() * 40; g.strokeStyle = rnd() < .6 ? 'rgba(40,10,10,.10)' : 'rgba(255,240,235,.10)'; g.lineWidth = .8 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (rnd() - .5) * 5, x + l, y + (rnd() - .5) * 4); g.stroke(); }
  return grainCv; }
function beefTex(frozen) { // raw beef: deep red with fine muscle grain and a few small soft flecks of fat; frozen: paler, with frost
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let s = frozen ? 5 : 9; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = frozen ? '#5c2a2e' : '#7a4c44'; g.fillRect(0, 0, 512, 512); if (!frozen) for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${120 + rnd() * 30},${40 + rnd() * 20},${40 + rnd() * 15},${.25 + rnd() * .3})`; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 20 + rnd() * 50, 8 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); } /* grey-brown where the heat has cooked it, redder patches */
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${frozen ? 190 : 150},${frozen ? 140 : 40},${frozen ? 140 : 40},${.05 + rnd() * .1})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 6 + rnd() * 26, 0, 7); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 900; i++) { const y = rnd() * 512, x = rnd() * 512, l = 20 + rnd() * 70, dark = rnd() < .55; g.strokeStyle = dark ? 'rgba(60,10,12,.18)' : 'rgba(190,80,70,.14)'; g.lineWidth = .6 + rnd() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - .5) * 6); g.stroke(); } // grain
  g.filter = 'blur(1px)'; for (let i = 0; i < 26; i++) { let x = rnd() * 512, y = rnd() * 512; g.strokeStyle = `rgba(232,205,190,${.22 + rnd() * .2})`; g.lineWidth = .8 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += 8 + rnd() * 18; y += (rnd() - .5) * 14; g.lineTo(x, y); } g.stroke(); } g.filter = 'none'; // thin streaks of fat (marbling)
  if (frozen) { g.fillStyle = 'rgba(228,234,240,.22)'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(250,252,255,${rnd() * .6})`; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 1.5, 1 + rnd() * 1.5); } } // frost
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
function roast(M, frozen, phiStart, phiLen) { const R = 5.5, H = 6.5, c = .9, pts = [[0, 0]]; for (let a = 0; a <= 8; a++) { const t = -Math.PI / 2 + a / 8 * Math.PI / 2; pts.push([R - c + c * Math.cos(t), c + c * Math.sin(t)]); } const TIES = [1.7, 3.25, 4.8], bulge = (y) => { let m = 1e9; for (const ty of TIES) m = Math.min(m, Math.abs(y - ty)); return .04 * Math.min(1, m / .3) - .02; }; // the strings press in a little; the meat stays within 1 mm of the computed shape
  const side = []; for (let k = 1; k < 40; k++) { const y = c + (H - 2 * c) * k / 40; side.push([R + bulge(y), y]); } pts.push(...side);
  for (let a = 0; a <= 8; a++) { const t = a / 8 * Math.PI / 2; pts.push([R - c + c * Math.cos(t), H - c + c * Math.sin(t) + .12 * Math.cos(t)]); } pts.push([0, H + .12]);
  const tex = beefTex(frozen); tex.repeat.set(2, 1); const mat = new T.MeshPhysicalMaterial({ map: tex, color: frozen ? 0xb9a9ab : 0xc8b4ae, roughness: frozen ? .9 : .58, clearcoat: frozen ? 0 : .18, clearcoatRoughness: .5, side: T.DoubleSide });
  const m = new T.Mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 96, phiStart, phiLen), mat); m.castShadow = m.receiveShadow = true;
  const cap = new T.Mesh(new T.CircleGeometry(R - c * .35, 64, phiStart - Math.PI / 2, phiLen), mat); cap.rotation.x = -Math.PI / 2; cap.position.y = H + .13; m.add(cap); // flat top with its own texture layout (no spokes)
  const twine = new T.MeshStandardMaterial({ color: frozen ? 0xb3aca1 : 0xa28f6e, roughness: .95 }); // butcher's twine, as a roast is tied
  for (const y of TIES) { const t = new T.Mesh(new T.TorusGeometry(R - .03, .045, 6, 48, phiLen), twine); t.rotation.set(-Math.PI / 2 + (y - 3.25) * .02, 0, 0); /* hand-tied: not quite level */ const h = new T.Group(); h.rotation.y = phiStart - Math.PI / 2; h.position.y = y; h.add(t); t.castShadow = true; m.add(h); }
  return m; }
export function init(sc) {
  sc_ = sc; grp = new T.Group(); grp.visible = false; sc.tray.tray.add(grp); grp.position.set(0, .2, 0);
  objs.beef = roast(sc.M, false, Math.PI / 2, Math.PI); objs.frozen = roast(sc.M, true, Math.PI / 2, Math.PI);
  meatPlate = makePlate(sc.M, 9); meatPlate.visible = false; grp.add(meatPlate); // a roast is cut on a plate
  const sh = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  shade = new T.Mesh(new T.PlaneGeometry(13, 13), new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false, opacity: .8 })); shade.rotation.x = -Math.PI / 2; shade.position.y = .62; grp.add(shade);
  objs.rice = makeBowl(sc.M, { cut: true }); objs.water = makeMug(sc.M, { cut: true });
  for (const k in objs) { objs[k].visible = false; grp.add(objs[k]); }
  faceCv = document.createElement('canvas'); faceCv.width = NX * 5; faceCv.height = NZ * 5; faceTex = new T.CanvasTexture(faceCv); faceTex.colorSpace = T.SRGBColorSpace; faceTex.anisotropy = 8;
  face = new T.Mesh(new T.PlaneGeometry(NX / 10, NZ / 10), new T.MeshStandardMaterial({ map: faceTex, roughness: .7, transparent: true, alphaTest: .5, side: T.DoubleSide })); face.position.set(0, NZ / 20, .01); face.receiveShadow = true; grp.add(face);
  frontHalf = new T.Group(); grp.add(frontHalf);
  pick(S.food);
}
function pick(food) { S.food = food; for (const k in objs) objs[k].visible = k === food; const roastOn = food === 'beef' || food === 'frozen', lift = roastOn ? .6 : 0; meatPlate.visible = roastOn; shade.visible = roastOn; for (const k of ['beef', 'frozen']) objs[k].position.y = lift; face.position.y = NZ / 20 + lift; frontHalf.position.y = lift; while (frontHalf.children.length) frontHalf.remove(frontHalf.children[0]);
  const fh = food === 'beef' || food === 'frozen' ? roast(sc_.M, food === 'frozen', -Math.PI / 2, Math.PI) : food === 'rice' ? makeBowl(sc_.M) : makeMug(sc_.M); if (food === 'rice' || food === 'water') fh.scale.set(1, 1, 1); frontHalf.add(fh); S.phase = 'ready'; /* every food is cut open by the visitor */ frontHalf.visible = S.phase === 'ready'; face.visible = S.phase !== 'ready'; S.T = S.phase !== 'ready' && food !== 'frozen' ? simulate(food, 0) : null; paint(); sc_.mark(); }
export function show(sc, on) { if (grp) grp.visible = on; if (on && sc) { sc.S.spin = 0; sc.tray.tray.rotation.y = 0; aim(); } }
function aim() { if (!grp) return; grp.rotation.y = Math.atan2(-.75, .55); } // the cut faces the camera (step 3's view direction)
export function act(a, api) {
  if (a === 's3cut') { if (S.phase !== 'ready') return; api.first('inside'); S.phase = 'cutting'; S.T = S.food === 'frozen' ? null : simulate(S.food, 0); paint(); S.cutT = performance.now(); face.visible = true; api.snd.cut(); api.track('cut_food', { food: S.food }, [S.food]); api.render(); }
  else if (a && a.startsWith('food:')) { const f = a.slice(5); if (f === S.food) return; api.track('pick_food', { food: f }, [f]); pick(f); api.render(); }
  else if (a === 's3stand') { if (S.food === 'frozen') return; S.phase = 'standing'; S.stand = performance.now(); S.T = simulate(S.food, 0); paint(); api.track('stand_food', { food: S.food }, [S.food]); api.render(); }
}
export function tick(now, dt, api) {
  if (S.phase === 'cutting') { const f = Math.min(1, (now - S.cutT) / (api.reduce ? 1 : 750)); frontHalf.position.z = 9 * f * f; frontHalf.children.forEach((c) => c.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = 1 - f; } })); api.sc.mark(); if (f >= 1) { S.phase = 'cut'; frontHalf.visible = false; frontHalf.position.z = 0; frontHalf.children.forEach((c) => c.traverse((o) => { if (o.material) o.material.opacity = 1; })); api.track('finish_step', { step: 'inside' }, ['inside']); api.render(); } }
  if (S.phase === 'standing') { const f = Math.min(1, (now - S.stand) / (api.reduce ? 1 : 3000)); S.T = simulate(S.food, STAND_S * f); paint(); api.sc.mark(); S.standF = f; if (f >= 1) { S.phase = 'stood'; api.render(); } }
}
export function words(t, { len, lang, tu }) {
  const w = t.s3, r = result(S.food), fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m);
  const chips = `<div class="chips" role="group">` + Object.keys(w.foods).map((k) => `<button class="chip${k === S.food ? ' on' : ''}" data-a="food:${k}" aria-pressed="${k === S.food}">${w.foods[k]}</button>`).join('') + `</div>`;
  if (S.phase === 'ready' || S.phase === 'cutting') return { ask: w.ask, say: fill(w.sayF[S.food], { w: len(110) }), acts: chips + (S.phase === 'ready' ? `<button class="btn primary" data-a="s3cut">${w.cut}</button>` : ''), note: '' };
  const name = lang === 'zh' ? w.foods[S.food] : w.foods[S.food].toLowerCase();
  let say = S.food === 'frozen' ? fill(w.frozen, { m: len(r.most) }) : fill(w.reach, { food: name, h: len(r.half), m: len(r.most) });
  let acts = chips + (S.food !== 'frozen' && S.phase === 'cut' ? `<button class="btn primary" data-a="s3stand">${w.wait}</button>` : '') + (S.phase === 'stood' ? `<button class="btn primary" data-a="next">${w.next}</button>` : '') + (S.food === 'frozen' ? `<button class="btn primary" data-a="next">${w.next}</button>` : '');
  if (S.phase === 'stood') { const th = THERM[S.food === 'rice' ? 'rice' : 'beef'], dd = Math.sqrt(th.k / (th.rho * th.cp) * 1e6 * STAND_S); say = r.cold1 - r.cold0 < 1 ? fill(w.still, { d: len(dd), a: tu(+r.cold0.toFixed(1)) }) : fill(w.waited, { d: len(dd), a: tu(+r.cold0.toFixed(1)), b: tu(+r.cold1.toFixed(1)) }); }
  return { ask: S.food === 'frozen' ? w.doneF : w.doneT, say: '<p>' + say + '</p>', acts, note: '' };
}
export function overlay(now, api) {
  const el = document.getElementById('legend'); if (!api.sc || S.phase === 'ready' || S.phase === 'cutting') { el.hidden = true; return; } el.hidden = false;
  const t = api.L().s3, DEEP = S.deep || (S.deep = {}); if (!(S.food in DEEP)) { const g = grid(S.food); let deep = 0; for (let p = 0; p < g.d.length; p++) if (g.m[p] === 1 && g.d[p] > deep) deep = g.d[p]; DEEP[S.food] = deep >= result(S.food).most; } // is the 95 % line inside the food?
  const lines = `<div class="lrow2"><span class="dl a"></span>${t.half}</div>` + (DEEP[S.food] ? `<div class="lrow2"><span class="dl b"></span>${t.most}</div>` : `<div class="lrow2"><span class="dl b" style="opacity:.35"></span>${t.mostNo}</div>`);
  const h = S.food === 'frozen' ? `<div class="lt">${t.frozenL}</div>${lines}` : `<div class="lt">${S.phase === 'stood' || S.phase === 'standing' ? t.heatS : t.heat}</div><div class="lbar" style="background:linear-gradient(90deg,${barCSS()})"></div><div class="lticks">${STOPS.map(([c]) => `<span>${api.deg(c)}</span>`).join('')}</div>${lines}`;
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
}
