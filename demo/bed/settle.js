// Drawing only: makes the carved cats and dogs lie on what is under them and keeps them out of each other. The count never sees
// any of this (it uses the capsules of rig.js, which only know where things are seen from above); here only heights change.
// Each frame: a height map of what an animal can lie on (mattress, blanket and its hem, pillows, the animals already placed),
// then each animal's joints are moved up or down until its skin rests on that map: not under it, and, where the pose lies down,
// not above it. The skin is measured, not guessed: a sample of each body's vertices is skinned on the CPU with the bones of bones.js.
import { petBones } from './bones.js?v=fcefc3c3';
import { frameMatrix } from './skin.js?v=fcefc3c3';
import * as T from './vendor/three.module.min.js?v=fcefc3c3';

const NONE = new Int32Array(0);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/* ---------- what lies under: a height map, top surfaces only ---------- */
export class Ground {
  constructor() { this.C = 0.5; this.h = new Float32Array(0); }
  reset(W, L) {
    const C = this.C; this.x0 = -W / 2 - 1; this.z0 = -1; this.nx = Math.ceil((W + 2) / C) + 1; this.nz = Math.ceil((L + 2) / C) + 1; const n = this.nx * this.nz;
    if (this.h.length !== n) this.h = new Float32Array(n); this.h.fill(0); this.W = W; this.L = L; this.bb = [1e9, -1, 1e9, -1];
  }
  // (the cells written so far lie in bb: grow looks only there)
  mark(i, j) { const b = this.bb; if (i < b[0]) b[0] = i; if (i > b[1]) b[1] = i; if (j < b[2]) b[2] = j; if (j > b[3]) b[3] = j; }
  // triangles (positions in the bed's inches, y up from the mattress top): each cell keeps the highest point over its centre
  add(pos, idx, box = null) {
    const C = this.C, x0 = this.x0, z0 = this.z0, nx = this.nx, nz = this.nz, H = this.h;
    for (let f = 0; f < idx.length; f += 3) {
      const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3, ax = pos[a], az = pos[a + 2], bx = pos[b], bz = pos[b + 2], cx = pos[c], cz = pos[c + 2];
      const mnx = Math.min(ax, bx, cx), mxx = Math.max(ax, bx, cx), mnz = Math.min(az, bz, cz), mxz = Math.max(az, bz, cz);
      if (box && (mxx < box[0] || mnx > box[1] || mxz < box[2] || mnz > box[3])) continue;
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil((mnx - x0) / C)), i1 = Math.min(nx - 1, Math.floor((mxx - x0) / C)), j0 = Math.max(0, Math.ceil((mnz - z0) / C)), j1 = Math.min(nz - 1, Math.floor((mxz - z0) / C));
      for (let j = j0; j <= j1; j++) { const pz = z0 + j * C; for (let i = i0; i <= i1; i++) { const px = x0 + i * C, l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d, l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue; const y = l1 * pos[a + 1] + l2 * pos[b + 1] + l3 * pos[c + 1], k = j * nx + i; if (y > H[k]) { H[k] = y; this.mark(i, j); } } }
    }
  }
  // points (vertices of a body): each lands in its cell; then `grow` fills the cells between them
  splat(pos) { const C = this.C, x0 = this.x0, z0 = this.z0, nx = this.nx, nz = this.nz, H = this.h; for (let q = 0; q < pos.length; q += 3) { const i = Math.round((pos[q] - x0) / C), j = Math.round((pos[q + 2] - z0) / C); if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const k = j * nx + i; if (pos[q + 1] > H[k]) { H[k] = pos[q + 1]; this.mark(i, j); } } }
  // the highest point within r cells, as a new map (for the blanket: it must clear the skin between its own vertices too)
  grow(r, out) {
    const nx = this.nx, nz = this.nz, H = this.h, n = H.length; out.C = this.C; out.x0 = this.x0; out.z0 = this.z0; out.nx = nx; out.nz = nz; if (out.h.length !== n) out.h = new Float32Array(n); if (!this.tmp || this.tmp.length !== n) this.tmp = new Float32Array(n); const A = this.tmp, B = out.h;
    // (outside the written cells and r around them everything stays 0)
    const bb = this.bb || [0, nx - 1, 0, nz - 1]; B.fill(0); if (bb[1] < bb[0]) { out.bb = [1e9, -1, 1e9, -1]; return out; }
    const i0 = Math.max(0, bb[0] - r), i1 = Math.min(nx - 1, bb[1] + r), j0 = Math.max(0, bb[2] - r), j1 = Math.min(nz - 1, bb[3] + r); out.bb = [i0, i1, j0, j1];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { let m = 0; for (let a = Math.max(0, i - r); a <= Math.min(nx - 1, i + r); a++) m = Math.max(m, H[j * nx + a]); A[j * nx + i] = m; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { let m = 0; for (let a = Math.max(j0, j - r); a <= Math.min(j1, j + r); a++) m = Math.max(m, A[a * nx + i]); B[j * nx + i] = m; }
    return out;
  }
  // the same with less care at steps: the nearest corner (for the animals: a paw on another one's edge must reach its skin)
  bil(x, z) { const C = this.C, fx = clamp((x - this.x0) / C, 0, this.nx - 1.001), fz = clamp((z - this.z0) / C, 0, this.nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, nx = this.nx, H = this.h, k = j * nx + i;
    const a = H[k], b = H[k + 1], c = H[k + nx], e = H[k + nx + 1], bil = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
    return Math.max(a, b, c, e) - Math.min(a, b, c, e) > 0.6 ? Math.max(bil, u < 0.5 ? (v < 0.5 ? a : c) : (v < 0.5 ? b : e)) : bil; }
  // height of what is under the point (x, z)
  at(x, z) {
    const C = this.C, fx = clamp((x - this.x0) / C, 0, this.nx - 1.001), fz = clamp((z - this.z0) / C, 0, this.nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, nx = this.nx, H = this.h, k = j * nx + i;
    // the highest of the four corners near a step (a hem, a body's edge), so nothing slips into the step between cells
    const a = H[k], b = H[k + 1], c = H[k + nx], e = H[k + nx + 1], m = Math.max(a, b, c, e), bil = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
    return m - Math.min(a, b, c, e) > 0.6 ? m : bil;
  }
}

// the same surfaces exactly: triangles kept per cell, the height found where the vertical line through (x, z) crosses them
// (a height map rounds up beside a steep fold of the blanket; a paw or a back resting there must find the cloth itself)
export class Surface {
  constructor() { this.C = 1; this.cells = []; this.tri = new Float32Array(0); this.nt = 0; }
  reset(W, L, n) { const C = this.C; this.x0 = -W / 2 - 2; this.z0 = -2; this.nx = Math.ceil((W + 4) / C); this.nz = Math.ceil((L + 4) / C); const k = this.nx * this.nz;
    // (only the cells written since the last reset are emptied)
    if (!this.mx || this.mx.length !== k) { for (let i = 0; i < k; i++) if (this.cells[i]) this.cells[i].length = 0; else this.cells[i] = []; this.mx = new Float32Array(k); this.used = []; }
    else { for (const c of this.used) { this.cells[c].length = 0; this.mx[c] = 0; } this.used.length = 0; }
    this.nt = 0; if (this.tri.length < n * 9) this.tri = new Float32Array(n * 9); }
  add(pos, idx) { const C = this.C, T9 = this.tri;
    for (let f = 0; f < idx.length; f += 3) { const o = this.nt; for (let c = 0; c < 3; c++) { const v = idx[f + c] * 3; T9[o + c * 3] = pos[v]; T9[o + c * 3 + 1] = pos[v + 1]; T9[o + c * 3 + 2] = pos[v + 2]; } this.nt += 9;
      const i0 = Math.max(0, Math.floor((Math.min(T9[o], T9[o + 3], T9[o + 6]) - this.x0) / C)), i1 = Math.min(this.nx - 1, Math.floor((Math.max(T9[o], T9[o + 3], T9[o + 6]) - this.x0) / C)), j0 = Math.max(0, Math.floor((Math.min(T9[o + 2], T9[o + 5], T9[o + 8]) - this.z0) / C)), j1 = Math.min(this.nz - 1, Math.floor((Math.max(T9[o + 2], T9[o + 5], T9[o + 8]) - this.z0) / C));
      const top = Math.max(T9[o + 1], T9[o + 4], T9[o + 7]); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i, cl = this.cells[k]; if (!cl.length) this.used.push(k); cl.push(o); if (top > this.mx[k]) this.mx[k] = top; } } }
  // the lowest and the highest crossing over (x, z) (into this.lo, this.hi; false where nothing crosses)
  span(x, z) { const i = Math.floor((x - this.x0) / this.C), k = Math.floor((z - this.z0) / this.C); if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) return false; const T9 = this.tri; let lo = 1e9, hi = -1e9;
    for (const o of this.cells[k * this.nx + i]) { const ax = T9[o], az = T9[o + 2], bx = T9[o + 3], bz = T9[o + 5], cx = T9[o + 6], cz = T9[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue; const h = l1 * T9[o + 1] + l2 * T9[o + 4] + l3 * T9[o + 7]; if (h < lo) lo = h; if (h > hi) hi = h; }
    this.lo = lo; this.hi = hi; return hi > -1e9; }
  // a rolled edge (a tube): what it puts under a point at height y: its top, unless the point is below the whole tube (it lies
  // on a sleeper and hangs over the animal there); a point with no height given: its top
  hem(x, z, y) { if (!this.span(x, z)) return 0; return y !== undefined && y < this.lo - 0.05 ? 0 : this.hi; }
  // no surface in the cell of (x, z) is higher than this
  top(x, z) { const i = Math.floor((x - this.x0) / this.C), k = Math.floor((z - this.z0) / this.C); return i < 0 || k < 0 || i >= this.nx || k >= this.nz ? 0 : this.mx[k * this.nx + i]; }
  at(x, z) { const i = Math.floor((x - this.x0) / this.C), k = Math.floor((z - this.z0) / this.C); if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) return 0; const T9 = this.tri; let y = 0;
    for (const o of this.cells[k * this.nx + i]) { const ax = T9[o], az = T9[o + 2], bx = T9[o + 3], bz = T9[o + 5], cx = T9[o + 6], cz = T9[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (d > -1e-9 && d < 1e-9) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue; const h = l1 * T9[o + 1] + l2 * T9[o + 4] + l3 * T9[o + 7]; if (h > y) y = h; }
    return y; }
}

/* ---------- a sample of each body's skin, and how to skin it ---------- */
const PJ = { sp0: [0, 1], sp1: [1, 2], sp2: [2, 3], sp3: [3, 4], sp4: [4, 5], neck: [5, 6], head: [7, 7], tl0: [20, 21], tl1: [21, 22], tl2: [22, 23], tl3: [23, 24], tl4: [24, 25] };
['fl', 'fr', 'hl', 'hr'].forEach((n, i) => { const r = 8 + i * 3; PJ[n + 0] = [r, r + 1]; PJ[n + 1] = [r + 1, r + 2]; PJ[n + 2] = [r + 2, r + 2]; });
// joints as one list: spine 0-5, neck 6, head 7, legs 8-19 (root, knee, paw per leg: fl fr hl hr), tail 20-25
const flat = j => [...j.spine, j.neck, j.head, ...j.legs.flat(), ...j.tail].map(p => [p[0], p[1], p[2]]);
const unflat = (P, j) => ({ ...j, spine: P.slice(0, 6), neck: P[6], head: P[7], legs: [0, 1, 2, 3].map(i => P.slice(8 + i * 3, 11 + i * 3)), tail: P.slice(20, 26) });
// leg roots and the tail's root belong to the spine (their votes go to the chest or the rump)
const ROOT = [-1, -1, -1, -1, -1, -1, -1, -1, 5, -1, -1, 5, -1, -1, 0, -1, -1, 0, -1, -1, 0, -1, -1, -1, -1, -1];
const PARENT = [-1, -1, -1, -1, -1, -1, 5, 6, 5, 8, 9, 5, 11, 12, 0, 14, 15, 0, 17, 18, 0, 20, 21, 22, 23, 24];

// knees and paws: they may still come down in the rounds that only lift (a lifted body must not carry its resting paws up)
const KP = Uint8Array.from({ length: 26 }, (_, k) => k >= 8 && k < 20 && (k - 8) % 3 > 0);
const LEGS = ['fl', 'fr', 'hl', 'hr'], desc = (q, k) => { for (let p = PARENT[q]; p >= 0; p = PARENT[p]) if (p === k) return true; return false; };
export function prepare(mesh) {
  if (mesh.userData.settle) return mesh.userData.settle;
  const g = mesh.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, rest = mesh.userData.rest, n = P.count, nb = rest.length;
  const dom = new Int16Array(n); for (let i = 0; i < n; i++) { let b = 0, w = -1; for (let c = 0; c < 4; c++) { const x = sw.getComponent(i, c); if (x > w) { w = x; b = si.getComponent(i, c); } } dom[i] = b; }
  // per bone: farthest-point sample of its vertices (small bones keep enough to find their lowest point)
  const pick = [];
  for (let b = 0; b < nb; b++) { const own = []; for (let i = 0; i < n; i++) if (dom[i] === b) own.push(i); if (!own.length) continue; const k = Math.min(own.length, Math.max(24, Math.round(own.length / 6))), dist = new Float32Array(own.length).fill(1e9);
    let cur = 0; for (let s = 0; s < k; s++) { const i = own[cur]; pick.push(i); const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let far = 0, fi = 0; for (let q = 0; q < own.length; q++) { const e = own[q], d = (P.getX(e) - x) ** 2 + (P.getY(e) - y) ** 2 + (P.getZ(e) - z) ** 2; if (d < dist[q]) dist[q] = d; if (dist[q] > far) { far = dist[q]; fi = q; } } cur = fi; } }
  const m = pick.length, pos = new Float32Array(m * 3), idx = new Uint8Array(m * 4), wt = new Float32Array(m * 4), bone = new Int16Array(m);
  const along = new Float32Array(m), leg = new Int8Array(m).fill(-1);
  pick.forEach((i, q) => { pos.set([P.getX(i), P.getY(i), P.getZ(i)], q * 3); for (let c = 0; c < 4; c++) { idx[q * 4 + c] = si.getComponent(i, c); wt[q * 4 + c] = sw.getComponent(i, c); } bone[q] = dom[i];
    const ln = /^([fh][lr])\d$/.exec(rest[dom[i]].name); if (ln) leg[q] = LEGS.indexOf(ln[1]);
    const r = rest[dom[i]]; along[q] = ((P.getX(i) - r.o[0]) * r.y[0] + (P.getY(i) - r.o[1]) * r.y[1] + (P.getZ(i) - r.o[2]) * r.y[2]) / (r.len || 1); });
  // each leg's own vertices and triangles (the last step lays legs on legs by their real skin)
  const vl = Int8Array.from(dom, b => { const ln = /^([fh][lr])\d$/.exec(rest[b].name); return ln ? LEGS.indexOf(ln[1]) : -1; }), I = g.index.array;
  const legV = [0, 1, 2, 3].map(li => { const o = []; for (let i = 0; i < n; i++) if (vl[i] === li) o.push(i); return Int32Array.from(o); });
  const bodyV = []; for (let i = 0; i < n; i++) if (vl[i] < 0) bodyV.push(i);
  const bodyT = []; for (let f = 0; f < I.length; f += 3) if (!(vl[I[f]] >= 0 && vl[I[f]] === vl[I[f + 1]] && vl[I[f]] === vl[I[f + 2]])) bodyT.push(I[f], I[f + 1], I[f + 2]);
  const legT = [0, 1, 2, 3].map(li => { const o = []; for (let f = 0; f < I.length; f += 3) if (vl[I[f]] === li && vl[I[f + 1]] === li && vl[I[f + 2]] === li) o.push(I[f], I[f + 1], I[f + 2]); return Uint32Array.from(o); });
  const inv = rest.map(r => frameMatrix(r, new T.Matrix4()).invert()), names = rest.map(r => r.name), paw = names.map(nm => /^[fh][lr][12]$/.test(nm)), foot = names.map(nm => /^[fh][lr]2$/.test(nm)), joints = names.map(nm => PJ[nm] || null);
  return (mesh.userData.settle = { F: { m: n, leg: vl, bone: dom, along: Float32Array.from(dom, (b, i) => { const r = rest[b]; return ((P.getX(i) - r.o[0]) * r.y[0] + (P.getY(i) - r.o[1]) * r.y[1] + (P.getZ(i) - r.o[2]) * r.y[2]) / (r.len || 1); }) }, all3: Int32Array.from({ length: n }, (_, i) => i), foot, bodyV: Int32Array.from(bodyV), bodyT: Uint32Array.from(bodyT), legV, legT, full: new Float32Array(n * 3), G: { P: P.array, si: si.array, sw: sw.array }, paw, leg, m, pos, idx, wt, bone, along, inv, names, joints, rest, byName: Object.fromEntries(names.map((x, i) => [x, i])), out: new Float32Array(m * 3), mats: rest.map(() => new T.Matrix4()), e: rest.map(() => new Float32Array(16)) });
}
// skin the sample with bone frames `fr` (thick: cross-section scale per bone name); only: just these points of it (the rest keep
// where they were last skinned)
function skinSample(S, fr, thick, only = null) {
  const by = new Map(fr.map(f => [f.name, f]));
  S.names.forEach((nm, i) => { const f = by.get(nm); if (!f) return; frameMatrix(f, S.mats[i], f.len / S.rest[i].len, thick(nm)).multiply(S.inv[i]); S.e[i].set(S.mats[i].elements); });
  const { m, pos, idx, wt, out, e } = S;
  for (let t = 0, nq = only ? only.length : m; t < nq; t++) { const q = only ? only[t] : t, x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2]; let ox = 0, oy = 0, oz = 0;
    for (let c = 0; c < 4; c++) { const w = wt[q * 4 + c]; if (!w) continue; const E = e[idx[q * 4 + c]]; ox += w * (E[0] * x + E[4] * y + E[8] * z + E[12]); oy += w * (E[1] * x + E[5] * y + E[9] * z + E[13]); oz += w * (E[2] * x + E[6] * y + E[10] * z + E[14]); }
    out[q * 3] = ox; out[q * 3 + 1] = oy; out[q * 3 + 2] = oz; }
  return out;
}

