// The people, children, cats and dogs as drawn. Every figure follows the joints of rig.js (the same joints the count uses);
// this file only gives them a shape and a coat. Heads, hands and paws are carved from small distance functions once; bodies, limbs
// and tails are soft tubes rebuilt every frame along the joints.
import * as T from './vendor/three.module.min.js?v=fcefc3c3';
import { person, pet } from './rig.js?v=fcefc3c3';
import { S, wrap, furry, furMaterial, skinMat, clothMat, print, Q, clamp, mix, sstep, weave } from './look.js?v=fcefc3c3';

const V = a => new T.Vector3(a[0], a[1], a[2]), lerp = mix;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const basis = (o, up, fwd) => { const y = V(up).normalize(), z = V(fwd); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new T.Vector3().crossVectors(y, z); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
const mesh = (g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };
export const ball = new T.SphereGeometry(1, 24, 16);

/* ---------- a soft tube along a few points ---------- */
// uv: around and along, in inches (cloth prints and fur keep their size); fur tubes also carry coat and comb, see look.js
export class Tube {
  constructor(m, rings = 11, sides = 10, fur = null) {
    this.n = rings; this.s = sides; this.R = rings + 6; this.fur = fur; const nv = this.R * sides, idx = []; this.pos = new Float32Array(nv * 3); this.uv = new Float32Array(nv * 2);
    for (let i = 0; i < this.R - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
    const g = this.g = new T.BufferGeometry(); g.userData.own = true; g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(this.uv, 2)); g.setIndex(idx);
    if (fur) { for (const [k, n] of [['furp', 3], ['coat', 4], ['comb', 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(nv * n), n)); this.group = new T.Group(); this.mesh = furry(g, fur, this.group); }
    else { this.mesh = mesh(g, m); this.group = this.mesh; }
    this.mesh.frustumCulled = false; this.cs = []; for (let j = 0; j < sides; j++) this.cs.push([Math.cos(j / sides * 6.283185), Math.sin(j / sides * 6.283185)]);
  }
  // pts [[x,y,z]], rad [r], ref: a direction roughly across the tube; depth: thickness the other way (1 = round); o.coat(f, dir) -> [light, accent]; o.comb +1/-1 along the tube
  set(pts, rad, ref, depth = 1, o = {}) {
    const K = pts.length - 1, n = this.n, C = [], Rr = [], Dp = [], F = [];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1) * K, k = Math.min(K - 1, Math.floor(f)), t = f - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(K, k + 2)], q = [];
      for (let a = 0; a < 3; a++) q.push(0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t));
      C.push(q); const e = t * t * (3 - 2 * t); Rr.push(rad[k] + (rad[k + 1] - rad[k]) * e); Dp.push(Array.isArray(depth) ? depth[k] + (depth[k + 1] - depth[k]) * e : depth); F.push(f / K);
    }
    const s = this.s, P = this.pos, U = this.uv, fur = this.fur, A = fur && this.g.attributes, tan = i => nrm(sub(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)]));
    let r = ref, o3 = 0, o2 = 0, along = 0, prev = null; const ring = (c, t, ra, rb, f, rr) => {
      let d = dot(r, t), a = [r[0] - t[0] * d, r[1] - t[1] * d, r[2] - t[2] * d], l = Math.hypot(...a); if (l < 0.05) { a = Math.abs(t[1]) < 0.9 ? [t[2], 0, -t[0]] : [1, 0, 0]; l = Math.hypot(...a) || 1; }
      a = [a[0] / l, a[1] / l, a[2] / l]; r = a; const b = cross(t, a); if (prev) along += Math.hypot(c[0] - prev[0], c[1] - prev[1], c[2] - prev[2]); prev = c; const circ = 6.2832 * Math.max(0.3, rr);
      for (let j = 0; j < s; j++) { const x = this.cs[j][0] * ra, y = this.cs[j][1] * rb, v = o3 / 3; P[o3++] = c[0] + a[0] * x + b[0] * y; P[o3++] = c[1] + a[1] * x + b[1] * y; P[o3++] = c[2] + a[2] * x + b[2] * y; U[o2++] = j / s * circ; U[o2++] = along;
        if (fur) { const dir = [a[0] * this.cs[j][0] + b[0] * this.cs[j][1], a[1] * this.cs[j][0] + b[1] * this.cs[j][1], a[2] * this.cs[j][0] + b[2] * this.cs[j][1]], cw = o.coat ? o.coat(f, dir) : [0, 0];
          A.furp.array.set([j / s * circ, along, (o.seed || 0)], v * 3); A.coat.array.set([cw[0], cw[1], along + (o.off || 0), j / s * 6.2832], v * 4); const cb = o.comb || -1; A.comb.array.set([t[0] * cb, t[1] * cb, t[2] * cb], v * 3); } } };
    const t0 = tan(0), t1 = tan(n - 1);
    for (const [q, w] of [[1, 0.02], [0.82, 0.57], [0.42, 0.9]]) { const h = Rr[0] * Math.min(1, Dp[0]) * q; ring([C[0][0] - t0[0] * h, C[0][1] - t0[1] * h, C[0][2] - t0[2] * h], t0, Rr[0] * w, Rr[0] * w * Dp[0], 0, Rr[0]); }
    for (let i = 0; i < n; i++) ring(C[i], tan(i), Rr[i], Rr[i] * Dp[i], F[i], Rr[i]);
    for (const [q, w] of [[0.42, 0.9], [0.82, 0.57], [1, 0.02]]) { const h = Rr[n - 1] * Math.min(1, Dp[n - 1]) * q; ring([C[n - 1][0] + t1[0] * h, C[n - 1][1] + t1[1] * h, C[n - 1][2] + t1[2] * h], t1, Rr[n - 1] * w, Rr[n - 1] * w * Dp[n - 1], 1, Rr[n - 1]); }
    const g = this.g.attributes; g.position.needsUpdate = g.uv.needsUpdate = true; if (fur) A.furp.needsUpdate = A.coat.needsUpdate = A.comb.needsUpdate = true; this.g.computeVertexNormals();
  }
}

