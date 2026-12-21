// The 3D picture: a bed, the people and animals in it, a blanket whose colours show who has which part, a ruler at the foot.
// All positions come from model.js / rig.js; nothing here changes a number.
import * as T from './vendor/three.module.min.js?v=4f22ae6b';
import * as M from './model.js?v=4f22ae6b';
import { person, pet, petCaps } from './rig.js?v=4f22ae6b';

export const COLORS = { p0: '#7DB4E6', p1: '#F2978A', p2: '#8CC9A1', k0: '#F7D26A', k1: '#9ADBD3', c0: '#F0A04B', c1: '#8D99A6', d0: '#C99A62', d1: '#6E8B74' };
const LAND = { p0: '#A9D0F2', p1: '#F8BDB3', p2: '#B5DFC3', k0: '#FBE39B', k1: '#BDEAE4', c0: '#F9C78C', c1: '#C3CBD3', d0: '#E4C79F', d1: '#B2C6B4' };
const SKIN = { p0: '#F3CDB0', p1: '#E2B08C', p2: '#C98F68', k0: '#F3CDB0', k1: '#E2B08C' }, HAIR = { p0: '#4A3A32', p1: '#8A4B2E', p2: '#2E2A2B', k0: '#5E4637', k1: '#3A2D28' };
const FUR = { c0: ['#F0A04B', '#FFF3E3'], c1: ['#8D99A6', '#F4F6F8'], d0: ['#E2BD85', '#F8E9CF'], d1: ['#8B6B52', '#EADBCB'] };
const V = a => new T.Vector3(a[0], a[1], a[2]), lerp = (a, b, f) => a + (b - a) * f, clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const mat = c => new T.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0 });
const mesh = (g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };

/* ---------- a soft tube along a few points, rebuilt every frame: arms, legs, bodies, tails ---------- */
class Tube {
  constructor(m, rings = 11, sides = 10) {
    this.n = rings; this.s = sides; this.caps = 3; this.R = rings + 6; const nv = this.R * sides, idx = []; this.pos = new Float32Array(nv * 3);
    for (let i = 0; i < this.R - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
    this.g = new T.BufferGeometry(); this.g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); this.g.setIndex(idx);
    this.mesh = mesh(this.g, m); this.mesh.frustumCulled = false; this.cs = []; for (let j = 0; j < sides; j++) this.cs.push([Math.cos(j / sides * 6.283185), Math.sin(j / sides * 6.283185)]);
  }
  // pts [[x,y,z]], rad [r], ref: a direction roughly across the tube; depth: thickness across the other way (1 = round)
  set(pts, rad, ref, depth = 1) {
    const K = pts.length - 1, n = this.n, C = [], Rr = [], Dp = [];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1) * K, k = Math.min(K - 1, Math.floor(f)), t = f - k, p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(K, k + 2)], q = [];
      for (let a = 0; a < 3; a++) q.push(0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t));
      C.push(q); const e = t * t * (3 - 2 * t); Rr.push(rad[k] + (rad[k + 1] - rad[k]) * e); const da = Array.isArray(depth) ? depth[k] + (depth[k + 1] - depth[k]) * e : depth; Dp.push(da);
    }
    const s = this.s, P = this.pos, tan = i => { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    let r = ref, o = 0; const ring = (c, t, ra, rb) => {
      let d = r[0] * t[0] + r[1] * t[1] + r[2] * t[2], a = [r[0] - t[0] * d, r[1] - t[1] * d, r[2] - t[2] * d], l = Math.hypot(...a); if (l < 0.05) { a = Math.abs(t[1]) < 0.9 ? [t[2], 0, -t[0]] : [1, 0, 0]; l = Math.hypot(...a) || 1; }
      a = [a[0] / l, a[1] / l, a[2] / l]; r = a; const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
      for (let j = 0; j < s; j++) { const x = this.cs[j][0] * ra, y = this.cs[j][1] * rb; P[o++] = c[0] + a[0] * x + b[0] * y; P[o++] = c[1] + a[1] * x + b[1] * y; P[o++] = c[2] + a[2] * x + b[2] * y; } };
    const t0 = tan(0), t1 = tan(n - 1);
    for (const [q, w] of [[1, 0.02], [0.82, 0.57], [0.42, 0.9]]) { const h = Rr[0] * Math.min(1, Dp[0]) * q; ring([C[0][0] - t0[0] * h, C[0][1] - t0[1] * h, C[0][2] - t0[2] * h], t0, Rr[0] * w, Rr[0] * w * Dp[0]); }
    for (let i = 0; i < n; i++) ring(C[i], tan(i), Rr[i], Rr[i] * Dp[i]);
    for (const [q, w] of [[0.42, 0.9], [0.82, 0.57], [1, 0.02]]) { const h = Rr[n - 1] * Math.min(1, Dp[n - 1]) * q; ring([C[n - 1][0] + t1[0] * h, C[n - 1][1] + t1[1] * h, C[n - 1][2] + t1[2] * h], t1, Rr[n - 1] * w, Rr[n - 1] * w * Dp[n - 1]); }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}
const ball = new T.SphereGeometry(1, 20, 14), eyeG = new T.TorusGeometry(1, 0.2, 5, 10, Math.PI), ink = new T.MeshBasicMaterial({ color: '#4A3B35' }), blush = new T.MeshBasicMaterial({ color: '#EE9C8C', transparent: true, opacity: 0.45 });
const basis = (o, up, fwd) => { const y = V(up).normalize(), z = V(fwd); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new T.Vector3().crossVectors(y, z); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };

