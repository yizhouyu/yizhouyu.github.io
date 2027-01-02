// cars.js: subway trains as real trains. Stainless cars seen from above at an angle, on the real track (corners rounded), moving
// on the timetable's minutes. Knows nothing of the page: it gets a path (metres), stops with their minutes, and a 2D canvas.
// Sources for sizes, doors, lamps and rates: subway/CHECKPOINT.md ("Realistic trains").

const ACC = 1.12, DEC = 1.34, VMAX = 22;                        // pull away 2.5 mph/s, brake 3.0 mph/s, at most 50 mph (m/s², m/s)
export const CARS = {                                           // metres; doors: centres as a share of the car's length
  R142: { len: 15.65, w: 2.68, doorW: 1.37, nose: "bonnet" },   // the 2 4 5: black fibreglass bonnet, LED bullet on top
  R62A: { len: 15.56, w: 2.62, doorW: 1.27, nose: "flat" },     // the 1 6: flat stainless end, three windows, sign in the right one
  R179: { len: 18.35, w: 3.05, doorW: 1.27, nose: "led", doors: [.125, .375, .625, .875], signs: true },   // the A C (B Division: 60 ft, 10 ft wide, four doors a side, LED signs)
};
const DOORS = [.165, .5, .835], GAP = .55, ROOF = 3.62, EAVE = 3.28, FLOOR = 1.12, SKIRT = .95;
// the roof seen end-on: from the eave up to the top in a soft arc (v from the side inwards, h); the cab's outline follows it
const ARC = w => [[w, EAVE], [w - .1, 3.42], [w - .32, 3.52], [w - .68, 3.585], [w - 1.1, 3.612], [0, ROOF]];

// ---------- the track: a polyline in metres, corners rounded, then looked up by distance
export function makePath(pts) {
  let p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > .5);
  for (let it = 0; it < 5; it++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; }
  const n = p.length, X = new Float64Array(n), Y = new Float64Array(n), S = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = p[i][0]; Y[i] = p[i][1]; if (i) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); }
  const len = S[n - 1];
  const at = (s, o = [0, 0, 0, 0]) => {                          // [x, y, tx, ty]; beyond the ends it goes on straight
    let i = 0, j = n - 1; if (s <= 0) i = 0, j = 1; else if (s >= len) i = n - 2, j = n - 1; else { while (j - i > 1) { const m = (i + j) >> 1; if (S[m] <= s) i = m; else j = m; } }
    const L = S[j] - S[i] || 1, q = (s - S[i]) / L, tx = (X[j] - X[i]) / L, ty = (Y[j] - Y[i]) / L;
    o[0] = X[i] + (X[j] - X[i]) * q; o[1] = Y[i] + (Y[j] - Y[i]) * q; o[2] = tx; o[3] = ty; return o;
  };
  const near = (x, y) => { let b = 0, bd = 1e18; for (let i = 0; i < n - 1; i++) { const dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i], L2 = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((x - X[i]) * dx + (y - Y[i]) * dy) / L2)), ex = X[i] + dx * q - x, ey = Y[i] + dy * q - y, d = ex * ex + ey * ey; if (d < bd) { bd = d; b = S[i] + Math.sqrt(L2) * q; } } return b; };
  return { len, at, near };
}

// ---------- motion: stops = [{s, t, mode}] (t = the timetable's second; the first is left at t, the last reached at t; mode "dep":
// stood at before t and left exactly at t).
// Each stop in between is stood at around its minute, as long as the run on both sides still fits (dwell = wish, in seconds).
export function makeMotion(stops, wish = () => 25) {
  const k2 = 1 / (2 * ACC) + 1 / (2 * DEC), n = stops.length;
  const minRun = L => L >= VMAX * VMAX * k2 ? L / VMAX + VMAX * k2 : 2 * Math.sqrt(L * k2);
  const before = new Float64Array(n), after = new Float64Array(n);
  for (let k = 0; k < n - 1; k++) {
    const L = stops[k + 1].s - stops[k].s, T = stops[k + 1].t - stops[k].t, slack = Math.max(0, T - minRun(L) * 1.12), first = k === 0, last = k + 1 === n - 1;
    const md = stops[k].mode, nx = stops[k + 1].mode, wa = first || md === "dep" ? 0 : wish(k) / 2, wb = last ? 0 : nx === "dep" ? wish(k + 1) : wish(k + 1) / 2, share = wa + wb ? slack / (wa + wb) : 0;
    after[k] = Math.min(wa, wa * share); before[k + 1] = Math.min(wb, wb * share);
  }
  const legs = []; for (let k = 0; k < n - 1; k++) {
    const t0 = stops[k].t + after[k], t1 = stops[k + 1].t - before[k + 1], T = t1 - t0, L = stops[k + 1].s - stops[k].s, d = T * T - 4 * k2 * L;
    const v = d >= 0 ? (T - Math.sqrt(d)) / (2 * k2) : T / (2 * k2), acc = d >= 0 ? ACC : 2 * L / (T * T / 4) / 2, dec = d >= 0 ? DEC : acc;
    legs.push({ t0, t1, s0: stops[k].s, L, v, ta: v / acc, tb: v / dec, acc, dec });
  }
  // standing at stop k from arr to dep (the first: since ever; the last: for ever)
  const stand = stops.map((p, k) => ({ s: p.s, arr: k ? legs[k - 1].t1 : -1e9, dep: k < n - 1 ? legs[k].t0 : 1e9 }));
  const o = { s: 0, v: 0, doors: 0, stop: -1, moving: false };
  function at(t) {
    for (let k = 0; k < n; k++) { const q = stand[k]; if (t <= q.dep) { if (t >= q.arr) { o.s = q.s; o.v = 0; o.stop = k; o.moving = false; o.doors = doorsAt(t, q); return o; } break; } }
    for (const g of legs) if (t > g.t0 && t < g.t1) { const x = t - g.t0, T = g.t1 - g.t0; let s, v;
      if (x < g.ta) { s = .5 * g.acc * x * x; v = g.acc * x; } else if (x < T - g.tb) { s = .5 * g.acc * g.ta * g.ta + g.v * (x - g.ta); v = g.v; } else { const y = T - x; s = g.L - .5 * g.dec * y * y; v = g.dec * y; }
      o.s = g.s0 + Math.max(0, Math.min(g.L, s)); o.v = v; o.stop = -1; o.moving = true; o.doors = 0; return o; }
    o.s = t < stand[0].dep ? stand[0].s : stand[n - 1].s; o.v = 0; o.moving = false; o.doors = 0; o.stop = t < stand[0].dep ? 0 : n - 1; return o;
  }
  const doorsAt = (t, q) => { const op = Math.min(1, Math.max(0, (t - q.arr - 2) / 2.2)), cl = Math.min(1, Math.max(0, (q.dep - 1.5 - t) / 3)); return Math.min(op, cl); };
  // when the doors move or the train is about to stop: the page may slow its clock there to let one see it
  // near a stop (pulling in, doors, pulling out): 1, or weigh(k) for stop k (0 = not worth slowing the clock for)
  const busy = (t, weigh) => { let b = 0; stand.forEach((q, k) => { if ((t > q.arr - 9 && t < q.arr + 6) || (t > q.dep - 7 && t < q.dep + 4)) b = Math.max(b, weigh ? weigh(k) : 1); }); return b; };
  return { at, stand, legs, busy, arriveEnd: stand[n - 1].arr };
}

