// Cats and dogs as one carved, skinned mesh each (build/bodies/pets.py), posed by the joints of rig.js through bones.js.
// Only the drawing: the count still uses the capsules of rig.js.
import * as T from './vendor/three.module.min.js?v=25a44942';
import { pet } from './rig.js?v=25a44942';
import { petBones } from './bones.js?v=25a44942';
import { fetchBody, skinned, pose } from './skin.js?v=25a44942';
import { surface, packInk } from './coat.js?v=25a44942';
import { blob } from './look.js?v=25a44942';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BASE = new URL('./bodies/', import.meta.url), VER = new URL(import.meta.url).searchParams.get('v') || '';
export const petUrl = kind => new URL(kind + '.bin' + (VER ? '?v=' + VER : ''), BASE).href;
export const petKind = w => w.kind === 'cat' ? 'cat' : w.size;

// c0 main, c1 light (belly, chest, muzzle), c2 marks (stripes, saddle, mask), nose, lid line
const COAT = {
  cat:  { c0: '#C8772F', c1: '#F1DFC2', c2: '#8E4A1C', nose: '#C77E78', ink: '#4A2614', stripe: 1, fur: 0.25 },
  cat2: { c0: '#8F959C', c1: '#EEEDEA', c2: '#4A4F57', nose: '#B88A88', ink: '#2E3036', stripe: 1, fur: 0.25 },
  s:    { c0: '#CFA673', c1: '#EBD9BC', c2: '#3A302A', nose: '#2A2220', ink: '#2A2220', mask: 1, fur: 0.2 },
  s2:   { c0: '#5C4C42', c1: '#E6DDD2', c2: '#2A2320', nose: '#221C1A', ink: '#1E1816', fur: 0.2 },
  m:    { c0: '#B9733A', c1: '#F4EEE4', c2: '#2C2522', nose: '#2A2220', ink: '#2A1E18', beagle: 1, fur: 0.3 },
  m2:   { c0: '#C4955A', c1: '#F4EEE4', c2: '#C4955A', nose: '#5A3E30', ink: '#3A2A20', beagle: 1, fur: 0.3 },
  l:    { c0: '#D2A465', c1: '#E6C795', c2: '#B5844A', nose: '#2E2320', ink: '#3A2A1E', fur: 0.25 },
  l2:   { c0: '#2C2725', c1: '#3A3330', c2: '#2C2725', nose: '#161312', ink: '#121010', fur: 0.25 },
  xl:   { c0: '#C99A60', c1: '#D8B27E', c2: '#2E2724', nose: '#1E1A18', ink: '#1E1A18', mask: 1, fur: 0.2 },
  xl2:  { c0: '#56616D', c1: '#66727F', c2: '#3E4852', nose: '#2A2E33', ink: '#22262A', fur: 0.2 },
};
const coatOf = w => (w.kind === 'cat' ? 'cat' : w.size) + (w.id === 'c1' || w.id === 'd1' ? '2' : '');