class Human {
  constructor(w) {
    this.w = w; const g = this.g = new T.Group(), id = w.id, pj = mat(COLORS[id]), sk = mat(SKIN[id]), hr = mat(HAIR[id]); const sock = mat('#FFFFFF');
    this.torso = new Tube(pj, 13, 14); this.neck = new Tube(sk, 4, 8); this.limbs = [0, 1, 2, 3].map(() => new Tube(pj, 12, 10));
    g.add(this.torso.mesh, this.neck.mesh, ...this.limbs.map(t => t.mesh));
    this.hands = [0, 1].map(() => mesh(ball, sk)); this.feet = [0, 1].map(() => mesh(ball, sock)); g.add(...this.hands, ...this.feet);
    const H = this.head = new T.Group(), kid = w.kind === 'kid'; g.add(H);
    const face = mesh(ball, sk); face.scale.set(0.96, 1.04, 0.98); H.add(face);
    const cap = mesh(new T.SphereGeometry(1.07, 22, 14, 0, 6.2832, 0, 1.62), hr); cap.rotation.x = -0.5; cap.scale.set(1, 1.02, 1.02); H.add(cap);
    if (id === 'p1') { for (const s of [-1, 1]) { const lock = mesh(ball, hr); lock.scale.set(0.26, 0.5, 0.4); lock.position.set(s * 0.86, 0, -0.42); H.add(lock); } const bun = mesh(ball, hr); bun.scale.setScalar(0.42); bun.position.set(0, 1.1, -0.55); H.add(bun); }
    else if (kid) { const tuft = mesh(new T.ConeGeometry(0.16, 0.5, 8), hr); tuft.position.set(0.1, 1.2, 0.05); tuft.rotation.z = -0.5; H.add(tuft); }
    else { const fr = mesh(ball, hr); fr.scale.set(0.62, 0.2, 0.26); fr.position.set(0.2, 0.72, 0.68); fr.rotation.z = -0.3; fr.rotation.x = -0.5; H.add(fr); }
    for (const s of [-1, 1]) {
      const ear = mesh(ball, sk); ear.scale.set(0.14, 0.22, 0.16); ear.position.set(s * 0.96, -0.04, 0); H.add(ear);
      const e = new T.Mesh(eyeG, ink); e.scale.set(0.15, 0.13, 0.15); e.rotation.z = Math.PI; e.position.set(s * 0.36, -0.03, 0.915); e.rotation.y = 0; H.add(e);
      const c = new T.Mesh(new T.CircleGeometry(0.17, 14), blush); c.position.set(s * 0.52, -0.3, 0.86); c.rotation.y = s * 0.5; H.add(c); }
    const m = new T.Mesh(eyeG, ink); m.scale.set(0.1, 0.07, 0.1); m.rotation.z = Math.PI; m.position.set(0, -0.42, 0.9); H.add(m);
    const nose = new T.Mesh(ball, sk); nose.scale.setScalar(0.09); nose.position.set(0, -0.17, 0.98); H.add(nose);
  }
  set(p, br) {
    const d = this.w.d, j = person(p, d), h = d.h, up = p.lift ? p.lift * 2.5 : 0; this.j = j; this.g.position.y = up;
    const at = f => [lerp(j.hip[0], j.neck[0], f), lerp(j.hip[1], j.neck[1], f), lerp(j.hip[2], j.neck[2], f)], b = 1 + br * 0.03;
    this.torso.set([at(-0.09), at(0.1), at(0.45), at(0.78), at(0.99)], [h * 0.078, h * 0.092, h * 0.083, d.sw * 0.41 * b, d.sw * 0.2], j.side, [0.8, 0.72, 0.76, 0.6 * b, 0.62]);
    this.neck.set([at(0.97), j.head], [h * 0.03, h * 0.03], j.side);
    const L = (t, l, r) => t.set(l, r, j.side), a = d.rA, l = d.rL;
    L(this.limbs[0], j.armL, [a * 1.25, a, a * 0.85]); L(this.limbs[1], j.armR, [a * 1.25, a, a * 0.85]); L(this.limbs[2], j.legL, [l * 1.25, l * 0.98, l * 0.68]); L(this.limbs[3], j.legR, [l * 1.25, l * 0.98, l * 0.68]);
    [j.armL[2], j.armR[2]].forEach((q, i) => { this.hands[i].position.set(...q); this.hands[i].scale.setScalar(h * 0.024); });
    [j.legL, j.legR].forEach((q, i) => { const f = this.feet[i], e = q[2]; f.position.set(e[0] + j.front[0] * h * 0.02, Math.max(h * 0.03, e[1] + j.front[1] * h * 0.02), e[2] + j.front[2] * h * 0.02); basis(f, j.u, [j.front[0], j.front[1] + 0.01, j.front[2]]); f.scale.set(h * 0.026, h * 0.03, h * 0.048); });
    this.head.position.set(...j.head); this.head.scale.setScalar(d.head); basis(this.head, j.u, [j.face[0], j.face[1] + 0.001, j.face[2]]);
  }
}
class Animal {
  constructor(w) {
    this.w = w; const [c1, c2] = FUR[w.id], fur = mat(c1), pale = mat(c2), cat = w.kind === 'cat', g = this.g = new T.Group();
    this.body = new Tube(fur, 16, 14); this.legs = [0, 1, 2, 3].map(() => new Tube(fur, 8, 8)); this.tail = new Tube(fur, 9, 8); this.paws = [0, 1, 2, 3].map(() => mesh(ball, pale));
    g.add(this.body.mesh, this.tail.mesh, ...this.legs.map(t => t.mesh), ...this.paws);
    const H = this.head = new T.Group(); g.add(H); const f = mesh(ball, fur); f.scale.set(cat ? 1.08 : 0.95, cat ? 0.95 : 0.95, 0.98); H.add(f);
    const mz = mesh(ball, pale), flat = w.d.H < 13 && !cat; mz.scale.set(cat ? 0.42 : flat ? 0.6 : 0.46, cat ? 0.32 : 0.42, cat ? 0.34 : flat ? 0.45 : 0.85); mz.position.set(0, -0.3, cat ? 0.78 : flat ? 0.75 : 0.95); H.add(mz);
    const n = mesh(ball, mat(cat ? '#D98573' : '#3E3431')); n.scale.setScalar(cat ? 0.1 : 0.17); n.position.set(0, cat ? -0.17 : -0.12, cat ? 1.1 : flat ? 1.16 : 1.72); H.add(n);
    for (const s of [-1, 1]) {
      const e = new T.Mesh(eyeG, ink); e.scale.set(0.2, 0.15, 0.2); e.rotation.z = Math.PI; e.position.set(s * 0.44, 0.12, 0.9); e.rotation.y = 0; H.add(e);
      if (cat || flat) { const ear = mesh(new T.ConeGeometry(cat ? 0.4 : 0.38, cat ? 0.85 : 0.75, 4), mat(new T.Color(c1).multiplyScalar(0.72))); ear.position.set(s * 0.58, 0.95, -0.08); ear.rotation.z = -s * 0.22; ear.rotation.y = Math.PI / 4; H.add(ear); }
      else { const ear = mesh(ball, mat(new T.Color(c1).multiplyScalar(0.62))); ear.scale.set(0.2, 0.7, 0.44); ear.position.set(s * 0.98, 0.1, -0.1); ear.rotation.z = s * 0.3; H.add(ear); }
    }
    if (cat) for (let i = -1; i < 2; i++) { const st = mesh(ball, mat(new T.Color(c1).multiplyScalar(0.8))); st.scale.set(0.08, 0.05, 0.36); st.position.set(i * 0.26, 0.92, 0.3); st.rotation.x = 0.35; H.add(st); }
  }
  set(p, br, lift) {
    const d = this.w.d, j = pet(p, d), R = d.rB, b = 1 + br * 0.05; this.j = j; this.g.position.y = lift; const s = j.spine, cat = d.cat;
    this.body.set([...s, j.neck, j.head], [R * 0.72, R * (cat ? 1 : 0.88), R * 0.92, R * 0.95 * b, R * 1.05 * b, R * 0.94, R * 0.6, R * 0.36], j.side, cat ? 0.98 : 1.08);
    j.legs.forEach((l, i) => { this.legs[i].set(l, [d.rL * 1.7, d.rL * 1.1, d.rL], j.side); const e = l[2]; this.paws[i].position.set(...e); this.paws[i].scale.setScalar(d.rL * 1.25); });
    this.tail.set([j.tail[0], j.tail[2], j.tail[4], j.tail[5]], cat ? [d.rL * 1.1, d.rL, d.rL, d.rL * 0.9] : [d.rL * 1.2, d.rL, d.rL * 0.8, d.rL * 0.5], j.side);
    this.head.position.set(...j.head); this.head.scale.setScalar(d.head); const f = j.fd; basis(this.head, j.hup, [f[0], f[1] + 0.001, f[2]]);
  }
}