/* ---------- carved parts: fur attributes for a rigid part, from its own shape ---------- */
// coat(p) -> [light, accent, along]; hair grows away from `from` (a point, or {dir}: a direction) and lies flat on the surface
function furAttrs(g, scale, coat, from) {
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, fp = new Float32Array(n * 3), ct = new Float32Array(n * 4), cb = new Float32Array(n * 3);
  g.computeBoundingSphere(); const cen = g.boundingSphere.center.toArray(), o = from.dir ? add(cen, nrm(from.dir), -6) : from, ax = nrm(sub(cen, o)), e1 = nrm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = cross(ax, e1);
  for (let i = 0; i < n; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], q = [N.getX(i), N.getY(i), N.getZ(i)], c = coat(p, q), v = sub(p, o), along = dot(v, ax), pr = Math.hypot(dot(v, e1), dot(v, e2)), ang = Math.atan2(dot(v, e2), dot(v, e1));
    fp.set([ang * Math.max(pr, 0.35) * scale, (from.dir ? along : Math.hypot(...v)) * scale, 0], i * 3); ct.set([c[0], c[1], c[2] ?? p[0] * scale, ang], i * 4);
    let f = nrm(v), d = dot(f, q); f = nrm([f[0] - q[0] * d, f[1] - q[1] * d, f[2] - q[2] * d]); cb.set(f, i * 3); }
  g.setAttribute('furp', new T.BufferAttribute(fp, 3)); g.setAttribute('coat', new T.BufferAttribute(ct, 4)); g.setAttribute('comb', new T.BufferAttribute(cb, 3)); return g;
}
const cache = new Map(), once = (k, f) => cache.has(k) ? cache.get(k) : (cache.set(k, f()), cache.get(k));
// a point on the surface of sdf, reached from far in front (direction +z) at x, y
function onSurf(sdf, x, y, dir = [0, 0, 1], from = 2) { let a = 0, b = from; const at = t => [x + dir[0] * t, y + dir[1] * t, dir[2] * t]; if (sdf(at(0)) > 0) return at(0); for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (sdf(at(m)) < 0) a = m; else b = m; } return at(a); }
const line = (pts, r, m) => { const c = new T.CatmullRomCurve3(pts.map(V)); const g = new T.TubeGeometry(c, 12, r, 5, false); g.userData.own = true; return mesh(g, m, false); };

/* ---------- coats ---------- */
// c0 main, c1 light (belly, chest, muzzle), c2 marks (stripes, saddle, mask); len and den: fur length (in) and strands per inch
const BREED = {
  cat:  { c0: '#D08238', c1: '#F3E1C4', c2: '#97501F', len: 0.3, den: 7, stripe: 4.2, root: 0.9, streak: 0.4 },
  cat2: { c0: '#8E949B', c1: '#EEEDEA', c2: '#464B53', len: 0.3, den: 7, stripe: 4.2, root: 0.9, streak: 0.4 },
  s:    { c0: '#D2AB78', c1: '#F0E0C6', c2: '#3A302A', len: 0.05, den: 9, root: 0.9, streak: 0.18 },                 // French bulldog, fawn with a dark mask
  s2:   { c0: '#5A4A40', c1: '#E9E1D6', c2: '#2A2320', len: 0.05, den: 9, root: 0.9, streak: 0.18 },
  m:    { c0: '#BD7838', c1: '#F5F0E6', c2: '#2C2522', len: 0.12, den: 8, root: 0.9, streak: 0.25 },                // beagle: tan, white, black saddle
  m2:   { c0: '#B98B4E', c1: '#F5F0E6', c2: '#B98B4E', len: 0.12, den: 8, root: 0.9, streak: 0.25 },
  l:    { c0: '#C99A58', c1: '#E2C08C', c2: '#B5844A', len: 0.035, den: 8, root: 0.9, streak: 0.28 },               // yellow Labrador
  l2:   { c0: '#2E2826', c1: '#3E3532', c2: '#2E2826', len: 0.035, den: 8, root: 0.9, streak: 0.28 },
  xl:   { c0: '#C99A60', c1: '#D9B27C', c2: '#2E2724', len: 0.05, den: 9, root: 0.9, streak: 0.18 },                 // Great Dane, fawn with a black mask
  xl2:  { c0: '#4E5A66', c1: '#5E6B78', c2: '#3E4852', len: 0.05, den: 9, root: 0.9, streak: 0.18 },
};
const breedOf = w => w.kind === 'cat' ? (w.id === 'c1' ? 'cat2' : 'cat') : w.size + (w.id === 'd1' ? '2' : '');