// per vertex: base colour, where marks may go, the way the fur lies; from the rest position (pets stand facing -z, back up)
function paint(body, w, C) {
  const { head, geo, region } = body, P = geo.attributes.position, n = P.count, R = head.regions, d = w.d, B = Object.fromEntries(head.bones.map(b => [b.name, b]));
  const col = new Float32Array(n * 3), mk = new Float32Array(n), fl = new Float32Array(n * 3), c = new T.Color(), c0 = new T.Color(C.c0), c1 = new T.Color(C.c1), c2 = new T.Color(C.c2), nose = new T.Color(C.nose);
  const sy = B.sp0.o[1], zt = B.sp0.o[2], zf = B.sp4.o[2] - B.sp4.len, ho = B.head.o, dh = d.head, cat = w.kind === 'cat';
  const col2 = new Float32Array(n * 3), mk2 = new Float32Array(n);
  for (let i = 0; i < n; i++) for (const two of [0, 1]) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = R[(two ? body.region2 : region)[i]], up = (y - sy) / d.rB, along = (zt - z) / (zt - zf);      // along: 0 at the croup, 1 at the withers
    const q = [(x - ho[0]) / dh, (y - ho[1]) / dh, -(z - ho[2]) / dh], onHead = r === 'head' || r === 'muzzle' || r === 'chin' || r === 'nose' || r === 'lid' || r === 'ear';
    let light = 0, mark = 0, dark = 0;
    if (onHead) {
      const muzzle = ss(0.35, 0.6, q[2]) * ss(0.1, -0.15, q[1]), chin = ss(-0.25, -0.45, q[1]) * ss(0.0, 0.3, q[2]);
      light = Math.max(muzzle * (cat ? 0.9 : 0.4), chin * 0.9);
      if (C.mask) dark = ss(0.25, 0.5, q[2]) * ss(0.25, 0.0, q[1]) * 0.95;
      if (C.beagle) { const blaze = ss(0.14, 0.05, Math.abs(q[0])) * ss(0.1, 0.4, q[2]); light = Math.max(light, ss(0.3, 0.55, q[2]) * 0.95, blaze, chin); }
      if (r === 'ear') { dark = Math.max(dark, C.mask ? 0.85 : 0); light = 0; if (!cat && !C.beagle) c.copy(c0).lerp(c2, 0.55); }
    } else if (r === 'tail') {
      mark = 1; if (C.beagle) light = ss(0.7, 0.9, (z - zt) / (d.tail || 12));
    } else {
      const belly = ss(-0.25, -0.75, up), chest = ss(0.75, 0.98, along) * ss(0.1, -0.5, up);
      light = Math.max(belly, chest * (cat ? 1 : 0.7)); mark = ss(-0.45, -0.1, up);
      if (C.beagle) { light = Math.max(belly, chest); dark = ss(-0.05, 0.3, up) * ss(0.02, 0.15, along) * ss(0.92, 0.75, along); }
      if (!cat && !C.beagle) light *= 0.65;
      if (r === 'leg' || r === 'paw') {   // a leg takes the colour of the body where it joins it, so the shoulder has no seam
        const hgt = y / (sy - d.rB * 0.4), top = ss(0.5, 0.9, hgt);
        const ll = cat ? ss(0.18, 0.05, hgt) * 0.55 : C.beagle ? ss(0.75, 0.5, hgt) : ss(0.25, 0.0, hgt) * 0.15, lm = cat ? ss(0.2, 0.4, hgt) : 0;
        light = light * top + ll * (1 - top); mark = mark * top + lm * (1 - top); dark *= top;
      }
    }
    if (!(r === 'ear' && !cat && !C.beagle)) c.copy(c0);
    c.lerp(c1, light); c.lerp(c2, dark);
    if (r === 'nose') c.copy(nose);
    c.toArray(two ? col2 : col, i * 3); (two ? mk2 : mk)[i] = C.stripe ? mark : 0; if (two) continue;
    // fur lies toward the tail and down the sides; down the legs; back over the head; along the tail
    let f = r === 'leg' || r === 'paw' ? [0, -1, 0.15] : r === 'tail' ? [0, 0.1, 1] : onHead ? [q[0] * 0.3, -0.2, 1] : [x / d.rB * 0.5, -Math.max(0, -up) * 0.6, 1];
    const l = Math.hypot(...f); fl.set([f[0] / l, f[1] / l, f[2] / l], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('color2', new T.BufferAttribute(col2, 3)); geo.setAttribute('mark', new T.BufferAttribute(mk, 1)); geo.setAttribute('mark2', new T.BufferAttribute(mk2, 1)); geo.setAttribute('flow', new T.BufferAttribute(fl, 3));
}

export class Pet {
  constructor(w, body) {
    this.w = w; this.g = new T.Group(); const C = COAT[coatOf(w)], cat = w.kind === 'cat';
    const b = { head: body.head, region: body.region, region2: body.region2, geo: body.geo.clone() }; paint(b, w, C);
    const ink = packInk((body.head.ink || []).map(s => ({ ...s, k: s.k || 0 })));
    // (a cat's fur no coarser than a dog's up close: the same grain, a little less bump on its smaller head)
    const m = surface({ fur: { scale: cat ? 2.4 : 2.2, streak: C.fur, bump: cat ? 0.02 : 0.03, along: 0.15 }, stripes: C.stripe ? { color: C.c2, freq: 2.6, warp: 0.4, amount: 0.7, width: 0.35 } : null,
      ink, inkColors: [new T.Color(C.ink), new T.Color(C.nose)], inkCenter: body.head.inkC, inkAxes: body.head.inkAxes, roughness: 0.9, sheen: 0.35, sheenColor: new T.Color(C.c1), sheenRoughness: 0.7, env: 0.5, ao: cat });
    if (cat) evenLegs(b.geo, body.head.bones, w.d);
    this.mesh = skinned(b, m); this.g.add(this.mesh); this.kind = petKind(w);
    // lying on the bare sheet: a faint shadow where the body touches it, and two shapes that only cast a shadow (no colour, no depth) in the head
    // and the trunk, so the shadow reaches the touching points: the shadow's bias lets the round underside near a touching point shade nothing, which left a lit rim an inch wide
    if (cat) { this.touch = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: blob(), color: '#000000', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      this.touch.renderOrder = 2; this.touch.visible = false; this.g.add(this.touch);
      const pg = new T.CylinderGeometry(1, 1, 1, 14, 1).translate(0, 0.5, 0), pm = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: T.FrontSide });
      this.prox = [0, 1].map(() => { const m = new T.Mesh(pg, pm); m.castShadow = true; m.frustumCulled = false; m.visible = false; this.g.add(m); return m; }); }
  }
  // lift: height of the bed or blanket under the body; up: the head raised that much (resting on a fold of the blanket);
  // tilt [dy/dx, dy/dz]: the slope of the ground under a pet lying on its side. Drawing only.
  // bare: how much of it lies on the sheet, not the blanket (0..1), for the contact shadow
  // adj: moves the drawn joints (a few inches aside, the tail around a sleeper), see stage.js
  set(p, br, lift, up = 0, tilt, bare = 0, adj = null) {
    const d = this.w.d; let j = pet(p, d); const s = lieW(p, this.w);
    if (s > 0) j = lying(j, d, CAL, s, tilt, Math.abs(p.ro) === 90 && !p.sw ? j : pet({ ...p, ro: p.ro < 0 ? -90 : 90, sw: 0 }, d));
    if (adj) j = adj(j); this.j = j; this.g.position.y = lift;
    if (this.touch) { const o = s * bare, T0 = this.touch, [P0, P1] = this.prox, U = this.mesh.material.userData.u; T0.visible = P0.visible = P1.visible = o > 0.01; U.uAO.value = 0;
      if (T0.visible) { const a = j.spine[0], h = j.head, f = this.floor || 0, y = f + 0.02 - lift, e = this.g.parent ? this.g.parent.matrixWorld.elements : null,
          c = [(a[0] + h[0]) / 2 - j.back[0] * d.rB * 0.8, (a[2] + h[2]) / 2 - j.back[2] * d.rB * 0.8], ry = Math.atan2(h[0] - a[0], h[2] - a[2]), m = j.spine[3], r = j.spine[5];
        T0.material.opacity = 0.3 * o; T0.position.set(c[0], y, c[1]); T0.rotation.y = ry; T0.scale.set(d.rB * 4.4, 1, Math.hypot(h[0] - a[0], h[2] - a[2]) + d.head * 1.6);
        U.uAO.value = 0.6 * o; if (e) U.uFloor.value = e[1] * h[0] + e[5] * f + e[9] * h[2] + e[13];
        // upright cylinders inside the head and the trunk (their shadow lies within the real one), from the sheet up to 3/4 of the height
        const H = h[1] + lift - f, S = m[1] + lift - f, L2 = Math.hypot(r[0] - a[0], r[2] - a[2]) / 2;
        const n = j.neck, hx = h[0] - n[0], hz = h[2] - n[2], hl = Math.hypot(hx, hz) || 1;   // the head's: reaching on toward the muzzle
        P0.position.set(h[0] + hx / hl * H * 0.25, y, h[2] + hz / hl * H * 0.25); P0.rotation.y = Math.atan2(hx, hz); P0.scale.set(H * 0.7, H * 1.5, H * 0.85);
        P1.position.set((a[0] + r[0]) / 2 - j.back[0] * d.rB * 0.3, y, (a[2] + r[2]) / 2 - j.back[2] * d.rB * 0.3); P1.rotation.y = Math.atan2(r[0] - a[0], r[2] - a[2]); P1.scale.set(S * 0.7, S * 1.5, L2); } }
    if (up > 0) { j.head = [j.head[0], j.head[1] + up, j.head[2]]; j.neck = [j.neck[0], j.neck[1] + up * 0.45, j.neck[2]]; }
    const k = 1 + br * 0.04; pose(this.mesh, petBones(j, d), n => n === 'sp3' || n === 'sp4' ? k : 1);
  }
}