// ---------- drawing
const PAL = {
  light: { rock: "#e8e1d1", cut: "#d3c9b5", wallNear: "#bdb4a3", floorSt: "#9b978f", lamp: "#fffbea", floor: "#8d8a83", bed: "#6f6b64", tie: "#4d4943", rail: "#d9d6cf", wall: "#b7b2a8", tile: "#efe9dc", band: "#1f6f4a", plat: "#c9c4b9", platTop: "#d8d3c8", edge: "#e8b82a", col: "#2f3236",
    steel: ["#eef0f2", "#c6cbd0", "#a4abb2"], steelEnd: ["#dfe3e6", "#b3b9bf"], roof: "#b4b9be", roofDark: "#979ca2", under: "#2b2d30", glass: "#2c3a44", lit: "#f7f1de", door: ["#d5d9dd", "#aab1b8"], bonnet: "#16181b", sign: "#111", signTx: "#fff", fog: "rgba(232,225,209,", glow: 0 },
  dark: { rock: "#0f1218", cut: "#262a31", wallNear: "#1f2228", floorSt: "#2a2d33", lamp: "#fff3cc", floor: "#1c1f25", bed: "#15171b", tie: "#0c0d10", rail: "#8d939b", wall: "#2a2d33", tile: "#5b5a55", band: "#1a5a3c", plat: "#3e4046", platTop: "#4c4e54", edge: "#b58f1f", col: "#0b0c0e",
    steel: ["#b9bfc6", "#8b929a", "#6a7179"], steelEnd: ["#a5abb2", "#7f868e"], roof: "#7f858c", roofDark: "#60666d", under: "#0d0e10", glass: "#12191f", lit: "#ffeec4", door: ["#a9afb6", "#80878f"], bonnet: "#0a0b0c", sign: "#000", signTx: "#f2f2f2", fog: "rgba(15,18,24,", glow: 1 },
};