/* ---------- heads of cats and dogs: unit = the head radius of rig.js; +z the face, +y the top of the head ---------- */
function petHeadSdf(k) {
  if (k === 'cat') return p => { let d = S.ell(p, [0, 0.08, -0.08], [0.98, 0.86, 0.92]); d = S.smin(d, S.ell(p, [0, -0.2, 0.35], [0.74, 0.55, 0.56]), 0.3);
    for (const s of [-1, 1]) d = S.smin(d, S.ell(p, [s * 0.17, -0.3, 0.78], [0.2, 0.17, 0.17]), 0.12); d = S.smin(d, S.ell(p, [0, -0.08, 0.84], [0.13, 0.12, 0.14]), 0.12); d = S.smin(d, S.ell(p, [0, -0.47, 0.66], [0.15, 0.1, 0.13]), 0.1); return d; };
  const D = { s: [0.16, 0.52, 0.5, 0.95], m: [0.68, 0.36, 0.33, 0.86], l: [0.85, 0.42, 0.38, 0.9], xl: [1.08, 0.42, 0.44, 0.84] }[k];   // muzzle: length, half width, half height; skull height
  return p => { const [ml, mw, mh, sk] = D; let d = S.ell(p, [0, 0.12, -0.1], [k === 's' ? 1.02 : 0.9, sk, 0.96]);
    d = S.smin(d, S.box(p, [0, -0.28, 0.5 + ml / 2], [mw, mh, ml / 2 + 0.12], Math.min(mw, mh) * 0.8), 0.3);
    d = S.smin(d, S.ell(p, [0, -0.5, 0.35 + ml * 0.45], [mw * 0.9, 0.22, ml * 0.5 + 0.14]), 0.18);                       // lower jaw
    if (k !== 's') for (const s of [-1, 1]) d = S.smin(d, S.ell(p, [s * mw * 0.7, -0.42, 0.55 + ml * 0.55], [0.16, 0.22, ml * 0.4 + 0.1]), 0.14);   // flews
    if (k === 's') { d = S.smin(d, S.ell(p, [0, -0.02, 0.62], [0.6, 0.16, 0.2]), 0.12); for (const s of [-1, 1]) d = S.smin(d, S.ell(p, [s * 0.36, -0.3, 0.62], [0.26, 0.26, 0.22]), 0.15); }
    d = S.smax(d, -S.ell(p, [0, 0.0, 0.56 + (k === 's' ? -0.08 : 0)], [0.5, 0.12, 0.16]), 0.12);                     // the stop between the eyes
    return d; };
}
function petHead(w, H) {
  const k = w.kind === 'cat' ? 'cat' : w.size, B = BREED[breedOf(w)], dh = w.d.head, cat = k === 'cat', sdf = petHeadSdf(k);
  const ml = { cat: 0.2, s: 0.16, m: 0.68, l: 0.85, xl: 1.08 }[k], nose = cat ? [0, -0.06, 0.97] : [0, -0.15, 0.62 + ml + 0.08];
  const geo = once('ph' + breedOf(w) + dh, () => furAttrs(wrap(sdf, { c: [0, 0, cat ? 0 : 0.25], R: 3.2, w: 64, h: 44 }), dh, (p, n) => {
    const muz = sstep(0.25, 0.6, p[2]) * sstep(0.05, -0.2, p[1]);
    if (cat) return [Math.max(sstep(-0.25, -0.6, p[1]), muz * 0.9), sstep(0.1, 0.45, p[1]) * sstep(0.75, 0.3, p[2]), p[0] * dh * 1.6];
    if (k === 'm') return [Math.max(muz, sstep(0.18, 0.05, Math.abs(p[0])) * sstep(0.2, 0.5, p[1]) * sstep(0.1, 0.5, p[2]) * 0.9, sstep(-0.35, -0.7, p[1])), 0];
    if (k === 's' || k === 'xl') return [sstep(-0.3, -0.7, p[1]) * 0.6, sstep(0.25, 0.65, p[2]) * (k === 's' ? 0.95 : 0.85)];
    return [sstep(-0.4, -0.75, p[1]) * 0.5, 0];
  }, nose));
  const hd = furry(geo, B, H); hd.geometry = geo;
  const ink = new T.MeshStandardMaterial({ color: '#1E1714', roughness: 0.35 }), nosem = new T.MeshPhysicalMaterial({ color: cat ? '#C9776A' : '#221B19', roughness: cat ? 0.5 : 0.32, clearcoat: cat ? 0 : 0.5 });
  // nose leather and the closed eyes
  const ns = mesh(ball, nosem); ns.position.set(...nose); ns.scale.set(cat ? 0.1 : 0.15 + ml * 0.04, cat ? 0.075 : 0.11, cat ? 0.06 : 0.1); H.add(ns);
  for (const s of [-1, 1]) {
    const ex = cat ? 0.36 : k === 's' ? 0.42 : 0.38, ey = cat ? 0.18 : 0.14, at = onSurf(sdf, s * ex, ey, [0, 0, 1], 3), hw = cat ? 0.13 : 0.1, p0 = add(at, [-s * hw, 0.015, -0.02]), p1 = add(at, [0, -0.025, 0.012]), p2 = add(at, [s * hw, 0.03, -0.04]);
    H.add(line([p0, p1, p2], cat ? 0.024 : 0.026, ink)); const lid = mesh(ball, new T.MeshStandardMaterial({ color: new T.Color(B.c0).multiplyScalar(0.55), roughness: 0.8 }), false); lid.position.set(...add(at, [0, 0.0, -0.035])); lid.scale.set(hw * 1.05, 0.06, 0.05); H.add(lid);
    if (!cat) { const nn = mesh(ball, nosem); nn.scale.set(0.035, 0.03, 0.02); nn.position.set(nose[0] + s * 0.07, nose[1] - 0.01, nose[2] + 0.08); H.add(nn); }
  }
  if (cat) {      // whiskers
    const wm = new T.MeshBasicMaterial({ color: '#F8F4EC', transparent: true, opacity: 0.85 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = [s * 0.2, -0.28 - i * 0.05, 0.86], b = [s * 0.75, -0.2 - i * 0.12, 0.9 + i * 0.03], c = [s * 1.2, -0.12 - i * 0.2, 0.8]; H.add(line([a, b, c], 0.008, wm)); }
  }
  // ears
  const earC = new T.Color(B.c0), inner = cat ? '#E2A79B' : null;
  for (const s of [-1, 1]) {
    let g, at, up, fwd, sc;
    if (cat) { g = once('earcat', () => furAttrs(wrap(p => S.smax(S.smax(S.ell(p, [0, 0.4, 0], [0.46, 0.68, 0.17]), -p[1] + 0.02, 0.05), Math.abs(p[0]) * 1.3 + p[1] * 0.78 - 0.62, 0.06), { c: [0, 0.35, 0], R: 1.4, w: 28, h: 20 }), dh, p => [p[2] > 0.04 ? 0.6 : 0, 0.3], { dir: [0, 1, 0] }));
      at = [s * 0.54, 0.6, -0.12]; up = [s * 0.42, 1, -0.1]; fwd = [s * 0.35, 0, 1]; sc = 1; }
    else if (k === 's') { g = once('ears', () => furAttrs(wrap(p => S.smax(S.ell(p, [0, 0.55, 0], [0.5, 0.75, 0.12]), -p[1] + 0.02, 0.05), { c: [0, 0.5, 0], R: 1.5, w: 28, h: 20 }), dh, p => [p[2] > 0.05 ? 0.5 : 0, 0], { dir: [0, 1, 0] }));
      at = [s * 0.5, 0.62, -0.18]; up = [s * 0.55, 1, -0.15]; fwd = [s * 0.4, 0, 1]; sc = 1; }
    else { const L = k === 'm' ? 1.25 : k === 'l' ? 0.85 : 0.62; g = once('earh' + k, () => furAttrs(wrap(p => S.ell(p, [0, -L * 0.48, 0], [k === 'm' ? 0.32 : 0.36, L * 0.55, 0.075]), { c: [0, -L * 0.45, 0], R: 2, w: 28, h: 20 }), dh, () => [0, 0], { dir: [0, -1, 0] }));
      at = [s * (k === 'xl' ? 0.62 : 0.78), k === 'm' ? 0.1 : 0.42, k === 'xl' ? 0.02 : -0.06]; up = [-s * (k === 'xl' ? 0.6 : 0.12), 1, k === 'xl' ? -0.6 : 0.15]; fwd = [s, 0, 0.25]; sc = 1; }
    const eg = new T.Group(); eg.position.set(...at); basis(eg, up, fwd); eg.scale.setScalar(sc); H.add(eg);
    const eb = { ...B, c0: '#' + earC.clone().multiplyScalar(k === 'm' || k === 'xl' ? 0.82 : 0.95).getHexString() }; if (k === 'xl' || k === 's') eb.c1 = eb.c0; if (k === 'xl') { eb.c0 = eb.c2; eb.c1 = eb.c2; }
    furry(g, eb, eg);
    if (inner) { const im = mesh(g, new T.MeshStandardMaterial({ color: inner, roughness: 0.8 }), false); im.scale.set(0.7, 0.75, 0.6); im.position.set(0, 0.04, 0.05); eg.add(im); }
  }
  return { sdf };
}
// a paw: pad and four toes; +z the toes, +y the top
const pawGeo = (dh, key) => once('paw' + key, () => furAttrs(wrap(p => { let d = S.ell(p, [0, 0.1, 0], [0.78, 0.5, 0.92]); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.36; d = S.smin(d, S.ell(p, [x, -0.05, 0.62 - Math.abs(x) * 0.35], [0.24, 0.3, 0.3]), 0.12); } return d; }, { R: 1.8, w: 28, h: 18 }), 2, () => [0, 0], { dir: [0, 0, 1] }));

