// Step 2: a plate of rice spread 1.2 cm thick, heated 45 s with the turntable stopped, then turning.
// The power per area of the layer comes from the 3-D field of the oven box (lab/cavity.c scene 2, in data.js). The load is a
// round plate in the middle of the tray, so turning it does not change the field: the food simply moves through it.
import * as T from './three.module.min.js?v=0990cc6c';
import { makePlate, OV } from './props.js?v=0990cc6c';
import { DATA } from './data.js?v=0990cc6c';
import { THERM } from './phys.js?v=0990cc6c';

const N = DATA.step2.n, SPAN = DATA.step2.span, COL = DATA.step2.col; // W/m2 on an N x N grid over 260 mm, x left->right, y door->back
const SECS = 45, RHO_C = THERM.rice.rho * THERM.rice.cp, H = .012, R_FOOD = 110; // mm
const G = 96; // food-frame grid
let plate, layer, ghost, tex, cv, ghostTex, riceTop, heatTop, S = null;
const clk = (x) => { const n = Math.max(0, Math.ceil(x - 1e-6)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export function reset() { S = { phase: 'ready', t: 0, spin: 0, T: new Float32Array(G * G).fill(20), res: {}, img: {} }; if (cv) paint(); }
reset();
function Qat(x, y) { // mm from the tray center, oven frame (x right, y towards the back) -> W/m2, bilinear
  const u = (x + SPAN / 2) / SPAN * (N - 1), v = (y + SPAN / 2) / SPAN * (N - 1); if (u < 0 || v < 0 || u > N - 1 || v > N - 1) return 0;
  const i = Math.min(N - 2, u | 0), j = Math.min(N - 2, v | 0), fx = u - i, fy = v - j;
  return COL[j * N + i] * (1 - fx) * (1 - fy) + COL[j * N + i + 1] * fx * (1 - fy) + COL[(j + 1) * N + i] * (1 - fx) * fy + COL[(j + 1) * N + i + 1] * fx * fy;
}
const inFood = (x, y) => x * x + y * y < R_FOOD * R_FOOD;
function step(dt, spinning) {
  const a = S.spin, c = Math.cos(a), s = Math.sin(a), T_ = S.T, k = dt / (RHO_C * H), cell = 2 * R_FOOD / G;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + .5) * cell - R_FOOD, y = (j + .5) * cell - R_FOOD; if (!inFood(x, y)) continue; // food frame -> oven frame
    const X = c * x - s * y, Y = s * x + c * y; const p = j * G + i; T_[p] = Math.min(100, T_[p] + Qat(X, Y) * k); }
  // a little conduction (rice: 0.15 mm2/s)
  const al = THERM.rice.k / RHO_C * 1e6, f = Math.min(.24, al * dt / (cell * cell)), o = T_.slice();
  for (let j = 1; j < G - 1; j++) for (let i = 1; i < G - 1; i++) { const p = j * G + i; const x = (i + .5) * cell - R_FOOD, y = (j + .5) * cell - R_FOOD; if (!inFood(x, y)) continue; let sum = 0, n = 0; for (const q of [p - 1, p + 1, p - G, p + G]) { const qi = q % G, qj = q / G | 0, qx = (qi + .5) * cell - R_FOOD, qy = (qj + .5) * cell - R_FOOD; if (inFood(qx, qy)) { sum += o[q]; n++; } } if (n) T_[p] = o[p] + f * (sum - n * o[p]); }
}
export function stats() { let lo = 1e9, hi = -1e9; const cell = 2 * R_FOOD / G; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + .5) * cell - R_FOOD, y = (j + .5) * cell - R_FOOD; if (x * x + y * y > (R_FOOD - 6) ** 2) continue; const v = S.T[j * G + i]; if (v < lo) lo = v; if (v > hi) hi = v; } return { lo, hi }; }
// temperature colors: cool slate -> pale -> amber -> deep red (legend on the page)
// one scale for the whole page (steps 2 and 3): 0 C deep slate ... 100 C deep red
export const STOPS = [[0, [46, 64, 112]], [20, [76, 104, 150]], [40, [150, 178, 196]], [60, [236, 226, 200]], [80, [232, 150, 72]], [100, [170, 48, 30]]];
export const barCSS = () => STOPS.map(([c, rgb], i) => `rgb(${rgb.join(',')}) ${i / (STOPS.length - 1) * 100}%`).join(',');
export function color(t) { if (t <= STOPS[0][0]) return STOPS[0][1]; for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], f = (t - a) / (b - a); return ca.map((v, k) => v + (cb[k] - v) * f); } return STOPS[STOPS.length - 1][1]; }
function paint() {
  if (!cv) return; const g = cv.getContext('2d'), img = g.createImageData(G, G);
  const cell = 2 * R_FOOD / G; for (let p = 0; p < G * G; p++) { const i = p % G, j = p / G | 0, x = (i + .5) * cell - R_FOOD, y = (j + .5) * cell - R_FOOD; const c = S.phase === 'ready' || !inFood(x, y) ? [236, 232, 222] : color(S.T[p]); img.data[p * 4] = c[0]; img.data[p * 4 + 1] = c[1]; img.data[p * 4 + 2] = c[2]; img.data[p * 4 + 3] = 255; }
  if (layer) layer.material[1] = S.phase === 'ready' ? riceTop : heatTop;
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = G; tmp.getContext('2d').putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(tmp, 0, 0, cv.width, cv.height); tex.needsUpdate = true;
}
export function init(sc) {
  plate = makePlate(sc.M, 13); plate.position.y = .25; plate.visible = false; sc.tray.tray.add(plate);
  cv = document.createElement('canvas'); cv.width = cv.height = 256; tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const top = new T.MeshBasicMaterial({ map: tex, toneMapped: false }); // unlit and not tone-mapped: a temperature has exactly the color it has on the scale and in the small maps
  const geo = new T.CylinderGeometry(R_FOOD / 10, R_FOOD / 10 + .15, 1.2, 96, 1); // uv of the top cap: the food frame, pulled in 4 mm so the edge never samples outside the food
  const uv = geo.attributes.uv, pos = geo.attributes.position, kk = (R_FOOD - 4) / R_FOOD; for (let i = 97 * 2; i < uv.count; i++) { const x = pos.getX(i), z = pos.getZ(i); uv.setXY(i, .5 + x * 10 * kk / (2 * R_FOOD), .5 + z * 10 * kk / (2 * R_FOOD)); } // caps only (the side keeps its own uv)
  const rt = sc.M.rice.map.clone(), rb = sc.M.rice.bumpMap.clone(); for (const x of [rt, rb]) { x.repeat.set(2 * R_FOOD / 60, 2 * R_FOOD / 60); x.needsUpdate = true; }
  riceTop = new T.MeshStandardMaterial({ map: rt, bumpMap: rb, bumpScale: 1.6, roughness: .5 }); heatTop = top; // before heating: plain rice; after: the temperatures
  const side = new T.MeshStandardMaterial({ color: 0xe6dfcf, roughness: .7 }); layer = new T.Mesh(geo, [side, riceTop, side]); /* side and bottom: plain rice color */ layer.position.y = .6 + .6; layer.castShadow = layer.receiveShadow = true; plate.add(layer);
  // the field above the food: soft rings where the waves are strongest; fixed to the oven, it does not turn
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gg = gc.getContext('2d'), img = gg.createImageData(256, 256); let mx = 0; for (const v of COL) mx = Math.max(mx, v);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const x = (i / 255 - .5) * SPAN, y = (.5 - j / 255) * SPAN; const q = Qat(x, y) / mx, r = Math.hypot(x, y); const a = r < 125 ? Math.pow(Math.max(0, q - .35) / .65, 1.5) : 0; const p = (j * 256 + i) * 4; img.data[p] = 255; img.data[p + 1] = 244; img.data[p + 2] = 214; img.data[p + 3] = a * 150; }
  gg.putImageData(img, 0, 0); ghostTex = new T.CanvasTexture(gc); ghostTex.colorSpace = T.SRGBColorSpace;
  ghost = new T.Mesh(new T.PlaneGeometry(SPAN / 10, SPAN / 10), new T.MeshBasicMaterial({ map: ghostTex, transparent: true, depthWrite: false, opacity: 0, blending: T.AdditiveBlending }));
  ghost.rotation.x = -Math.PI / 2; ghost.position.set((OV.cx0 + OV.cx1) / 2, OV.trayY + 3.2, (OV.cz0 + OV.cz1) / 2); ghost.renderOrder = 9; sc.scene.add(ghost); ghost.visible = false;
  paint();
}
export function show(sc, on) { if (plate) plate.visible = on; if (ghost) ghost.visible = on; if (!on && sc) { sc.S.spinOn = true; } }
export function act(a, api) {
  if (a === 's2off' || a === 's2on') { if (S.phase.endsWith('running')) return; const spin = a === 's2on'; api.first('turn'); api.track('start_heat', { step: 'turn', spin: spin ? 'on' : 'off' }, ['turn', spin ? 'on' : 'off']);
    S.T.fill(20); S.t = 0; S.spinning = spin; S.phase = spin ? 'on-running' : 'off-running'; api.sc.S.spinOn = spin; api.sc.S.running = true; if (!spin) api.sc.S.spin = 0; S.spin = api.sc.S.spin; api.snd.humOn(); api.render(); }
}
export function tick(now, dt, api) {
  if (!S.phase.endsWith('running')) { if (ghost) ghost.material.opacity = 0; return; }
  const sp = api.reduce ? 10 : 10; let left = dt * sp; // 10x faster than real time
  while (left > 0) { const h = Math.min(.25, left); left -= h; if (S.spinning) S.spin += h * 2 * Math.PI / 10; step(h, S.spinning); S.t += h; if (S.t >= SECS) break; }
  api.sc.S.spin = S.spin; api.sc.tray.tray.rotation.y = S.spin; if (ghost) ghost.material.opacity = Math.min(.7, S.t / 6);
  const secs = Math.max(0, Math.ceil(SECS - S.t - 1e-6)); api.sc.oven.drawDisplay(clk(secs), true); { const cd = document.getElementById('cdT'); if (cd && cd.textContent !== clk(secs)) cd.textContent = clk(secs); }
  paint(); api.sc.mark();
  if (S.t >= SECS) { const st = stats(); S.res[S.spinning ? 'on' : 'off'] = st; try { S.img[S.spinning ? 'on' : 'off'] = cv.toDataURL('image/png'); } catch (e) { } S.phase = S.spinning ? 'on-done' : 'off-done'; api.sc.S.running = false; api.snd.humOff(); api.snd.bell(); api.sc.oven.drawDisplay('End', true); api.track('finish_step', { step: 'turn', spin: S.spinning ? 'on' : 'off' }, ['turn', S.spinning ? 'on' : 'off']); api.render(); }
}
export function words(t, { tu, countdown }) {
  const p = S.phase, w = t.s2; let ask = w.ask, say = w.say, acts = '', note = '';
  if (p === 'ready') acts = `<button class="btn primary" data-a="s2off">${w.off}</button>`;
  else if (p === 'off-running') { say = w.runOff; acts = countdown(clk(SECS - S.t), `<span class="btn primary">${w.on}</span>`); }
  else if (p === 'on-running') { say = w.runOn; acts = countdown(clk(SECS - S.t), `<span class="btn primary">${w.on}</span>`); } /* the big countdown, played 10 times faster, where the button was */
  else if (p === 'off-done') { ask = w.spotsT; say = w.spots; acts = `<button class="btn primary" data-a="s2on">${w.on}</button>` + (S.res.on ? `<button class="btn" data-a="next">${w.next}</button>` : ''); note = w.sim; } /* seen turning already: the way on stays */
  else { ask = w.turnT; say = w.turn; acts = `<button class="btn primary" data-a="next">${w.next}</button><button class="btn" data-a="s2off">${w.again}</button>`; note = w.sim; }
  return { ask, say, acts, note };
}
// the legend: the color scale, then the two runs side by side (each as seen from above, coldest and hottest bite)
export function overlay(now, api) {
  const el = document.getElementById('legend'); if (S.phase === 'ready') { el.hidden = true; return; } el.hidden = false;
  const t = api.L().s2, run = S.phase.endsWith('running') ? (S.spinning ? 'on' : 'off') : null, st = run ? stats() : null;
  const one = (k) => { const r = S.res[k] || (run === k ? st : null); if (!r) return ''; const img = run === k ? null : S.img[k]; return `<div class="map">${img ? `<img alt="" src="${img}">` : '<i class="ph"></i>'}<span>${k === 'on' ? t.turning : t.stopped}</span><em>${t.cold} ${api.tu(+r.lo.toFixed(1))}</em><em>${t.hot} ${api.tu(+r.hi.toFixed(1))}</em></div>`; };
  const h = `<div class="lt">${t.legend}</div><div class="lbar" style="background:linear-gradient(90deg,${barCSS()})"></div><div class="lticks">${STOPS.map(([c]) => `<span>${api.deg(c)}</span>`).join('')}</div><div class="maps">${one('off')}${one('on')}</div>${run ? `<div class="lt" style="margin-top:8px">${run === 'on' ? t.glowT : t.glow}</div>` : ''}`;
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
}
