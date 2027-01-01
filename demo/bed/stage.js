// The 3D picture: a bed, the people and animals in it, a blanket whose colours show who has which part, a ruler at the foot.
// All positions come from model.js / rig.js; nothing here changes a number.
import * as T from './vendor/three.module.min.js?v=fcefc3c3';
import * as M from './model.js?v=fcefc3c3';
import { person, pet, petCaps } from './rig.js?v=fcefc3c3';
import { Human, Animal, ball } from './figures.js?v=fcefc3c3';
import { Pet, Folk, carved, onCarved, isCarved, pending } from './bodies.js?v=fcefc3c3';
import * as L from './look.js?v=fcefc3c3';
import { toes, petBones } from './bones.js?v=fcefc3c3';
import { Ground, Surface, settle, same, skinAll, skinNow, apart } from './settle.js?v=fcefc3c3';

export const COLORS = { p0: '#7DB4E6', p1: '#F2978A', p2: '#8CC9A1', k0: '#F7D26A', k1: '#9ADBD3', c0: '#F0A04B', c1: '#8D99A6', d0: '#C99A62', d1: '#6E8B74' };
const LAND = { p0: '#A9D0F2', p1: '#F8BDB3', p2: '#B5DFC3', k0: '#FBE39B', k1: '#BDEAE4', c0: '#F9C78C', c1: '#C3CBD3', d0: '#E4C79F', d1: '#B2C6B4' };
const V = a => new T.Vector3(a[0], a[1], a[2]), lerp = (a, b, f) => a + (b - a) * f, clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const mat = c => new T.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0 });
const mesh = (g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };

/* ---------- the blanket ---------- */
const NX = 46, NZ = 42;
class Blanket {
  constructor(m) { this.pos = new Float32Array(NX * NZ * 3); this.uv = new Float32Array(NX * NZ * 2); const idx = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; idx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
    this.g = new T.BufferGeometry(); this.g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.g.setAttribute('normal', new T.BufferAttribute(new Float32Array(NX * NZ * 3), 3)); this.g.setAttribute('uv', new T.BufferAttribute(this.uv, 2)); this.uv1 = new Float32Array(NX * NZ * 2); this.g.setAttribute('uv1', new T.BufferAttribute(this.uv1, 2)); this.col = new Float32Array(NX * NZ * 3).fill(1); this.g.setAttribute('color', new T.BufferAttribute(this.col, 3)); this.g.setIndex(idx); this.mesh = mesh(this.g, m); this.mesh.frustumCulled = false;
    this.hem = new T.Mesh(new T.BufferGeometry(), m); this.hem.castShadow = true; this.hem.receiveShadow = true; this.hem.frustumCulled = false; this.hp = new Float32Array(NX * 3); }
  // the cloth rests on the bodies and falls away softly around them; where a cat or dog lies on it (press 1) it is pressed down and
  // hugs the body under it instead (drawing only)
  static height(caps, x, z, press = 0) {
    let s = 0.0001; for (const c of caps) { const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((x - c[0]) * dx + (z - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - c[0] - t * dx, ez = z - c[2] - t * dz, d2 = ex * ex + ez * ez, r = c[6], th = c.top || r, top = c[1] + t * (c[4] - c[1]) + th + 0.9; if (d2 > (r + 14) * (r + 14)) continue; const q = Math.max(0, Math.sqrt(d2) - r * (0.55 + 0.45 * press) - 0.6 * press) / ((r * 0.45 + 4.2) * (1 - press) + 1.0 * press), h = top * Math.exp(-q * q * 1.1), h2 = h * h; s += h2 * h2 * h2; } return 0.7 + Math.pow(s, 1 / 6); }
  // how far past each long side the bodies reach, along the bed (the hanging part of the blanket falls outside them)
  reach(caps, W, L, skin) {
    const n = Math.ceil(L + 12), R = this.rr && this.rr.length === n ? this.rr : (this.rr = new Float32Array(n)), Lf = this.rl && this.rl.length === n ? this.rl : (this.rl = new Float32Array(n)); R.fill(W / 2 + 0.6); Lf.fill(W / 2 + 0.6);
    // the drawn skin, where it is known: the outermost cells with a body in them, per inch along the bed
    if (skin) { const { nx, nz, x0, z0, C, h } = skin; for (let jz = 0; jz < nz; jz++) { const zi = Math.round(z0 + jz * C); if (zi < 0 || zi >= n) continue; for (let ix = 0; ix < nx; ix++) { if (h[jz * nx + ix] <= 0.05) continue; const x = x0 + ix * C; if (x > R[zi] - 1.4) R[zi] = x + 1.4; if (-x > Lf[zi] - 1.4) Lf[zi] = -x + 1.4; } } }
    for (const c of caps) { const r = c[6] + 0.9; for (let k = 0; k <= 6; k++) { const t = k / 6, x = c[0] + (c[3] - c[0]) * t, z = c[2] + (c[5] - c[2]) * t; if (Math.abs(x) + r < W / 2 + 0.6) continue;
      for (let i = Math.max(0, Math.floor(z - r)); i <= Math.min(n - 1, Math.ceil(z + r)); i++) { const e = r * r - (i - z) * (i - z); if (e <= 0) continue; const w = Math.sqrt(e); if (x + w > R[i]) R[i] = x + w; if (-x + w > Lf[i]) Lf[i] = -x + w; } } }
    for (const A of [R, Lf]) for (let p = 0; p < 2; p++) for (let i = 1; i < n - 1; i++) A[i] = Math.max(A[i], (A[i - 1] + A[i + 1]) / 2 - 0.15);
    // and past the foot end, per inch across (a sleeper's toes over the end: the blanket falls past them)
    const m = Math.ceil(W + 2), Fz = this.rf && this.rf.length === m ? this.rf : (this.rf = new Float32Array(m)); Fz.fill(L + 0.6);
    if (skin) { const { nx, nz, x0, z0, C, h } = skin; for (let ix = 0; ix < nx; ix++) { const xi = Math.round(x0 + ix * C + W / 2 + 1); if (xi < 0 || xi >= m) continue; for (let jz = nz - 1; jz >= 0; jz--) { if (h[jz * nx + ix] <= 0.05) continue; const zz = z0 + jz * C + 1.4; if (zz > Fz[xi]) Fz[xi] = zz; break; } } }
    for (let p = 0; p < 2; p++) for (let i = 1; i < m - 1; i++) Fz[i] = Math.max(Fz[i], (Fz[i - 1] + Fz[i + 1]) / 2 - 0.15);
    this.foot = x => { const i = clamp(x + W / 2 + 1, 0, m - 1.001), k = i | 0, f = i - k; return Fz[k] * (1 - f) + Fz[k + 1] * f; };
    return (z, sg) => { const A = sg > 0 ? R : Lf, i = clamp(z, 0, n - 1.001), k = i | 0, f = i - k; return A[k] * (1 - f) + A[k + 1] * f; };
  }
  set(caps, W, L, bl, top, pair, pets = [], skin = null, raw = null, over = null) {
    // what the cloth must clear: the skin grown by its cell size; beside a body, under a cat or dog (pressed), tighter, so it does
    // not hold the animal off (over a body it stays, so toes and knees stay covered)
    const sk = (x, z, p) => raw && p > 0 && !(over && over.at(x, z) > 0.5) ? lerp(skin.at(x, z), raw.at(x, z), p) : skin.at(x, z);
    const P = this.pos, U = this.uv, U1 = this.uv1, Cc = this.col, hang = 9, reach = this.reach(caps, W, L, skin); if (!this.pr) this.pr = new Float32Array(NX * NZ); let o = 0, u = 0, u1 = 0, cc = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const fx = i / (NX - 1), fz = j / (NZ - 1), x = lerp(-W / 2 - hang, W / 2 + hang, fx) + bl.dx * (1 - fz * 0.4), edge = top + lerp(bl.tl, bl.tr, smooth((x + W / 2) / W)) + Math.sin(fx * 9 + 1) * 0.8, z = lerp(edge, L + hang, fz);
      const fe = this.foot(clamp(x, -W / 2, W / 2)), cz = Math.min(z, fe), side = reach(cz, Math.sign(x) || 1), cx = clamp(x, -side, side), ox = Math.abs(x) - side, oz = z - fe;
      // a cat or dog on the cloth: how close (shade under it, and the cloth pressed down under it)
      let e = 99; for (const c of pets) { const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((cx - c[0]) * dx + (cz - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; e = Math.min(e, Math.hypot(cx - c[0] - t * dx, cz - c[2] - t * dz) - c[6]); }
      const pr = 1 - smooth((e - 1.5) / 5), pt = 1 - smooth((e + 0.5) / 2.5); this.pr[j * NX + i] = pr;
      let y = skin && pr > 0 ? lerp(Blanket.height(caps, cx, cz), Math.max(0.9, sk(cx, cz, pt) + 0.7), pr) : Blanket.height(caps, cx, cz, pr) + Math.sin(cx * 0.33 + cz * 0.12) * Math.sin(cz * 0.21 - cx * 0.05) * 0.35; if (pair) y = Math.max(0.5, y - 5 * Math.exp(-cx * cx / 4));
      if (skin && Math.abs(cx) < W / 2 + 1 && cz < fe + 0.01) y = Math.max(y, sk(cx, cz, pt) + 0.7);
      let X = cx, Z = cz; if (ox > 0) { y -= ox; X += Math.sign(x) * (0.5 + ox * 0.1 + Math.sin(z * 0.4) * 0.35); } if (oz > 0) { y -= oz; Z += 0.5 + oz * 0.1 + Math.sin(x * 0.4) * 0.35; } if (j === 0) y -= 0.5; else if (j === 1) y += 0.35;
      y = Math.max(y, -9); P[o++] = X; P[o++] = y; P[o++] = Z; U[u++] = (cx + W / 2) / W; U[u++] = cz / L; U1[u1++] = x; U1[u1++] = z;
      const sh = e < 3.5 ? 0.62 + 0.38 * smooth((e + 0.5) / 4) : 1, ao = j === 0 ? 0.86 : 1; Cc[cc++] = sh * ao; Cc[cc++] = sh * ao; Cc[cc++] = sh * ao;
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.uv.needsUpdate = true; this.g.attributes.uv1.needsUpdate = true; this.g.attributes.color.needsUpdate = true; this.g.computeVertexNormals();
    // the top hem: a rolled edge, so the duvet has a thickness
    const pts = []; for (let i = 0; i < NX; i++) { const k = i * 3, n = (NX + i) * 3; const hx = (P[k] + P[n]) / 2, hz = (P[k + 2] + P[n + 2]) / 2; const hp = Math.max(this.pr[i], this.pr[NX + i]); let hy = (P[k + 1] + P[n + 1]) / 2 + 0.25 - 0.85 * hp;
      const sh = (x, z) => sk(x, z, hp);
      if (skin && Math.abs(hx) < W / 2 + 6) hy = Math.max(hy, sh(hx, hz - 1.15) + 0.9, sh(hx, hz) + 1.3, sh(hx, hz + 1.15) + 0.9, sh(hx - 1.2, hz) + 0.9, sh(hx + 1.2, hz) + 0.9, sh(hx, hz - 0.65) + 1.2, sh(hx, hz + 0.65) + 1.2, sh(hx - 0.65, hz) + 1.2, sh(hx + 0.65, hz) + 1.2); pts.push(new T.Vector3(hx, hy, hz)); }
    this.hem.geometry.dispose(); const hg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, 1.15, 8, false), hu = hg.attributes.uv; for (let i = 0; i < hu.count; i++) hu.setXY(i, clamp((hg.attributes.position.getX(i) + W / 2) / W, 0, 1), 0.02); hg.setAttribute('uv1', hu.clone()); hg.setAttribute('color', new T.BufferAttribute(new Float32Array(hu.count * 3).fill(0.97), 3)); this.hem.geometry = hg;
  }
}

/* ---------- one bed with everything on it ---------- */
const TX = 80; const MH = 11;
const rounded = (w, l, h, r) => { const s = new T.Shape(), a = w / 2 - r, b = l / 2 - r; s.absarc(a, b, r, 0, 1.5708); s.absarc(-a, b, r, 1.5708, 3.1416); s.absarc(-a, -b, r, 3.1416, 4.7124); s.absarc(a, -b, r, 4.7124, 6.2832); const bv = Math.min(1.6, h * 0.3), g = new T.ExtrudeGeometry(s, { depth: h - 2 * bv, bevelEnabled: true, bevelSize: bv, bevelOffset: -bv, bevelThickness: bv, bevelSegments: 4, curveSegments: 6 }); g.rotateX(Math.PI / 2); g.translate(0, -bv, 0); return g; };
// an upright rounded panel (headboard), and the piping around the mattress edges
const upright = (w, h, d, r) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, 1.5708); s.absarc(-a, b, r, 1.5708, 3.1416); s.absarc(-a, -b, r, 3.1416, 4.7124); s.absarc(a, -b, r, 4.7124, 6.2832); const g = new T.ExtrudeGeometry(s, { depth: d - 1.6, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, -(d - 1.6) / 2); return g; };
const piping = (w, l, r, ys) => { const gs = ys.map(y => { const p = new T.CurvePath(), a = w / 2 - r, b = l / 2 - r, arc = (cx, cz, t0) => new T.EllipseCurve(cx, cz, r, r, t0, t0 + Math.PI / 2); const pts = []; for (const [cx, cz, t0] of [[a, b, 0], [-a, b, Math.PI / 2], [-a, -b, Math.PI], [a, -b, Math.PI * 1.5]]) for (const v of arc(cx, cz, t0).getPoints(6)) pts.push(new T.Vector3(v.x, y, v.y)); return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 80, 0.42, 6, true); }); const g = gs[0]; if (gs[1]) { const all = [g, gs[1]], pos = [], nor = [], idx = []; let off = 0; for (const q of all) { pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); idx.push(...q.index.array.map(i => i + off)); off += q.attributes.position.count; } const m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); m.setIndex(idx); return m; } return g; };
// a pillow: a squared-off cushion, thinner at the seams; unit size, scaled per sleeper
let pg = null; const pillowGeo = () => pg || (pg = (() => { const g = new T.SphereGeometry(1, 40, 24), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const l = Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(z), 4), 0.25) || 1, q = Math.hypot(x, z) / l; x *= q; z *= q; const e = Math.pow(Math.abs(x), 3) + Math.pow(Math.abs(z), 3); y *= Math.max(0.12, 1 - 0.62 * e); y += 0.05 * Math.sin(x * 9) * Math.sin(z * 7) * (1 - e); P.setXYZ(i, x * 0.98, y, z * 0.98); } g.computeVertexNormals(); return g; })());
class Bed {
  constructor() {
    this.g = new T.Group(); this.top = new T.Group(); this.g.add(this.top); this.top.position.y = MH + 9; this.fig = {}; this.cur = {}; this.mv = {}; this.W = 0; this.L = 0;
    this.data = new Uint8Array(TX * TX * 4).fill(255); this.f = new Float32Array(TX * TX * 3).fill(255); this.tex = new T.DataTexture(this.data, TX, TX); this.tex.colorSpace = T.SRGBColorSpace; this.tex.magFilter = this.tex.minFilter = T.LinearFilter;
    const qn = L.quilt().clone(); qn.needsUpdate = true; qn.channel = 1; qn.repeat.set(1 / 18, 1 / 18); this.cloth = new T.MeshPhysicalMaterial({ map: this.tex, normalMap: qn, normalScale: new T.Vector2(0.7, 0.7), roughness: 0.93, sheen: 0.7, sheenColor: new T.Color('#FFFFFF'), sheenRoughness: 0.8, envMapIntensity: 0.55, vertexColors: true, side: T.DoubleSide }); this.blanket = new Blanket(this.cloth); this.top.add(this.blanket.mesh, this.blanket.hem);
    this.sheet = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: this.tex, roughness: 1, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -1 })); this.sheet.receiveShadow = true; { const u = this.sheet.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); } this.top.add(this.sheet);
    const tx = (f, r) => { const t = f().clone(); t.needsUpdate = true; t.repeat.set(...r); return t; };
    this.white = new T.MeshPhysicalMaterial({ color: '#FBFAF7', normalMap: tx(L.diamonds, [1 / 10, 1 / 10]), normalScale: new T.Vector2(0.5, 0.5), roughness: 0.88, sheen: 0.5, sheenColor: new T.Color('#FFFFFF'), envMapIntensity: 0.6 });
    this.pillowM = new T.MeshPhysicalMaterial({ color: '#FFFFFF', normalMap: tx(L.weave, [3, 3]), normalScale: new T.Vector2(0.6, 0.6), roughness: 0.9, sheen: 0.8, sheenColor: new T.Color('#FFFFFF'), sheenRoughness: 0.7, envMapIntensity: 0.6 });
    this.wood = new T.MeshStandardMaterial({ color: '#FFFFFF', map: tx(L.oak, [1 / 40, 1 / 40]), normalMap: tx(L.oakN, [1 / 40, 1 / 40]), normalScale: new T.Vector2(0.4, 0.4), roughness: 0.55, envMapIntensity: 0.8 });
    this.uph = new T.MeshPhysicalMaterial({ color: '#FFFFFF', map: tx(L.linen, [1 / 14, 1 / 14]), normalMap: tx(L.channels, [1 / 7, 1 / 30]), normalScale: new T.Vector2(0.9, 0.9), roughness: 0.95, sheen: 0.6, sheenColor: new T.Color('#F5EEE4'), envMapIntensity: 0.5 });
    this.pipe = mesh(new T.BufferGeometry(), new T.MeshPhysicalMaterial({ color: '#EAE4DA', roughness: 0.8, sheen: 0.4 })); this.legs = [0, 1, 2, 3].map(() => mesh(new T.CylinderGeometry(1.1, 0.8, 4.6, 14), this.wood)); this.g.add(this.pipe, ...this.legs);
    this.rug = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: L.floor(), alphaMap: L.fade(), transparent: true, depthWrite: false, roughness: 0.62, envMapIntensity: 0.5 })); this.rug.renderOrder = -1; this.rug.receiveShadow = true; this.g.add(this.rug);
    this.blob = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: L.blob(), color: '#000000', transparent: true, opacity: 0.32, depthWrite: false })); this.blob.renderOrder = 1; this.g.add(this.blob); this.gap = mesh(new T.BoxGeometry(1, 1, 1), mat('#6E6250')); this.gap2 = mesh(this.gap.geometry, this.gap.material); this.g.add(this.gap, this.gap2); this.matt = mesh(new T.BufferGeometry(), this.white); this.frame = mesh(new T.BufferGeometry(), this.wood); this.headb = mesh(new T.BufferGeometry(), this.uph); this.g.add(this.matt, this.frame, this.headb); this.pil = [];
    this.bl = { tl: 0, tr: 0, dx: 0 }; this.seg = {};
  }
  size(W, L) {
    this.gap.visible = this.gap2.visible = this.pair = M.PAIRS.includes(this.id); this.gap.scale.set(0.9, MH + 3.4, L + 2.8); this.gap.position.set(0, MH + 9.15 - (MH + 3.4) / 2, 0); this.gap2.scale.set(0.9, 30.2, 2); this.gap2.position.set(0, 17, -L / 2 - 1.8);
    if (W === this.W && L === this.L) return; this.W = W; this.L = L; for (const m of [this.matt, this.frame, this.headb]) m.geometry.dispose();
    this.matt.geometry = rounded(W, L, MH, 3); this.matt.position.set(0, MH + 9, 0); this.frame.geometry = rounded(W + 2.4, L + 2.4, 5.5, 3); this.frame.position.set(0, 9.6, 0);
    this.headb.geometry = upright(W + 2.4, 30, 3, 1.4); this.headb.position.set(0, 17, -L / 2 - 2.4); this.pipe.geometry.dispose(); this.pipe.geometry = piping(W, L, 3, [MH + 9 - 0.2, 9 + 0.5]);
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b], i) => this.legs[i].position.set(a * (W / 2 - 2), 2.3, b * (L / 2 - 2))); this.rug.scale.set(W * 2.6 + 60, 1, L * 2.2 + 40); this.rug.position.set(0, 0.05, 8); this.blob.scale.set(W + 14, 1, L + 14); this.blob.position.set(0, 0.2, 0); this.sheet.scale.set(W - 2.4, 1, L - 2.4); this.sheet.position.set(0, 0.12, 0); this.top.children.forEach(() => 0);
  }
  // a carved body has arrived: the stand-in figures of that kind are replaced (same joints, same pose)
  swap() { let n = 0; for (const k in this.fig) { const F = this.fig[k]; if (isCarved(F) || !carved(F.w)) continue; this.top.remove(F.g); F.g.traverse(o => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); delete this.fig[k]; n++; } if (n) this.people(this.who); return n; }
  // who sleeps here; keeps the figures that stay
  people(who) {
    const ids = new Set(who.map(w => w.id + (w.size || '')));
    for (const k in this.fig) if (!ids.has(k)) { this.top.remove(this.fig[k].g); this.fig[k].g.traverse(o => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); delete this.fig[k]; delete this.cur[k]; delete this.mv[k]; }
    this.who = who; for (const w of who) { const k = w.id + (w.size || ''); if (!this.fig[k]) { const cb = carved(w); this.fig[k] = w.kind === 'person' || w.kind === 'kid' ? (cb ? new Folk(w, COLORS[w.id], cb) : new Human(w, COLORS[w.id])) : cb ? new Pet(w, cb) : new Animal(w); this.fig[k].fresh = true; this.top.add(this.fig[k].g); } this.fig[k].w = w; }
    const n = who.filter(w => w.kind === 'person' || w.kind === 'kid').length; while (this.pil.length < n) { const p = mesh(pillowGeo(), this.pillowM); this.pil.push(p); this.top.add(p); } while (this.pil.length > n) this.top.remove(this.pil.pop());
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
const HEMI = 0.55, SUN = 3.0;
// the blanket also covers the drawn hands, which reach past the wrist (only the drawing: the count uses rig.js)
// carved feet point their toes up (on the back) or forward: a capsule from the ankle along the foot keeps them under the blanket
function footCap(a, f, h, up) { const k = a[2], e = a[1], l = Math.hypot(k[0] - e[0], k[1] - e[1], k[2] - e[2]) || 1, s = h * 0.02 / l, t = h * 0.075; return [k[0], k[1] + up, k[2], k[0] + f[0] * t + (k[0] - e[0]) * s, k[1] + up + f[1] * t + (k[1] - e[1]) * s, k[2] + f[2] * t + (k[2] - e[2]) * s, h * 0.026]; }
// a bent knee of the carved legs is a little rounder than the counting capsules: a ball there keeps it under the cloth
function kneeCap(a, h, up) { const k = a[1]; return [k[0], k[1] + up, k[2], k[0], k[1] + up, k[2], h * 0.05]; }
function handCap(a, h, up) { const w = a[2], e = a[1], l = Math.hypot(w[0] - e[0], w[1] - e[1], w[2] - e[2]) || 1, k = h * 0.1 / l; return [w[0], w[1] + up, w[2], w[0] + (w[0] - e[0]) * k, w[1] + up + (w[1] - e[1]) * k, w[2] + (w[2] - e[2]) * k, h * 0.032]; }
export class Stage {
  constructor(box, opt = {}) {
    this.box = box; this.opt = opt; this.now = 0; this.yaw = opt.yaw ?? -0.32; this.pitch = opt.pitch ?? 0.95; this.y0 = this.yaw; this.p0 = this.pitch; this.beds = [new Bed()]; this.beds[0].main = true; onCarved(() => { let n = 0; for (const b of this.beds) n += b.swap(); if (n) { this.dirty = 2; this.kick(); } }); this.dirty = 2; this.night = null; this.inset = opt.inset || [0, 0, 0, 0]; this.zoom = 1;
    const r = this.r = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 0.86;
    this.cv = r.domElement; box.appendChild(this.cv); this.lab = document.createElement('div'); this.lab.className = 'labs'; this.lab.setAttribute('aria-hidden', 'true'); box.appendChild(this.lab); this.labels = {};
    const s = this.scene = new T.Scene(); this.day = new T.Color(opt.bg || '#FBF9F5'); this.dark = new T.Color('#A3B8D6'); s.background = this.day.clone(); this.cam = new T.PerspectiveCamera(24, 1, 20, 3000);
    s.environment = L.environment(r); s.environmentIntensity = 0.5; this.hemi = new T.HemisphereLight('#FFFFFF', '#EFE4D6', HEMI); this.sun = new T.DirectionalLight('#FFF4E4', SUN); this.sun.castShadow = true; this.sun.shadow.mapSize.set(L.Q.shadow, L.Q.shadow); this.sun.shadow.radius = 6; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.6; s.add(this.hemi, this.sun, this.sun.target);
    this.floor = new T.Mesh(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: '#7A6A58', opacity: 0.2 })); this.floor.receiveShadow = true; s.add(this.floor);
    s.add(this.beds[0].g); this.ruler = new T.Group(); s.add(this.ruler); this.rs = {}; this.ghost = new T.Group(); s.add(this.ghost); this.roomG = new T.Group(); s.add(this.roomG); this.breath = 0;
    this.drag(); this.vis = true; new IntersectionObserver(e => { this.vis = e[0].isIntersecting; if (this.vis) this.kick(); }, { rootMargin: '60px' }).observe(box); new ResizeObserver(() => this.resize()).observe(box); this.resize();
    document.addEventListener('visibilitychange', () => this.kick()); this.still = opt.still || matchMedia('(prefers-reduced-motion: reduce)').matches; this.last = performance.now(); this.kick();
  }
  // resolves once every carved body asked for so far has arrived and replaced its stand-in (for stills and tests)
  ready() { return pending().then(() => new Promise(r => requestAnimationFrame(() => r()))); }
  kick() { if (!this.raf && !this.busy) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
  drag() {
    const c = this.cv; let on = null; c.style.touchAction = 'pan-y'; c.addEventListener('pointerdown', e => { on = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch }; if (e.pointerType === 'mouse') c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (!on) return; const dx = e.clientX - on.x, dy = e.clientY - on.y; if (Math.abs(dx) + Math.abs(dy) > 5 && !this.touched) { this.touched = true; this.opt.onDrag && this.opt.onDrag(); } this.yaw = clamp(on.yaw - dx * 0.006, -1.25, 1.25); if (e.pointerType === 'mouse') this.pitch = clamp(on.pitch + dy * 0.005, 0.42, 1.5); this.dirty = 2; this.kick(); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(k, () => { on = null; });
  }
  view(yaw, pitch) { this.toV = { yaw, pitch }; this.kick(); }
  resize() { const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; const pr = Math.min(this.opt.maxPR || (L.Q.lo ? 1.5 : 2), devicePixelRatio || 1, this.slowPR || 9);   /* phones and slow machines draw fewer pixels */ this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.dirty = 2; this.snapCam = true; this.kick(); }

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

  // shaders compiled before the first frame, in parallel where the browser can: the page does not freeze while they build
  warmup() { if (!this.r.compileAsync) return Promise.resolve(); this.paused = true; const done = () => { this.paused = false; this.kick(); };
    return Promise.race([this.r.compileAsync(this.scene, this.cam).catch(() => { }), new Promise(r => setTimeout(r, 2500))]).then(done); }
  tick(ts) {
    this.raf = 0; if (!this.vis || document.hidden || this.dead || this.paused) return; const dt = Math.max(0, Math.min(60, ts - this.last)); const idle = !this.night && !this.moving && !this.toV && !this.dirty;
    if (idle && ts - this.last < 38) { this.raf = requestAnimationFrame(t => this.tick(t)); return; } this.last = ts; this.now += dt; this.busy = true; this.opt.onFrame && this.opt.onFrame(dt); const w0 = performance.now(); this.inTick = true; this.frame(dt); this.inTick = false; this.workMs = performance.now() - w0; this.busy = false;
    if (!idle && !this.slowPR && this.now > 3000 && dt > 0) { this.fn = (this.fn || 0) + 1; this.fs = (this.fs || 0) + dt; if (this.fn === 45 && this.fs / 45 > 45 && (devicePixelRatio || 1) > 1) { this.slowPR = 1; this.resize(); } }   /* still under ~22 fps while moving: one pixel per point */
    this.raf = this.still && idle ? 0 : requestAnimationFrame(t => this.tick(t));
  }
  frame(dt) {
    const now = this.now; this.moving = false; if (this.dirty) this.dirty--;
    if (this.toV) { const k = 1 - Math.exp(-dt / 160); this.yaw += (this.toV.yaw - this.yaw) * k; this.pitch += (this.toV.pitch - this.pitch) * k; if (Math.abs(this.toV.yaw - this.yaw) + Math.abs(this.toV.pitch - this.pitch) < 0.004) this.toV = null; }
    const f = this.quick ? 1 : smooth((now - this.bt) / 520); if (f < 1) this.moving = true;
    const mL = Math.max(...this.beds.map(b => b.to.L)); for (const b of this.beds) { b.g.position.z = this.beds.length > 1 ? (b.to.L - mL) / 2 : 0; b.size(lerp(b.from.W, b.to.W, f), lerp(b.from.L, b.to.L, f)); b.g.position.x = lerp(b.from.x, b.to.x, f); this.sleep(b, now, dt); }
    this.light(); this.rulers(dt, f); this.ghosts(f); this.fit(dt); this.r.render(this.scene, this.cam); this.place();
  }
  relabel() { if (this.busy || this.dead) return; this.rulers(0, 1); this.place(); }   // label text in the new language now, even while the picture is scrolled away and not drawn
  sleep(b, now, dt) {
    const n = b === this.beds[0] ? this.night : null, L = b.L, W = b.W; b.top.position.z = -L / 2; b.sheet.position.z = L / 2;
    // now and then somebody turns over in their own strip
    if (!n && !this.still && now > this.nextIdle && b === this.beds[this.beds.length - 1]) { this.nextIdle = now + 2600 + Math.random() * 3000; const q = this.beds[0].who.filter(w => w.kind === 'person' || w.kind === 'kid'), w = q[Math.floor(Math.random() * q.length)]; if (w) for (const c of this.beds) { const l = c.lanes.find(y => y.id === w.id), was = c.mv[w.id] ? c.mv[w.id].b : c.cur[w.id], fl = was.ro > 0 ? -1 : 1, p = M.fitPerson(w, l.x0 - (w.kind === 'kid' ? 3 : 0), l.x1 + (w.kind === 'kid' ? 3 : 0), was.pose === 'back' || was.pose === 'belly' ? ['side'] : [fl > 0 ? 'belly' : 'back'], fl, c.L); c.go(w.id, p, now, 900); } }
    const caps = [], all = [], petc = []; let k = 0; const heads = [];
    for (const w of b.who) { const key = w.id + (w.size || ''), F = b.fig[key]; let p;
      if (n) p = M.sample(n, w, this.nt, this.nd || 0.2); else { const m = b.mv[w.id]; const q = m ? clamp((now - m.t) / m.ms, 0, 1) : 1; p = m ? M.tween(m.a, m.b, q, w) : b.cur[w.id]; if (q < 1) this.moving = true; p.pose = m ? m.b.pose : p.pose; }
      b.cur[w.id] = p; F.p = p; if (w.kind === 'person' || w.kind === 'kid') { F.set(p, Math.sin(now * 0.0021 + (k += 2))); const c = M.capsOf(w, p); const up = p.lift ? p.lift * 2.5 : 0; c.forEach(q => q.tag !== 'head' && caps.push(up ? Object.assign(q.slice(), { 1: q[1] + up, 4: q[4] + up, top: q.top }) : q)); if (isCarved(F)) { for (const a of [F.j.armL, F.j.armR]) caps.push(handCap(a, w.d.h, up)); for (const a of [F.j.legL, F.j.legR]) caps.push(footCap(a, toes(F.j, a), w.d.h, up), kneeCap(a, w.d.h, up)); } all.push(c); heads.push([F.j.head, w, p]); } else { const c = M.capsOf(w, p); all.push(c); const o = F.off || [0, 0]; for (const q of c) if (!q.tail) petc.push(o[0] || o[1] ? Object.assign(q.slice(), { 0: q[0] + o[0], 2: q[2] + o[1], 3: q[3] + o[0], 5: q[5] + o[1] }) : q); } }   // (the cloth is pressed where the animal is drawn: its capsules moved by the offset it is drawn at, settle.js)
    b.pil.forEach((p, i) => { const [h, w] = heads[i], wd = w.kind === 'kid' ? 7 : 11; p.position.x += (h[0] - p.position.x) * (this.quick ? 1 : 0.12); p.position.y = 2; p.position.z = 9.5; p.scale.set(Math.min(wd, W / 2 / Math.max(1, heads.length) * 0.98), 2.9, w.kind === 'kid' ? 5.5 : 8); });
    const bl = n ? M.blanketAt(n, this.nt) : { tl: 0, tr: 0, dx: 0 }, e = this.quick ? 1 : 1 - Math.exp(-dt / 160); for (const q in b.bl) b.bl[q] += ((bl[q] || 0) - b.bl[q]) * (n ? 1 : e);
    // the drawn skin of the sleepers, seen from above: the blanket never dips below it (drawing only)
    // (on a slow device, see below: a frame between two fits keeps the animals' fits of the last one, unless one walks)
    const pk = b.pk || (b.pk = { k: 1, n: 0, pet: 0, work: 0, avg: 0 }), pets0 = b.who.filter(w => w.kind === 'cat' || w.kind === 'dog'), kk = this.forceK || pk.k; let skipPets = !this.quick && (this.inTick || this.forceK) && kk > 1 && pets0.length && (++pk.n % kk) !== 0 && pets0.every(w => { const F = b.fig[w.id + (w.size || '')], C = F.cache; return C && C.jr && !(Math.abs(F.p.sw || 0) > 0.02) && !(F.wkHold > 0); });   // (a walking one is fitted every frame: its steps change what is under its paws)
    const HB = b.hb || (b.hb = new Ground()), HG = b.hg || (b.hg = new Ground()), HF = b.hf || (b.hf = Object.assign(new Ground(), { C: 0.25 })); let skins = 0; HB.reset(W, L); HF.reset(W, L);
    for (const w of b.who) { if (w.kind !== 'person' && w.kind !== 'kid') continue; const F = b.fig[w.id + (w.size || '')]; if (!isCarved(F)) continue; for (const m of F.P.hair ? [F.mesh, F.P.hair] : [F.mesh]) { const q = skinNow(m, F.g.position.y).pos; HB.splat(q); HF.splat(q); } skins++; }
    // (the skin grown by 1, 3 and 5 cells: each from the one before, the same maps)
    const G1 = skins ? HB.grow(1, b.hg1 || (b.hg1 = new Ground())) : null, G3 = skins ? G1.grow(2, b.hg2 || (b.hg2 = new Ground())) : null, G5 = skins ? G3.grow(2, HG) : null;
    b.blanket.set(caps, W, L, b.bl, Math.min(...b.who.filter(w => w.kind === 'person').map(w => w.h * 0.36)) + 2, b.pair, petc, G5, G3, G1);
    // the carved cats and dogs onto what is under them: bed, blanket, pillows, and one another (settle.js; drawing only)
    const G = b.ground || (b.ground = Object.assign(new Ground(), { C: 0.25 })), beasts = b.who.filter(w => (w.kind === 'cat' || w.kind === 'dog') && isCarved(b.fig[w.id + (w.size || '')]));
    // the last fit of an animal, moved with its pose since (far: how far its joints went, inches)
    const moved = (F, w) => { const C = F.cache, j1 = pet(F.cu ? { ...F.p, cu: F.p.cu + F.cu } : F.p, w.d), o1 = F.off || [0, 0], A = [...j1.spine, j1.neck, j1.head, ...j1.legs.flat(), ...j1.tail], R = C.jr; let far = 0;
      for (let q = 0; q < 26; q++) far = Math.max(far, Math.abs(A[q][0] + o1[0] - R[q][0]), Math.abs(A[q][1] - R[q][1]), Math.abs(A[q][2] + o1[1] - R[q][2]));
      return { far, J: () => { const K = C.K || (C.K = [...C.J.spine, C.J.neck, C.J.head, ...C.J.legs.flat(), ...C.J.tail]), put = q => [K[q][0] + A[q][0] + o1[0] - R[q][0], K[q][1] + A[q][1] - R[q][1], K[q][2] + A[q][2] + o1[1] - R[q][2]];
        return { ...j1, spine: [0, 1, 2, 3, 4, 5].map(put), neck: put(6), head: put(7), legs: [0, 1, 2, 3].map(l => [0, 1, 2].map(m => put(8 + l * 3 + m))), tail: [20, 21, 22, 23, 24, 25].map(put) }; } }; };
    // on a slow device (frames that would take over 20 ms with every animal fitted each frame) the animals are fitted every k-th
    // frame, all together, and in between keep their last fit, moved with their pose; a fast one fits every frame
    // (and only while nothing under it moved since: the blanket and its edge round it, the sleepers' skin under its joints)
    const bpos = b.blanket.mesh.geometry.attributes.position.array, hpos = b.blanket.hem.geometry.attributes.position.array, joints = J => [...J.spine, J.neck, J.head, ...J.legs.flat(), ...J.tail];
    const calm = F => { const K = joints(F.cache.J); if (!F.hfRef || !b.blRef || b.blRef.length !== bpos.length || b.hmRef.length !== hpos.length) return false; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let q = 0; q < 26; q++) { const v = K[q]; x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); z0 = Math.min(z0, v[2]); z1 = Math.max(z1, v[2]); if (Math.abs((skins ? HF.at(v[0], v[2]) : 0) - F.hfRef[q]) > 0.1) return false; }
      x0 -= 6; x1 += 6; z0 -= 6; z1 += 6; for (const [P, R] of [[bpos, b.blRef], [hpos, b.hmRef]]) for (let i = 0; i < P.length; i += 3) if (P[i] > x0 && P[i] < x1 && P[i + 2] > z0 && P[i + 2] < z1 && Math.abs(P[i + 1] - R[i + 1]) > 0.1) return false; return true; };
    if (skipPets && !beasts.every(w => calm(b.fig[w.id + (w.size || '')]))) skipPets = false;
    if (skipPets) for (const w of beasts) { const F = b.fig[w.id + (w.size || '')]; k += 2; F.place(moved(F, w).J(), Math.sin(now * 0.0032 + (F.kb || k))); }
    const tp0 = performance.now();
    if (beasts.length && !skipPets) { G.reset(W, L); const bm = b.blanket.mesh.geometry, hm = b.blanket.hem.geometry; G.add(bm.attributes.position.array, bm.index.array);
      // (the rolled edge apart: where it lies on a sleeper and hangs over an animal, the animal is under it, not in it)
      const SX = b.sx || (b.sx = new Surface()), SH = b.sh || (b.sh = new Surface()); SX.reset(W, L, (bm.index.count + b.pil.reduce((a, pl) => a + pl.geometry.index.count, 0)) / 3); SX.add(bm.attributes.position.array, bm.index.array); SH.reset(W, L, hm.index.count / 3); SH.add(hm.attributes.position.array, hm.index.array);
      for (const pl of b.pil) { const gp = pl.geometry.attributes.position.array, q = b.pp && b.pp.length === gp.length ? b.pp : (b.pp = new Float32Array(gp.length)); for (let i = 0; i < gp.length; i += 3) { q[i] = gp[i] * pl.scale.x + pl.position.x; q[i + 1] = gp[i + 1] * pl.scale.y + pl.position.y; q[i + 2] = gp[i + 2] * pl.scale.z + pl.position.z; } G.add(q, pl.geometry.index.array); SX.add(q, pl.geometry.index.array); }
      // the sleepers' drawn skin: where the blanket does not cover them, an animal lies on them, not in them
      const HF1 = skins ? HF.grow(1, b.hf1 || (b.hf1 = new Ground())) : null; if (skins) { const H = G.h, S2 = HF1.h; for (let i = 0; i < H.length; i++) if (S2[i] > H[i]) H[i] = S2[i]; }
      // the smaller animal lies first and the bigger one against it (its paws may rest on it); one that is walking steps over the others
      // (walking: its step swings; the swing passes through nothing mid-stride, so a step a few frames ago still counts)
      const wkOn = new Map(beasts.map(w => { const F = b.fig[w.id + (w.size || '')], on = Math.abs(F.p.sw || 0) > 0.02; F.wkHold = on ? 2 : this.quick ? 0 : Math.max(0, (F.wkHold || 0) - 1); return [w, on || F.wkHold > 0]; }));
      const walk = w => wkOn.get(w), box = w => { const j = pet(b.fig[w.id + (w.size || '')].p, w.d); let a = 1e9, c = -1e9, e = 1e9, f = -1e9; for (const q of [...j.spine, j.head, ...j.legs.flat(), ...j.tail]) { a = Math.min(a, q[0]); c = Math.max(c, q[0]); e = Math.min(e, q[2]); f = Math.max(f, q[2]); } const m = w.d.H * 0.4 + 9; return [a - m, c + m, e - m, f + m]; };
      // the animals already placed, in a map of their own (G is the rest): what one lies on is the higher of the two
      const PG = b.pg || (b.pg = Object.assign(new Ground(), { C: 0.25 })), PW = b.pw || (b.pw = new Ground()), PS = b.ps || (b.ps = Object.assign(new Ground(), { C: 0.25 })); PG.reset(W, L); PW.reset(W, L); PS.reset(W, L); const PW2 = b.pw2 || (b.pw2 = new Ground()); PW2.reset(W, L); const PX = b.px || (b.px = Object.assign(new Surface(), { C: 0.5 })); PX.reset(W, L, beasts.reduce((n, w) => n + b.fig[w.id + (w.size || '')].mesh.geometry.index.count / 3, 0)); const HW = skins ? b.hg : null, GA = { at: (x, z) => Math.max(G.at(x, z), HW ? HW.at(x, z) : 0, PW.bil(x, z)) },   // (apart: a sleeper counts with the margin the cloth keeps round them, so an animal is drawn clear of the rolled edge down their side)
       px = (x, z, m) => m > 0 ? Math.max(m, PX.at(x, z)) : m, rAt = (x, z) => Math.max(HF1 ? HF1.at(x, z) : 0, px(x, z, Math.max(PW.bil(x, z), PS.at(x, z)))), rPaw = (x, z) => Math.max(HF1 ? HF1.at(x, z) : 0, px(x, z, Math.max(PG.bil(x, z), PS.bil(x, z)))),   // (px: near another animal, also its triangles exactly: a thin tail falls between the cells)
       rLying = (x, z) => Math.max(HF1 ? HF1.at(x, z) : 0, PX.nt ? PX.at(x, z) : 0), GX = { sx: SX, sh: SH, rAt, rPaw, rLying, at: (x, z, y) => Math.max(SX.at(x, z), SH.hem(x, z, y), rAt(x, z)), paw: (x, z, y) => Math.max(SX.at(x, z), SH.hem(x, z, y), rPaw(x, z)), lying: (x, z, y) => Math.max(SX.at(x, z), SH.hem(x, z, y), rLying(x, z)) };
      // (a walking one's legs keep the margin round the others too: they step past or over them, they do not rest on them)
      // (and its body half an inch: a walking or turning body's skin between its points must not cut a thin tail lying there)
      const rPawW = (x, z) => Math.max(rPaw(x, z), PW.bil(x, z)), rAtW = (x, z) => Math.max(rAt(x, z), PW2.bil(x, z)), GW = { ...GX, rAt: rAtW, rPaw: rPawW, at: (x, z, y) => Math.max(SX.at(x, z), SH.hem(x, z, y), rAtW(x, z)), paw: (x, z, y) => Math.max(SX.at(x, z), SH.hem(x, z, y), rPawW(x, z)) };   // (sx and the r* maps apart: settle skips the exact cloth where a point is clearly above it)   // (shins and paws: the other animal's own skin, not a margin round it; lying down, its triangles themselves)
      const order = [...beasts].sort((u, v) => walk(u) - walk(v) || u.d.H - v.d.H), boxes = order.map(box), meet = (u, v) => !(u[1] < v[0] || u[0] > v[1] || u[3] < v[2] || u[2] > v[3]);
      order.forEach((w, i) => { const F = b.fig[w.id + (w.size || '')], br = Math.sin(now * 0.0032 + (F.kb = k += 2)), th = F.thick(br), mx = Math.min(7, w.d.H * 0.6), wk = walk(w);
        // drawn a little to the side rather than climbing a sleeper's side or another animal's flank (a walking one steps over animals),
        // and where that is not enough, a little more curled up (drawing only: the count keeps its pose)
        // nothing moved since the last frame (its pose, the offset and curl it was easing into, what is under it): the same result
        const P0 = F.p, sig = [P0.x, P0.z, P0.th, P0.ro, P0.cu, P0.lg, P0.sw, P0.up, P0.nk, P0.tl, wk ? 1 : 0].map(v => Math.round((v || 0) * 1e4)).join();
        const C = F.cache; if (!this.quick && C && C.sig === sig && C.done && Math.abs(br - C.br) < 0.25 && same(F.mesh, wk ? GW : GX)) { F.place(C.J, br); if (C.pos && boxes.slice(i + 1).some(q => meet(q, boxes[i]))) { PG.add(C.pos, C.idx, C.bx); PX.add(C.pos, C.idx); PS.splat(C.pos); PG.grow(1, PW); if (order.some(walk)) PG.grow(2, PW2); } return; }
        let pick = null; for (const ex of wk ? [0] : [0, 15, 30]) { const r = apart(F.mesh, w.d, pet(ex ? { ...F.p, cu: F.p.cu + ex } : F.p, w.d), GA, G, th, mx, !wk), c = r[2] + ex * 0.002; if (!pick || c < pick.c) pick = { ex, c, r }; if (r[2] < 0.01) break; }
        const fresh = this.quick || !F.offSeen; F.cu = fresh ? pick.ex : (F.cu || 0) + clamp(pick.ex - (F.cu || 0), -0.5, 0.5);
        const p = F.cu ? { ...F.p, cu: F.p.cu + F.cu } : F.p, j = pet(p, w.d); let base = 0;
        const off = pick.r, o = F.off || (F.off = [0, 0]), dx = off[0] - o[0], dz = off[1] - o[1], dd = Math.hypot(dx, dz), lim = fresh ? 1e9 : Math.hypot(off[0], off[1]) > Math.hypot(o[0], o[1]) ? 0.8 : 0.04, ke = dd > lim ? lim / dd : 1; F.offSeen = 1; o[0] += dx * ke; o[1] += dz * ke;
        for (const q of new Set([...j.spine, j.neck, j.head, ...j.legs.flat(), ...j.tail])) { q[0] += o[0]; q[2] += o[1]; } for (const q of [j.spine[0], j.spine[3], j.spine[5]]) base += GA.at(q[0], q[2]); base /= 3;
        const J = settle(F.mesh, w.d, p, j, wk ? GW : GX, th, base, !!C && C.sig === sig); F.place(J, br); F.cache = { sig, br, J, jr: [...j.spine, j.neck, j.head, ...j.legs.flat(), ...j.tail].map(q => q.slice()), done: dd <= lim && F.cu === pick.ex, pos: null };
        const near = boxes.slice(i + 1).filter(q => meet(q, boxes[i])); if (near.length) { const s = skinAll(F.mesh, petBones(J, w.d), th), bx = near.reduce((a, q) => [Math.min(a[0], q[0]), Math.max(a[1], q[1]), Math.min(a[2], q[2]), Math.max(a[3], q[3])]); PG.add(s.pos, s.idx, bx); PX.add(s.pos, s.idx); PS.splat(s.pos); PG.grow(1, PW); if (order.some(walk)) PG.grow(2, PW2); Object.assign(F.cache, { pos: s.pos.slice(), idx: s.idx, bx }); } });   // (PS: each vertex itself too, an ear's tip falls between the cells)
    }
    // (how long fitting the animals takes, and how long a whole frame's work: they choose k; a frame of the tests or of a
    // screenshot is never slow: it is not timed)
    // (what was under them at this fit, for calm() above)
    if (beasts.length && !skipPets && kk > 1) { b.blRef = Float32Array.from(bpos); b.hmRef = Float32Array.from(hpos); for (const w of beasts) { const F = b.fig[w.id + (w.size || '')]; if (F.cache && F.cache.J) F.hfRef = joints(F.cache.J).map(v => skins ? HF.at(v[0], v[2]) : 0); } }
    if (beasts.length && !this.quick && this.inTick && this.workMs) { const e = 0.1, t = skipPets ? 0 : performance.now() - tp0; if (!skipPets) pk.pet += (t - pk.pet) * (pk.pet ? e : 1); pk.avg += (t - pk.avg) * e; pk.work += (this.workMs - pk.work) * e;
      const full = pk.work - pk.avg + pk.pet; pk.k = full < 20 ? 1 : clamp(Math.ceil(pk.pet / Math.max(3, 0.25 * (pk.work - pk.avg))), 2, 10); }
    for (const w of b.who) if ((w.kind === 'cat' || w.kind === 'dog') && !isCarved(b.fig[w.id + (w.size || '')])) { const F = b.fig[w.id + (w.size || '')], p = F.p, j = pet(p, w.d); let y = 0; for (const q of [j.spine[0], j.spine[3], j.spine[5]]) { const top = 25 + lerp(b.bl.tl, b.bl.tr, clamp((q[0] + W / 2) / W, 0, 1)), on = q[2] > top - 3; const h = Math.abs(q[0]) < W / 2 ? Blanket.height(on ? caps : [], q[0], q[2]) : 0; y += h; } y = y / 3 - 0.4; F.y = F.y === undefined || this.quick ? y : F.y + (y - F.y) * 0.25;
      // where the blanket rises over a foot or a knee next to the head, the head rests on it instead of under it
      let hu = 0; if (isCarved(F)) { const q = j.head, top = 25 + lerp(b.bl.tl, b.bl.tr, clamp((q[0] + W / 2) / W, 0, 1)); if (q[2] > top - 3 && Math.abs(q[0]) < W / 2) hu = clamp(Blanket.height(caps, q[0], q[2]) + w.d.head * 0.5 - (q[1] + F.y), 0, w.d.head * 1.4); }
      F.hu = F.hu === undefined || this.quick ? hu : F.hu + (hu - F.hu) * 0.25; F.set(p, Math.sin(now * 0.0032 + (k += 2)), F.y, F.hu); }
    // colours: strips on paper, nearest body at night
    if (n) { const t = M.territory(all, W, L, 2, b.own); b.own = t.own; b.share = t.share; b.paint(soften(t, b.who.map(w => rgb[w.id])), this.quick ? 1 : 0.2); }
    else { b.share = null; const ln = b.lanes, bw = M.BEDS[b.id][0]; b.paint(i => { const x = (i + 0.5) / TX * bw - bw / 2; for (const l of ln) if (x <= l.x1) return rgb[l.id]; return rgb[ln[ln.length - 1].id]; }, this.quick ? 1 : 0.22); }
  }
  light() { const t = this.night && !this.hold ? this.nt : null, d = t === null ? 0 : smooth(t / 0.5) * (1 - smooth((t - 6.2) / 1.6)); this.dk = this.quick ? d : lerp(this.dk || 0, d, 0.12); const k = this.dk; this.scene.background.copy(this.day).lerp(this.dark, k); this.hemi.intensity = lerp(HEMI, HEMI * 0.72, k); this.scene.environmentIntensity = lerp(0.6, 0.4, k); this.hemi.color.set('#FFFFFF').lerp(new T.Color('#E4ECF8'), k); this.sun.intensity = lerp(SUN, SUN * 0.7, k); this.sun.color.set('#FFF4E4').lerp(new T.Color('#D5E4FF'), k);
    this.sun.position.set(-90, 190, 60); this.sun.target.position.set(0, 0, 0); const c = this.sun.shadow.camera, w = this.s.side && this.s.vs ? 120 : 82; if (c.right !== w) { c.left = -w; c.right = w; c.top = w; c.bottom = -w; c.near = 20; c.far = 460; c.updateProjectionMatrix(); } if (this.lastK !== k) { this.lastK = k; (this.opt.dark || this.box).style.setProperty('--dk', k.toFixed(3)); } }

  /* the ruler at the foot of the bed */
  rulers(dt, f) {
    const live = new Set(), L = this.labels; this.ruler.visible = !this.s.room; for (const k in L) L[k].on = false; const U = this.opt.fmt || (v => Math.round(v) + '"');
    this.beds.forEach((b, i) => { const z = b.L / 2 + 10 + b.g.position.z, n = b === this.beds[0] && this.night; let x = -b.W / 2, low = false, m0 = 99; const wd = b.who.map((w, q) => n ? (this.hold && this.avg ? this.avg[q] : b.share[q]) * b.W : b.lanes[q].w * b.W / M.BEDS[b.id][0]);
      b.who.forEach((w, q) => { const id = i + w.id; live.add(id); let m = this.rs[id]; if (!m) { m = this.rs[id] = mesh(new T.BoxGeometry(1, 1.6, 4.5), new T.MeshStandardMaterial({ color: COLORS[w.id], roughness: 1 })); m.v = wd[q]; this.ruler.add(m); } m.v = this.quick ? wd[q] : m.v + (wd[q] - m.v) * 0.18; m.scale.x = Math.max(0.1, m.v - 0.7); m.position.set(b.g.position.x + x + m.v / 2, 1, z); low = b.who.length < 5 && q && m.v < 15 && b.who[q - 1] && m0 < 15 && !low; m0 = m.v; this.tag('r' + id, [m.position.x, 1.5, z + (low ? 14 : 7)], n ? (this.hold && this.avg ? Math.round(this.avg[q] * 100) : Math.round(b.share[q] * 100)) + '%' : U(b.lanes[q].w), 'num ' + w.id); if (this.s.room || (b.who.length > 4 && m.v < 7.5) || (this.beds.length > 1 && this.box.clientWidth < 640 && w.kind !== 'person')) this.labels['r' + id].on = false; x += m.v; });
      if (this.beds.length > 1) this.tag('n' + i, [b.g.position.x, 1, z + 19], (this.opt.name || (q => q))(b.id), 'nm'); });
    for (const k in this.rs) if (!live.has(k)) { this.ruler.remove(this.rs[k]); this.rs[k].geometry.dispose(); delete this.rs[k]; }
    if (this.lenG) this.lenG.visible = !!(this.opt.len && !this.night); if (this.opt.len && !this.night) { this.ruler.visible = false; const b = this.beds[0], h = this.s.h[0], z0 = -b.L / 2; for (const k in L) if (k[0] === 'r') L[k].on = false; if (!this.lenG) { this.lenG = new T.Group(); this.scene.add(this.lenG); ['#85B9E8', '#C9A87A'].forEach(c => this.lenG.add(mesh(new T.BoxGeometry(4.5, 1.6, 1), new T.MeshStandardMaterial({ color: c, roughness: 1 })))); } [h, b.L].forEach((v, i) => { const q = this.lenG.children[i], x = b.W / 2 + 9 + i * 7; q.scale.z = v; q.position.set(x, 1, z0 + v / 2); this.tag('l' + i, [x + 1, 1.5, z0 + v + 5 + (i ? 0 : v > b.L - 6 && v < b.L + 6 ? 7 : 0)], i ? Math.round(v) + '″' : `${Math.floor(h / 12)}′${h % 12}″`, 'num'); }); }
    this.dims(U); this.falls();
    if (this.s.room) { const R = this.R, W = M.BEDS[this.s.bed][0], l = M.BEDS[this.s.bed][1], z0 = -l / 2 - 2.8, c = v => v < 0 ? 'bad' : v < 24 ? 'mid' : 'good'; this.tag('w1', [-(R.a / 2 + W / 2) / 2, 2, 12], R.side < 0 ? '✕' : U(R.side), 'gap ' + c(R.side)); this.tag('w2', [(R.a / 2 + W / 2) / 2, 2, 12], R.side < 0 ? '✕' : U(R.side), 'gap ' + c(R.side)); this.tag('w3', [0, 2, z0 + 2.8 + l + R.foot / 2], R.foot < 0 ? '✕' : U(R.foot), 'gap ' + c(R.foot)); }
  }
  /* width and length of each mattress as dimension lines: thin, dark, with end ticks, apart from the coloured ruler.
     Width beyond the ruler at the foot (or close to the bed in a room, where the ruler is hidden), length along the right side. */
  dims(U) {
    const room = this.s.room, txt = this.opt.dims || ((w, l) => [U(w), U(l)]), live = new Set();
    this.beds.forEach((b, i) => {
      if (!b.dim) { b.dim = new T.Group(); this.scene.add(b.dim); const m = new T.MeshBasicMaterial({ color: '#1B2233' }); for (let k = 0; k < 6; k++) b.dim.add(new T.Mesh(new T.BoxGeometry(1, 0.25, 1), m)); }
      const W = b.W, L = b.L, x0 = b.g.position.x, zc = b.g.position.z, y = 0.3, [bw, bl] = M.BEDS[b.id], show = !this.opt.len; b.dim.visible = show; live.add(b); if (!show) return;
      const zw = zc + L / 2 + 4.6, xl = x0 + W / 2 + (room ? 5 : 4), [lw, ll, t0, t1, e0, e1] = b.dim.children;
      lw.scale.set(W, 1, 0.35); lw.position.set(x0, y, zw); t0.scale.set(0.35, 1, 3); t0.position.set(x0 - W / 2, y, zw); t1.scale.set(0.35, 1, 3); t1.position.set(x0 + W / 2, y, zw);
      const yl = room ? y : MH + 9.2; ll.scale.set(0.35, 1, L); ll.position.set(xl, yl, zc); e0.scale.set(3, 1, 0.35); e0.position.set(xl, yl, zc - L / 2); e1.scale.set(3, 1, 0.35); e1.position.set(xl, yl, zc + L / 2);
      const [a, c] = txt(bw, bl); this.tag('dw' + i, [x0, 1, zw + 0.1], a, 'dim'); this.tag('dl' + i, [xl, room ? 1 : MH + 9.6, zc + L * (room ? -0.3 : 0.12)], c, 'dim');
      this.labels['dw' + i].line = [[x0 - W / 2, y, zw], [x0 + W / 2, y, zw], [x0, y, zc]]; this.labels['dl' + i].line = [[xl, yl, zc - L / 2], [xl, yl, zc + L / 2], [x0, yl, zc]];   // ends, and the bed centre
      if (i && this.box.clientWidth < 640 && bl === M.BEDS[this.beds[0].id][1]) this.labels['dl' + i].on = false;   // narrow, two beds of one length: one length label says it
    });
  }
  /* who could fall off (model.js edges): the same rule for the bed as set up, any moment of the night and the morning */
  falls() {
    const b = this.beds[0], f = this.opt.fall; if (!f || this.s.room) return;
    const n = this.night, W = M.BEDS[b.id][0], width = {};
    b.who.forEach((w, q) => { width[w.id] = n ? (this.hold && this.avg ? this.avg[q] : b.share[q]) * W : b.lanes[q].w; });
    const pos = {}; for (const w of b.who) pos[w.id] = b.cur[w.id]; if (b.who.some(w => !pos[w.id])) return;
    this.marked = M.edges(b.who, pos, W, width);
    const narrow = this.box.clientWidth < 600;   // a phone: the short words, and the mark may sit beside the head, where there is room
    for (const e of this.marked) { const X = b.g.position.x + e.side * (b.W / 2 + 1), Y = MH + 9.5, id = 'f' + e.id;
      this.tag(id, [X, Y, b.g.position.z - b.L / 2 + e.z], f(e, narrow), 'fall ' + (e.side > 0 ? 'r' : 'l')); const l = this.labels[id]; l.p2 = null;
      if (narrow) { const k = Object.keys(b.fig).find(k => k.startsWith(e.id)), F = k && b.fig[k]; if (F && F.j && F.j.head) l.p2 = [X, Y, F.g.localToWorld(new T.Vector3(...F.j.head)).z]; } }
  }
  ghosts(f) { const g = this.ghost, s = this.s, on = s.vs && !s.side; g.visible = !!on; if (!on) return; const [w, l] = M.BEDS[s.vs], key = s.vs + s.bed; if (g.key !== key) { g.key = key; g.clear(); const y = MH + 9.6, L0 = M.BEDS[s.bed][1], z0 = -L0 / 2, pts = [], r = 3; for (const [cx, cz, a] of [[w / 2 - r, z0 + l - r, 0], [-w / 2 + r, z0 + l - r, 1], [-w / 2 + r, z0 + r, 2], [w / 2 - r, z0 + r, 3]]) for (let q = 0; q <= 5; q++) { const t = (a + q / 5) * Math.PI / 2; pts.push(new T.Vector3(cx + Math.cos(t) * r, y, cz + Math.sin(t) * r)); }
      const curve = new T.CatmullRomCurve3(pts, true, 'catmullrom', 0.02), tube = new T.Mesh(new T.TubeGeometry(curve, 240, 0.55, 6, true), new T.MeshBasicMaterial({ color: '#1E45FF', depthTest: false, transparent: true })); tube.renderOrder = 9; { const [a, c] = M.BEDS[s.bed], q = [[a / 2, z0], [a / 2, z0 + c], [-a / 2, z0 + c], [-a / 2, z0]].map(v => new T.Vector3(v[0], y, v[1])), own = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q.flatMap((v, i) => { const n = q[(i + 1) % 4]; return [0.02, 0.25, 0.5, 0.75, 0.98].map(f => v.clone().lerp(n, f)); }), true, 'catmullrom', 0.02), 200, 0.42, 6, true), new T.MeshBasicMaterial({ color: '#1B2233', depthTest: false, transparent: true })); own.renderOrder = 8; g.add(own); } const sh = new T.Shape(pts.map(p => new T.Vector2(p.x, -p.z))), fill = new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#1E45FF', transparent: true, opacity: 0.08, depthWrite: false })); fill.position.y = y - 0.4; g.add(tube, fill); g.w = w; g.l = l; g.z0 = z0; }
    const [a, c] = M.BEDS[s.bed], nm = this.opt.name || (q => q), near = Math.abs(g.l - c) < 8; this.tag('g0', [near ? g.w * 0.24 : 0, MH + 9, g.z0 + g.l + 0.1], nm(s.vs), 'ghost'); this.tag('g1', [near ? -a * 0.26 : 0, MH + 9, g.z0 + c + 0.1], nm(s.bed), 'ghost own'); }
  tag(id, p, text, cls) { let l = this.labels[id]; if (!l) { const e = document.createElement('span'); this.lab.appendChild(e); l = this.labels[id] = { e }; } l.on = true; l.p = p; if (l.t !== text) { l.t = text; l.e.textContent = text; } const c = 'lb ' + cls; if (l.c !== c) { l.c = c; l.e.className = c; } }
  // where the sleepers are on screen: one box per counting capsule (head padded), so labels can keep off faces and bodies
  bodyRects() {
    const out = [], v = new T.Vector3(), w = this.box.clientWidth, h = this.box.clientHeight, cam = this.cam, rt = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const px = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    for (const b of this.beds) for (const wh of b.who) { const p = b.cur[wh.id]; if (!p) continue;
      for (const c of M.capsOf(wh, p)) { const r = c[6] * (c.tag === 'head' ? 1.35 : 1), X = b.g.position.x, Y = MH + 9, Z = b.g.position.z - b.L / 2;
        const a = px(X + c[0], Y + c[1] + r, Z + c[2]), e = px(X + c[3], Y + c[4] + r, Z + c[5]), q = px(X + c[0] + rt.x * r, Y + c[1] + r + rt.y * r, Z + c[2] + rt.z * r), rp = Math.hypot(q[0] - a[0], q[1] - a[1]);
        out.push({ x: Math.min(a[0], e[0]) - rp, y: Math.min(a[1], e[1]) - rp, w: Math.abs(a[0] - e[0]) + 2 * rp, h: Math.abs(a[1] - e[1]) + 2 * rp }); } }
    return out;
  }
  place() { const w = this.box.clientWidth, h = this.box.clientHeight, v = new T.Vector3(), fall = [], fixed = [], dims = [];
    const P = p => { v.set(...p).project(this.cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    for (const k in this.labels) { const l = this.labels[k]; if (!l.on) { l.e.style.display = 'none'; continue; } const [x, y] = P(l.p); l.e.style.display = ''; if (l.c.includes('fall')) { fall.push({ l, x, y }); continue; } if (l.c.includes('dim') && l.line) { dims.push({ l, x, y }); continue; } const ew = l.e.offsetWidth, eh = l.e.offsetHeight; let r = { x: x - ew / 2, y: y - eh / 2, w: ew, h: eh };
      const over = r => fixed.some(q => Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x) > 1 && Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y) > 1);
      if (over(r)) { const y0 = r.y; for (const d of [0.9, -0.9, 1.8, -1.8, 2.7]) { const q = { ...r, y: y0 + d * eh }; if (!over(q) && q.y >= 0 && q.y + eh <= h) { r = q; break; } } }   // ruler numbers too close: the next one a line lower (or higher), inside the picture
      l.e.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`; fixed.push(r); }
    const ins = this.inset || [0, 0, 0, 0], X0 = 6 + ins[3], X1 = w - 6 - ins[1], Y0 = 6 + ins[0], Y1 = h - 6 - ins[2], bodies = fall.length || dims.length ? this.bodyRects() : [];
    const hit = (r, list) => { let a = 0; for (const p of list) { const ox = Math.min(r.x + r.w, p.x + p.w) - Math.max(r.x, p.x), oy = Math.min(r.y + r.h, p.y + p.h) - Math.max(r.y, p.y); if (ox > 0 && oy > 0) a += ox * oy; } return a; };
    const clampR = r => ({ ...r, x: Math.max(X0, Math.min(X1 - r.w, r.x)), y: Math.max(Y0, Math.min(Y1 - r.h, r.y)) });
    // dimension labels: beside their line on the side away from the bed, not on top of it
    for (const m of dims) { const l = m.l, ew = l.e.offsetWidth, eh = l.e.offsetHeight, [ax, ay] = P(l.line[0]), [bx, by] = P(l.line[1]), [cx, cy] = P(l.line[2]);
      let nx = -(by - ay), ny = bx - ax; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; if ((m.x - cx) * nx + (m.y - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const off = Math.abs(nx) * ew / 2 + Math.abs(ny) * eh / 2 + 5; let best = null;
      for (const sd of [1, -1]) for (const f of [0, -0.2, 0.2, -0.35, 0.35]) { const tx = m.x + (bx - ax) * f, ty = m.y + (by - ay) * f, r = clampR({ x: tx + sd * nx * off - ew / 2, y: ty + sd * ny * off - eh / 2, w: ew, h: eh }), sc = hit(r, bodies) * 3 + hit(r, fixed) * 5 + Math.abs(f) * 40 + (sd < 0 ? 60 : 0); if (!best || sc < best.sc) best = { r, sc }; }
      fixed.push(best.r); l.e.style.transform = `translate(${best.r.x.toFixed(1)}px,${best.r.y.toFixed(1)}px)`; }
    // marks: beside the edge they are near; where that would cover someone, up or down along the edge, then wherever covers least
    const put = fixed;
    for (const m of fall.sort((a, b) => a.y - b.y)) { const ew = m.l.e.offsetWidth, eh = m.l.e.offsetHeight, r0 = m.l.c.endsWith(' r'); let best = null;
      const at = [[m.x, m.y, 0]]; if (m.l.p2) { const [hx, hy] = P(m.l.p2); at.unshift([hx, hy, 0]); at[1][2] = 30; }   // beside the head first (phone), else beside the middle
      for (const [ax, ay, pen] of at) for (const side of [r0, !r0]) for (const dy of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -8, 8, -10, 10]) {
        const r = clampR({ x: side ? ax + 6 : ax - 6 - ew, y: ay - eh / 2 + dy * (eh + 4), w: ew, h: eh }), sc = pen + hit(r, bodies) * 3 + hit(r, put) * 6 + Math.abs(dy) * 30 + (side !== r0 ? 900 : 0) + Math.abs(r.x - (side ? ax + 6 : ax - 6 - ew)) * 4;
        if (!best || sc < best.sc) best = { r, sc }; if (sc === 0) break; }
      put.push(best.r); m.l.e.style.transform = `translate(${best.r.x.toFixed(1)}px,${best.r.y.toFixed(1)}px)`; } }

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
  snap(size, yaw = -0.22, pitch = 1.16) { const keep = { yaw: this.yaw, pitch: this.pitch, w: this.box.clientWidth, h: this.box.clientHeight, inset: this.inset, c: { ...this.c }, a: this.cam.aspect }; const bx = this.box; this.box = { clientWidth: size, clientHeight: size, style: { setProperty() {} } }; this.yaw = yaw; this.pitch = pitch; this.inset = [0, 0, 0, 0]; this.cam.aspect = 1; this.r.setPixelRatio(1); this.r.setSize(size, size, false); this.snapCam = true; const dk = this.dk; this.scene.background.copy(this.day); this.hemi.intensity = HEMI; this.scene.environmentIntensity = 0.6; this.hemi.color.set('#fff'); this.sun.intensity = SUN; this.sun.color.set('#FFF4E4'); this.ruler.visible = false; this.fit(0); this.r.render(this.scene, this.cam); const cv = document.createElement('canvas'); cv.width = cv.height = size; cv.getContext('2d').drawImage(this.r.domElement, 0, 0); this.ruler.visible = true; this.box = bx; this.yaw = keep.yaw; this.pitch = keep.pitch; this.inset = keep.inset; this.c = keep.c; this.resize(); return cv; }
  destroy() { this.dead = true; this.r.dispose(); }
}