/* ---------- the blanket ---------- */
const NX = 46, NZ = 42;
class Blanket {
  constructor(m) { this.pos = new Float32Array(NX * NZ * 3); this.uv = new Float32Array(NX * NZ * 2); const idx = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; idx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
    this.g = new T.BufferGeometry(); this.g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.g.setAttribute('normal', new T.BufferAttribute(new Float32Array(NX * NZ * 3), 3)); this.g.setAttribute('uv', new T.BufferAttribute(this.uv, 2)); this.g.setIndex(idx); this.mesh = mesh(this.g, m); this.mesh.frustumCulled = false; }
  static height(caps, x, z) { // the cloth rests on the bodies and falls away softly around them
    let s = 0.0001; for (const c of caps) { const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((x - c[0]) * dx + (z - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - c[0] - t * dx, ez = z - c[2] - t * dz, d2 = ex * ex + ez * ez, r = c[6], th = c.top || r, top = c[1] + t * (c[4] - c[1]) + th + 0.9; if (d2 > (r + 14) * (r + 14)) continue; const q = Math.max(0, Math.sqrt(d2) - r * 0.55) / (r * 0.45 + 4.2), h = top * Math.exp(-q * q * 1.1), h2 = h * h; s += h2 * h2 * h2; } return 0.7 + Math.pow(s, 1 / 6); }
  set(caps, W, L, bl, top, pair) {
    const P = this.pos, U = this.uv, hang = 9; let o = 0, u = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const fx = i / (NX - 1), fz = j / (NZ - 1), x = lerp(-W / 2 - hang, W / 2 + hang, fx) + bl.dx * (1 - fz * 0.4), edge = top + lerp(bl.tl, bl.tr, smooth((x + W / 2) / W)) + Math.sin(fx * 9 + 1) * 0.8, z = lerp(edge, L + hang, fz);
      const cx = clamp(x, -W / 2 - 0.6, W / 2 + 0.6), cz = Math.min(z, L + 0.6), ox = Math.abs(x) - W / 2 - 0.6, oz = z - L - 0.6; let y = Blanket.height(caps, cx, cz) + Math.sin(cx * 0.33 + cz * 0.12) * Math.sin(cz * 0.21 - cx * 0.05) * 0.35; if (pair) y = Math.max(0.5, y - 5 * Math.exp(-cx * cx / 4));
      let X = cx, Z = cz; if (ox > 0) { y -= ox; X += Math.sign(x) * (0.5 + ox * 0.1 + Math.sin(z * 0.4) * 0.35); } if (oz > 0) { y -= oz; Z += 0.5 + oz * 0.1 + Math.sin(x * 0.4) * 0.35; } if (j === 0) y -= 0.5; else if (j === 1) y += 0.35;
      y = Math.max(y, -9); P[o++] = X; P[o++] = y; P[o++] = Z; U[u++] = (cx + W / 2) / W; U[u++] = cz / L;
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.uv.needsUpdate = true; this.g.computeVertexNormals();
  }
}

/* ---------- one bed with everything on it ---------- */
const TX = 80; const MH = 11;
const rounded = (w, l, h, r) => { const s = new T.Shape(), a = w / 2 - r, b = l / 2 - r; s.absarc(a, b, r, 0, 1.5708); s.absarc(-a, b, r, 1.5708, 3.1416); s.absarc(-a, -b, r, 3.1416, 4.7124); s.absarc(a, -b, r, 4.7124, 6.2832); const bv = Math.min(1.6, h * 0.3), g = new T.ExtrudeGeometry(s, { depth: h - 2 * bv, bevelEnabled: true, bevelSize: bv, bevelOffset: -bv, bevelThickness: bv, bevelSegments: 4, curveSegments: 6 }); g.rotateX(Math.PI / 2); g.translate(0, -bv, 0); return g; };
class Bed {
  constructor() {
    this.g = new T.Group(); this.top = new T.Group(); this.g.add(this.top); this.top.position.y = MH + 9; this.fig = {}; this.cur = {}; this.mv = {}; this.W = 0; this.L = 0;
    this.data = new Uint8Array(TX * TX * 4).fill(255); this.f = new Float32Array(TX * TX * 3).fill(255); this.tex = new T.DataTexture(this.data, TX, TX); this.tex.colorSpace = T.SRGBColorSpace; this.tex.magFilter = this.tex.minFilter = T.LinearFilter;
    this.cloth = new T.MeshStandardMaterial({ map: this.tex, roughness: 0.95, side: T.DoubleSide }); this.blanket = new Blanket(this.cloth); this.top.add(this.blanket.mesh);
    this.sheet = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: this.tex, roughness: 1, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -1 })); this.sheet.receiveShadow = true; { const u = this.sheet.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); } this.top.add(this.sheet);
    this.white = mat('#FFFFFF'); this.wood = mat('#E3C9A4'); this.gap = mesh(new T.BoxGeometry(1, 1, 1), mat('#6E6250')); this.gap2 = mesh(this.gap.geometry, this.gap.material); this.g.add(this.gap, this.gap2); this.matt = mesh(new T.BufferGeometry(), this.white); this.frame = mesh(new T.BufferGeometry(), this.wood); this.headb = mesh(new T.BufferGeometry(), this.wood); this.g.add(this.matt, this.frame, this.headb); this.pil = [];
    this.bl = { tl: 0, tr: 0, dx: 0 }; this.seg = {};
  }
  size(W, L) {
    this.gap.visible = this.gap2.visible = this.pair = M.PAIRS.includes(this.id); this.gap.scale.set(0.9, MH + 3.4, L + 2.8); this.gap.position.set(0, MH + 9.15 - (MH + 3.4) / 2, 0); this.gap2.scale.set(0.9, 30.2, 2); this.gap2.position.set(0, 17, -L / 2 - 1.8);
    if (W === this.W && L === this.L) return; this.W = W; this.L = L; for (const m of [this.matt, this.frame, this.headb]) m.geometry.dispose();
    this.matt.geometry = rounded(W, L, MH, 3); this.matt.position.set(0, MH + 9, 0); this.frame.geometry = rounded(W + 2.4, L + 2.4, 5.5, 3); this.frame.position.set(0, 9.6, 0);
    this.headb.geometry = new T.BoxGeometry(W + 2.4, 30, 1.8); this.headb.position.set(0, 17, -L / 2 - 1.8); this.sheet.scale.set(W - 2.4, 1, L - 2.4); this.sheet.position.set(0, 0.12, 0); this.top.children.forEach(() => 0);
  }
  // who sleeps here; keeps the figures that stay
  people(who) {
    const ids = new Set(who.map(w => w.id + (w.size || '')));
    for (const k in this.fig) if (!ids.has(k)) { this.top.remove(this.fig[k].g); this.fig[k].g.traverse(o => { if (o.geometry && o.geometry !== ball && o.geometry !== eyeG) o.geometry.dispose(); }); delete this.fig[k]; delete this.cur[k]; delete this.mv[k]; }
    this.who = who; for (const w of who) { const k = w.id + (w.size || ''); if (!this.fig[k]) { this.fig[k] = w.kind === 'person' || w.kind === 'kid' ? new Human(w) : new Animal(w); this.fig[k].fresh = true; this.top.add(this.fig[k].g); } this.fig[k].w = w; }
    const n = who.filter(w => w.kind === 'person' || w.kind === 'kid').length; while (this.pil.length < n) { const p = mesh(ball, this.white); this.pil.push(p); this.top.add(p); } while (this.pil.length > n) this.top.remove(this.pil.pop());
  }
  go(id, p, now, ms) { const a = this.cur[id]; this.mv[id] = { a: a || p, b: p, t: now, ms: a ? ms : 1 }; if (!a) this.cur[id] = p; }
  // paint: owner of each cell -> colour, eased so that borders glide
  paint(colorAt, k) { const F = this.f, D = this.data; let o = 0, q = 0; for (let j = 0; j < TX; j++) for (let i = 0; i < TX; i++) { const c = colorAt(i, j); for (let a = 0; a < 3; a++) { F[o] += (c[a] - F[o]) * k; D[q++] = F[o++]; } q++; } this.tex.needsUpdate = true; }
}
const rgb = {}; for (const k in LAND) { const n = parseInt(LAND[k].slice(1), 16); rgb[k] = [n >> 16, n >> 8 & 255, n & 255]; }