/* Between the two legs of a pair (groin, chest) the carved skin is weighted to one leg or the other with nothing in between, so
   it tears the moment the legs move apart (as the upper pair does lying down). Once per body: near the middle the skin follows
   both legs alike, shading to its own leg by W from the middle, and the body's skin the thigh rather than the lower leg. */
function evenLegs(geo, bones, d) {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, P = geo.attributes.position, nm = bones.map(b => b.name), at = Object.fromEntries(nm.map((n, i) => [n, i]));
  const leg = nm.map(n => /^[fh][lr][0-2]$/.test(n)), thigh = nm.map(n => leg[nm.indexOf(n)] ? at[n.slice(0, 2) + '0'] : -1), mir = nm.map(n => /^[fh][lr]0$/.test(n) ? at[n[0] + (n[1] === 'l' ? 'r' : 'l') + '0'] : -1), W = d.rB * 0.1;
  for (let i = 0; i < P.count; i++) {
    let any = false, body = false; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0) { if (leg[si.getComponent(i, k)]) any = true; else body = true; }
    if (!any) continue;
    const ax = Math.abs(P.getX(i)), m = 0.5 * (1 - ss(0, W, ax)), g = body ? 1 - ss(W * 0.8, W * 2.2, ax) : 0;
    if (g <= 0 && m <= 0) continue;
    const w = new Map(), put = (b, x) => w.set(b, (w.get(b) || 0) + x);
    for (let k = 0; k < 4; k++) { const b = si.getComponent(i, k), x = sw.getComponent(i, k); if (!x) continue; if (!leg[b]) { put(b, x); continue; }
      const t = thigh[b], on = b === t ? x : x * g; if (b !== t) put(b, x - on); put(t, on * (1 - m)); put(mir[t], on * m); }
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0);
    for (let k = 0; k < 4; k++) { const e = top[k]; si.setComponent(i, k, e ? e[0] : 0); sw.setComponent(i, k, e ? e[1] / sum : 0); }
  }
  si.needsUpdate = sw.needsUpdate = true;
}