/* ---------- a cat or a dog ---------- */
export class Animal {
  constructor(w) {
    this.w = w; const g = this.g = new T.Group(), k = breedOf(w), B = this.B = BREED[k], cat = w.kind === 'cat', sz = w.size; this.kind = cat ? 'cat' : sz;
    const legC = (front) => (f, dir) => { if (sz === 'm' && !k.endsWith('2')) return [sstep(0.25, 0.65, f), 0]; if (cat) return [sstep(0.75, 1, f) * 0.8, 0.8 * (1 - sstep(0.7, 1, f))]; return [sstep(0.6, 1, f) * 0.5, 0]; };
    this.body = new Tube(null, 18, 16, B); this.legs = [0, 1, 2, 3].map(i => new Tube(null, 14, 10, B)); this.legCoat = [legC(1), legC(1), legC(0), legC(0)];
    this.tail = new Tube(null, 10, 8, { ...B, combK: 2.2 }); g.add(this.body.group, this.tail.group, ...this.legs.map(t => t.group));
    this.paws = [0, 1, 2, 3].map(() => { const p = new T.Group(); furry(pawGeo(w.d.head, 'g'), { ...B, c0: cat || sz === 'm' ? B.c1 : B.c0 }, p); return p; }); g.add(...this.paws);
    const H = this.head = new T.Group(); g.add(H); this.hd = petHead(w, H);
  }
  set(p, br, lift) {
    const d = this.w.d, j = pet(p, d), R = d.rB, b = 1 + br * 0.05, cat = d.cat, sz = this.w.size; this.j = j; this.g.position.y = lift; const s = j.spine, bk = j.back;
    // the trunk: hips, a tucked waist, a deep chest for dogs, shoulders, neck; a little lower at the chest
    const keel = cat ? 0.05 : sz === 's' ? 0.12 : 0.2, P = s.map((q, i) => add(q, bk, -R * keel * sstep(1.5, 4.5, i))), nk = add(j.neck, bk, -R * 0.05);
    const rad = cat ? [R * 0.8, R * 0.98, R * 0.94, R * 0.96 * b, R * 1.02 * b, R * 0.92, R * 0.62, R * 0.36] : sz === 's' ? [R * 0.86, R * 0.92, R * 0.94, R * 1.06 * b, R * 1.16 * b, R * 1.08, R * 0.82, R * 0.5]
      : [R * 0.84, R * 0.86, R * (sz === 'xl' ? 0.74 : 0.8), R * 0.98 * b, R * 1.08 * b, R * 1.0, R * 0.66, R * 0.42];
    const dep = cat ? [0.98, 1.0, 1.0, 1.02, 1.02, 1.0, 1.0, 1.0] : sz === 's' ? [0.95, 0.95, 0.95, 1.0, 1.0, 1.0, 1.0, 1.0] : [1.0, 1.04, 1.05, 1.2, 1.28, 1.15, 1.05, 1.0];
    const B = this.B, bm = sz === 'm' && !this.w.id.endsWith('1');
    const coat = (f, dir) => { const up = dot(dir, bk), belly = sstep(-0.15, -0.6, up), chest = sstep(0.68, 0.85, f) * sstep(0.25, -0.35, up);
      if (bm) return [Math.max(belly, chest, sstep(0.1, 0, f)), sstep(0.0, 0.35, up) * sstep(0.12, 0.25, f) * sstep(0.82, 0.68, f)];
      if (cat) return [Math.max(belly, chest * 0.9), sstep(-0.3, 0.1, up)];
      return [Math.max(belly * 0.7, chest * 0.6), 0]; };
    this.body.set([...P, nk, j.head], rad, j.side, dep, { coat, comb: -1 });
    j.legs.forEach((l, i) => { const front = i < 2, sg = i % 2 ? 1 : -1, r0 = d.rL * (front ? 2.0 : 2.5), inner = add(add(l[0], j.side, -sg * R * 0.62), bk, R * 0.2), mid = add(l[0], sub(l[1], l[0]), 0.42), m2 = add(l[1], sub(l[2], l[1]), 0.55);
      const low = add(l[1], sub(l[2], l[1]), 0.82); this.legs[i].set([inner, l[0], mid, l[1], m2, low, l[2]], [R * 0.5, r0, r0 * 0.7, d.rL * 1.02, d.rL * 0.74, d.rL * 0.7, d.rL * 0.82], j.side, 1, { coat: this.legCoat[i], comb: 1, off: i * 3 });
      const e = l[2], dir = nrm(sub(l[2], l[1])), pw = this.paws[i]; pw.position.set(...add(e, dir, d.rL * 0.25)); const down = Math.abs(dot(dir, bk)), toes = nrm(add(j.u, dir, (1 - down) * 1.4)); basis(pw, bk, toes); pw.scale.setScalar(d.rL * 1.2); });
    const tr = cat ? [d.rL * 1.25, d.rL * 1.1, d.rL * 1.0, d.rL * 0.85] : sz === 'l' ? [d.rL * 1.6, d.rL * 1.2, d.rL * 0.85, d.rL * 0.5] : [d.rL * 1.3, d.rL, d.rL * 0.75, d.rL * 0.45];
    this.tail.set([j.tail[0], j.tail[2], j.tail[4], j.tail[5]], tr, j.side, 1, { comb: 1, coat: (f, dir) => bm ? [sstep(0.75, 0.9, f), 0] : cat ? [0, 0.8] : [0, 0], off: 5 });
    this.head.position.set(...j.head); this.head.scale.setScalar(d.head); const f = j.fd; basis(this.head, j.hup, [f[0], f[1] + 0.001, f[2]]);
  }
}