// cells -> colours with soft borders: blurred once along each axis, then read between cells
let sa = new Float32Array(0), sb = sa; const px = [0, 0, 0];
function soften(t, col) {
  const { own, nx, nz } = t, n = nx * nz * 3; if (sa.length !== n) { sa = new Float32Array(n); sb = new Float32Array(n); }
  const K = [0.25, 0.5, 0.25];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (let a = 0; a < 3; a++) { let s = 0; for (let q = -1; q < 2; q++) s += K[q + 1] * col[own[j * nx + clamp(i + q, 0, nx - 1)]][a]; sa[(j * nx + i) * 3 + a] = s; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (let a = 0; a < 3; a++) { let s = 0; for (let q = -1; q < 2; q++) s += K[q + 1] * sa[(clamp(j + q, 0, nz - 1) * nx + i) * 3 + a]; sb[(j * nx + i) * 3 + a] = s; }
  return (i, j) => { const x = clamp((i + 0.5) / TX * nx - 0.5, 0, nx - 1.001), z = clamp((j + 0.5) / TX * nz - 0.5, 0, nz - 1.001), x0 = x | 0, z0 = z | 0, u = x - x0, v = z - z0, o = (z0 * nx + x0) * 3, p = o + nx * 3; for (let a = 0; a < 3; a++) px[a] = (sb[o + a] * (1 - u) + sb[o + 3 + a] * u) * (1 - v) + (sb[p + a] * (1 - u) + sb[p + 3 + a] * u) * v; return px; };
}

/* ---------- the stage ---------- */
export class Stage {
  constructor(box, opt = {}) {
    this.box = box; this.opt = opt; this.now = 0; this.yaw = opt.yaw ?? -0.32; this.pitch = opt.pitch ?? 0.95; this.y0 = this.yaw; this.p0 = this.pitch; this.beds = [new Bed()]; this.beds[0].main = true; this.dirty = 2; this.night = null; this.inset = opt.inset || [0, 0, 0, 0]; this.zoom = 1;
    const r = this.r = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NoToneMapping;
    this.cv = r.domElement; box.appendChild(this.cv); this.lab = document.createElement('div'); this.lab.className = 'labs'; this.lab.setAttribute('aria-hidden', 'true'); box.appendChild(this.lab); this.labels = {};
    const s = this.scene = new T.Scene(); this.day = new T.Color(opt.bg || '#FBF9F5'); this.dark = new T.Color('#A3B8D6'); s.background = this.day.clone(); this.cam = new T.PerspectiveCamera(24, 1, 20, 3000);
    this.hemi = new T.HemisphereLight('#FFFFFF', '#EFE4D6', 2.05); this.sun = new T.DirectionalLight('#FFF4E4', 1.75); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536); this.sun.shadow.radius = 5; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.6; s.add(this.hemi, this.sun, this.sun.target);
    this.floor = new T.Mesh(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: '#7A6A58', opacity: 0.2 })); this.floor.receiveShadow = true; s.add(this.floor);
    s.add(this.beds[0].g); this.ruler = new T.Group(); s.add(this.ruler); this.rs = {}; this.ghost = new T.Group(); s.add(this.ghost); this.roomG = new T.Group(); s.add(this.roomG); this.breath = 0;
    this.drag(); this.vis = true; new IntersectionObserver(e => { this.vis = e[0].isIntersecting; if (this.vis) this.kick(); }, { rootMargin: '60px' }).observe(box); new ResizeObserver(() => this.resize()).observe(box); this.resize();
    document.addEventListener('visibilitychange', () => this.kick()); this.still = opt.still || matchMedia('(prefers-reduced-motion: reduce)').matches; this.last = performance.now(); this.kick();
  }
  kick() { if (!this.raf && !this.busy) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
  drag() {
    const c = this.cv; let on = null; c.style.touchAction = 'pan-y'; c.addEventListener('pointerdown', e => { on = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch }; if (e.pointerType === 'mouse') c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (!on) return; const dx = e.clientX - on.x, dy = e.clientY - on.y; if (Math.abs(dx) + Math.abs(dy) > 5 && !this.touched) { this.touched = true; this.opt.onDrag && this.opt.onDrag(); } this.yaw = clamp(on.yaw - dx * 0.006, -1.25, 1.25); if (e.pointerType === 'mouse') this.pitch = clamp(on.pitch + dy * 0.005, 0.42, 1.5); this.dirty = 2; this.kick(); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(k, () => { on = null; });
  }
  view(yaw, pitch) { this.toV = { yaw, pitch }; this.kick(); }
  resize() { const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; const pr = Math.min(this.opt.maxPR || 2, devicePixelRatio || 1); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.dirty = 2; this.snapCam = true; this.kick(); }

  /* state in; quick = no animation */
  set(s, quick) {
    const first = !this.s; this.s = s; const twin = s.vs && s.side; const list = twin ? [s.bed, s.vs] : [s.bed];
    while (this.beds.length < list.length) { const b = new Bed(); this.beds.push(b); this.scene.add(b.g); } while (this.beds.length > list.length) { const b = this.beds.pop(); this.scene.remove(b.g); }
    let x = 0; list.forEach((id, i) => { const b = this.beds[i], [W, L] = M.BEDS[id], st = { ...s, bed: id }; b.id = id; b.st = st; b.to = { W, L, x: 0 }; b.from = b.W ? { W: b.W, L: b.L, x: b.g.position.x } : { W, L, x: 0 }; if (!b.W) b.size(W, L); });
    if (twin) { const a = this.beds[0].to, b = this.beds[1].to, gap = 34, tot = a.W + b.W + gap; a.x = -tot / 2 + a.W / 2; b.x = tot / 2 - b.W / 2; if (this.beds[1].from.x === 0) this.beds[1].from.x = b.x; if (quick) this.beds.forEach(q => { q.from = { ...q.to }; }); }
    this.beds.forEach(b => { const pp = M.paper(b.st, 1); b.people(M.sleepers(b.st)); b.lanes = pp.lanes; b.paper = pp.pos; for (const w of b.who) b.go(w.id, pp.pos[w.id], this.now, quick || first ? 1 : 650 + Math.random() * 250); });
    this.night = null; this.hold = false; this.bt = this.now; this.quick = quick || first; this.nextIdle = this.now + 2600; this.room(s); this.dirty = 2; this.kick();
  }
  room(s) { const g = this.roomG; g.clear(); if (!s.room) return; const R = M.room(s.bed, s.room, s.turn), wall = new T.MeshStandardMaterial({ color: '#F3EFE8', roughness: 1 }), fl = mesh(new T.BoxGeometry(R.a, 1, R.b), new T.MeshStandardMaterial({ color: '#F0E7DA', roughness: 1 }), false), H = 34, z0 = -M.BEDS[s.bed][1] / 2 - 2.8;
    fl.position.set(0, -0.6, z0 + R.b / 2); g.add(fl); const w1 = mesh(new T.BoxGeometry(R.a + 6, H, 3), wall), w2 = mesh(new T.BoxGeometry(3, H, R.b), wall, false), w3 = w2.clone(); w1.position.set(0, H / 2 - 1, z0 - 1.5); w2.position.set(-R.a / 2 - 1.5, H / 2 - 1, z0 + R.b / 2); w3.position.set(R.a / 2 + 1.5, H / 2 - 1, z0 + R.b / 2); g.add(w1, w2, w3); this.R = R; w1.castShadow = false;
    const line = new T.MeshBasicMaterial({ color: '#1B2233' }), bw = M.BEDS[s.bed][0], bl = M.BEDS[s.bed][1], bar = (x0, x1, zz0, zz1) => { const a = Math.abs(x1 - x0), b = Math.abs(zz1 - zz0); if (a + b < 6) return; const m = new T.Mesh(new T.BoxGeometry(Math.max(a, 0.5), 0.3, Math.max(b, 0.5)), line); m.position.set((x0 + x1) / 2, 0.2, (zz0 + zz1) / 2); g.add(m); for (const e of [0, 1]) { const c = new T.Mesh(new T.BoxGeometry(a ? 0.5 : 5, 0.3, a ? 5 : 0.5), line); c.position.set(e ? x1 : x0, 0.2, e ? zz1 : zz0); g.add(c); } };
    if (R.side > 0) { bar(-R.a / 2 + 0.5, -bw / 2 - 2, 12, 12); bar(bw / 2 + 2, R.a / 2 - 0.5, 12, 12); } if (R.foot > 0) bar(0, 0, z0 + 2.8 + bl + 3, z0 + R.b - 0.5); this.w2 = w2; this.w3 = w3; }

  /* the night: t in hours, moved by the page */
  play(n) { this.hold = false; this.night = n; const b = this.beds[0]; b.mv = {}; this.nt = 0; this.kick(); }
  seek(t) { this.nt = t; this.kick(); }
  stop() { this.hold = false; this.night = null; const b = this.beds[0]; for (const w of b.who) b.go(w.id, b.paper[w.id], this.now, 900); this.kick(); }

  tick(ts) {
    this.raf = 0; if (!this.vis || document.hidden || this.dead) return; const dt = Math.max(0, Math.min(60, ts - this.last)); const idle = !this.night && !this.moving && !this.toV && !this.dirty;
    if (idle && ts - this.last < 38) { this.raf = requestAnimationFrame(t => this.tick(t)); return; } this.last = ts; this.now += dt; this.busy = true; this.opt.onFrame && this.opt.onFrame(dt); this.frame(dt); this.busy = false; this.raf = this.still && idle ? 0 : requestAnimationFrame(t => this.tick(t));
  }
  frame(dt) {
    const now = this.now; this.moving = false; if (this.dirty) this.dirty--;
    if (this.toV) { const k = 1 - Math.exp(-dt / 160); this.yaw += (this.toV.yaw - this.yaw) * k; this.pitch += (this.toV.pitch - this.pitch) * k; if (Math.abs(this.toV.yaw - this.yaw) + Math.abs(this.toV.pitch - this.pitch) < 0.004) this.toV = null; }
    const f = this.quick ? 1 : smooth((now - this.bt) / 520); if (f < 1) this.moving = true;
    const mL = Math.max(...this.beds.map(b => b.to.L)); for (const b of this.beds) { b.g.position.z = this.beds.length > 1 ? (b.to.L - mL) / 2 : 0; b.size(lerp(b.from.W, b.to.W, f), lerp(b.from.L, b.to.L, f)); b.g.position.x = lerp(b.from.x, b.to.x, f); this.sleep(b, now, dt); }
    this.light(); this.rulers(dt, f); this.ghosts(f); this.fit(dt); this.r.render(this.scene, this.cam); this.place();
  }
  sleep(b, now, dt) {
    const n = b === this.beds[0] ? this.night : null, L = b.L, W = b.W; b.top.position.z = -L / 2; b.sheet.position.z = L / 2;
    // now and then somebody turns over in their own strip
    if (!n && !this.still && now > this.nextIdle && b === this.beds[this.beds.length - 1]) { this.nextIdle = now + 2600 + Math.random() * 3000; const q = this.beds[0].who.filter(w => w.kind === 'person' || w.kind === 'kid'), w = q[Math.floor(Math.random() * q.length)]; if (w) for (const c of this.beds) { const l = c.lanes.find(y => y.id === w.id), was = c.mv[w.id] ? c.mv[w.id].b : c.cur[w.id], fl = was.ro > 0 ? -1 : 1, p = M.fitPerson(w, l.x0 - (w.kind === 'kid' ? 3 : 0), l.x1 + (w.kind === 'kid' ? 3 : 0), was.pose === 'back' || was.pose === 'belly' ? ['side'] : [fl > 0 ? 'belly' : 'back'], fl, c.L); c.go(w.id, p, now, 900); } }
    const caps = [], all = []; let k = 0; const heads = [];
    for (const w of b.who) { const key = w.id + (w.size || ''), F = b.fig[key]; let p;
      if (n) p = M.sample(n, w, this.nt, this.nd || 0.2); else { const m = b.mv[w.id]; const q = m ? clamp((now - m.t) / m.ms, 0, 1) : 1; p = m ? M.tween(m.a, m.b, q, w) : b.cur[w.id]; if (q < 1) this.moving = true; p.pose = m ? m.b.pose : p.pose; }
      b.cur[w.id] = p; F.p = p; if (w.kind === 'person' || w.kind === 'kid') { F.set(p, Math.sin(now * 0.0021 + (k += 2))); const c = M.capsOf(w, p); const up = p.lift ? p.lift * 2.5 : 0; c.forEach(q => q.tag !== 'head' && caps.push(up ? Object.assign(q.slice(), { 1: q[1] + up, 4: q[4] + up, top: q.top }) : q)); all.push(c); heads.push([F.j.head, w, p]); } else all.push(M.capsOf(w, p)); }
    b.pil.forEach((p, i) => { const [h, w] = heads[i], wd = w.kind === 'kid' ? 7 : 11; p.position.x += (h[0] - p.position.x) * (this.quick ? 1 : 0.12); p.position.y = 2; p.position.z = 9.5; p.scale.set(Math.min(wd, W / 2 / Math.max(1, heads.length) * 0.98), 2.9, w.kind === 'kid' ? 5.5 : 8); });
    const bl = n ? M.blanketAt(n, this.nt) : { tl: 0, tr: 0, dx: 0 }, e = this.quick ? 1 : 1 - Math.exp(-dt / 160); for (const q in b.bl) b.bl[q] += ((bl[q] || 0) - b.bl[q]) * (n ? 1 : e);
    b.blanket.set(caps, W, L, b.bl, Math.min(...b.who.filter(w => w.kind === 'person').map(w => w.h * 0.36)) + 2, b.pair);
    for (const w of b.who) if (w.kind === 'cat' || w.kind === 'dog') { const F = b.fig[w.id + (w.size || '')], p = F.p, j = pet(p, w.d); let y = 0; for (const q of [j.spine[0], j.spine[3], j.spine[5]]) { const top = 25 + lerp(b.bl.tl, b.bl.tr, clamp((q[0] + W / 2) / W, 0, 1)), on = q[2] > top - 3; const h = Math.abs(q[0]) < W / 2 ? Blanket.height(on ? caps : [], q[0], q[2]) : 0; y += h; } y = y / 3 - 0.4; F.y = F.y === undefined || this.quick ? y : F.y + (y - F.y) * 0.25; F.set(p, Math.sin(now * 0.0032 + (k += 2)), F.y); }
    // colours: strips on paper, nearest body at night
    if (n) { const t = M.territory(all, W, L, 2, b.own); b.own = t.own; b.share = t.share; b.paint(soften(t, b.who.map(w => rgb[w.id])), this.quick ? 1 : 0.2); }
    else { b.share = null; const ln = b.lanes, bw = M.BEDS[b.id][0]; b.paint(i => { const x = (i + 0.5) / TX * bw - bw / 2; for (const l of ln) if (x <= l.x1) return rgb[l.id]; return rgb[ln[ln.length - 1].id]; }, this.quick ? 1 : 0.22); }
  }
  light() { const t = this.night && !this.hold ? this.nt : null, d = t === null ? 0 : smooth(t / 0.5) * (1 - smooth((t - 6.2) / 1.6)); this.dk = this.quick ? d : lerp(this.dk || 0, d, 0.12); const k = this.dk; this.scene.background.copy(this.day).lerp(this.dark, k); this.hemi.intensity = lerp(2.05, 1.5, k); this.hemi.color.set('#FFFFFF').lerp(new T.Color('#E4ECF8'), k); this.sun.intensity = lerp(1.75, 1.25, k); this.sun.color.set('#FFF4E4').lerp(new T.Color('#D5E4FF'), k);
    this.sun.position.set(-90, 190, 60); this.sun.target.position.set(0, 0, 0); const c = this.sun.shadow.camera, w = this.s.side && this.s.vs ? 120 : 82; if (c.right !== w) { c.left = -w; c.right = w; c.top = w; c.bottom = -w; c.near = 20; c.far = 460; c.updateProjectionMatrix(); } if (this.lastK !== k) { this.lastK = k; (this.opt.dark || this.box).style.setProperty('--dk', k.toFixed(3)); } }

  /* the ruler at the foot of the bed */
  rulers(dt, f) {
    const live = new Set(), L = this.labels; this.ruler.visible = !this.s.room; for (const k in L) L[k].on = false; const U = this.opt.fmt || (v => Math.round(v) + '"');
    this.beds.forEach((b, i) => { const z = b.L / 2 + 10 + b.g.position.z, n = b === this.beds[0] && this.night; let x = -b.W / 2, low = false, m0 = 99; const wd = b.who.map((w, q) => n ? (this.hold && this.avg ? this.avg[q] : b.share[q]) * b.W : b.lanes[q].w * b.W / M.BEDS[b.id][0]);
      b.who.forEach((w, q) => { const id = i + w.id; live.add(id); let m = this.rs[id]; if (!m) { m = this.rs[id] = mesh(new T.BoxGeometry(1, 1.6, 4.5), new T.MeshStandardMaterial({ color: COLORS[w.id], roughness: 1 })); m.v = wd[q]; this.ruler.add(m); } m.v = this.quick ? wd[q] : m.v + (wd[q] - m.v) * 0.18; m.scale.x = Math.max(0.1, m.v - 0.7); m.position.set(b.g.position.x + x + m.v / 2, 1, z); low = b.who.length < 5 && q && m.v < 15 && b.who[q - 1] && m0 < 15 && !low; m0 = m.v; this.tag('r' + id, [m.position.x, 1.5, z + (low ? 14 : 7)], n ? (this.hold && this.avg ? Math.round(this.avg[q] * 100) : Math.round(b.share[q] * 100)) + '%' : U(b.lanes[q].w), 'num ' + w.id); if (this.s.room || (b.who.length > 4 && m.v < 7.5) || (this.beds.length > 1 && this.box.clientWidth < 640 && w.kind !== 'person')) this.labels['r' + id].on = false; x += m.v; });
      if (this.beds.length > 1) this.tag('n' + i, [b.g.position.x, 1, z + 19], (this.opt.name || (q => q))(b.id), 'nm'); });
    for (const k in this.rs) if (!live.has(k)) { this.ruler.remove(this.rs[k]); this.rs[k].geometry.dispose(); delete this.rs[k]; }
    if (this.lenG) this.lenG.visible = !!(this.opt.len && !this.night); if (this.opt.len && !this.night) { this.ruler.visible = false; const b = this.beds[0], h = this.s.h[0], z0 = -b.L / 2; for (const k in L) if (k[0] === 'r') L[k].on = false; if (!this.lenG) { this.lenG = new T.Group(); this.scene.add(this.lenG); ['#85B9E8', '#C9A87A'].forEach(c => this.lenG.add(mesh(new T.BoxGeometry(4.5, 1.6, 1), new T.MeshStandardMaterial({ color: c, roughness: 1 })))); } [h, b.L].forEach((v, i) => { const q = this.lenG.children[i], x = b.W / 2 + 9 + i * 7; q.scale.z = v; q.position.set(x, 1, z0 + v / 2); this.tag('l' + i, [x + 1, 1.5, z0 + v + 5 + (i ? 0 : v > b.L - 6 && v < b.L + 6 ? 7 : 0)], i ? Math.round(v) + '″' : `${Math.floor(h / 12)}′${h % 12}″`, 'num'); }); }
    if (this.s.room) { const R = this.R, W = M.BEDS[this.s.bed][0], l = M.BEDS[this.s.bed][1], z0 = -l / 2 - 2.8, c = v => v < 0 ? 'bad' : v < 24 ? 'mid' : 'good'; this.tag('w1', [-(R.a / 2 + W / 2) / 2, 2, 12], R.side < 0 ? '✕' : U(R.side), 'gap ' + c(R.side)); this.tag('w2', [(R.a / 2 + W / 2) / 2, 2, 12], R.side < 0 ? '✕' : U(R.side), 'gap ' + c(R.side)); this.tag('w3', [0, 2, z0 + 2.8 + l + R.foot / 2], R.foot < 0 ? '✕' : U(R.foot), 'gap ' + c(R.foot)); }
  }
  ghosts(f) { const g = this.ghost, s = this.s, on = s.vs && !s.side; g.visible = !!on; if (!on) return; const [w, l] = M.BEDS[s.vs], key = s.vs + s.bed; if (g.key !== key) { g.key = key; g.clear(); const y = MH + 9.6, L0 = M.BEDS[s.bed][1], z0 = -L0 / 2, pts = [], r = 3; for (const [cx, cz, a] of [[w / 2 - r, z0 + l - r, 0], [-w / 2 + r, z0 + l - r, 1], [-w / 2 + r, z0 + r, 2], [w / 2 - r, z0 + r, 3]]) for (let q = 0; q <= 5; q++) { const t = (a + q / 5) * Math.PI / 2; pts.push(new T.Vector3(cx + Math.cos(t) * r, y, cz + Math.sin(t) * r)); }
      const curve = new T.CatmullRomCurve3(pts, true, 'catmullrom', 0.02), tube = new T.Mesh(new T.TubeGeometry(curve, 240, 0.55, 6, true), new T.MeshBasicMaterial({ color: '#1E45FF', depthTest: false, transparent: true })); tube.renderOrder = 9; { const [a, c] = M.BEDS[s.bed], q = [[a / 2, z0], [a / 2, z0 + c], [-a / 2, z0 + c], [-a / 2, z0]].map(v => new T.Vector3(v[0], y, v[1])), own = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q.flatMap((v, i) => { const n = q[(i + 1) % 4]; return [0.02, 0.25, 0.5, 0.75, 0.98].map(f => v.clone().lerp(n, f)); }), true, 'catmullrom', 0.02), 200, 0.42, 6, true), new T.MeshBasicMaterial({ color: '#1B2233', depthTest: false, transparent: true })); own.renderOrder = 8; g.add(own); } const sh = new T.Shape(pts.map(p => new T.Vector2(p.x, -p.z))), fill = new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#1E45FF', transparent: true, opacity: 0.08, depthWrite: false })); fill.position.y = y - 0.4; g.add(tube, fill); g.w = w; g.l = l; g.z0 = z0; }
    const [a, c] = M.BEDS[s.bed], nm = this.opt.name || (q => q), near = Math.abs(g.l - c) < 8; this.tag('g0', [near ? g.w * 0.24 : 0, MH + 9, g.z0 + g.l + 0.1], nm(s.vs), 'ghost'); this.tag('g1', [near ? -a * 0.26 : 0, MH + 9, g.z0 + c + 0.1], nm(s.bed), 'ghost own'); }
  tag(id, p, text, cls) { let l = this.labels[id]; if (!l) { const e = document.createElement('span'); this.lab.appendChild(e); l = this.labels[id] = { e }; } l.on = true; l.p = p; if (l.t !== text) { l.t = text; l.e.textContent = text; } const c = 'lb ' + cls; if (l.c !== c) { l.c = c; l.e.className = c; } }
  place() { const w = this.box.clientWidth, h = this.box.clientHeight, v = new T.Vector3(); for (const k in this.labels) { const l = this.labels[k]; if (!l.on) { l.e.style.display = 'none'; continue; } v.set(...l.p).project(this.cam); l.e.style.display = ''; l.e.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px) translate(-50%,-50%)`; } }

  /* camera: as close as it can be with everything in the frame */
  fit(dt) {
    const s = this.s, pts = []; const B = (x0, x1, y0, y1, z0, z1) => { for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) pts.push([x, y, z]); };
    for (const b of this.beds) B(b.to.x - b.to.W / 2 - 3, b.to.x + b.to.W / 2 + 3, 0, 32, -b.to.L / 2 - 3, b.to.L / 2 + (this.beds.length > 1 ? 30 : s.room ? 3 : 19));
    if (s.vs && !s.side) { const [w, l] = M.BEDS[s.vs], z0 = -M.BEDS[s.bed][1] / 2; B(-w / 2, w / 2, 0, 20, z0, z0 + l + 3); } if (s.room) { const R = this.R, z0 = -M.BEDS[s.bed][1] / 2 - 3; B(-R.a / 2 - 3, R.a / 2 + 3, 0, 26, z0, z0 + Math.max(R.b, 90)); }
    const ce = Math.cos(this.pitch), se = Math.sin(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), fw = [-sy * ce, -se, -cy * ce], rt = [cy, 0, -sy], up = [-sy * se, ce, -cy * se], tv = Math.tan(this.cam.fov * Math.PI / 360), W = this.box.clientWidth, H = this.box.clientHeight, [it, ir, ib, il] = this.inset, ah = tv * (H - it - ib) / H, aw = tv * this.cam.aspect * (W - il - ir) / W;
    // find distance and centre so that every corner is inside
    let cx = 0, cyy = 0, D = 100; for (let k = 0; k < 14; k++) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, need = 0; for (const p of pts) { const X = p[0] * rt[0] + p[1] * rt[1] + p[2] * rt[2], Y = p[0] * up[0] + p[1] * up[1] + p[2] * up[2], Z = p[0] * fw[0] + p[1] * fw[1] + p[2] * fw[2] + D; x0 = Math.min(x0, (X - cx) / Z / aw); x1 = Math.max(x1, (X - cx) / Z / aw); y0 = Math.min(y0, (Y - cyy) / Z / ah); y1 = Math.max(y1, (Y - cyy) / Z / ah); } cx += (x0 + x1) / 2 * D * aw; cyy += (y0 + y1) / 2 * D * ah; need = Math.max((x1 - x0) / 2, (y1 - y0) / 2); D *= lerp(1, need, 0.9); }
    D *= 1.03 / this.zoom; const c = this.c || (this.c = { cx, cyy, D }); const k = this.snapCam || this.quick ? 1 : 1 - Math.exp(-dt / 190); this.snapCam = false; if (Math.abs(c.D - D) > 0.2) this.moving = true; c.cx += (cx - c.cx) * k; c.cyy += (cyy - c.cyy) * k; c.D += (D - c.D) * k; this.quick = false;
    const t = [0, 1, 2].map(i => rt[i] * c.cx + up[i] * c.cyy), cam = this.cam; cam.position.set(t[0] - fw[0] * c.D, t[1] - fw[1] * c.D, t[2] - fw[2] * c.D); cam.up.set(...up); cam.lookAt(...t); cam.setViewOffset(W, H, (ir - il) / 2, (ib - it) / 2, W, H); cam.updateProjectionMatrix();
    if (s.room && this.w2) { this.w2.visible = this.yaw < 0.35 ? true : this.yaw < 0.9; this.w3.visible = this.yaw > -0.35; this.w2.visible = this.yaw < 0.35; }
  }
  // a picture of the bed on its own (result card): square, from above
  snap(size, yaw = -0.22, pitch = 1.16) { const keep = { yaw: this.yaw, pitch: this.pitch, w: this.box.clientWidth, h: this.box.clientHeight, inset: this.inset, c: { ...this.c }, a: this.cam.aspect }; const bx = this.box; this.box = { clientWidth: size, clientHeight: size, style: { setProperty() {} } }; this.yaw = yaw; this.pitch = pitch; this.inset = [0, 0, 0, 0]; this.cam.aspect = 1; this.r.setPixelRatio(1); this.r.setSize(size, size, false); this.snapCam = true; const dk = this.dk; this.scene.background.copy(this.day); this.hemi.intensity = 2.05; this.hemi.color.set('#fff'); this.sun.intensity = 1.75; this.sun.color.set('#FFF4E4'); this.ruler.visible = false; this.fit(0); this.r.render(this.scene, this.cam); const cv = document.createElement('canvas'); cv.width = cv.height = size; cv.getContext('2d').drawImage(this.r.domElement, 0, 0); this.ruler.visible = true; this.box = bx; this.yaw = keep.yaw; this.pitch = keep.pitch; this.inset = keep.inset; this.c = keep.c; this.resize(); return cv; }
  destroy() { this.dead = true; this.r.dispose(); }
}