// the listed vertices of the whole skin, with the bone matrices of the last skinSample (into S.full)
function skinV(S, list) { const F = S.full, { P, si, sw } = S.G, e = S.e;
  for (const i of list) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let ox = 0, oy = 0, oz = 0; for (let c = 0; c < 4; c++) { const w = sw[i * 4 + c]; if (!w) continue; const E = e[si[i * 4 + c]]; ox += w * (E[0] * x + E[4] * y + E[8] * z + E[12]); oy += w * (E[1] * x + E[5] * y + E[9] * z + E[13]); oz += w * (E[2] * x + E[6] * y + E[10] * z + E[14]); } F[i * 3] = ox; F[i * 3 + 1] = oy; F[i * 3 + 2] = oz; } }

/* ---------- one animal onto the ground ---------- */
// p: its pose (rig.js pet keys), j: its joints from rig.js pet(), ground: a Ground. Returns the joints to draw.
// Which parts rest on what is under them depends on the pose: lying on the side, everything; belly up, the back, head and tail;
// standing or walking, the paws. Everything is lifted out of whatever it would sink into.
export function settle(mesh, d, p, j, ground, thick = () => 1, base = 0, keep = true) {
  const S = prepare(mesh); if (!S.hot) S.hot = []; const J = flat(j), D = Math.PI / 180, up = Math.cos((p.ro || 0) * D), side = Math.abs(Math.sin((p.ro || 0) * D));
  const stand = smooth((1 - (p.lg || 0)) * 1.6 - 0.3) * smooth(up * 2 - 0.6), bellyUp = smooth(-up * 2 - 0.4), loaf = smooth(((p.lg || 0) - 0.7) * 4) * smooth(up * 2 - 0.6);
  const cTorso = 1 - stand, cLeg = Math.max(1 - bellyUp, stand), cHead = (1 - stand) * (1 - smooth((p.nk || 0) * 2.2 - 0.2)), cTail = 1 - stand;
  const contact = nm => /^sp/.test(nm) ? cTorso : nm === 'neck' ? cHead * 0.6 : nm === 'head' ? cHead : /^tl/.test(nm) ? cTail : /2$/.test(nm) ? cLeg : /1$/.test(nm) ? cLeg * Math.max(side, loaf, 1 - stand) : cLeg * side * 0.6;
  const pawAt = ground.paw ? (side > 0.5 && ground.lying ? ground.lying : ground.paw) : null;
  for (const q of J) q[1] += base;
  const segL = [0, 1, 2, 3, 4].map(i => Math.hypot(J[i + 1][0] - J[i][0], J[i + 1][1] - J[i][1], J[i + 1][2] - J[i][2])), cMax = segL.reduce((x, y) => x + y, 0) * 0.1 / 6.25;   // (sag of c i² over the five segments: 6.25 c)
  const dy0 = J.map((q, k) => PARENT[k] >= 0 ? q[1] - J[PARENT[k]][1] : 0), len0 = J.map((q, k) => PARENT[k] >= 0 ? Math.hypot(q[0] - J[PARENT[k]][0], q[1] - J[PARENT[k]][1], q[2] - J[PARENT[k]][2]) : 0);
  const SM = S.sm || (S.sm = {}), rk = new Int8Array(4), shin = S.shin || (S.shin = S.names.map(nm => /^[fh][lr]1$/.test(nm))), selfAt = (r, x, z) => { const i = Math.round((x - SM.x0) / 0.25), k = Math.round((z - SM.z0) / 0.25); return i < 0 || k < 0 || i >= SM.nx || k >= SM.nz ? -1e9 : SM.m[r][k * SM.nx + i]; };
  const arg = new Int32Array(26), need = new Uint8Array(26), sx = ground.sx, sh = ground.sh, pawR = ground.paw ? (side > 0.5 && ground.lying ? ground.rLying : ground.rPaw) : null, damp = new Float32Array(26).fill(1), went = new Int8Array(26), nb = S.names.length, low = new Float32Array(26), cj = new Float32Array(26), cw = S.names.map(contact), self = [];
  // the body's own lower legs carry the upper ones when it lies on its side: their skin is part of what is under
  // five rounds down and up, then rounds that only lift (the last word is always: nothing sinks in)
  // (and last rounds that only lift, by every vertex of the skin: on a steep side the sample can miss a point between two;
  // a second one when the first still moved something)
  for (let it = 0, onlyUp = false, full = false; it < 14; it++) {
    const fr = petBones(unflat(J, j), d); let V = skinSample(S, fr, thick); const VS = V, Q = full ? S.F : S; if (full) { skinV(S, S.all3); V = S.full; }
    self.length = 0; if (side > 0.5) for (let i = 0; i < 4; i++) { const r = J[8 + i * 3], k = J[9 + i * 3], w = J[10 + i * 3]; self.push([i, r, k, w, (r[1] + w[1]) / 2]); }
    self.sort((a, b) => a[4] - b[4]); rk.fill(9); self.forEach((e, r) => { rk[e[0]] = r; });
    if (self.length) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < S.m; q++) if (S.leg[q] >= 0) { x0 = Math.min(x0, VS[q * 3]); x1 = Math.max(x1, VS[q * 3]); z0 = Math.min(z0, VS[q * 3 + 2]); z1 = Math.max(z1, VS[q * 3 + 2]); }
      const C = 0.25, R = 0.55, nx = Math.ceil((x1 - x0 + 2 * R) / C) + 1, nz = Math.ceil((z1 - z0 + 2 * R) / C) + 1; SM.x0 = x0 - R; SM.z0 = z0 - R; SM.nx = nx; SM.nz = nz; const nn = nx * nz; if (!SM.m || SM.m[0].length < nn) SM.m = [0, 1, 2].map(() => new Float32Array(Math.ceil(nn * 1.5))); for (const a of SM.m) a.fill(-1e9, 0, nn);
      for (let q = 0; q < S.m; q++) { const li = S.leg[q]; if (li < 0) continue; const rank = rk[li]; if (rank > 2) continue; const Mr = SM.m[rank]; const x = VS[q * 3], y = VS[q * 3 + 1], z = VS[q * 3 + 2], i0 = Math.ceil((x - R - SM.x0) / C), i1 = Math.floor((x + R - SM.x0) / C), j0 = Math.ceil((z - R - SM.z0) / C), j1 = Math.floor((z + R - SM.z0) / C);
        for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) { const dx = SM.x0 + ii * C - x, dz = SM.z0 + jj * C - z, e = R * R - dx * dx - dz * dz; if (e < 0) continue; const v = y - R + Math.sqrt(e), k = jj * nx + ii; if (v > Mr[k]) Mr[k] = v; } }
      // (map r: the legs ranked 0..r; each leg went into its own rank's map, the higher maps take the lower ones in)
      for (let k = 0; k < nn; k++) { if (SM.m[0][k] > SM.m[1][k]) SM.m[1][k] = SM.m[0][k]; if (SM.m[1][k] > SM.m[2][k]) SM.m[2][k] = SM.m[1][k]; } }
    // each sampled point votes for the nearer end of its bone: how far it is above (or below) what is under it
    low.fill(1e9); cj.fill(0); arg.fill(-1);
    // (in a round of the sample, also the points of the whole skin that were lowest in the rounds by every vertex: the sample
    // and the whole skin then agree, and the last rounds have little left to lift)
    const hot = !full && S.hot.length ? S.hot : null; if (hot) skinV(S, hot);
    const kq = S.kq && S.kq.length >= Q.m ? S.kq : (S.kq = new Int8Array(Q.m)), kh = new Int8Array(hot ? hot.length : 0);
    // (first which joint each point votes for and how much it touches; a joint that does not come down only needs to know
    // whether anything of it sinks in, and a point clearly above everything under it cannot change its vote: its exact
    // height under it is not looked up)
    const kOf = (Qq, q) => { const b = Qq.bone[q], jj = S.joints[b]; if (!jj) return -1;
      // (a shin votes for its knee only: the paw goes down by its own skin, so it reaches what is under it)
      let k = Qq.along[q] < 0.5 || shin[b] ? jj[0] : jj[1];
      // the roots of the legs and of the tail move with the spine: they only lift it
      let c = cw[b]; if (k === 20) k = 21; else if (ROOT[k] >= 0) { k = ROOT[k]; c = 0; }   // the tail bends; it never lifts the body
      if (k === 21) c = 0;   // and it leaves the rump as it grows: its root is never pulled down, only lifted
      if (c > cj[k]) cj[k] = c; return k; };
    for (let q = 0; q < Q.m; q++) kq[q] = kOf(Q, q); if (hot) for (let t = 0; t < hot.length; t++) kh[t] = kOf(S.F, hot[t]);
    for (let k = 0; k < 26; k++) need[k] = cj[k] > 0.05 && (!onlyUp || KP[k] && it < 8) ? 1 : 0;
    const look = (Qq, VV, q, k) => { const x = VV[q * 3], y = VV[q * 3 + 1], z = VV[q * 3 + 2], b = Qq.bone[q], pw = S.paw[b] && ground.paw;
      // a leg higher than another rests on it (on its sampled skin: each sample point the top of a small round bump)
      let v = -1e9; if (self.length && S.paw[b]) { const mine = rk[Qq.leg[q]]; if (mine > 0 && mine < 9) { v = selfAt(mine - 1, x, z); if (!(v < y + 1.5)) v = -1e9; } }
      let g; if (sx) { const r = pw ? pawR(x, z) : ground.rAt(x, z), lim = need[k] ? low[k] : Math.min(low[k], 0); if (y - Math.max(r, sx.top(x, z), sh ? sh.top(x, z) : 0, v) >= lim) return; g = Math.max(r, sx.at(x, z), sh ? sh.hem(x, z, y) : 0); }
      else g = pw ? pawAt(x, z, y) : ground.at(x, z, y);
      if (v > g) g = v; const h = y - g; if (h < low[k]) { low[k] = h; arg[k] = q; } };
    for (let q = 0; q < Q.m; q++) if (kq[q] >= 0) look(Q, V, q, kq[q]); if (hot) for (let t = 0; t < hot.length; t++) if (kh[t] >= 0) look(S.F, S.full, hot[t], kh[t]);
    if (full) for (let k = 0; k < 26; k++) { const q = arg[k]; if (q < 0 || S.hot.includes(q)) continue; S.hot.push(q); if (S.hot.length > 96) S.hot.shift(); }
    const own = new Float32Array(26), has = new Uint8Array(26), lift = new Uint8Array(26);
    // (a joint that came down too far and had to be lifted comes down by half as much the next time: a paw tilts as it is lowered,
    // and its toes go down further than the joint)
    for (let k = 0; k < 26; k++) { if (low[k] > 1e8) continue; if (low[k] < 0) { own[k] = -low[k] + 0.02; lift[k] = has[k] = 1; if (went[k] < 0) damp[k] *= 0.5; went[k] = 1; } else if (cj[k] > 0.05 && (!onlyUp || KP[k] && it < 8)) { own[k] = -low[k] * cj[k] * 0.9 * damp[k]; has[k] = 1; went[k] = -1; } }
    // a paw that must come up takes its knee with it (lifting the paw alone tilts the toes down into what is under them)
    for (let i = 0; i < 4; i++) { const pj = 10 + i * 3, kj = 9 + i * 3; if (lift[pj] && (!has[kj] || own[kj] < own[pj])) { own[kj] = own[pj]; has[kj] = lift[kj] = 1; } }
    // the spine moves as one smooth piece: it tilts and bends a little (a curve through what each joint wants, its sag at most a
    // tenth of its length), shaped first and then raised so that no joint that must come out stays in (a spine lifted joint by
    // joint would fold the skin)
    { const T6 = own.slice(0, 6), wt = Float32Array.from({ length: 6 }, (_, i) => has[i] ? 1 : 0), n = wt.reduce((a, b) => a + b, 0);
      if (n) { let fit = T6.slice();
        const solve = T => { let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0; for (let i = 0; i < 6; i++) { const w = wt[i]; if (!w) continue; s0 += w; s1 += w * i; s2 += w * i * i; s3 += w * i ** 3; s4 += w * i ** 4; t0 += w * T[i]; t1 += w * i * T[i]; t2 += w * i * i * T[i]; }
          // a line through (i, T - c i²)
          const line = c => { const u0 = t0 - c * s2, u1 = t1 - c * s3, dd = s0 * s2 - s1 * s1, b = n > 1 && dd > 1e-9 ? (s0 * u1 - s1 * u0) / dd : 0; return [(u0 - b * s1) / s0, b]; };
          let c = 0; if (n > 2) { const A = [[s0, s1, s2], [s1, s2, s3], [s2, s3, s4]], B = [t0, t1, t2], det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(A);
            if (Math.abs(D) > 1e-9) c = det([[A[0][0], A[0][1], B[0]], [A[1][0], A[1][1], B[1]], [A[2][0], A[2][1], B[2]]]) / D; }
          c = clamp(c, -cMax, cMax); const [a, b] = line(c); return T.map((_, i) => a + b * i + c * i * i); };
        // (the joints that must come out pull the curve up where they are, a few times, before the whole of it is raised)
        const Tg = T6.slice(); for (let r = 0; r < 8; r++) { fit = solve(Tg); let worst = 0; for (let i = 0; i < 6; i++) if (lift[i]) { const v = own[i] - fit[i]; if (v > 0.001) { Tg[i] += v; worst = Math.max(worst, v); } } if (!worst) break; }
        let up = 0; for (let i = 0; i < 6; i++) if (lift[i]) up = Math.max(up, own[i] - fit[i]); for (let i = 0; i < 6; i++) own[i] = onlyUp ? Math.max(0, fit[i] + up) : fit[i] + up; } }   // (in the rounds that only lift, the curve never lowers a joint)
    // a joint with a wish of its own moves by it; one without follows the joint it hangs from
    const done = new Float32Array(26); let most = 0;
    for (let k = 0; k < 26; k++) { const par = PARENT[k], v = (has[k] && ROOT[k] < 0) || k < 6 ? own[k] : par >= 0 ? done[par] : 0; done[k] = v; J[k][1] += v; }
    // the neck and head bend down from the shoulders by at most half their length (further, the skin of the neck folds):
    // a head over a drop stays up
    for (const k of [6, 7]) { const lo = J[PARENT[k]][1] + dy0[k] - len0[k] * 0.5; if (J[k][1] < lo) { const dd = lo - J[k][1]; for (let q = k; q <= 7; q++) { J[q][1] += dd; done[q] += dd; } } }
    for (let k = 0; k < 26; k++) most = Math.max(most, Math.abs(done[k]));
    // nor does the spine: a segment that grew when one end rose more than the other comes nearer across, both halves of the
    // body toward its middle (each with the legs, neck and tail it carries)
    for (const [i, hi] of [[2, 0], [3, 1], [4, 1], [1, -1], [0, -1]]) { const a = J[i], c = J[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], h = Math.hypot(dx, dz), L0 = segL[i]; if (h < 1e-6 || Math.hypot(h, dy) <= L0 * 1.01) continue;
      const h2 = Math.sqrt(Math.max(0, L0 * L0 - Math.min(dy * dy, L0 * L0 * 0.94))), f = (h - h2) / h, mx = dx * f, mz = dz * f;
      // (the middle segment: each side half the way; outer ones: the outer side all of it)
      const mv = (from, to, k) => { for (let q = 0; q < 26; q++) { const sp = q < 6 ? q >= from && q <= to : desc(q, to === 5 ? 5 : 0) && (to === 5 || from === 0); if (sp) { J[q][0] += mx * k; J[q][2] += mz * k; } } };
      if (hi === 0) { mv(3, 5, -0.5); mv(0, 2, 0.5); } else if (hi > 0) mv(i + 1, 5, -1); else mv(0, i, 1); most = Math.max(most, Math.abs(mx), Math.abs(mz)); }
    // a bone does not stretch: where its end rose or fell more than it can, the end comes nearer across instead (with what hangs from it)
    for (let k = 6; k < 26; k++) { const par = PARENT[k]; if (par < 0 || ROOT[k] >= 0 && k !== 20) continue; const L0 = len0[k]; if (!(L0 > 0.3)) continue; const a = J[par], c = J[k], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], h = Math.hypot(dx, dz), L = Math.hypot(h, dy);
      // the tail leaves the rump the way it grows (it bends further along, not at the root)
      if (k === 21) { const lo = dy0[21] - L0 * 0.45, hi = dy0[21] + L0 * 0.45; if (dy < lo) { const dd = lo - dy; for (let q = 21; q < 26; q++) J[q][1] += dd; continue; } }
      if (L <= L0 * 1.04 || h < 1e-6) continue; const dyc = clamp(dy, -L0 * 0.97, L0 * 0.97), h2 = Math.sqrt(Math.max(0, L0 * L0 - dyc * dyc)), f = h2 / h, mx = dx * f - dx, mz = dz * f - dz;
      for (let q = k; q < 26; q++) if (q === k || desc(q, k)) { J[q][0] += mx; J[q][2] += mz; } most = Math.max(most, Math.abs(mx), Math.abs(mz)); }
    if (full && (most < 0.03 || it >= 13)) break; if (onlyUp && most < 0.01 || it === 9) full = onlyUp = true; if (it >= 4 || most < 0.01) onlyUp = true;
  }
  // last, lying on the side: each leg from the lowest up is let down onto what is under it now (the ground, its own body, and
  // the legs already laid down, by their skinned triangles), by as much as its shin and paw float, halved until no point of the
  // leg would go into anything
  if (side > 0.5 && cLeg > 0.5) {
    const C = 0.5, M = S.drop || (S.drop = { cells: [], tri: new Float32Array(0) }), F = S.full, { P, si, sw } = S.G;
    const skinV1 = list => skinV(S, list);
    if (!S.legQ) S.legQ = [0, 1, 2, 3].map(li => { const o = []; for (let q = 0; q < S.m; q++) if (S.leg[q] === li) o.push(q); return Int32Array.from(o); });
    let V = skinSample(S, petBones(unflat(J, j), d), thick).slice(); skinV1(S.bodyV); for (const li of [0, 1, 2, 3]) skinV1(S.legV[li]);
    { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < F.length; i += 3) { x0 = Math.min(x0, F[i]); x1 = Math.max(x1, F[i]); z0 = Math.min(z0, F[i + 2]); z1 = Math.max(z1, F[i + 2]); }
      M.x0 = x0 - 1; M.z0 = z0 - 1; M.nx = Math.ceil((x1 - x0 + 2) / C) + 1; M.nz = Math.ceil((z1 - z0 + 2) / C) + 1; const n = M.nx * M.nz; for (let k = 0; k < n; k++) if (M.cells[k]) M.cells[k].length = 0; else M.cells[k] = []; M.nt = 0;
      const need = (S.bodyT.length + S.legT.reduce((a, t) => a + t.length, 0)) * 3; if (M.tri.length < need) M.tri = new Float32Array(need); }
    // add triangles (vertex indices) at their skinned places
    const addT = Tl => { for (let f = 0; f < Tl.length; f += 3) { const o = M.nt; for (let c = 0; c < 3; c++) { const v = Tl[f + c] * 3; M.tri[o + c * 3] = F[v]; M.tri[o + c * 3 + 1] = F[v + 1]; M.tri[o + c * 3 + 2] = F[v + 2]; } M.nt += 9; const T9 = M.tri;
      const i0 = Math.max(0, Math.floor((Math.min(T9[o], T9[o + 3], T9[o + 6]) - M.x0) / C)), i1 = Math.min(M.nx - 1, Math.floor((Math.max(T9[o], T9[o + 3], T9[o + 6]) - M.x0) / C)), j0 = Math.max(0, Math.floor((Math.min(T9[o + 2], T9[o + 5], T9[o + 8]) - M.z0) / C)), j1 = Math.min(M.nz - 1, Math.floor((Math.max(T9[o + 2], T9[o + 5], T9[o + 8]) - M.z0) / C));
      for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) M.cells[jj * M.nx + ii].push(o); } };
    // the surfaces in the column through (x, z): fn(height)
    const column = (x, z, fn) => { const i = Math.floor((x - M.x0) / C), k = Math.floor((z - M.z0) / C); if (i < 0 || k < 0 || i >= M.nx || k >= M.nz) return; const T9 = M.tri;
      for (const o of M.cells[k * M.nx + i]) { const ax = T9[o], az = T9[o + 2], bx = T9[o + 3], bz = T9[o + 5], cx = T9[o + 6], cz = T9[o + 8], dd = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (dd > -1e-9 && dd < 1e-9) continue;
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / dd, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / dd, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue; fn(l1 * T9[o + 1] + l2 * T9[o + 4] + l3 * T9[o + 7]); } };
    const under = (q, x, z, y) => S.paw[S.bone[q]] && ground.paw ? pawAt(x, z, y) : ground.at(x, z, y);
    // how far the shin and paw float: above the highest of the ground and the surfaces under each point
    const gap = (V, li, foot) => { let g = 1e9; for (let q = 0; q < S.m; q++) { if (S.leg[q] !== li || !S.paw[S.bone[q]] || foot && !S.foot[S.bone[q]]) continue; const x = V[q * 3], y = V[q * 3 + 1], z = V[q * 3 + 2]; let b = under(q, x, z, y); column(x, z, h => { if (h <= y + 0.02 && h > b) b = h; }); if (y - b < g) g = y - b; } return g; };
    // a move down is kept when no point of the leg went more than 0.3 inch through a surface, or into the ground
    // (every vertex of the leg, not the sample: S.e holds the bones of the last skinSample)
    const legPos = li => { const L = S.legV[li], o = new Float32Array(L.length * 3); skinV1(L); for (let t = 0; t < L.length; t++) { const i = L[t] * 3; o[t * 3] = F[i]; o[t * 3 + 1] = F[i + 1]; o[t * 3 + 2] = F[i + 2]; } return o; };
    const fine = (P0, P1, li) => { const L = S.legV[li], gr = (t, x, z, y) => S.paw[S.F.bone[L[t / 3]]] && ground.paw ? pawAt(x, z, y) : ground.at(x, z, y);
      for (let t = 0; t < P1.length; t += 3) { const x = P1[t], y = P1[t + 1], z = P1[t + 2], y0 = P0[t + 1], g = gr(t, x, z, y);
        // (a point that slid sideways counts too: it may not end deeper in the ground than it was)
        if (y < g - 0.05 && y - g < y0 - gr(t, P0[t], P0[t + 2], y0) - 0.01) return false; if (y >= y0) continue;
        // (nor through the rolled edge: a point that was on or in it may not come down below its top)
        if (sh && sh.span(x, z) && y0 >= sh.lo - 0.05 && y < sh.hi - 0.05) return false; let hit = false; column(x, z, h => { if (h > y + 0.3 && h < y0 - 0.02) hit = true; }); if (hit) return false; } return true; };
    addT(S.bodyT);
    const legs = [0, 1, 2, 3].sort((a, b) => J[8 + a * 3][1] + J[10 + a * 3][1] - J[8 + b * 3][1] - J[10 + b * 3][1]);
    for (const li of legs) {
      const kn = 9 + li * 3, pw = 10 + li * 3, LQ = S.legQ[li]; skinSample(S, petBones(unflat(J, j), d), thick, LQ); let P0 = legPos(li);
      // the shin and paw together (the knee comes down), then the paw alone (it turns at the knee)
      for (let pass = 0; pass < 3; pass++) { const foot = pass === 2, g0 = gap(V, li, foot); if (g0 < 0.1) { if (pass < 2) pass = 1; continue; } let dy = g0, ok = false;
        for (let tr = 0; tr < 5 && !ok; tr++, dy *= 0.5) { const keep = [J[kn].slice(), J[pw].slice()]; if (!foot) J[kn][1] -= dy; J[pw][1] -= dy;
          for (const k of [kn, pw]) { const a = J[PARENT[k]], c = J[k], L0 = len0[k], dx = c[0] - a[0], ddy = c[1] - a[1], dz = c[2] - a[2], h = Math.hypot(dx, dz); if (!(L0 > 0.3) || h < 1e-6 || Math.hypot(h, ddy) <= L0 * 1.04) continue; const dyc = clamp(ddy, -L0 * 0.97, L0 * 0.97), f = Math.sqrt(Math.max(0, L0 * L0 - dyc * dyc)) / h, mx = dx * f - dx, mz = dz * f - dz; for (const q of k === kn ? [kn, pw] : [pw]) { J[q][0] += mx; J[q][2] += mz; } }
          const V2 = skinSample(S, petBones(unflat(J, j), d), thick, LQ).slice(), P1 = legPos(li), good = fine(P0, P1, li); if (good) { ok = true; V = V2; P0 = P1; } else { J[kn] = keep[0]; J[pw] = keep[1]; } }
        if (!ok && pass < 2) pass = 1; }
      // this leg, as it now lies, carries the ones above it
      skinSample(S, petBones(unflat(J, j), d), thick, NONE); skinV1(S.legV[li]); addT(S.legT[li]); }
  }
  // what was under each sampled point at the end: the next frame may keep this result while that stays the same (same())
  // (only when it may be kept: an animal that moved since the last frame will likely move again)
  S.lastG = null; if (keep) { const V = skinSample(S, petBones(unflat(J, j), d), thick), n = S.m; if (!S.keepG || S.keepG.length !== n) { S.keepG = new Float32Array(n); S.lastX = new Float32Array(n * 2); } S.lastG = S.keepG;
    for (let q = 0; q < n; q++) { const x = V[q * 3], z = V[q * 3 + 2]; S.lastX[q * 2] = x; S.lastX[q * 2 + 1] = z; S.lastG[q] = S.paw[S.bone[q]] && pawAt ? pawAt(x, z) : ground.at(x, z); } S.lastLying = side > 0.5; }
  return unflat(J, j);
}