/* ---------- lying flat on its side ----------
   The rig's 'flat' pose holds the legs straight out from the belly, the upper pair in the air: right for the count, stiff to
   look at. For the drawing the same bones take a resting pose: half the body on the bed, the two lower legs flat on it, the two
   upper legs lying on them (the thigh dropped DIP below level, the lower leg down to the paw beneath it), the head on its cheek.
   The legs keep the rig's directions over the bed: turning a thigh further forward or back pulls the skin of the chest and
   groin more than 1.5 times its length. CAL: the heights that put skin on the bed, measured once from the cat's own mesh
   (node tests/lie.mjs recomputes them and checks the stretch). At run time the pose is only set down on the ground and tilted
   with it; nothing is fitted frame by frame. */
export const lieW = (p, w) => w.kind !== 'cat' ? 0 : ss(0.94, 0.998, Math.abs(Math.sin(p.ro * Math.PI / 180))) * ss(0.6, 0.3, p.lg) * ss(0.25, 0.05, Math.abs(p.sw || 0));
export const CAL = { drop: -0.01, head: 2.17, knee: 1.26, paw: 0.62 };   // inches above the ground: spine lowered by, head joint, lower knee, lower paw
const D = Math.PI / 180, DIP = 16, STACK = 1.3;                          // STACK: an upper paw's height over the lower paw, resting on it
const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  len: a => Math.hypot(a[0], a[1], a[2]), nrm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f] };
// j: the rig's joints; s: how far into the pose (0 rig, 1 lying); tilt: [dy/dx, dy/dz] of the ground; r: the rig's joints
// lying right on its side (the pose is built from these; while it rolls over, j is still part way there)
export function lying(j0, d, cal, s, tilt, r = j0) {
  let j = r; const Y = [0, 1, 0], sy = j.spine[3][1], dn = v => [v[0], v[1] - cal.drop, v[2]];
  const spine = j.spine.map(dn), tail = j.tail.map((v, i) => i ? [v[0], Math.max(d.rL * 0.75, v[1] - cal.drop), v[2]] : dn(v)), neck = dn(j.neck);
  // the head: the same reach from the chest, lowered until the cheek is on the bed
  const ch = spine[5], hv = V.sub(dn(j.head), ch), L0 = V.len(hv), hh = Math.hypot(hv[0], hv[2]) || 1, hy = Math.max(-L0 * 0.95, Math.min(L0 * 0.95, cal.head - ch[1])), hk = Math.sqrt(L0 * L0 - hy * hy) / hh;
  const head = V.add(ch, [hv[0] * hk, hy, hv[2] * hk]);
  const legs = j.legs.map(l => {
    const root = dn(l[0]), lo = l[0][1] < sy, Lt = V.len(V.sub(l[1], l[0])), Ls = V.len(V.sub(l[2], l[1]));
    const flat = (a, b) => V.nrm([b[0] - a[0], 0, b[2] - a[2]]), py = lo ? cal.paw : cal.paw + STACK, ky = lo ? cal.knee : root[1] - Lt * Math.sin(DIP * D);
    const e1 = Math.asin(Math.max(-0.95, Math.min(0.95, (root[1] - ky) / Lt))), knee = V.add(V.add(root, flat(l[0], l[1]), Lt * Math.cos(e1)), Y, -Lt * Math.sin(e1));
    const e2 = Math.asin(Math.max(-0.95, Math.min(0.99, (knee[1] - py) / Ls))), paw = V.add(V.add(knee, flat(l[1], l[2]), Ls * Math.cos(e2)), Y, -Ls * Math.sin(e2));
    return [root, knee, paw];
  });
  let L = { spine, neck, head, back: j.back, side: j.side, u: j.u, fd: V.add(j.fd, Y, -0.12), hup: j.hup, legs, tail };
  if (tilt && (tilt[0] || tilt[1])) L = tiltBy(L, [spine[3][0], 0, spine[3][2]], tilt);
  if (s >= 1) return L;
  // between poses: each chain of joints turns part of the way, its bones kept at their length
  j = j0; const o = { ...L };
  const chain = (a, b, at = V.lerp(a[0], b[0], s)) => { const c = [at]; for (let i = 1; i < a.length; i++) { const da = V.sub(a[i], a[i - 1]); c.push(V.add(c[i - 1], V.nrm(V.lerp(da, V.sub(b[i], b[i - 1]), s)), V.len(da))); } return c; };
  const body = chain([...j.spine, j.neck, j.head], [...L.spine, L.neck, L.head]);
  o.spine = body.slice(0, 6); o.neck = body[6]; o.head = body[7]; o.tail = chain(j.tail, L.tail, o.spine[0]);
  for (const k of ['back', 'side', 'u', 'fd', 'hup']) o[k] = V.nrm(V.lerp(j[k], L[k], s));
  o.legs = j.legs.map((l, i) => chain(l, L.legs[i]));
  return o;
}
// turn the whole pose so its up is the ground's normal (at most 25 degrees), about a point on the ground
function tiltBy(L, c, [ax, az]) {
  const m = Math.hypot(ax, az), lim = Math.tan(25 * D), k = m > lim ? lim / m : 1, n = V.nrm([-ax * k, 1, -az * k]);
  const axis = V.nrm([n[2], 0, -n[0]]), cs = n[1], sn = Math.sqrt(Math.max(0, 1 - cs * cs));
  const rot = v => { const [x, y, z] = axis, d = x * v[0] + y * v[1] + z * v[2], c2 = [y * v[2] - z * v[1], z * v[0] - x * v[2], x * v[1] - y * v[0]];
    return [v[0] * cs + c2[0] * sn + x * d * (1 - cs), v[1] * cs + c2[1] * sn + y * d * (1 - cs), v[2] * cs + c2[2] * sn + z * d * (1 - cs)]; };
  const P = v => V.add(c, rot(V.sub(v, c)));
  return { spine: L.spine.map(P), tail: L.tail.map(P), neck: P(L.neck), head: P(L.head), legs: L.legs.map(l => l.map(P)), back: rot(L.back), side: rot(L.side), u: rot(L.u), fd: rot(L.fd), hup: rot(L.hup) };
}
export const loadPet = w => fetchBody(petUrl(petKind(w)));