/* ---------- people ---------- */
// faces stay simple on purpose: closed eyes, a nose, a hint of a mouth
function humanSdf(kid) {
  return kid ? p => { let d = S.ell(p, [0, 0.12, -0.06], [0.95, 0.98, 0.98]); d = S.smin(d, S.ell(p, [0, -0.3, 0.2], [0.68, 0.6, 0.66]), 0.32);
      for (const s of [-1, 1]) d = S.smin(d, S.ell(p, [s * 0.4, -0.34, 0.5], [0.28, 0.26, 0.26]), 0.2); d = S.smin(d, S.cap(p, [0, -0.1, 0.84], [0, -0.24, 0.92], [0.05, 0.085]), 0.08); d = S.smin(d, S.sph(p, [0, -0.68, 0.42], 0.2), 0.2); return d; }
    : p => { let d = S.ell(p, [0, 0.12, -0.08], [0.86, 0.96, 0.98]); d = S.smin(d, S.ell(p, [0, -0.32, 0.14], [0.66, 0.66, 0.74]), 0.35); d = S.smin(d, S.sph(p, [0, -0.8, 0.38], 0.2), 0.3);
      d = S.smin(d, S.ell(p, [0, 0.18, 0.7], [0.55, 0.12, 0.18]), 0.2); d = S.smin(d, S.cap(p, [0, 0.04, 0.84], [0, -0.3, 1.02], [0.075, 0.13]), 0.1);
      for (const s of [-1, 1]) d = S.smin(d, S.sph(p, [s * 0.1, -0.3, 0.93], 0.07), 0.06); d = S.smin(d, S.ell(p, [0, -0.55, 0.8], [0.2, 0.06, 0.08]), 0.08); return d; };
}
// hair: a layer over the skull where hair grows; each style says where (cover) and how thick
const STYLE = {
  p0: { col: '#3B2C24', thick: 0.13, cover: d => sstep(-0.66, -0.46, d[1] + (d[2] > 0 ? -0.95 * sstep(0.05, 0.6, d[2]) : 0) + 0.05), part: [0.35, 1, 0.3] },
  p1: { col: '#7A3F24', thick: 0.12, cover: d => sstep(-0.8, -0.58, d[1] + (d[2] > 0 ? -1.0 * sstep(0.05, 0.6, d[2]) : 0)), part: [0, 1, 0.5], long: true },
  p2: { col: '#221E1F', thick: 0.18, cover: d => sstep(-0.66, -0.46, d[1] + (d[2] > 0 ? -0.95 * sstep(0.05, 0.6, d[2]) : 0)), part: [0, 1, 0], curl: true },
  k0: { col: '#5A3F2C', thick: 0.16, cover: d => sstep(-0.7, -0.48, d[1] + (d[2] > 0 ? -0.82 * sstep(0.05, 0.6, d[2]) : 0)), part: [0.2, 1, 0.6] },
  k1: { col: '#2F2420', thick: 0.15, cover: d => sstep(-0.84, -0.62, d[1] + (d[2] > 0 ? -0.9 * sstep(0.05, 0.6, d[2]) : 0)), part: [0, 1, 0.4], bob: true },
};
function humanHead(w, H, skinM) {
  const kid = w.kind === 'kid', id = w.id, sdf = humanSdf(kid), st = STYLE[id] || STYLE.p0, dh = w.d.head;
  const face = skinM.clone(); face.vertexColors = true; face.color.set('#FFFFFF'); const base = new T.Color(skinM.color);
  const hg = once('hh' + kid + id, () => { const g = wrap(sdf, { R: 2.2, w: 72, h: 56 }), P = g.attributes.position, c = new Float32Array(P.count * 3), blush = new T.Color('#E07A6E'), lipc = new T.Color('#B8605A'), q = new T.Color();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); q.copy(base);
      const ch = Math.exp(-((Math.abs(x) - 0.44) ** 2 + (y + 0.3) ** 2) / 0.03) * sstep(0.2, 0.5, z), lp = Math.exp(-(x * x / 0.02 + ((y - (kid ? -0.47 : -0.53)) ** 2) / 0.0025)) * sstep(0.6, 0.85, z), ey = Math.exp(-((Math.abs(x) - 0.31) ** 2 / 0.02 + (y - (kid ? -0.06 : -0.01)) ** 2 / 0.008)) * sstep(0.6, 0.85, z);
      q.lerp(blush, ch * (kid ? 0.32 : 0.18)).lerp(lipc, lp * 0.45).multiplyScalar(1 - ey * 0.12); c.set([q.r, q.g, q.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; });
  H.add(mesh(hg, face));
  const hairC = new T.Color(st.col), fur = { c0: st.col, c1: '#' + hairC.clone().lerp(new T.Color('#C89A6A'), 0.3).getHexString(), len: st.curl ? 0.08 : 0.03, den: st.curl ? 5 : 12, root: 0.85, tip: 1.05, rough: 0.48, sheen: 0.7, combK: st.curl ? 0.4 : 2.5, streak: 0.7 };
  // hair: the skull, pushed out where hair grows
  const hair = once('hair' + id, () => { const g = new T.SphereGeometry(1, 96, 72), P = g.attributes.position, N = g.attributes.normal, f = (x, y, z) => { const q = [x, y, z]; let d = sdf(q); const l = Math.hypot(x, y, z) || 1, dd = [x / l, y / l, z / l], c = st.cover(dd), pv = nrm(sub([x, y, z], st.part)), lock = Math.sin(Math.atan2(pv[0], pv[2]) * 16 + pv[1] * 5) * 0.014 + Math.sin(Math.atan2(pv[0], pv[2]) * 37) * 0.005, bump = st.curl ? Math.sin(x * 13) * Math.sin(y * 11 + 1) * Math.sin(z * 12) * 0.04 : lock * sstep(0.1, 0.6, c); return d - (st.thick * c + bump * c - 0.05 * (1 - c)); };
    for (let i = 0; i < P.count; i++) { const dx = P.getX(i), dy = P.getY(i), dz = P.getZ(i); let a = 0, b = 2; for (let k = 0; k < 26; k++) { const m = (a + b) / 2; if (f(dx * m, dy * m, dz * m) < 0) a = m; else b = m; } P.setXYZ(i, dx * a, dy * a, dz * a); const e = 0.004, x = dx * a, y = dy * a, z = dz * a, nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(i, nx / l, ny / l, nz / l); }
    return furAttrs(g, dh, () => [0, 0], st.part); });
  furry(hair, fur, H);
  if (st.long) { const g = once('long' + id, () => furAttrs(wrap(p => S.smin(S.ell(p, [0, -0.5, -0.62], [1.12, 1.2, 0.36]), S.ell(p, [0, -0.05, -0.55], [0.95, 0.85, 0.42]), 0.3), { c: [0, -0.4, -0.55], R: 2.4, w: 40, h: 30 }), dh, () => [0, 0], { dir: [0, -1, -0.2] })); furry(g, { ...fur, combK: 2.6 }, H); }
  if (st.bob) for (const s of [-1, 1]) { const g = once('bob' + s, () => furAttrs(wrap(p => S.ell(p, [s * 0.78, -0.35, -0.08], [0.3, 0.55, 0.62]), { c: [s * 0.78, -0.35, -0.08], R: 1.2, w: 28, h: 20 }), dh, () => [0, 0], { dir: [0, -1, 0] })); furry(g, fur, H); }
  // ears
  for (const s of [-1, 1]) { const e = mesh(once('ear' + kid, () => wrap(p => S.smax(S.ell(p, [0, 0, 0], [0.12, 0.25, 0.17]), -S.ell(p, [0.09, 0.02, 0.02], [0.07, 0.16, 0.1]), 0.04), { R: 0.6, w: 24, h: 18 })), skinM); e.position.set(s * 0.9, -0.08, -0.02); e.scale.x = s; e.rotation.y = s * 0.25; H.add(e); }
  // closed eyes, brows, mouth
  const ink = new T.MeshStandardMaterial({ color: '#3A2A24', roughness: 0.6 }), brow = new T.MeshStandardMaterial({ color: new T.Color(st.col).lerp(new T.Color(SKIN[id] || SKIN.p0), 0.35), roughness: 0.8 }), lip = new T.MeshStandardMaterial({ color: new T.Color(skinM.color).lerp(new T.Color('#B0504A'), 0.4), roughness: 0.6 });
  for (const s of [-1, 1]) {
    const ex = 0.31, ey = kid ? -0.06 : -0.01, a = onSurf(sdf, s * (ex - 0.13), ey + 0.01), b = onSurf(sdf, s * ex, ey - 0.035), c = onSurf(sdf, s * (ex + 0.13), ey + 0.02);
    H.add(line([add(a, [0, 0, 0.01]), add(b, [0, 0, 0.012]), add(c, [0, 0, 0.01])], kid ? 0.024 : 0.022, ink)); for (let i = 0; i < 4; i++) { const f0 = 0.25 + i * 0.17, p = [lerp(a[0], c[0], f0), lerp(a[1], c[1], f0) - 0.035 * Math.sin(f0 * Math.PI), lerp(a[2], c[2], f0) + 0.01]; H.add(line([p, add(p, [s * 0.012 * (i - 1.5), -0.045, 0.02])], 0.008, ink)); }
    if (!kid || true) { const q = onSurf(sdf, s * (ex - 0.14), ey + 0.17), r = onSurf(sdf, s * (ex + 0.01), ey + 0.21), t = onSurf(sdf, s * (ex + 0.17), ey + 0.17); H.add(line([add(q, [0, 0, 0.008]), add(r, [0, 0, 0.01]), add(t, [0, 0, 0.006])], kid ? 0.018 : 0.022, brow)); }
  }
  const my = kid ? -0.46 : -0.52, m0 = onSurf(sdf, -0.13, my + 0.02), m1 = onSurf(sdf, 0, my - 0.012), m2 = onSurf(sdf, 0.13, my + 0.02); H.add(line([add(m0, [0, 0, 0.005]), add(m1, [0, 0, 0.008]), add(m2, [0, 0, 0.005])], 0.016, lip));
}
const handGeo = memoGeo('hand', () => wrap(p => { let d = S.ell(p, [0, 0, 0.45], [0.42, 0.18, 0.55]); d = S.smin(d, S.ell(p, [0, -0.02, 1.0], [0.38, 0.15, 0.35]), 0.12); d = S.smin(d, S.cap(p, [0.32, 0, 0.3], [0.55, 0.02, 0.75], 0.11), 0.1); return d; }, { c: [0, 0, 0.5], R: 1.8, w: 28, h: 20 }));
const footGeo = memoGeo('foot', () => wrap(p => { let d = S.ell(p, [0, 0.15, 0.05], [0.32, 0.4, 0.42]); d = S.smin(d, S.ell(p, [0, -0.08, 0.55], [0.38, 0.24, 0.62]), 0.2); d = S.smin(d, S.ell(p, [0.05, -0.08, 1.08], [0.4, 0.2, 0.22]), 0.12); return d; }, { c: [0, 0, 0.5], R: 1.8, w: 28, h: 20 }));
function memoGeo(k, f) { return () => once(k, f); }

const SKIN = { p0: '#EAC3A2', p1: '#D9A27E', p2: '#B57C55', k0: '#F0CCAE', k1: '#D9A882' };
const PRINT = { p0: 'stripe', p1: 'check', p2: 'dots', k0: 'stars', k1: 'dots' };
export class Human {
  constructor(w, color) {
    this.w = w; const g = this.g = new T.Group(), id = w.id, kid = w.kind === 'kid'; this.kid = kid;
    const tex = print(PRINT[id] || 'stripe', color); tex.repeat.set(1 / 3, 1 / 3);
    const pj = clothMat(tex, { ns: 0.7 }); pj.normalMap = weave().clone(); pj.normalMap.repeat.set(1 / 4, 1 / 4); pj.normalMap.needsUpdate = true;
    const sk = this.skin = skinMat(SKIN[id] || SKIN.p0); this.cuff = clothMat(null, { color: new T.Color(color).multiplyScalar(0.8) });
    this.torso = new Tube(pj, 16, 18); this.neck = new Tube(sk, 5, 10); this.collar = new Tube(this.cuff, 4, 16); this.limbs = [0, 1, 2, 3].map(() => new Tube(pj, 12, 12));
    g.add(this.torso.mesh, this.neck.mesh, this.collar.mesh, ...this.limbs.map(t => t.mesh));
    this.hands = [0, 1].map(() => mesh(handGeo(), sk)); this.feet = [0, 1].map(() => mesh(footGeo(), sk)); g.add(...this.hands, ...this.feet);
    const H = this.head = new T.Group(); g.add(H); humanHead(w, H, sk);
  }
  set(p, br) {
    const d = this.w.d, j = person(p, d), h = d.h, up = p.lift ? p.lift * 2.5 : 0, kid = this.kid; this.j = j; this.g.position.y = up;
    const at = f => [lerp(j.hip[0], j.neck[0], f), lerp(j.hip[1], j.neck[1], f), lerp(j.hip[2], j.neck[2], f)], b = 1 + br * 0.03, wide = this.w.id === 'p1' ? 1.06 : 1;
    // hips, waist, chest, shoulders: wider than deep
    this.torso.set([at(-0.12), at(0.04), at(0.3), at(0.58), at(0.8), at(0.97)], kid ? [h * 0.082, h * 0.088, h * 0.086, h * 0.086 * b, d.sw * 0.43 * b, d.sw * 0.26] : [h * 0.08 * wide, h * 0.09 * wide, h * 0.078, h * 0.085 * b, d.sw * 0.42 * b, d.sw * 0.24], j.side, kid ? [0.82, 0.8, 0.84, 0.8, 0.66, 0.7] : [0.74, 0.7, 0.68, 0.7 * b, 0.58, 0.62]);
    this.collar.set([at(0.9), at(1.0)], [d.sw * 0.27, d.sw * 0.2], j.side, 0.78);
    this.neck.set([at(0.93), j.head], [h * 0.032, h * 0.03], j.side);
    const L = (t, l, r) => t.set([l[0], add(l[0], sub(l[1], l[0]), 0.5), l[1], add(l[1], sub(l[2], l[1]), 0.5), l[2]], r, j.side), a = d.rA, l = d.rL;
    L(this.limbs[0], j.armL, [a * 1.3, a * 1.12, a * 0.98, a * 0.95, a * 0.92]); L(this.limbs[1], j.armR, [a * 1.3, a * 1.12, a * 0.98, a * 0.95, a * 0.92]);
    L(this.limbs[2], j.legL, [l * 1.3, l * 1.12, l * 0.95, l * 0.85, l * 0.78]); L(this.limbs[3], j.legR, [l * 1.3, l * 1.12, l * 0.95, l * 0.85, l * 0.78]);
    [j.armL, j.armR].forEach((q, i) => { const f = this.hands[i], dir = nrm(sub(q[2], q[1])); f.position.set(...add(q[2], dir, -h * 0.006)); basis(f, j.front, dir); f.scale.set(h * 0.034 * (i ? -1 : 1), h * 0.034, h * 0.034); });
    [j.legL, j.legR].forEach((q, i) => { const f = this.feet[i], e = q[2]; f.position.set(e[0], Math.max(h * 0.03, e[1]), e[2]); basis(f, j.u, [j.front[0], j.front[1] + 0.01, j.front[2]]); f.scale.set(h * 0.034 * (i ? -1 : 1), h * 0.034, h * 0.034); });
    this.head.position.set(...j.head); this.head.scale.setScalar(d.head); basis(this.head, j.u, [j.face[0], j.face[1] + 0.001, j.face[2]]);
  }
}