// true when nothing under the animal's sampled skin moved more than tol since its last settle() (with the same ground maps)
export function same(mesh, ground, tol = 0.04) {
  const S = mesh.userData.settle; if (!S || !S.lastG) return false; const pawAt = ground.paw ? (S.lastLying && ground.lying ? ground.lying : ground.paw) : null;
  for (let q = 0; q < S.m; q++) { const x = S.lastX[q * 2], z = S.lastX[q * 2 + 1], g = S.paw[S.bone[q]] && pawAt ? pawAt(x, z) : ground.at(x, z); if (Math.abs(g - S.lastG[q]) > tol) return false; }
  return true;
}

// where an animal would have to climb a wall (a sleeper's side under the blanket, another animal's flank: their capsules
// overlap a little in the count), it is drawn moved sideways away from it instead, at most `max` inches: returns [dx, dz].
// `under`: the same map without the animals; pets = false: walls of animals do not count (a walking one steps over them).
export function apart(mesh, d, j, ground, under, thick = () => 1, max = 4, pets = true) {
  const S = prepare(mesh), J = flat(j), V = skinSample(S, petBones(unflat(J, j), d), thick), sp = [J[0], J[3], J[5]];
  // (every point of the sample but the tail's: the deepest one matters)
  const pts = S.apt || (S.apt = (() => { const step = 1, o = []; for (let q = 0; q < S.m; q += step) if (!/^tl/.test(S.names[S.bone[q]])) o.push(q); return Int32Array.from(o); })()), n = pts.length || 1;
  // how much the skin would have to climb (squared: one high step counts more than many small ones), moved by (ox, oz) and
  // lying on the lowest of what is under its spine there;
  // a little for the distance too, so it moves only when that helps (and a place already worse than the best is left at that)
  // (and the deepest point on its own: a few points deep in a sleeper's side are what shows, however few they are)
  const cost = (ox, oz, worse = Infinity) => { const rest = Math.min(...sp.map(q => ground.at(q[0] + ox, q[2] + oz))), dist = 0.02 * Math.hypot(ox, oz), stop = worse - dist; let c = 0, top = 0;
    for (let t = 0; t < pts.length; t++) { const q = pts[t], x = V[q * 3] + ox, z = V[q * 3 + 2] + oz, g = ground.at(x, z), e = g - rest - V[q * 3 + 1] - 1; if (e <= 0 || (!pets && g - under.at(x, z) > 0.8)) continue; c += e * e; if (e > top) top = e; if (c / n + 0.03 * top * top >= stop) return Infinity; }
    return c / n + 0.03 * top * top + dist; };
  let best = [0, 0], bc = cost(0, 0); if (bc < 0.01) return [0, 0, bc];
  for (const [st, R, c0] of [[1.5, max, [0, 0]], [0.5, 1, null]]) { const [cx, cz] = c0 || best; for (let a = -R; a <= R + 1e-9; a += st) for (let b = -R; b <= R + 1e-9; b += st) { const ox = cx + a, oz = cz + b; if (Math.hypot(ox, oz) > max + 1e-9) continue; const c = cost(ox, oz, bc - 1e-6); if (c < bc - 1e-6) { bc = c; best = [ox, oz]; } } }
  return [best[0], best[1], bc];
}