// the drawn joints moved by o = [dx, dz] (drawing only: the counting keeps the model's place)
export function shifted(j, o) { const P = v => [v[0] + o[0], v[1], v[2] + o[1]];
  return { ...j, spine: j.spine.map(P), neck: P(j.neck), head: P(j.head), legs: j.legs.map(l => l.map(P)), tail: j.tail.map(P) }; }
// the tail kept out of the sleepers (capsules [x0,y0,z0,x1,y1,z1,r] in the pet's own coordinates) and out of the blanket: where the
// cloth is low it lies on it (cloth(x, z): the height of the cloth there, null off the blanket; hem: near its rolled top edge),
// where it rises high it bends back off the blanket (edge(x): the top edge); each piece keeps its length, so the tail curves aside
export function tailClear(j, d, caps, cloth, edge, orig = null, root = 0.15, ground = null) {
  const t = j.tail.map(v => v.slice()), r = d.rL * 1.2;
  for (let i = root > 0.3 ? 1 : 2; i < t.length; i++) { const v = t[i], a = t[i - 1], T0 = orig || j.tail, len = Math.hypot(T0[i][0] - T0[i - 1][0], T0[i][1] - T0[i - 1][1], T0[i][2] - T0[i - 1][2]);   // (the pieces' own lengths: a swing does not keep them)
    for (const c of caps) { const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], dd = dx * dx + dy * dy + dz * dz || 1e-9; let q = ((v[0] - c[0]) * dx + (v[1] - c[1]) * dy + (v[2] - c[2]) * dz) / dd; q = q < 0 ? 0 : q > 1 ? 1 : q;
      const ex = v[0] - c[0] - q * dx, ey = v[1] - c[1] - q * dy, ez = v[2] - c[2] - q * dz, e = Math.hypot(ex, ez), need = c[6] + r;
      if (Math.hypot(ex, ey, ez) < need && e > 1e-6) { const k = Math.sqrt(Math.max(0, need * need - ey * ey)) / e; if (k > 1) { v[0] = c[0] + q * dx + ex * k; v[2] = c[2] + q * dz + ez * k; } } }
    const e = edge(v[0]); if (v[2] > e - 1.8) { const c = cloth(v[0], v[2]); if (c !== null) { const lie = c + d.rL * 1.1 + (v[2] < e + 2.5 ? 1.2 : 0); if (lie - v[1] > 2.5 && v[2] < e + 6) v[2] = e - 1.8; else if (v[1] < lie) v[1] = lie; } }   // (far from the top edge: onto the cloth)
    if (ground && i > 1) { const g = ground(v[0], v[2]); if (g !== null && v[1] > g + d.rL * 0.9) v[1] = g + d.rL * 0.9; }
    const ux = v[0] - a[0], uy = v[1] - a[1], uz = v[2] - a[2], ul = Math.hypot(ux, uy, uz) || 1, w = [a[0] + ux / ul * len, a[1] + uy / ul * len, a[2] + uz / ul * len];
    // (kept to its length it may swing back under the edge: there it stops at the edge, a little shorter)
    const e2 = edge(w[0]); if (w[2] > e2 - 1.8 && w[2] < e2 + 6) { const c = cloth(w[0], w[2]); if (c !== null && c + d.rL * 1.1 + (w[2] < e2 + 2.5 ? 1.2 : 0) - w[1] > 2.5) w[2] = e2 - 1.8; }
    if (ground && i > 1) { const g = ground(w[0], w[2]); if (g !== null && w[1] < g + d.rL * 0.85) w[1] = g + d.rL * 0.85; }
    t[i] = w; }
  // (two passes of smoothing first: a piece pushed aside takes its neighbours along, a curve rather than a kink)
  if (orig) for (let p = 0; p < 2; p++) for (let i = 1; i < t.length - 1; i++) for (let c = 0; c < 3; c++) t[i][c] = t[i][c] * 0.5 + (t[i - 1][c] + t[i + 1][c]) * 0.25;
  let o = orig ? bendLimit(t, orig, 0.5, root) : t;
  // last, smoothing and the bend limit may have let a piece sink: each piece back on the cloth under it (or the ground under a tail
  // lying down), the next pieces following at their lengths
  if (ground || cloth) for (let pass = 0; pass < 4; pass++) { o = o.map(v => v.slice());
    for (let i = 2; i < o.length; i++) { const v = o[i], a = o[i - 1], len = Math.hypot(...V.sub((orig || j.tail)[i], (orig || j.tail)[i - 1]));
      // (out of the sleepers again, sideways: the bend limit may have turned it back into one)
      for (const c of caps) { const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], dd = dx * dx + dy * dy + dz * dz || 1e-9; let q = ((v[0] - c[0]) * dx + (v[1] - c[1]) * dy + (v[2] - c[2]) * dz) / dd; q = q < 0 ? 0 : q > 1 ? 1 : q;
        const ex = v[0] - c[0] - q * dx, ey = v[1] - c[1] - q * dy, ez = v[2] - c[2] - q * dz, h = Math.hypot(ex, ez), need = c[6] + r;
        if (Math.hypot(ex, ey, ez) < need && h > 1e-6) { const k = Math.sqrt(Math.max(0, need * need - ey * ey)) / h; if (k > 1) { v[0] = c[0] + q * dx + ex * k; v[2] = c[2] + q * dz + ez * k; } } }
      const e = edge(v[0]); let lo = -1e9;
      if (v[2] > e - 1.8) { const c = cloth(v[0], v[2]); if (c !== null) lo = c + d.rL * 0.95 + 1.2 * Math.min(1, Math.max(0, (e + 3.5 - v[2]) / 2)); }
      let hi = 1e9; if (ground) { const g = ground(v[0], v[2]); if (g !== null) { lo = Math.max(lo, g + d.rL * 0.85); hi = Math.max(lo, g + d.rL * 0.9) + 0.8; } }
      // (and lying down, not held well above it either: the bend limit may have kept a piece up)
      if (v[1] < lo || v[1] > hi) v[1] = v[1] < lo ? lo : hi - 0.6; o[i] = V.add(a, V.nrm(V.sub(v, a)), len); }
    // (and no sharper bend than the skin takes)
    if (orig) o = bendLimit(o, orig, 0.5, root); }   // (every piece at its length from the one before: a piece lifted moves the rest along)
  return { ...j, tail: o };
}
// how much a tail climbs above its root (inches past 1.2): a tail laid up the side of a blanket rising over a sleeper reads as a stick
export const tailClimb = t => t.reduce((s, v) => s + Math.max(0, v[1] - t[0][1] - 1.2), 0);
// no joint of the tail bent more than in the pose (orig) by over extra radians (the root by over root), the pieces keeping their
// lengths: a kink stretches its skin
function bendLimit(t, o, extra, root) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), out = [t[0].slice()]; let pn = null, po = null;
  for (let i = 1; i < t.length; i++) { const on = nrm(sub(o[i], o[i - 1])), len = Math.hypot(...sub(o[i], o[i - 1])), ref = pn || on, allow = pn ? ang(po, on) + extra : root;
    let n = nrm(sub(t[i], out[i - 1])); const a = ang(ref, n);
    if (a > allow) { const c = dot(ref, n), p = [n[0] - ref[0] * c, n[1] - ref[1] * c, n[2] - ref[2] * c], pl = Math.hypot(...p); if (pl > 1e-6) { const cb = Math.cos(allow), sb = Math.sin(allow) / pl; n = nrm([ref[0] * cb + p[0] * sb, ref[1] * cb + p[1] * sb, ref[2] * cb + p[2] * sb]); } }
    out.push([out[i - 1][0] + n[0] * len, out[i - 1][1] + n[1] * len, out[i - 1][2] + n[2] * len]); pn = n; po = on; }
  return out;
}
// the tail swung about its root, the further pieces more (a bend, not a turn; not its first piece): a radians about the vertical
export function tailSwing(j, a) { if (!a) return j; const r = j.tail[0];
  return { ...j, tail: j.tail.map((v, i) => { const b = a * Math.max(0, Math.min(1, (i - 1) / 4)), c = Math.cos(b), s = Math.sin(b), x = v[0] - r[0], z = v[2] - r[2]; return [r[0] + x * c - z * s, v[1], r[2] + x * s + z * c]; }) }; }