// scene: { path, theme: "light"|"dark", train: {type, route, colour, cars, s (front), doors (0..1), side (+1 right / -1 left: the platform side)},
//   tracks: [{d: s => lateral metres (+ = right of travel), from, to}], platforms: [{s0, s1, d0, d1, name}], columns: [{d, from, to}],
//   cam: {ahead, side, up, back, lookUp, wide (0..1: pull back to the whole train)} }
export function drawLane(g, W, H, sc) {
  const P = { ...(PAL[sc.theme] || PAL.light), ...(sc.pal || {}) }, path = sc.path, tr = sc.train, spec = CARS[tr.type], n = tr.cars, Ltrain = n * spec.len + (n - 1) * GAP, TR = sc.trains || [tr];
  const sf = tr.s, c = sc.cam || {}, wide = c.wide || 0, mid = sf - Ltrain / 2;
  // the camera: beside and ahead of the cab, looking back along the train; "wide" glides out to see all of it
  const lerp = (a, b, t) => a + (b - a) * t, eS = lerp(sf + (c.ahead ?? 16), sf + (c.wA ?? 25), wide), eD = lerp(c.side ?? 25, c.wD ?? 20, wide), eH = lerp(c.up ?? 16, c.wH ?? 14, wide);
  const tS = lerp(sf - (c.back ?? 14), sf - (c.wB ?? 44), wide), tD = lerp(0, 0, wide), tH = lerp(1.5, 1.5, wide);
  const wp = (s, d, h, o = [0, 0, 0]) => { const a = path.at(s, _a); o[0] = a[0] + a[3] * d; o[1] = a[1] - a[2] * d; o[2] = h; return o; };
  const E = c.at ? wp(c.at[0], c.at[1], c.at[2], [0, 0, 0]) : wp(eS, eD, eH, [0, 0, 0]), T0 = c.look ? wp(c.look[0], c.look[1], c.look[2], [0, 0, 0]) : wp(tS, tD, tH, [0, 0, 0]);
  let fx = T0[0] - E[0], fy = T0[1] - E[1], fz = T0[2] - E[2]; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  let rx = fy, ry = -fx, rz = 0; const rl = Math.hypot(rx, ry); rx /= rl; ry /= rl;
  const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  const F = c.fovX ? W / 2 / Math.tan(c.fovX / 2) : Math.max(W, H * 1.35) * lerp(1.12, c.wF ?? 1.0, wide), cx = W * (c.cxf ?? .5), cy = H * (c.horizon ?? .52);
  const cam = q => { const dx = q[0] - E[0], dy = q[1] - E[1], dz = q[2] - E[2]; return [dx * rx + dy * ry + dz * rz, dx * ux + dy * uy + dz * uz, dx * fx + dy * fy + dz * fz]; };
  const NEAR = .4, scr = q => [cx + F * q[0] / q[2], cy - F * q[1] / q[2]];
  // a polygon in world coordinates: clipped at the near plane, filled (and/or stroked)
  // a polygon in world coordinates: clipped at the near plane, filled (and/or stroked). Between batch() and flush(), polygons of one
  // colour gather in one path and are filled together at the flush, in the order their colours first came (cheap: thousands per frame)
  let bat = null; const batch = () => { bat = new Map(); }, flush = () => { for (const [f, p] of bat) { g.fillStyle = f; g.fill(p); } bat = null; };
  const poly = (pts, fill, stroke, lw) => { const cs = pts.map(cam), o = []; for (let i = 0; i < cs.length; i++) { const a = cs[i], b = cs[(i + 1) % cs.length], ia = a[2] > NEAR, ib = b[2] > NEAR; if (ia) o.push(a); if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); } }
    if (o.length < 3) return null; if (bat && fill && !stroke && typeof fill === "string") { let p = bat.get(fill); if (!p) bat.set(fill, p = new Path2D()); o.forEach((q, i) => { const r = scr(q); i ? p.lineTo(r[0], r[1]) : p.moveTo(r[0], r[1]); }); p.closePath(); return o; }
    g.beginPath(); o.forEach((q, i) => { const p = scr(q); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } return o; };
  const depth = q => cam(q)[2];
  const vis0 = Math.max(0, tS - 40 - Ltrain * (1 - wide)), s0 = c.range ? c.range[0] : Math.min(eS - 8, tS - 60) - 20 - Ltrain * wide, s1 = c.range ? c.range[1] : tS + 40;   // what is in view, along the track
  const sMin = c.range ? s0 : Math.min(s0, sf - Ltrain - 30), sMax = c.range ? s1 : Math.max(s1, eS + 4);
  // the ground the tunnel is cut into, the tunnel's floor between its walls (wider at stations), the far wall, the near wall cut low
  g.fillStyle = P.rock; g.fillRect(0, 0, W, H);
  const strip = (d0, d1, h0, h1, fill, from = sMin, to = sMax, step = 6) => { const own = !bat; if (own) batch(); for (let s = from; s < to; s += step) { const e = Math.min(to, s + step); poly([wp(s, d0, h0), wp(e, d0, h0), wp(e, d1, h1), wp(s, d1, h1)], fill); } if (own) flush(); };
  const ext = s => { let lo = -2.4, hi = 2.4; for (const k of sc.tracks || []) { if (s < (k.from ?? -1e9) || s > (k.to ?? 1e9)) continue; const d = k.d(s); lo = Math.min(lo, d - 2.4); hi = Math.max(hi, d + 2.4); }
    for (const p of sc.platforms || []) if (s > p.s0 - 1 && s < p.s1 + 1) { lo = Math.min(lo, p.d0 - .35); hi = Math.max(hi, p.d1 + .35); } return [lo, hi]; };
  const inSt = s => (sc.platforms || []).some(p => s > p.s0 && s < p.s1), STEP = 4;
  // walls follow the widths at both ends of each 4 m piece (a station's end is a step: a piece is cut there)
  const cuts = [...new Set((sc.platforms || []).flatMap(p => [p.s0, p.s1]).filter(c => c > sMin && c < sMax))].sort((a, b) => a - b), pieces = [];
  for (let s = sMin; s < sMax;) { let e = Math.min(sMax, s + STEP); for (const c of cuts) if (c > s + .01 && c < e) { e = c; break; } pieces.push([s, e]); s = e; }
  batch(); for (const [s, e] of pieces) { const m = (s + e) / 2, a = ext(s + .02), b = ext(e - .02), st = inSt(m);
    poly([wp(s, a[0], 0), wp(e, b[0], 0), wp(e, b[1], 0), wp(s, a[1], 0)], st ? P.floorSt : P.floor);
    poly([wp(s, a[0], 0), wp(e, b[0], 0), wp(e, b[0], 4.7), wp(s, a[0], 4.7)], st ? P.tile : P.wall);
    if (st) { poly([wp(s, a[0] + .01, 3.5), wp(e, b[0] + .01, 3.5), wp(e, b[0] + .01, 3.82), wp(s, a[0] + .01, 3.82)], P.band); poly([wp(s, a[0] + .01, 4.3), wp(e, b[0] + .01, 4.3), wp(e, b[0] + .01, 4.42), wp(s, a[0] + .01, 4.42)], P.lamp); }
    if (sc.inside) poly([wp(s, a[0], 4.7), wp(e, b[0], 4.7), wp(e, b[1], 4.7), wp(s, a[1], 4.7)], st ? P.ceil || P.cut : P.cut);
    else poly([wp(s, a[0], 4.7), wp(e, b[0], 4.7), wp(e, b[0] - .6, 4.7), wp(s, a[0] - .6, 4.7)], P.cut); }
  flush();
  if (sc.onWalls) sc.onWalls({ onPlane, wp, ext, cam, scr });
  if (sc.inside) for (const p of sc.platforms || []) if (!p.pass) { const m = (p.d0 + p.d1) / 2; for (const dd of [m - 1.2, m + 1.2]) { batch(); for (let s = Math.max(p.s0, sMin) + 1; s < Math.min(p.s1, sMax) - 1; s += 3.2) poly([wp(s, dd - .09, 4.62), wp(s + 2.4, dd - .09, 4.62), wp(s + 2.4, dd + .09, 4.62), wp(s, dd + .09, 4.62)], P.lamp); flush(); } }
  const nearWall = () => { if (sc.inside) { batch(); for (const [s, e] of pieces) { const a = ext(s + .02), b = ext(e - .02), st = inSt((s + e) / 2); poly([wp(s, a[1], 0), wp(e, b[1], 0), wp(e, b[1], 4.7), wp(s, a[1], 4.7)], st ? P.tile : P.wall); if (st) poly([wp(s, a[1] - .01, 3.5), wp(e, b[1] - .01, 3.5), wp(e, b[1] - .01, 3.82), wp(s, a[1] - .01, 3.82)], P.band); } flush(); return; }
    batch(); for (const [s, e] of pieces) { const a = ext(s + .02), b = ext(e - .02); poly([wp(s, a[1], 0), wp(e, b[1], 0), wp(e, b[1], 1.25), wp(s, a[1], 1.25)], P.wallNear); poly([wp(s, a[1], 1.25), wp(e, b[1], 1.25), wp(e, b[1] + .6, 1.25), wp(s, a[1] + .6, 1.25)], P.cut); } flush(); };
  const farWall = ext((sMin + sMax) / 2)[0];
  // track beds, ties and rails: the train's own track at d = 0 and the others
  const tracks = [{ d: () => 0 }, ...(sc.tracks || [])], speed = Math.abs(tr.v || 0) * (sc.rate || 1) / 60;   // metres per frame the world slides by
  for (const k of tracks) { const a = Math.max(k.from ?? -1e9, sMin), b = Math.min(k.to ?? 1e9, sMax); if (a >= b) continue;
    batch(); for (let s = a; s < b; s += 5) { const e = Math.min(b, s + 5), d0 = k.d(s), d1 = k.d(e); poly([wp(s, d0 - 1.35, .01), wp(e, d1 - 1.35, .01), wp(e, d1 + 1.35, .01), wp(s, d0 + 1.35, .01)], P.bed); } flush();
    batch(); if (speed < .5) for (let s = Math.ceil(Math.max(a, (c.at ? c.at[0] + 10 : eS) - 95) / .8) * .8; s < Math.min(b, (c.at ? c.at[0] + 10 : eS) + 6); s += .8) { const d = k.d(s); poly([wp(s, d - 1.1, .06), wp(s + .22, d - 1.1, .06), wp(s + .22, d + 1.1, .06), wp(s, d + 1.1, .06)], P.tie); } flush();
    for (const side of [-.72, .72]) { g.beginPath(); let on = false; for (let s = a; s <= b; s += 3) { const q = cam(wp(s, k.d(s) + side, .17)); if (q[2] < NEAR) { on = false; continue; } const p = scr(q); on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } g.strokeStyle = P.rail; g.lineWidth = Math.max(.8, F * .07 / Math.max(6, depth(wp(tS, 0, 0)))); g.stroke(); }
    strip(k.d(a) - 1.62, k.d(a) - 1.32, .24, .24, P.platTop, a, b, 8);        // the third rail's cover board
  }
  // platforms: a slab 1.1 m high; the edge strip; the names on the wall. Far side first, near side after the undercarriage
  const eyeD = c.at ? c.at[1] : eD;
  const slab = (p, a, b) => { strip(p.d0, p.d1, FLOOR - .02, FLOOR - .02, P.platTop, a, b, 6); const sides = p.island ? [0, 1] : [p.d0 > 0 ? 0 : 1];
    for (const k of sides) { const e = k ? p.d1 : p.d0; if (k ? eyeD > e : eyeD < e) strip(e, e, 0, FLOOR - .02, P.plat, a, b, 6); const ed = k ? [p.d1 - .6, p.d1] : [p.d0, p.d0 + .6]; strip(ed[0], ed[1], FLOOR, FLOOR, P.edge, a, b, 6); } };
  const plats = (sc.platforms || []).map(p => ({ ...p, a: Math.max(p.s0, sMin), b: Math.min(p.s1, sMax) })).filter(p => p.a < p.b);
  for (const p of plats) if (p.d1 < 0) slab(p, p.a, p.b);
  const onIsland = (s, d) => plats.some(p => p.island && s > p.s0 - 4 && s < p.s1 + 4 && d > p.d0 - .5 && d < p.d1 + .5);
  const colsAt = (cl, near) => { const a = Math.max(cl.from ?? -1e9, sMin), b = Math.min(cl.to ?? 1e9, sMax); if (a >= b) return; if (speed > 1.6) { strip(cl.d, cl.d, 0, near ? 2.2 : 4.4, P.col + (near ? "1c" : "55"), a, b, 8); return; }
    const sp = cl.every || 4.6; batch(); for (let s = Math.ceil(a / sp) * sp; s < b; s += sp) if (!onIsland(s, cl.d) || cl.island) poly([wp(s - .15, cl.d, 0), wp(s + .15, cl.d, 0), wp(s + .15, cl.d, 4.4), wp(s - .15, cl.d, 4.4)], P.col); if (!near) strip(cl.d - .15, cl.d + .15, 4.4, 4.4, P.col, a, b, 8); flush(); };
  const isl = plats.filter(p => p.island).map(p => ({ d: (p.d0 + p.d1) / 2, from: p.colFrom ?? p.s0 + 3, to: p.colTo ?? p.s1 - 3, every: 9.2, island: true })), cols = [...(sc.columns || []), ...isl];
  for (const cl of cols) if (cl.d < 0) colsAt(cl);
  // the cars, far ones first
  const cars = []; for (const T of TR) { const sp = CARS[T.type], nn = T.cars, dd = T.d || 0; for (let j = 0; j < nn; j++) { const f = T.s - j * (sp.len + GAP), r = f - sp.len; if (f < sMin - 5 || r > sMax + 5) continue; cars.push({ j, f, r, T, sp, nn, dd, z: depth(wp((f + r) / 2, dd, 1.5)) }); } }
  for (const k of cars) { const R = wp(k.r, k.dd, 0), Fp = wp(k.f, k.dd, 0); k.R = R; k.F = Fp; const ax = Fp[0] - R[0], ay = Fp[1] - R[1], al = Math.hypot(ax, ay) || 1; k.a = [ax / al, ay / al]; k.m = [ay / al, -ax / al]; k.al = al; }
  const L = (k, u, v, h) => [k.R[0] + k.a[0] * u * k.al / k.sp.len + k.m[0] * v, k.R[1] + k.a[1] * u * k.al / k.sp.len + k.m[1] * v, h];
  nearWall();
  for (const k of cars) under(k);
  for (const p of plats) if (p.d0 > 0) slab(p, p.a, p.b);
  for (const p of plats) if (p.d1 < 0) names(p);                // on the far wall (a near platform's wall is cut away)
  const items = [...cars.map(k => ({ z: k.z, f: () => car(k) })), ...(sc.people || []).map(p => ({ z: depth(wp(p.s, p.d, 1.5)), f: () => person(p) }))].sort((a, b) => b.z - a.z);
  for (const it of items) it.f();
  for (const cl of cols) if (cl.d > 0) colsAt(cl, !sc.inside);
  if (sc.after) sc.after({ cam, scr, wp, poly, onPlane, P, F, ext });
  // fog far away, so the end of the view is soft
  const gr = g.createLinearGradient(0, 0, 0, H * .32); gr.addColorStop(0, P.fog + (P.glow ? ".95)" : ".55)")); gr.addColorStop(1, P.fog + "0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H * .32);
  return { E, cam, scr, wp, F };
  // draw in a flat box standing in the world: a = top left, b = top right, c = bottom left (world points); fn(g) draws in units w x h
  function onPlane(a, b, c0, w, h, fn) { const q = [a, b, c0].map(cam); if (q.some(x => x[2] < NEAR * 2)) return; const A = scr(q[0]), B = scr(q[1]), C = scr(q[2]);
    g.save(); g.transform((B[0] - A[0]) / w, (B[1] - A[1]) / w, (C[0] - A[0]) / h, (C[1] - A[1]) / h, A[0], A[1]); fn(g); g.restore(); }

  function names(p) {                                           // black signs with white names along the far wall, every 24 m
    if (p.noNames) return; for (let s = Math.ceil(p.a / 24) * 24 + 6; s < p.b - 4; s += 24) { const d = p.d1 < 0 ? farWall + .05 : p.d1 - .05, h0 = 2.55, h1 = 3.05, w = 2.4;
      const q = [wp(s - w / 2, d, h1), wp(s + w / 2, d, h1), wp(s - w / 2, d, h0)].map(cam); if (q.some(x => x[2] < NEAR * 3)) continue; const A = scr(q[0]), B = scr(q[1]), C = scr(q[2]);
      if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 14) continue;
      poly([wp(s - w / 2, d, h0), wp(s + w / 2, d, h0), wp(s + w / 2, d, h1), wp(s - w / 2, d, h1)], P.sign);
      g.save(); g.setTransform(...(() => { const m = g.getTransform(); return [m.a, m.b, m.c, m.d, m.e, m.f]; })()); g.transform((B[0] - A[0]) / 100, (B[1] - A[1]) / 100, (C[0] - A[0]) / 20, (C[1] - A[1]) / 20, A[0], A[1]);
      g.fillStyle = P.signTx; g.font = "600 11px Helvetica, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; const tx = p.name.length > 16 ? p.name.replace(/-.*/, "") : p.name; g.fillText(tx, 50, 10.5, 92); g.restore(); }
  }
  // a person standing on the platform, seen from behind or from the side (a flat figure standing in the world, lit from above)
  function person(p) { const ft = cam(wp(p.s, p.d, FLOOR)), hd = cam(wp(p.s, p.d, FLOOR + (p.h || 1.72))); if (ft[2] < NEAR * 2 || hd[2] < NEAR * 2) return; const A0 = scr(ft), B0 = scr(hd), H = A0[1] - B0[1]; if (H < 6) return;
    if (sc.drawPerson && sc.drawPerson(g, p, A0, H)) return;      // a page may draw its own people (feet at A0, H px for p.h metres)
    const x = A0[0], y = A0[1], u = H / 100, f = p.face || 0, coat = p.coat || "#2f3338", legs = p.legs || "#23262c", hair = p.hair || "#2a211c", skin = p.skin || "#c79a7c";
    g.save(); g.translate(x, y); g.scale(u, u);                   // 100 units = the person's height, feet at 0, up is negative
    const sh = g.createRadialGradient(0, 0, 1, 0, 0, 20); sh.addColorStop(0, "rgba(0,0,0,.28)"); sh.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = sh; g.beginPath(); g.ellipse(0, 0, 20, 4.5, 0, 0, 7); g.fill();
    const shade = (c0, x0, x1) => { const gr = g.createLinearGradient(x0, -100, x1, 0); gr.addColorStop(0, c0); gr.addColorStop(1, shadeCol(c0, -.28)); return gr; };
    // legs and shoes
    g.fillStyle = shade(legs, -8, 8); for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 1.2, -50); g.lineTo(sx * 8.4, -50); g.lineTo(sx * 6.8, -4); g.lineTo(sx * 2.2, -4); g.closePath(); g.fill(); }
    g.fillStyle = "#151619"; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 4.6 + f * 2.2, -2.2, 4.4 + Math.abs(f) * 1.6, 2.4, 0, 0, 7); g.fill(); }
    // coat: shoulders to mid thigh, a little wider at the hem; arms at the sides
    g.fillStyle = shade(coat, -12, 12); g.beginPath(); g.moveTo(-10.5, -80); g.quadraticCurveTo(-13, -79, -12.6, -74); g.lineTo(-11.6, p.long ? -30 : -45); g.lineTo(11.6, p.long ? -30 : -45); g.lineTo(12.6, -74); g.quadraticCurveTo(13, -79, 10.5, -80); g.quadraticCurveTo(0, -83, -10.5, -80); g.fill();
    g.strokeStyle = shadeCol(coat, -.35); g.lineWidth = .8; g.beginPath(); g.moveTo(0, -81); g.lineTo(0, p.long ? -30 : -45); g.stroke();
    for (const sx of [-1, 1]) { if (p.phone && sx > 0) { g.fillStyle = shade(coat, 8, 16); g.beginPath(); g.moveTo(11, -78); g.lineTo(15, -76); g.lineTo(15, -62); g.lineTo(9, -56); g.lineTo(7, -60); g.lineTo(11, -65); g.closePath(); g.fill(); continue; }
      g.fillStyle = shade(coat, sx * 10, sx * 16); g.beginPath(); g.moveTo(sx * 11, -78); g.quadraticCurveTo(sx * 15.5, -76, sx * 15, -68); g.lineTo(sx * 14.5, -49); g.lineTo(sx * 11, -49); g.lineTo(sx * 10.6, -70); g.closePath(); g.fill();
      g.fillStyle = skin; g.beginPath(); g.ellipse(sx * 12.8, -47.5, 2, 2.6, 0, 0, 7); g.fill(); }
    if (p.bag && !p.front) { g.fillStyle = shade(p.bag, -9, 9); g.beginPath(); g.roundRect ? g.roundRect(-8.5, -77, 17, 24, 3.5) : g.rect(-8.5, -77, 17, 24); g.fill(); g.strokeStyle = shadeCol(p.bag, -.4); g.lineWidth = .9; g.stroke(); }
    if (p.tote) { g.fillStyle = shade(p.tote, 12, 20); g.beginPath(); g.moveTo(13, -60); g.lineTo(21, -60); g.lineTo(22, -44); g.lineTo(12, -44); g.closePath(); g.fill(); g.strokeStyle = shadeCol(p.tote, -.3); g.beginPath(); g.moveTo(14, -60); g.lineTo(13, -76); g.moveTo(20, -60); g.lineTo(14, -77); g.stroke(); }
    // neck, head: hair from behind, an ear; a cap or long hair for some
    g.fillStyle = shadeCol(skin, -.15); g.fillRect(-2.6, -86, 5.2, 6);
    g.fillStyle = skin; g.beginPath(); g.ellipse(f * 1.5, -92, 6.1, 7.4, 0, 0, 7); g.fill();
    g.fillStyle = hair; g.beginPath(); if (p.front) { g.ellipse(0, -96.5, 6.5, 4.6, 0, Math.PI * .98, Math.PI * 2.02); g.fill(); if (p.longHair) { g.fillRect(-6.6, -96, 2.4, 18); g.fillRect(4.2, -96, 2.4, 18); } }
    else { if (f) g.ellipse(-f * 1.4, -93.5, 5.8, 6.9, 0, 0, 7); else g.ellipse(0, -93.2, 6.3, 7.2, 0, 0, 7); g.fill(); }
    if (p.longHair && !p.front) { g.beginPath(); g.moveTo(-6.2, -94); g.quadraticCurveTo(-7.5, -80, -5.5, -76); g.lineTo(5.5, -76); g.quadraticCurveTo(7.5, -80, 6.2, -94); g.fill(); }
    if (p.cap) { g.fillStyle = p.cap; g.beginPath(); g.ellipse(0, -96.5, 6.6, 4.6, 0, Math.PI, 0); g.fill(); g.fillRect(-6.6, -96.8, 13.2, 1.6); }
    g.restore(); }
  function car(k) {
    const spec = k.sp, n = k.nn, tr = k.T;
    const w = spec.w / 2, len = spec.len, lead = k.j === 0, tail = k.j === n - 1, eye = [E[0], E[1]];
    const faceTo = (nx, ny, px, py) => nx * (eye[0] - px) + ny * (eye[1] - py) > 0;
    const midP = L(k, len / 2, 0, 0);
    const sides = [+1, -1].filter(sd => faceTo(k.m[0] * sd, k.m[1] * sd, midP[0] + k.m[0] * w * sd, midP[1] + k.m[1] * w * sd));
    // the roof: strips along the arc, lighter towards the top; only those facing the eye (from below a roof is not seen)
    const eh = E[2], ar = ARC(w), prof = [...ar, ...ar.slice(0, -1).reverse().map(([v, h]) => [-v, h])];
    for (let i = 0; i < prof.length - 1; i++) { const [v0, h0] = prof[i], [v1, h1] = prof[i + 1], nv = h1 - h0, nh = -(v1 - v0);   // outward normal in the (v, h) plane
      const pv = k.m[0] * (eye[0] - midP[0]) + k.m[1] * (eye[1] - midP[1]); if (nv * (pv - v0) + nh * (eh - h0) <= 0) continue;
      const lt = Math.min(1, Math.max(0, (Math.min(h0, h1) - EAVE) / (ROOF - EAVE))); poly([L(k, .02, v0, h0), L(k, len - .02, v0, h0), L(k, len - .02, v1, h1), L(k, .02, v1, h1)], lt > .8 ? P.roof : lt > .4 ? shadeCol(P.roof, -.06) : P.roofDark); }
    for (const sd of sides) side(k, sd);
    const front = faceTo(k.a[0], k.a[1], k.F[0], k.F[1]), rear = faceTo(-k.a[0], -k.a[1], k.R[0], k.R[1]);
    if (front) end(k, len, +1, lead, tail); if (rear) end(k, 0, -1, tail && !lead, false);
    if (spec.nose === "bonnet") for (const u of [3.2, len - 3.2]) { poly([L(k, u - 1.3, .55, ROOF + .3), L(k, u + 1.3, .55, ROOF + .3), L(k, u + 1.3, -.55, ROOF + .3), L(k, u - 1.3, -.55, ROOF + .3)], P.roof, P.roofDark, .6); }
  }
  function side(k, sd) {
    const spec = k.sp, n = k.nn, tr = k.T;
    const w = spec.w / 2 * sd, len = spec.len, v = w, S = (u0, u1, h0, h1, fill, st, lw) => poly([L(k, u0, v, h0), L(k, u1, v, h0), L(k, u1, v, h1), L(k, u0, v, h1)], fill, st, lw);
    const top = scr(cam(L(k, len / 2, v, EAVE))), bot = scr(cam(L(k, len / 2, v, SKIRT))); const gr = g.createLinearGradient(top[0], top[1], bot[0], bot[1]);
    gr.addColorStop(0, P.steel[0]); gr.addColorStop(.45, P.steel[1]); gr.addColorStop(1, P.steel[2]);
    if (!S(0, len, SKIRT, EAVE, gr)) return;
    const platHere = tr.side === sd, open = platHere ? tr.doors || 0 : 0;
    // windows: one between each pair of doors, a narrow one at each end
    const dw = spec.doorW, dc = (spec.doors || DOORS).map(f => f * len), win = [], nd = dc.length;
    win.push([.55, dc[0] - dw / 2 - .35]); for (let i = 0; i < nd - 1; i++) win.push([dc[i] + dw / 2 + .55, dc[i + 1] - dw / 2 - .55]); win.push([dc[nd - 1] + dw / 2 + .35, len - .55]);
    for (const [a, b] of win) { S(a, b, 1.98, 2.86, P.glass); S(a + .08, b - .08, 2.02, 2.82, litGlass(k, a, b, v)); }
    if (spec.nose === "flat") { S(.2, len - .2, 1.42, 1.47, P.steel[2]); S(.2, len - .2, 1.62, 1.67, P.steel[2]); }
    else if (k.j === 0 || k.j === n - 1) { const a = k.j === 0 ? len - 1.9 : .5, b = a + 1.4; S(a, b, 1.55, 1.75, "#7a1f2b"); }
    // doors: two leaves sliding apart, a window in each; the doorway lit when open
    for (const c of dc) { const half = dw / 2, o = open * half * .96;   // leaves slide into the wall: only the doorway is seen
      S(c - half, c + half, FLOOR, 3.02, P.glass); if (o > .02) S(c - o, c + o, FLOOR + .02, 3.0, P.lit);
      for (const [u0, u1] of [[c - half, c - o], [c + o, c + half]]) { if (u1 - u0 < .05) continue; S(u0, u1, FLOOR + .02, 3.0, P.door[1]); S(u0 + .04, u1 - .04, FLOOR + .06, 2.96, P.door[0]); if (u1 - u0 > .3) S(u0 + .12, u1 - .12, 2.0, 2.75, P.glass); }
      S(c - half - .03, c - half, FLOOR, 3.02, P.steel[2]); S(c + half, c + half + .03, FLOOR, 3.02, P.steel[2]); }
    // the route on the side, in the line's colour, near each end of the car
    if (spec.signs) { for (const [a, b] of [win[1], win[nd - 1]]) { const m = (a + b) / 2, sw = Math.min(1.5, b - a - .3), u0 = sd > 0 ? m - sw / 2 : m + sw / 2, u1 = sd > 0 ? m + sw / 2 : m - sw / 2;
        S(m - sw / 2, m + sw / 2, 3.0, 3.22, "#0b0c0e"); onPlane(L(k, u0, v + .01 * sd, 3.2), L(k, u1, v + .01 * sd, 3.2), L(k, u0, v + .01 * sd, 3.02), 150, 18, g => ledLine(g, tr, 150, 18)); } }
    else if (k.j === 0 || k.j === n - 1) bullet(k, (k.j === 0 ? len - 1.0 : 1.0), v, 2.42, .19);
  }
  // our own route badge: a rounded square in the line's colour, the letter in white (MTA's circles are its trademark: we draw our own)
  function badge(g2, x, y, size, tr) { const r = size * .2, h = size / 2; g2.beginPath(); g2.roundRect ? g2.roundRect(x - h, y - h, size, size, r) : g2.rect(x - h, y - h, size, size); g2.fillStyle = tr.colour; g2.fill(); g2.fillStyle = "#fff"; g2.font = `700 ${size * .74}px Helvetica, Arial, sans-serif`; g2.textAlign = "center"; g2.textBaseline = "middle"; g2.fillText(tr.route, x, y + size * .05); }
  // one LED line: the route in its square, then the words (the train's own sign shows them: route, local or express, where it goes)
  function ledLine(g, tr, w, h) { g.fillStyle = "#0b0c0e"; g.fillRect(0, 0, w, h); badge(g, h * .55, h / 2, h * .76, tr);
    g.textAlign = "left"; g.fillStyle = "#ffd89a"; g.font = `600 ${h * .52}px Helvetica, Arial, sans-serif`; g.fillText((tr.kind ? tr.kind + "  " : "") + (tr.head || ""), h * 1.15, h * .54, w - h * 1.3); }
  function litGlass(k, a, b, v) { const p = scr(cam(L(k, a, v, 2.4))), q = scr(cam(L(k, b, v, 2.4))); const gr = g.createLinearGradient(p[0], p[1], q[0], q[1]);
    gr.addColorStop(0, P.glow ? "#e9dcb4" : "#5b6a73"); gr.addColorStop(.5, P.glow ? "#fff3cf" : "#7b8a92"); gr.addColorStop(1, P.glow ? "#e3d5ab" : "#566670"); return gr; }
  function bullet(k, u, v, h, r) { const sd = Math.sign(v) || 1; onPlane(L(k, u - r * sd, v + .01 * sd, h + r), L(k, u + r * sd, v + .01 * sd, h + r), L(k, u - r * sd, v + .01 * sd, h - r), 40, 40, q => badge(q, 20, 20, 40, k.T)); }
  // an end of a car: the cab at the front of the train, a plain end with its door between cars
  function end(k, u, dir, cab, _) {
    const spec = k.sp, n = k.nn, tr = k.T;
    const w = spec.w / 2, E2 = (v0, v1, h0, h1, fill, st, lw) => poly([L(k, u, v0, h0), L(k, u, v1, h0), L(k, u, v1, h1), L(k, u, v0, h1)], fill, st, lw);
    const sv = v => v * -dir;                                  // seen from outside the car: its left is our right at the front
    const ar = ARC(w), outline = (ins, h0, lift = 0) => { const a = ARC(w - ins).map(([v, h]) => [v, h - ins * .6 - lift]); return [[w - ins, h0], ...a, ...a.slice(0, -1).reverse().map(([v, h]) => [-v, h]), [-(w - ins), h0]]; };
    const shape = [L(k, u, -w, SKIRT), L(k, u, w, SKIRT), ...ar.map(([v, h]) => L(k, u, v, h)), ...ar.slice(0, -1).reverse().map(([v, h]) => L(k, u, -v, h))];
    poly(shape, cab ? P.steelEnd[0] : P.steelEnd[1]);
    if (!cab) { E2(-.42, .42, FLOOR, 3.05, P.steelEnd[1], P.glass, .6); E2(-.25, .25, 2.0, 2.8, P.glass); return; }
    const front = dir > 0 && k.j === 0, lit = front ? "#fffbe8" : "#5a5a52", red = !front && k.j === n - 1 ? "#ff3a2a" : "#2e2a2a";   // a train coming in: white lamps lit, the red ones dark (they light at the rear)
    if (spec.nose === "bonnet") {
      poly([L(k, u + .01 * dir, -w, 1.9), L(k, u + .01 * dir, w, 1.9), L(k, u + .01 * dir, w, EAVE), L(k, u + .01 * dir, .62, ROOF), L(k, u + .01 * dir, -.62, ROOF), L(k, u + .01 * dir, -w, EAVE)], P.bonnet);
      E2(sv(-1.22), sv(-.52), 2.05, 2.95, P.glass); E2(sv(.52), sv(1.22), 2.05, 2.95, P.glass); E2(-.42, .42, FLOOR, 3.15, P.steelEnd[1]); E2(-.27, .27, 2.0, 2.85, P.glass);
      for (const s of [-1, 1]) { E2(sv(s * .72), sv(s * 1.18), 1.15, 1.72, "#8d1f22"); lamp(k, u, sv(s * .95), 1.58, .085, red); lamp(k, u, sv(s * .95), 1.3, .09, lit, front); }
      if (front || k.j === n - 1) bulletEnd(k, u, 0, 3.32, .17);
    } else if (spec.nose === "led") {
      const U = u + .012 * dir, X = (x, h) => L(k, U, sv(x), h), Q = (x0, x1, h0, h1, fill, st, lw) => poly([X(x0, h0), X(x1, h0), X(x1, h1), X(x0, h1)], fill, st, lw);
      poly(outline(.13, 1.38, .06).map(([v, h]) => X(v, h)), "#121417");                       // the black face, its top along the roof's arc
      Q(-1.32, -.34, 1.86, 2.98, "#1d2a33"); Q(-1.26, -.4, 1.91, 2.93, P.glass);                 // the driver's window, tall
      Q(-.22, .6, FLOOR + .04, 2.9, P.steelEnd[1]); Q(-.17, .55, FLOOR + .08, 2.86, P.steelEnd[0]); Q(-.06, .42, 2.0, 2.72, P.glass);   // the door and its window
      for (const h of [1.5, 1.95, 2.4]) Q(-.13, -.1, h, h + .08, "#8e949a");                     // the door's hinges
      for (const [x, c0] of [[-1.06, red], [-.7, lit], [1.1, red], [.82, lit]]) lamp(k, u, sv(x), 1.58, c0 === red ? .1 : .12, c0, front && c0 === lit);
      if (front) plateFront(k, u, dir);
      Q(-w + .02, w - .02, SKIRT - .04, SKIRT + .16, "#c9ced3"); Q(-w + .02, w - .02, SKIRT - .04, SKIRT, "#7d838a");   // the anticlimber
      Q(-.22, .22, .55, SKIRT - .04, "#2b2d30");                                                  // the coupler
    } else {
      E2(sv(-1.18), sv(-.55), 2.0, 2.9, P.glass); E2(-.4, .4, FLOOR, 3.1, P.steelEnd[1], P.glass, .5); E2(-.26, .26, 1.98, 2.88, P.glass); E2(sv(.55), sv(1.18), 2.0, 2.9, P.glass);
      for (const s of [-1, 1]) { lamp(k, u, sv(s * .92), 1.62, .085, red); lamp(k, u, sv(s * .92), 1.36, .095, lit, front); }
      if (front || k.j === n - 1) bulletEnd(k, u, sv(.86), 2.45, .2);
      E2(-w, w, SKIRT, SKIRT + .12, "#3b3d40");
    }
  }
  function lamp(k, u, v, h, r, col, beam) { const c = cam(L(k, u, v, h)); if (c[2] < NEAR) return; const p = scr(c), rr = Math.max(.9, F * r / c[2]);
    if (beam && P.glow) { const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rr * 9); gr.addColorStop(0, "rgba(255,250,225,.55)"); gr.addColorStop(1, "rgba(255,250,225,0)"); g.fillStyle = gr; g.fillRect(p[0] - rr * 9, p[1] - rr * 9, rr * 18, rr * 18); }
    g.beginPath(); g.arc(p[0], p[1], rr, 0, 7); g.fillStyle = col; g.fill(); }
  function bulletEnd(k, u, v, h, r) { const dir = u > 0 ? 1 : -1; onPlane(L(k, u + .012 * dir, v + r * dir, h + r), L(k, u + .012 * dir, v - r * dir, h + r), L(k, u + .012 * dir, v + r * dir, h - r), 40, 40, q => badge(q, 20, 20, 40, k.T)); }
  // the front's route sign: the letter lit in the middle window, big enough to read from the platform
  function plateFront(k, u, dir) { const x0 = -.07, x1 = .45, U = u + .014 * dir, a = L(k, U, -x0 * dir, 3.44), b = L(k, U, -x1 * dir, 3.44), c0 = L(k, U, -x0 * dir, 3.44 - (x1 - x0)); onPlane(a, b, c0, 60, 60, q => { q.fillStyle = "#0b0c0e"; q.fillRect(0, 0, 60, 60); badge(q, 30, 30, 52, k.T); }); }
  // under a car: the equipment box set in from the sides, two trucks (frames, wheels standing on the rails); the far faces first
  function under(k) { const len = k.sp.len, eye = [E[0], E[1]], fr = faceTo2(k, len), rr = faceTo2(k, 0), sd = side2(k);
    const box = (u0, u1, v0, v1, h0, h1, c0, c1) => { poly([L(k, u0, sd * v1, h0), L(k, u1, sd * v1, h0), L(k, u1, sd * v1, h1), L(k, u0, sd * v1, h1)], c1);   // the side towards the eye
      if (fr) poly([L(k, u1, v0, h0), L(k, u1, v1, h0), L(k, u1, v1, h1), L(k, u1, v0, h1)], c0); if (rr) poly([L(k, u0, v0, h0), L(k, u0, v1, h0), L(k, u0, v1, h1), L(k, u0, v0, h1)], c0); };
    box(3.2, len - 3.2, -1.2, 1.2, .52, SKIRT, "#26282b", "#303236");
    for (const tc of [2.6, len - 2.6]) { box(tc - 1.35, tc + 1.35, -.98, .98, .38, .74, "#1d1f22", "#2a2c30");
      for (const ax of [tc - 1.05, tc + 1.05]) for (const wv of [-.72, .72]) { const v = wv + .06 * Math.sign(wv), pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; pts.push(L(k, ax + .43 * Math.cos(a), v, .6 + .43 * Math.sin(a))); }
        if (Math.sign(wv) === sd) poly(pts.map(p => [p[0], p[1], p[2] - .17]), "#3a3c40"); if (fr && ax > tc) poly([L(k, ax + .43, v - .07, .17), L(k, ax + .43, v + .07, .17), L(k, ax + .43, v + .07, 1.03), L(k, ax + .43, v - .07, 1.03)].map(p => [p[0], p[1], Math.min(p[2], .9)]), "#44474c"); } } }
  function faceTo2(k, u) { const P0 = L(k, u, 0, 0), dir = u > 0 ? 1 : -1; return dir * (k.a[0] * (E[0] - P0[0]) + k.a[1] * (E[1] - P0[1])) > 0; }
  function side2(k) { const P0 = L(k, k.sp.len / 2, 0, 0); return k.m[0] * (E[0] - P0[0]) + k.m[1] * (E[1] - P0[1]) > 0 ? 1 : -1; }
}
const _a = [0, 0, 0, 0];
function shadeCol(c, k) { const n = parseInt(c.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
