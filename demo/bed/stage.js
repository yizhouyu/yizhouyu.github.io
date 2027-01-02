// The 3D picture: a bed, the people and animals in it, a blanket whose colours show who has which part, a ruler at the foot.
// All positions come from model.js / rig.js; nothing here changes a number.
import * as T from './vendor/three.module.min.js?v=25a44942';
import * as M from './model.js?v=25a44942';
import { person, pet, petCaps } from './rig.js?v=25a44942';
import { Human, Animal, ball } from './figures.js?v=25a44942';
import { Pet, Folk, carved, onCarved, isCarved, pending } from './bodies.js?v=25a44942';
import { lieW, shifted, tailClear, tailSwing, tailBad, tailClimb, legsOn } from './pets.js?v=25a44942';
import * as L from './look.js?v=25a44942';
import { toes } from './bones.js?v=25a44942';

export const COLORS = { p0: '#7DB4E6', p1: '#F2978A', p2: '#8CC9A1', k0: '#F7D26A', k1: '#9ADBD3', c0: '#F0A04B', c1: '#8D99A6', d0: '#C99A62', d1: '#6E8B74' };
const LAND = { p0: '#A9D0F2', p1: '#F8BDB3', p2: '#B5DFC3', k0: '#FBE39B', k1: '#BDEAE4', c0: '#F9C78C', c1: '#C3CBD3', d0: '#E4C79F', d1: '#B2C6B4' };
const V = a => new T.Vector3(a[0], a[1], a[2]), lerp = (a, b, f) => a + (b - a) * f, clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const mat = c => new T.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0 });
const mesh = (g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };

/* ---------- the blanket ---------- */
const NX = 46, NZ = 42, SLOPE = 1.2;
class Blanket {
  constructor(m) { this.pos = new Float32Array(NX * NZ * 3); this.uv = new Float32Array(NX * NZ * 2); const idx = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; idx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
    this.g = new T.BufferGeometry(); this.g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.g.setAttribute('normal', new T.BufferAttribute(new Float32Array(NX * NZ * 3), 3)); this.g.setAttribute('uv', new T.BufferAttribute(this.uv, 2)); this.uv1 = new Float32Array(NX * NZ * 2); this.g.setAttribute('uv1', new T.BufferAttribute(this.uv1, 2)); this.col = new Float32Array(NX * NZ * 3).fill(1); this.g.setAttribute('color', new T.BufferAttribute(this.col, 3)); this.g.setIndex(idx); this.mesh = mesh(this.g, m); this.mesh.frustumCulled = false;
    this.hem = new T.Mesh(new T.BufferGeometry(), m); this.hem.castShadow = true; this.hem.receiveShadow = true; this.hem.frustumCulled = false; this.hp = new Float32Array(NX * 3); }
  static height(caps, x, z) { // the cloth rests on the bodies and falls away softly around them
    let s = 0.0001; for (const c of caps) { const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((x - c[0]) * dx + (z - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - c[0] - t * dx, ez = z - c[2] - t * dz, d2 = ex * ex + ez * ez, r = c[6], th = c.top || r, top = c[1] + t * (c[4] - c[1]) + th + 0.9; if (d2 > (r + 14) * (r + 14)) continue; const q = Math.max(0, Math.sqrt(d2) - r * 0.55) / (r * 0.45 + 4.2), h = top * Math.exp(-q * q * 1.1), h2 = h * h; s += h2 * h2 * h2; } return 0.7 + Math.pow(s, 1 / 6); }
  // the same, for many points: each capsule's numbers worked out once (and its reach as a box), then height(P, x, z)
  static prep(caps) { const P = new Float64Array(caps.length * 12); let o = 0; for (const c of caps) { const dx = c[3] - c[0], dz = c[5] - c[2], r = c[6], far = r + 14;
      P[o] = c[0]; P[o + 1] = c[2]; P[o + 2] = dx; P[o + 3] = dz; P[o + 4] = 1 / (dx * dx + dz * dz || 1e-9); P[o + 5] = c[1] + (c.top || r) + 0.9; P[o + 6] = c[4] - c[1]; P[o + 7] = r; P[o + 8] = Math.min(c[0], c[3]) - far; P[o + 9] = Math.max(c[0], c[3]) + far; P[o + 10] = Math.min(c[2], c[5]) - far; P[o + 11] = Math.max(c[2], c[5]) + far; o += 12; } return P; }
  static heightP(P, x, z) {
    let s = 0.0001; for (let o = 0; o < P.length; o += 12) { if (x < P[o + 8] || x > P[o + 9] || z < P[o + 10] || z > P[o + 11]) continue; const dx = P[o + 2], dz = P[o + 3]; let t = ((x - P[o]) * dx + (z - P[o + 1]) * dz) * P[o + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - P[o] - t * dx, ez = z - P[o + 1] - t * dz, d2 = ex * ex + ez * ez, r = P[o + 7]; if (d2 > (r + 14) * (r + 14)) continue; const q = Math.max(0, Math.sqrt(d2) - r * 0.55) / (r * 0.45 + 4.2), h = (P[o + 5] + t * P[o + 6]) * Math.exp(-q * q * 1.1), h2 = h * h; s += h2 * h2 * h2; } return 0.7 + Math.pow(s, 1 / 6); }
  set(caps, W, L, bl, top, pair, pets = []) {
    const P = this.pos, U = this.uv, U1 = this.uv1, Cc = this.col, hang = 9, wide = caps.some(c => Math.max(Math.abs(c[0]), Math.abs(c[3])) + c[6] > W / 2 - 0.5); let o = 0, u = 0, u1 = 0, cc = 0;
    // how far past each long side a hand or a knee holds the cloth out (sp, inches past the edge) and how high (hs), per row, spread
    // along the side a few inches (the cloth next to a hand is held up too) and smoothed, so the hanging part stays one piece
    const SP = [[], []], HS = [[], []];
    // the part past a long side stretched by er / el past its first 3 inches, most at its far end, at most doubled next to the rolled hem (drawing only: reaches past a hand, the cloth on the bed stays)
    const reach = (x, fz) => { const s = Math.sign(x), o = hang + s * bl.dx * (1 - fz * 0.4), e0 = (s > 0 ? bl.er : bl.el) || 0, e = Math.min(e0, lerp(o - 3, e0, smooth(fz / 0.2))); return e > 0 && Math.abs(x) > W / 2 + 3 && o > 3.5 ? s * (Math.abs(x) + e * ((Math.abs(x) - W / 2 - 3) / (o - 3)) ** 2) : x; };
    for (let j = 0; j < NZ; j++) for (const k of [0, 1]) { const sg = k ? 1 : -1, fz = j / (NZ - 1), xe = reach(sg * (W / 2 + hang) + bl.dx * (1 - fz * 0.4), fz), cz = Math.min(lerp(top + lerp(bl.tl, bl.tr, smooth((xe + W / 2) / W)), L + hang, fz), L + 0.6); let sp = 0;
      if (wide) for (const c of caps) for (let t = 0; t <= 1; t += 0.25) { const px = c[0] + (c[3] - c[0]) * t, dz = cz - (c[2] + (c[5] - c[2]) * t); if (Math.sign(px) === sg && Math.abs(dz) < c[6]) sp = Math.max(sp, Math.abs(px) + Math.sqrt(c[6] * c[6] - dz * dz) - W / 2); }
      SP[k][j] = Math.min(Math.max(0, sp), hang - 1); HS[k][j] = SP[k][j] ? Blanket.height(caps, sg * (W / 2 + 0.6 + SP[k][j]), cz) : 0; }
    for (const k of [0, 1]) for (const A of [SP, HS]) { const a = A[k], m = a.map((_, j) => Math.max(...a.slice(Math.max(0, j - 3), j + 4))); A[k] = m.map((_, j) => { let s = 0; for (let e = -4; e <= 4; e++) s += (5 - Math.abs(e)) * m[clamp(j + e, 0, NZ - 1)]; return s / 25; }); }
    // the cloth's grid lying flat (x across, z along), kept for the hanging part below
    const G = this.G || (this.G = { x: new Float32Array(NX * NZ), z: new Float32Array(NX * NZ), h: new Float32Array(NX * NZ), e: new Float32Array(NX * NZ) });
    const CP = Blanket.prep(caps); let px0 = 1e9, px1 = -1e9, pz0 = 1e9, pz1 = -1e9; for (const c of pets) { px0 = Math.min(px0, c[0] - c[6], c[3] - c[6]); px1 = Math.max(px1, c[0] + c[6], c[3] + c[6]); pz0 = Math.min(pz0, c[2] - c[6], c[5] - c[6]); pz1 = Math.max(pz1, c[2] + c[6], c[5] + c[6]); }
    for (let j = 0, v = 0; j < NZ; j++) for (let i = 0; i < NX; i++, v++) { const fx = i / (NX - 1), fz = j / (NZ - 1), x = reach(lerp(-W / 2 - hang, W / 2 + hang, fx) + bl.dx * (1 - fz * 0.4), fz), edge = top + lerp(bl.tl, bl.tr, smooth((x + W / 2) / W)) + Math.sin(fx * 9 + 1) * 0.8;
      G.x[v] = x; G.z[v] = lerp(edge, L + hang, fz); const cx = clamp(x, -W / 2 - 0.6, W / 2 + 0.6), cz = Math.min(G.z[v], L + 0.6); G.h[v] = Blanket.heightP(CP, cx, cz);
      let e = 11; if (cx > px0 - 11 && cx < px1 + 11 && cz > pz0 - 11 && cz < pz1 + 11) for (const c of pets) { if (cx < Math.min(c[0], c[3]) - c[6] - e || cx > Math.max(c[0], c[3]) + c[6] + e || cz < Math.min(c[2], c[5]) - c[6] - e || cz > Math.max(c[2], c[5]) + c[6] + e) continue;
        const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((cx - c[0]) * dx + (cz - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; e = Math.min(e, Math.hypot(cx - c[0] - t * dx, cz - c[2] - t * dz) - c[6]); if (e < 4.5) break; } G.e[v] = e; }
    const gx = (W + 2 * hang) / (NX - 1);
    // then nowhere steeper than SLOPE per inch of cloth lying flat: over a hand or a shoulder it tents out wider instead of pulling
    // into a spike (only raised, so nothing under it comes through), except next to a cat or a dog, which lies against the
    // sleeper where the cloth falls as it always did (the animals are placed on that cloth: Blanket.height)
    const H = this.H || (this.H = new Float32Array(NX * NZ)); H.set(G.h);
    const SA = this.SA || (this.SA = new Float32Array(NX * NZ)), SD = this.SD || (this.SD = new Float32Array(NX * NZ)), sx = SLOPE * gx;   // (the drop allowed to the row above: straight, and diagonal)
    for (let v = NX; v < NX * NZ; v++) { const d = Math.abs(G.z[v] - G.z[v - NX]); SA[v] = SLOPE * d; SD[v] = SLOPE * Math.sqrt(gx * gx + d * d); }
    const lift = (v, u, s) => { const m = H[u] - s; if (m > H[v]) H[v] = m; };
    for (let it = 0; it < 2; it++) { for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const v = j * NX + i; if (i) lift(v, v - 1, sx); if (j) { lift(v, v - NX, SA[v]); if (i) lift(v, v - NX - 1, SD[v]); if (i < NX - 1) lift(v, v - NX + 1, SD[v]); } }
      for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) { const v = j * NX + i; if (i < NX - 1) lift(v, v + 1, sx); if (j < NZ - 1) { const w = v + NX; lift(v, w, SA[w]); if (i < NX - 1) lift(v, w + 1, SD[w]); if (i) lift(v, w - 1, SD[w]); } } }
    for (let v = 0; v < NX * NZ; v++) H[v] = G.h[v] + (H[v] - G.h[v]) * smooth((G.e[v] - 4.5) / 6);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const v = j * NX + i, fx = i / (NX - 1), x = G.x[v], z = G.z[v];
      const cx = clamp(x, -W / 2 - 0.6, W / 2 + 0.6), cz = Math.min(z, L + 0.6), ox = Math.abs(x) - W / 2 - 0.6, oz = z - L - 0.6; let y = H[v] + wrinkle(cx, cz); if (pair) y = Math.max(0.5, y - 5 * Math.exp(-cx * cx / 4));
      let X = cx, Z = cz; if (ox > 0) { const k = x > 0 ? 1 : 0, sp = SP[k][j], hs = HS[k][j], yn = y - ox, xn = X + Math.sign(x) * (0.5 + ox * 0.1 + Math.sin(z * 0.4) * 0.35);
        // held out to sp by a hand or a knee past the edge: the cloth lies over it (on the body where it is higher), then falls;
        // blended with the plain hang by how far out it is held, so neighbouring rows stay one piece
        let ys = yn, xs = xn; if (sp > 0.05) { if (ox <= sp) { xs = x; ys = Math.max(y + (hs - y) * smooth(ox / sp), Blanket.height(caps, x, cz)); }
          else { const d = ox - sp; ys = hs - d;   // past the hand it falls by only as much cloth as is left there (it was pulled down to the plain hang's end: a long strip)
            xs = Math.sign(x) * (W / 2 + 0.6 + sp + 0.5 + d * 0.1 + Math.sin(z * 0.4) * 0.35); } }
        const w = smooth(sp / 2); y = yn + (ys - yn) * w; X = xn + (xs - xn) * w; } if (oz > 0) { y -= oz; Z += 0.5 + oz * 0.1 + Math.sin(x * 0.4) * 0.35; } if (j === 0) y -= 0.5; else if (j === 1) y += 0.35;
      y = Math.max(y, -9); P[o++] = X; P[o++] = y; P[o++] = Z; U[u++] = (cx + W / 2) / W; U[u++] = cz / L; U1[u1++] = x; U1[u1++] = z;
      let sh = 1; if (cx > px0 - 3.5 && cx < px1 + 3.5 && cz > pz0 - 3.5 && cz < pz1 + 3.5) for (const c of pets) { if (c.tail) continue; const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((cx - c[0]) * dx + (cz - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const e = Math.hypot(cx - c[0] - t * dx, cz - c[2] - t * dz) - c[6]; if (e < 3.5) sh = Math.min(sh, 0.62 + 0.38 * smooth((e + 0.5) / 4)); } const ao = j === 0 ? 0.86 : 1; Cc[cc++] = sh * ao; Cc[cc++] = sh * ao; Cc[cc++] = sh * ao;
    }
    // the part hanging past an edge: no piece of it longer than ROPE times its length lying flat (before it was reached out past a hand) (it hangs less far down
    // instead of pulling into a long strip), walking out from the bed row by row, then column by column at the foot
    const ROPE = 1.6, rope = (v, u) => { const fl = (v - u === NX ? Math.abs(G.z[v] - G.z[u]) : gx) * ROPE, a = v * 3, b = u * 3, ex = P[a] - P[b], ey = P[a + 1] - P[b + 1], ez = P[a + 2] - P[b + 2], d = Math.hypot(ex, ey, ez); if (d > fl && d > 1e-6) { const f = fl / d; P[a] = P[b] + ex * f; P[a + 1] = P[b + 1] + ey * f; P[a + 2] = P[b + 2] + ez * f; } };
    const out = v => Math.abs(G.x[v]) > W / 2 + 0.6, foot = v => G.z[v] > L + 0.6;
    for (let it = 0; it < 3; it++) { for (let j = 0; j < NZ; j++) { const r = j * NX; for (let i = NX / 2; i < NX; i++) if (out(r + i)) rope(r + i, r + i - 1); for (let i = NX / 2 - 1; i >= 0; i--) if (out(r + i)) rope(r + i, r + i + 1); }
      for (let i = 0; i < NX; i++) for (let j = 1; j < NZ; j++) { const v = j * NX + i; if (foot(v) || out(v)) rope(v, v - NX); } }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.uv.needsUpdate = true; this.g.attributes.uv1.needsUpdate = true; this.g.attributes.color.needsUpdate = true; this.g.computeVertexNormals();
    // the top hem: a rolled edge, so the duvet has a thickness
    const pts = []; for (let i = 0; i < NX; i++) { const k = i * 3, n = (NX + i) * 3; pts.push(new T.Vector3((P[k] + P[n]) / 2, (P[k + 1] + P[n + 1]) / 2 - 0.1, (P[k + 2] + P[n + 2]) / 2)); }
    this.hem.geometry.dispose(); const hg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, 1.15, 8, false), hu = hg.attributes.uv; for (let i = 0; i < hu.count; i++) hu.setXY(i, clamp((hg.attributes.position.getX(i) + W / 2) / W, 0, 1), 0.02); const hp = hg.attributes.position, R = 9;   // 8 sides + the seam, per ring: where it lies on the flat bed the roll is pressed flat (a round tube reads as a pipe), round only over a sleeper
    // (round again at the long sides, where a knee or a foot may be under it, and where a cat or dog stands or lies on it)
    for (let r = 0; r * R < hp.count; r++) { let cy = 0, cx = 0; for (let k = 0; k < R - 1; k++) { cy += hp.getY(r * R + k); cx += hp.getX(r * R + k); } cy /= R - 1; cx /= R - 1; let cz = 0; for (let k = 0; k < R - 1; k++) cz += hp.getZ(r * R + k); cz /= R - 1; let e = 9; if (cx > px0 - 9 && cx < px1 + 9 && cz > pz0 - 9 && cz < pz1 + 9) for (const c of pets) { const dx = c[3] - c[0], dz = c[5] - c[2], dd = dx * dx + dz * dz || 1e-9; let t = ((cx - c[0]) * dx + (cz - c[2]) * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; e = Math.min(e, Math.hypot(cx - c[0] - t * dx, cz - c[2] - t * dz) - c[6]); }
      const f = 1 - 0.65 * (1 - smooth((cy - 2.5) / 4)) * smooth((W / 2 - 1 - Math.abs(cx)) / 3) * smooth((e - 1.5) / 5); const hn = hg.attributes.normal; for (let k = 0; k < R; k++) { const q = r * R + k; hp.setY(q, cy - 1.15 * (1 - f) + (hp.getY(q) - cy) * f); const nx = hn.getX(q), ny = hn.getY(q) / f, nz = hn.getZ(q), l = Math.hypot(nx, ny, nz); hn.setXYZ(q, nx / l, ny / l, nz / l); } }
    hg.setAttribute('uv1', hu.clone()); hg.setAttribute('color', new T.BufferAttribute(new Float32Array(hu.count * 3).fill(0.97), 3)); this.hem.geometry = hg;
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
// how far (dx, dz) a cat drawn at offset o should move: every body point on one side of the blanket's top edge with room to spare,
// out of the cloth rising over a sleeper, out of the sleepers and the dog; null when it is clear. Drawing only
const wrinkle = (x, z) => Math.sin(x * 0.33 + z * 0.12) * Math.sin(z * 0.21 - x * 0.05) * 0.35;   // the cloth's soft waves (a tail lies on them too)
const SWING = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2, -2];   // the tail's bends tried, radians
const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
function aside(j, o, w, p, F, b, W, caps, folk, dogs) {
  const d = w.d, rest = Math.max(lieW(p, w), smooth((p.lg - 0.25) / 0.3)), pts = [[j.head, d.head], [j.spine[0], d.rB], [j.spine[3], d.rB], [j.spine[5], d.rB]];
  const top = x => 25 + lerp(b.bl.tl, b.bl.tr, smooth((x + W / 2) / W)), y0 = F.y || 0; let dx = 0, dz = 0, any = false, sunk = 0;
  // the cloth rising over a sleeper: how deep the round body is in it at each point (a ring around it), and the way out (the
  // paws too)
  const cat = w.kind === 'cat';   // (a dog only keeps out of the sleepers and the cats: it walks on the cloth, and lies where the model puts it)
  if (cat) for (const [q, r] of pts.concat(j.legs.map(l => [l[2], d.rL * 1.6]))) { const x = q[0] + o[0], z = q[2] + o[1], yc = y0 + q[1]; if (Math.abs(x) > W / 2 - 1 || z < top(x) - r - 1.5) continue;
    const c0 = Blanket.height(caps, x, z); let best = z > top(x) ? c0 - (yc - r * 0.9) : -1, bx = 0, bz = 0, bc = c0;
    const rr = q === j.head ? r * 1.08 : r * 0.85; for (const [ux, uz] of RING) { const sx = x + ux * rr, sz = z + uz * rr, e = top(sx); if (sz < e - 1.5) continue;   // (the head's skin reaches past its joint; the rolled hem along the top edge counts as cloth, not for a resting head: the rule below moves it off the hem)
      const c = Blanket.height(caps, sx, Math.max(sz, e + 0.5)) + (sz < e + 2.5 && !(q === j.head && rest > 0.3) ? 1.2 : 0), dep = c - (yc - r * 0.5); if (dep > best) { best = dep; bx = ux; bz = uz; bc = c; } }
    if (best < 0.3) continue; sunk = Math.max(sunk, best);
    if (!bx && !bz) continue;
    const g = Math.max(0.3, (bc - c0) / rr), m = Math.min(4, best / g) * 0.5; dx -= bx * m; dz -= bz * m; any = true; }
  // resting across the top edge: all of it (and the root of its tail) on one side, with room for the rolled hem. The side is chosen from where the model puts
  // it (the same every time): off the blanket, onto the sheet toward the pillows, unless that is more than 10 inches away
  if (cat && rest > 0.3) { let on = -1e9, off = -1e9, off0 = -1e9; for (const [q, r] of j.tail ? pts.concat([[j.tail[1], d.rL * 2]]) : pts) { const m = r * 0.6 + 2.5, e = q[2] + o[1] - top(q[0] + o[0]), e0 = q[2] - top(q[0]); on = Math.max(on, m - e); off = Math.max(off, e + m); off0 = Math.max(off0, e0 + m); }
    if (off0 > -2) { const need = off0 < 10.5 ? (off > 0 ? -off : 0) : Math.max(0, on); if (need) { dz += need; any = true; } } }
  const push = (cs, y1, ps, gap = 0.8) => { for (const [q, r] of ps) { const x = q[0] + o[0], y = q[1] + y0, z = q[2] + o[1];
    for (const c of cs) { const ax = c[3] - c[0], ay = c[4] - c[1], az = c[5] - c[2], dd = ax * ax + ay * ay + az * az || 1e-9; let t = ((x - c[0]) * ax + (y - c[1] - y1) * ay + (z - c[2]) * az) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - c[0] - t * ax, ey = y - c[1] - y1 - t * ay, ez = z - c[2] - t * az, e = Math.hypot(ex, ez), pen = c[6] + r * 0.8 + gap - Math.hypot(ex, ey, ez);
      if (pen > 0 && e > 1e-3) { dx += ex / e * pen; dz += ez / e * pen; any = true; } } } };
  const sx = dx, sz = dz, legs = pts.concat(...j.legs.map(l => [[l[1], d.rL * 1.5], [l[2], d.rL * 1.5]])); push(folk, 0, cat ? pts : legs);   // (a dog's legs too: it walks beside a sleeper, not through one)
  for (const G of dogs) if (G && G.caps) push(G.caps, G.y || 0, legs, G.cat ? 2 : 0.8);   // (the dog's legs and tail keep off the cat's legs too; another cat, lying down drawn rounder than its capsules, a little further)
  F.hard = [dx - sx, dz - sz];   // (out of a sleeper or the dog: at once, not eased)
  // stay on the mattress
  for (const [q, r] of pts) { const x = q[0] + o[0] + dx, lim = W / 2 - r - 0.5; if (Math.abs(q[0]) < W / 2 && Math.abs(x) > lim) { dx -= x - Math.sign(x) * lim; any = true; } }
  return any ? [dx, dz] : null;
}
// the blanket also covers the drawn hands, which reach past the wrist (only the drawing: the count uses rig.js)
// carved feet point their toes up (on the back) or forward: a capsule from the ankle along the foot keeps them under the blanket
function footCap(a, f, h, up) { const k = a[2], e = a[1], l = Math.hypot(k[0] - e[0], k[1] - e[1], k[2] - e[2]) || 1, s = h * 0.02 / l, t = h * 0.075; return [k[0], k[1] + up, k[2], k[0] + f[0] * t + (k[0] - e[0]) * s, k[1] + up + f[1] * t + (k[1] - e[1]) * s, k[2] + f[2] * t + (k[2] - e[2]) * s, h * 0.026]; }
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
    if (idle && ts - this.last < 38) { this.raf = requestAnimationFrame(t => this.tick(t)); return; } this.last = ts; this.now += dt; this.busy = true; this.opt.onFrame && this.opt.onFrame(dt); this.frame(dt); this.busy = false;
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
      b.cur[w.id] = p; F.p = p; if (w.kind === 'person' || w.kind === 'kid') { F.set(p, Math.sin(now * 0.0021 + (k += 2))); const c = M.capsOf(w, p); const up = p.lift ? p.lift * 2.5 : 0; c.forEach(q => q.tag !== 'head' && caps.push(up ? Object.assign(q.slice(), { 1: q[1] + up, 4: q[4] + up, top: q.top }) : q)); if (isCarved(F)) { for (const a of [F.j.armL, F.j.armR]) caps.push(handCap(a, w.d.h, up)); for (const a of [F.j.legL, F.j.legR]) caps.push(footCap(a, toes(F.j, a), w.d.h, up)); } all.push(c); heads.push([F.j.head, w, p]); } else { const c = M.capsOf(w, p), o = F.off; F.caps = c; all.push(c); for (const q of c) petc.push(o ? Object.assign([q[0] + o[0], q[1], q[2] + o[1], q[3] + o[0], q[4], q[5] + o[1], q[6]], { tail: q.tail }) : q); } }
    b.pil.forEach((p, i) => { const [h, w] = heads[i], wd = w.kind === 'kid' ? 7 : 11; p.position.x += (h[0] - p.position.x) * (this.quick ? 1 : 0.12); p.position.y = 2; p.position.z = 9.5; p.scale.set(Math.min(wd, W / 2 / Math.max(1, heads.length) * 0.98), 2.9, w.kind === 'kid' ? 5.5 : 8); });
    const bl = n ? M.blanketAt(n, this.nt) : { tl: 0, tr: 0, dx: 0 }, e = this.quick ? 1 : 1 - Math.exp(-dt / 160); for (const q in b.bl) b.bl[q] += ((bl[q] || 0) - b.bl[q]) * (n ? 1 : e);
    // drawing only: a blanket pulled to one side still reaches 2.5 inches past the sleeper on the other side, and the part hanging
    // past the mattress 6 inches (at most 7 past the mattress: er, el), so its free edge hangs beside their knee and hand
    let xr = -1e9, xl = 1e9; const tz = 25 + Math.min(b.bl.tl, b.bl.tr); for (const c of caps) if (Math.max(c[2], c[5]) + c[6] > tz) { xr = Math.max(xr, c[0] + c[6], c[3] + c[6]); xl = Math.min(xl, c[0] - c[6], c[3] - c[6]); }
    const dx = xr > -1e9 ? clamp(b.bl.dx, xr + 2.5 - (W / 2 + 9), Math.max(xr + 2.5 - (W / 2 + 9), xl - 2.5 + (W / 2 + 9))) : b.bl.dx, bd = xr > -1e9 ? { ...b.bl, dx, er: Math.max(0, Math.min(xr + 6, W / 2 + 7) - (W / 2 + 9) - dx), el: Math.max(0, dx - (W / 2 + 9) - Math.max(xl - 6, -W / 2 - 7)) } : b.bl;
    b.blanket.set(caps, W, L, bd, Math.min(...b.who.filter(w => w.kind === 'person').map(w => w.h * 0.36)) + 2, b.pair, petc);
    const folk = all.filter((c, i) => b.who[i].kind === 'person' || b.who[i].kind === 'kid').flat(), dogs = b.who.filter(w => w.kind === 'dog').map(w => b.fig[w.id + (w.size || '')]);
    for (const w of b.who) if (w.kind === 'cat' || w.kind === 'dog') { const F = b.fig[w.id + (w.size || '')], p = F.p, lie = isCarved(F) && lieW(p, w) > 0; let j = pet(p, w.d);
      // drawing only: a cat is drawn up to 10 inches aside (the counting keeps its place) where it would lie across the blanket's top
      // edge, in the cloth where it rises over a sleeper, in a sleeper or in the dog; it moves there smoothly, and back when it can
      // a dog the same way while it walks, out of the sleepers and the cats, up to 8 inches
      if (isCarved(F)) { const o = F.off || (F.off = [0, 0]), most = w.kind === 'cat' ? 10 : 8;
        // (the dogs, and the other cats, where they are drawn)
        const near = b.who.filter(v => (v.kind === 'cat' || v.kind === 'dog') && v !== w && (w.kind === 'cat' || v.kind === 'cat')).map(v => { const G = b.fig[v.id + (v.size || '')], q = G && G.off; return G && G.caps ? { cat: v.kind === 'cat' ? 1 : 0, caps: q ? G.caps.map(c => [c[0] + q[0], c[1], c[2] + q[1], c[3] + q[0], c[4], c[5] + q[1], c[6]]) : G.caps, y: G.y } : null; }); const still = w.kind === 'dog' && (Math.abs(Math.sin(p.ro * Math.PI / 180)) > 0.6 || p.lg > 0.5);   // (a dog lying down stays where the model puts it, and slides back there)
        for (let it = this.quick ? 10 : 1; it--;) { const D = still ? null : aside(j, o, w, p, F, b, W, caps, folk, near), k = this.quick ? 0.6 : 0.35;
          if (D) { const h = F.hard; o[0] += (D[0] - h[0]) * k + h[0] * (this.quick ? 0.6 : 0.55); o[1] += (D[1] - h[1]) * k + h[1] * (this.quick ? 0.6 : 0.55); } else { o[0] *= 0.96; o[1] *= 0.96; } const l = Math.hypot(o[0], o[1]); if (l > most) { o[0] *= most / l; o[1] *= most / l; } }
        j = shifted(j, o); }
      // (a cat lying on its side, off the blanket, lies on the sheet itself)
      const hAt = q => { const top = 25 + lerp(b.bl.tl, b.bl.tr, clamp((q[0] + W / 2) / W, 0, 1)), on = q[2] > top - 3; if (lie && !on) bare++; return Math.abs(q[0]) < W / 2 ? (on || !lie ? Blanket.height(on ? caps : [], q[0], q[2]) : 0.4 + b.sheet.position.y) : 0; }; let bare = 0;
      const h0 = hAt(j.spine[0]), h3 = hAt(j.spine[3]), h5 = hAt(j.spine[5]), b3 = bare / 3; let y = (h0 + h3 + h5) / 3 - 0.4; F.y = F.y === undefined || this.quick ? y : F.y + (y - F.y) * 0.25;
      // lying on its side (drawing only): the slope of the ground along the body and across it, out over the legs
      let tl = [0, 0]; if (lie) { const s = j.spine, c = s[3], ux = s[5][0] - s[0][0], uz = s[5][2] - s[0][2], ul = Math.hypot(ux, uz) || 1, bl = Math.hypot(j.back[0], j.back[2]) || 1, ox = -j.back[0] / bl, oz = -j.back[2] / bl, r = w.d.H * 0.3;
        const ga = (h5 - h0) / ul, gc = (hAt([c[0] + ox * r, 0, c[2] + oz * r]) - hAt([c[0] - ox * w.d.rB, 0, c[2] - oz * w.d.rB])) / (r + w.d.rB); tl = [ga * ux / ul + gc * ox, ga * uz / ul + gc * oz]; }
      F.tl = F.tl === undefined || this.quick ? tl : [F.tl[0] + (tl[0] - F.tl[0]) * 0.25, F.tl[1] + (tl[1] - F.tl[1]) * 0.25];
      // where the blanket rises over a foot or a knee next to the head, the head rests on it instead of under it
      let hu = 0; if (isCarved(F)) { const q = j.head, top = 25 + lerp(b.bl.tl, b.bl.tr, clamp((q[0] + W / 2) / W, 0, 1)); if (q[2] > top - 3 && Math.abs(q[0]) < W / 2) hu = clamp(Blanket.height(caps, q[0], q[2]) + w.d.head * 0.5 - (q[1] + F.y), 0, w.d.head * 1.4); }
      F.hu = F.hu === undefined || this.quick ? hu : F.hu + (hu - F.hu) * 0.25; F.bare = F.bare === undefined || this.quick ? b3 : F.bare + (b3 - F.bare) * 0.25; F.floor = b.sheet.position.y;
      // the tail bends around the sleepers and lies on the blanket, not through them
      const rest = lie || p.lg > 0.5;
      const adj = w.kind === 'dog' ? (F.off ? (q => shifted(q, F.off)) : null) : F.off ? (q => { q = shifted(q, F.off);
        if (lie) q = legsOn(q, w.d, (x, z) => Math.abs(x) < W / 2 - 0.5 && z > 25 + lerp(b.bl.tl, b.bl.tr, smooth((x + W / 2) / W)) + 1.5 ? Blanket.height(caps, x, z) - F.y : null);
        // lying, the head rests on the blanket where it rises (over a hand or a knee, or the rolled hem), raised with the neck and the
        // shoulders a little less
        if (lie) { const h = q.head, e = 25 + lerp(b.bl.tl, b.bl.tr, smooth((h[0] + W / 2) / W)), g = Math.min(3, Math.abs(h[2] - e)); if (h[2] > e - 3 && Math.abs(h[0]) < W / 2 - 1) { const u = clamp(Blanket.height(caps, h[0], Math.max(h[2], e + 0.5)) + 2.4 * (1 - g / 3) + w.d.head * 1.1 - (h[1] + F.y), 0, w.d.head * 0.7); if (u > 0) q = { ...q, head: [h[0], h[1] + u, h[2]], neck: [q.neck[0], q.neck[1] + u * 0.75, q.neck[2]], spine: q.spine.map((v, i) => i < 4 ? v : [v[0], v[1] + u * (i === 5 ? 0.3 : 0.1), v[2]]), legs: q.legs.map((l, i) => i > 1 ? l : l.map(v => [v[0], v[1] + u * 0.3, v[2]])) }; } }
        // (the dogs and the other cats too; another cat is drawn rounder than its capsules: an inch more room)
        if (!q.tail) return q; const y0 = F.y, cs = folk.concat(...b.who.filter(v => (v.kind === 'cat' || v.kind === 'dog') && v !== w).map(v => { const G = b.fig[v.id + (v.size || '')], q = G && G.off || [0, 0], m = v.kind === 'cat' ? 1 : 0; return G && G.caps ? G.caps.map(c => [c[0] + q[0], c[1] + (G.y || 0), c[2] + q[1], c[3] + q[0], c[4] + (G.y || 0), c[5] + q[1], c[6] + m]) : []; })).map(c => [c[0], c[1] - y0, c[2], c[3], c[4] - y0, c[5], c[6]]), top = x => 25 + lerp(b.bl.tl, b.bl.tr, smooth((x + W / 2) / W));
        const cl = (x, z) => Math.abs(x) < W / 2 + 1 ? Blanket.height(caps, x, z) + wrinkle(clamp(x, -W / 2 - 0.6, W / 2 + 0.6), Math.min(z, L + 0.6)) - y0 : null, ed = x => top(x) + 0.8; let to = 0, lo = 1e9;
        // (lying or curled up the tail lies on what is under it: the cloth, its rolled hem, the bare sheet)
        const gr = rest ? (x, z) => Math.abs(x) > W / 2 - 0.3 || z > L - 0.3 ? null : (z > top(x) - 1.2 ? Blanket.height(caps, x, Math.max(z, top(x) + 0.5)) + wrinkle(x, z) + 1.2 * smooth((top(x) + 3.5 - z) / 2) : 0.4 + b.sheet.position.y) - y0 : null;   // (the rolled hem reaches a little past the top edge)
        const fin = a => tailClear(tailSwing(q, a), w.d, cs, cl, ed, q.tail, lie ? 0.15 : 0.5, gr);   // (lying, the root hardly bends: the rump's skin hangs on it)
        // the bend with the least tail in the sleepers and the cloth once laid (the straight tail first, then ever wider bends); resting, not
        // up the side of the cloth, not held above it and not off the mattress
        // (lying on its side a cat lays its tail round toward its legs: those bends are tried first)
        let sw = SWING; if (lie) { const r = q.tail[0], t = q.tail[5], m = q.legs.flat().reduce((s, v) => [s[0] + v[0], s[1] + v[2]], [0, 0]).map(v => v / q.legs.flat().length), sg = Math.sign((t[0] - r[0]) * (m[1] - r[2]) - (t[2] - r[2]) * (m[0] - r[0])) || 1; sw = [1.5, 2, 1.05, 0.7].map(v => v * sg); sw = sw.concat(SWING.filter(v => !sw.includes(v))); }
        // (unless the cat itself lies at the edge: then the tail hangs over it)
        const off = Math.abs(q.tail[0][0]) > W / 2 - 1 || q.tail[0][2] > L - 1;
        // (every other frame: the tail eases toward the bend found the frame before)
        F.odd = !F.odd; if (F.odd && F.to !== undefined && !this.quick) { to = F.to; lo = 0; } else for (const a of sw) { const f2 = fin(a).tail, n = tailBad(f2, w.d, cs, cl, ed) + (rest ? tailClimb(f2) * 1.5 + f2.reduce((e, v, i) => { const g = i < 2 ? null : gr(v[0], v[2]); return g === null ? e : e + Math.max(0, v[1] - g - w.d.rL - 0.3); }, 0) + (off ? 0 : f2.reduce((e, v) => e + Math.max(0, Math.abs(v[0]) - W / 2 + 1, v[2] - L + 1), 0)) : 0); if (n < lo - 0.05) { lo = n; to = a; } if (n < 0.05) break; }
        F.to = to; F.ta = F.ta === undefined || this.quick ? to : F.ta + (to - F.ta) * 0.3; return fin(F.ta); }) : null;
      F.set(p, Math.sin(now * 0.0032 + (k += 2)), F.y, F.hu, F.tl, F.bare, adj); }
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