// the whole skin, for an animal another one may lie on (only when they are close)
export function skinAll(mesh, fr, thick = () => 1) {
  const S = prepare(mesh), g = mesh.geometry, P = g.attributes.position.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, n = g.attributes.position.count;
  const by = new Map(fr.map(f => [f.name, f])); S.names.forEach((nm, i) => { const f = by.get(nm); if (!f) return; frameMatrix(f, S.mats[i], f.len / S.rest[i].len, thick(nm)).multiply(S.inv[i]); S.e[i].set(S.mats[i].elements); });
  const out = S.all && S.all.length === n * 3 ? S.all : (S.all = new Float32Array(n * 3)), e = S.e;
  for (let q = 0; q < n; q++) { const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2]; let ox = 0, oy = 0, oz = 0;
    for (let c = 0; c < 4; c++) { const w = sw[q * 4 + c]; if (!w) continue; const E = e[si[q * 4 + c]]; ox += w * (E[0] * x + E[4] * y + E[8] * z + E[12]); oy += w * (E[1] * x + E[5] * y + E[9] * z + E[13]); oz += w * (E[2] * x + E[6] * y + E[10] * z + E[14]); }
    out[q * 3] = ox; out[q * 3 + 1] = oy; out[q * 3 + 2] = oz; }
  return { pos: out, idx: g.index.array };
}