// how badly a tail lies: its pieces inside a sleeper, or under cloth that rises well above it (same arguments as tailClear)
export function tailBad(t, d, caps, cloth, edge) { let n = 0;
  for (let i = 2; i < t.length; i++) { const v = t[i];
    for (const c of caps) { const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], dd = dx * dx + dy * dy + dz * dz || 1e-9; let q = ((v[0] - c[0]) * dx + (v[1] - c[1]) * dy + (v[2] - c[2]) * dz) / dd; q = q < 0 ? 0 : q > 1 ? 1 : q;
      const e = c[6] + d.rL * 1.5 - Math.hypot(v[0] - c[0] - q * dx, v[1] - c[1] - q * dy, v[2] - c[2] - q * dz); if (e > 0) n += e; }
    const e = edge(v[0]); if (v[2] > e - 1.8) { const c = cloth(v[0], v[2]); if (c !== null) { const k = c + (v[2] < e + 2.5 ? 1.2 : 0) - (v[1] - d.rL) - 0.2; if (k > 0) n += k; } } }
  return n; }
// lying on the blanket: a paw or a knee below the cloth under it (ground(x, z): the lowest its middle may be, null where there is
// no blanket) is lifted onto it, the shin turning up at the knee and keeping its length (not the thigh: the belly's and the
// shoulders' skin hang on it)
export function legsOn(j, d, ground) {
  const r = d.rL * 1.1; let any = false;
  const legs = j.legs.map(([h, k, p], i) => { const g = i < 2 ? null : ground(p[0], p[2]); if (g === null || p[1] >= g - r) return [h, k, p];   // (hind legs: a front one pulls the chest's skin)
    any = true; const ls = Math.hypot(p[0] - k[0], p[1] - k[1], p[2] - k[2]), q = [p[0] - k[0], Math.min(g + r, p[1] + ls * 0.5) - k[1], p[2] - k[2]], n = Math.hypot(...q) || 1;
    return [h, k, [k[0] + q[0] / n * ls, k[1] + q[1] / n * ls, k[2] + q[2] / n * ls]]; });
  return any ? { ...j, legs } : j;
}
