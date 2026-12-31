// The interactive version of any airport: real tracks, where the plane is, which side sees what. No DOM: used by the page and by tests/.
export const R2D = 180 / Math.PI;
// a track of scene.json: d = deltas of whole metres (x east, y north, z above the sea) every `step` seconds
export function decode(t) {
  if (t.x) return t; const n = t.d.length / 3; t.N = n; t.x = new Float32Array(n); t.y = new Float32Array(n); t.z = new Float32Array(n); let a = [0, 0, 0];
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) a[c] += t.d[i * 3 + c]; t.x[i] = a[0]; t.y[i] = a[1]; t.z[i] = a[2]; }
  t.T = (n - 1) * t.step; smooth(t); return t;
}
function smooth(t) {
  const n = t.N, h = new Float32Array(n), st = t.step;
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); h[i] = Math.atan2(t.x[b] - t.x[a], t.y[b] - t.y[a]); if (i) { while (h[i] - h[i - 1] > Math.PI) h[i] -= 2 * Math.PI; while (h[i] - h[i - 1] < -Math.PI) h[i] += 2 * Math.PI; } }
  const sm = (v, r) => v.map((_, i) => { let s = 0, w = 0; for (let k = -r; k <= r; k++) { const q = v[Math.min(n - 1, Math.max(0, i + k))], g = r + 1 - Math.abs(k); s += q * g; w += g; } return s / w; });
  t.h = sm(h, 1); const bank = new Float32Array(n), pit = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dt = (b - a) * st, d = Math.hypot(t.x[b] - t.x[a], t.y[b] - t.y[a]), v = d / dt; bank[i] = Math.max(-28, Math.min(28, Math.atan(v * (t.h[b] - t.h[a]) / dt / 9.81) * R2D)); pit[i] = Math.atan2(t.z[b] - t.z[a], Math.max(d, 1)) * R2D; }
  t.bank = sm(bank, 2); t.pit = sm(pit, 2);
}
const lerp = (v, f) => { const i = Math.min(v.length - 2, Math.max(0, Math.floor(f))), u = f - i; return v[i] + (v[i + 1] - v[i]) * u; };
const cat = (v, f) => { const n = v.length, i = Math.min(n - 2, Math.max(0, Math.floor(f))), u = Math.min(1, Math.max(0, f - i)), p = v[Math.max(0, i - 1)], a = v[i], b = v[i + 1], q = v[Math.min(n - 1, i + 2)]; return a + .5 * u * (b - p + u * (2 * p - 5 * a + 4 * b - q + u * (3 * (a - b) + q - p))); };
// sec: seconds from the start of the track; after touchdown the plane rolls on, slowing down
export function pose(t, sec, el = 0) {
  const last = t.N - 1; let f = sec / t.step, over = 0; if (f > last && t.k === 'A') { over = sec - t.T; f = last; } if (f < 0) f = 0;
  let x = cat(t.x, f), y = cat(t.y, f), z = cat(t.z, f); const h = lerp(t.h, f);
  if (over > 0) { const v = 68, d = over < 24 ? v * over - 1.1 * over * over : v * 24 - 1.1 * 576; x += Math.sin(h) * d; y += Math.cos(h) * d; z = el + Math.max(4, z - el - over * 3.2); }
  return { x, y, z: Math.max(el + 4, z), h: h * R2D, bank: over ? 0 : lerp(t.bank, f), pitch: t.k === 'A' ? (over ? Math.max(0, 2.5 - over * .6) : 2.5) : Math.min(11, lerp(t.pit, f) + 4) };
}
export const relBearing = (p, x, y) => { let r = (Math.atan2(x - p.x, y - p.y) * R2D - p.h) % 360; if (r > 180) r -= 360; if (r < -180) r += 360; return r; };
// the rule of the airport pages (airports/ops.py): a sight is in a window when it is 35-145 degrees from the nose, within km, in the last
// 12 minutes before landing or the first 12 after take-off. Hills are not checked here (they are in ops.py).
export function sideAt(p, pts, km = 35) { let L = 0, R = 0; for (const [x, y] of pts) { const d = Math.hypot(x - p.x, y - p.y); if (d > km * 1000 || d < 300) continue; const r = relBearing(p, x, y), a = Math.abs(r); if (a < 35 || a > 145) continue; if (r < 0) L = 1; else R = 1; } return { L, R }; }
export function seen(t, pts, km = 35, min = 12) { let L = 0, R = 0; for (let s = 0; s <= t.T; s += 2) { const away = t.k === 'A' ? t.T - s : s; if (away > min * 60) continue; const v = sideAt(pose(t, s), pts, km); L += v.L * 2; R += v.R * 2; } return { L, R }; }
// the moment the winning side sees the sight best: near, square to the window, wings level
// fly.json 'together' (degrees): the moment the whole sight fits in one window (every point on that side within that many degrees of each other, none steeper than 'steep' degrees below, default 40), the nearest such moment; null if there is none
export function together(t, pts, side, deg, steep = 40) { let b = null; const z0 = Math.min(...t.z) + 250; for (let s = 0; s < t.T; s += 2) { const p = pose(t, s); if (p.z < z0 || (t.k === 'A' && t.T - s < 40)) continue; const q = pts.map(([x, y, z = 0]) => { const d = Math.hypot(x - p.x, y - p.y); return { r: relBearing(p, x, y), d, dep: Math.atan2(p.z - z, Math.max(d, 1)) * R2D }; }); if (q.some(o => (o.r < 0 ? 'L' : 'R') !== side || Math.abs(o.r) < 40 || Math.abs(o.r) > 140 || o.dep > steep || o.d > 30000)) continue; const rs = q.map(o => Math.abs(o.r)); if (Math.max(...rs) - Math.min(...rs) > deg) continue; const v = q.reduce((a, o) => a + o.d, 0) / q.length + Math.abs(p.bank) * 260; if (!b || v < b.v) b = { v, s }; } return b ? b.s : null; }
export function best(t, pts, side, km = 30, lo = 40) { let b = null; const z0 = Math.min(...t.z) + 250; for (let s = 0; s < t.T; s += 2) { const p = pose(t, s); if (p.z < z0 || (t.k === 'A' && t.T - s < 40)) continue; for (const [x, y, z = 0] of pts) { const r = relBearing(p, x, y), d = Math.hypot(x - p.x, y - p.y), dep = Math.atan2(p.z - z, Math.max(d, 1)) * R2D; if ((r < 0 ? 'L' : 'R') !== side || Math.abs(r) < lo || Math.abs(r) > 180 - lo || d > km * 1000) continue; const v = d + Math.abs(Math.abs(r) - 90) * 60 + Math.abs(p.bank) * 260 + Math.max(0, dep - 28) * 300; if (!b || v < b.v) b = { v, s }; } } return b ? b.s : lo > 35 ? best(t, pts, side, 35, 35) : t.k === 'A' ? t.T - 120 : 60; }   // no moment square to the window: the airport pages' own limits (35 degrees, 35 km)
// three whole numbers that add up to 100 are already in scene.json (num: [left, right, same, neither], as on the airport page)
export const winner = n => n[0] > n[1] ? 'L' : 'R';
// the side the 3D shows for a choice: neither side when neither sees the city on half the landings or more, else the winner
export const shown = n => n[3] >= 50 ? '-' : winner(n);