// the skin as drawn this frame, from the bones' own matrices (any carved body: people too); dy: the figure group's height
export function skinNow(mesh, dy = 0) {
  const g = mesh.geometry, P = g.attributes.position.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, n = g.attributes.position.count, sk = mesh.skeleton;
  const ud = mesh.userData, M = ud.now || (ud.now = sk.bones.map(() => new T.Matrix4())); sk.bones.forEach((b, i) => M[i].multiplyMatrices(b.matrix, sk.boneInverses[i]));
  const out = ud.nowPos && ud.nowPos.length === n * 3 ? ud.nowPos : (ud.nowPos = new Float32Array(n * 3)), e = M.map(m => m.elements);
  for (let q = 0; q < n; q++) { const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2]; let ox = 0, oy = 0, oz = 0;
    for (let c = 0; c < 4; c++) { const w = sw[q * 4 + c]; if (!w) continue; const E = e[si[q * 4 + c]]; ox += w * (E[0] * x + E[4] * y + E[8] * z + E[12]); oy += w * (E[1] * x + E[5] * y + E[9] * z + E[13]); oz += w * (E[2] * x + E[6] * y + E[10] * z + E[14]); }
    out[q * 3] = ox; out[q * 3 + 1] = oy + dy; out[q * 3 + 2] = oz; }
  return { pos: out, idx: g.index.array };
}
