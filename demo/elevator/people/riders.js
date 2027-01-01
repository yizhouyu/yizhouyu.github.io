// The riders as carved people: the bed demo's bodies (Blender Studio Human Base Meshes heads, CC0; see ../../build/people),
// standing, eyes open, in day clothes and shoes. A rider can hold the car's handrail, and has a calm and a scared face
// (brows up, eyes wide, mouth open) that a fall swaps in. Units: inches inside a rider, the group is scaled to metres.
import * as T from '../vendor/three.module.min.js?v=08254dd1';
import { humanBones } from './bones.js?v=08254dd1';
import { fetchBody, pose } from './skin.js?v=08254dd1';
import { surface, packInk } from './coat.js?v=08254dd1';

const BASE = new URL('./', import.meta.url);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const SEX = { p0: 'm', p1: 'f', p2: 'm', p3: 'f' };
export const load = hair => Promise.all([fetchBody(new URL((SEX[hair] === 'f' ? 'adultf' : 'adult') + '.bin', BASE).href), fetchBody(new URL(hair + '.bin', BASE).href)]);

// body sizes for a height in inches (the bed's rig.js bodyDims, adults only)
const shoulder = h => (0.2932 * h * 2.54 - 1.195) / 2.54;
export function dims(h) { const sw = shoulder(h); return { h, sw, head: h * 0.07, spine: 0.335 * h, neck: 0.075 * h, sh: sw * 0.37, hip: 0.052 * h, ua: 0.196 * h, fa: 0.2 * h, th: 0.236 * h, sn: 0.245 * h, rT: h * 0.072, rA: h * 0.026, rL: h * 0.041 }; }

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a two-bone arm from the shoulder to a target: the elbow bends toward `pole`; a target out of reach gives a straight arm toward it
function reach(sh, to, l1, l2, pole) {
  let v = sub(to, sh), D = Math.hypot(...v); const dir = nrm(v); D = Math.min(D, (l1 + l2) * 0.995); D = Math.max(D, Math.abs(l1 - l2) + 0.5);
  const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hgt = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = sub(pole, dir.map(x => x * dot(pole, dir))); p = nrm(p);
  const el = add(add(sh, dir, a), p, hgt); return [sh, el, add(sh, dir, D)];
}

/* joints of a rider, feet on the floor at y = 0, facing +z (the rider's own inches).
   o: { brace 0..1 (knees give a little, feet apart, head up: the fall), crouch 0..1 (down on the heels, the back bent forward), sink 0..1 (how far the hips go back in a crouch: less with a wall behind),
        hands: [L, R], each null (hangs), 'up' (flung out for balance), 'knee', 'chest', 'head' (both forearms over it),
        or { p: [x, y, z] the wrist, back: the way the back of the hand faces } (a rail, a wall, a neighbour's shoulder) } */
export function stance(d, o = {}) {
  const b = o.brace || 0, c = o.crouch || 0, D = Math.PI / 180, F = [0, 0, 1], S = [1, 0, 0];
  const th = (b * 24 + c * 96) * D, sn = (b * 20 + c * 88) * D, hipY = d.th * Math.cos(th) + d.sn * Math.cos(sn) + d.h * 0.04;
  const hip = [0, hipY, -b * 1.2 - c * d.th * 0.42 * (o.sink ?? 1)], up = nrm([0, 1, b * 0.1 + c * 0.75]);
  const neck = add(hip, up, d.spine), head = add(neck, nrm(add(up, [0, 0, -b * 0.25 - c * 0.3])), d.neck), shl = add(neck, up, -d.h * 0.028);
  const leg = sg => { const r0 = add(hip, S, sg * d.hip), knee = add(r0, nrm([sg * (0.06 + c * 0.25), -Math.cos(th), Math.sin(th)]), d.th);
    const dy = knee[1] - d.h * 0.04, dz = Math.sqrt(Math.max(0, d.sn * d.sn - dy * dy - (sg * (b * 2.6 + c * 2)) ** 2));   // the ankle on the floor, the shin its full length
    return [r0, knee, [knee[0] + sg * (b * 2.6 + c * 2), d.h * 0.04, knee[2] - dz]]; };
  const hs = o.hands || [], chest = add(neck, up, -d.spine * 0.3), want = (sg, t, sh, legs) => {
    if (t === 'up') return { p: add(sh, nrm([sg * 0.75, 0.5, 0.3]), (d.ua + d.fa) * 0.97), back: [0, 0, 1], pole: [sg * 0.3, -0.6, 0.5] };
    if (t === 'knee') return { p: add(add(legs[1], [sg * 0.5, 2.5, 2.5]), F, 0), back: [0, 1, 0.4] };
    // (2026-12-31) the elbow out and forward (forearm 0.23 in clear of the trunk; more forward, a full car's front row cannot crouch). Held out at the side it left a small dark triangle of the wall between the
    // upper arm, the forearm and the body, which read as a hole in the elbow (and pulled back, the forearm went through the ribs)
    if (t === 'chest') return { p: add(add(add(chest, up, -d.spine * 0.07), F, d.rT * 1.2), S, -sg * d.sh * 0.3), back: [sg * 0.2, 0, 1], pole: [sg * 0.5, -1, 0.3] };
    if (t === 'head') return { p: add(add(head, up, d.head * 1.25), F, d.head * 0.9).map((v, i) => i ? v : v - sg * d.head * 0.15), back: [0, 0.3, 1], pole: [sg, 0.2, 0.6] };
    return t && t.p ? t : null; };
  const legL = leg(-1), legR = leg(1), hx = [], arm = sg => { const sh = add(shl, S, sg * d.sh), w = want(sg, hs[sg < 0 ? 0 : 1], sh, sg < 0 ? legL : legR);
    if (w) { hx.push(w.back || [0, 1, 0]); return reach(sh, w.p, d.ua, d.fa, w.pole || [sg * 0.25, -1, -0.35]); }
    hx.push([sg, 0, 0.3]); const hang = nrm([sg * 0.03, -1, 0.06 + c * 0.9]), el = add(sh, hang, d.ua); return [sh, el, add(el, nrm([-sg * 0.02, -0.9, 0.2 + c]), d.fa)]; };   // arms close to the body: a full car stands three abreast
  const r = (o.look || 0) * D, face = [Math.sin(r), b * 0.25 - c * 0.1, Math.cos(r)], armL = arm(-1), armR = arm(1);
  const J = { hip, neck, head, u: up, front: F, side: S, face: nrm(face), armL, armR, legL, legR, hx };
  if (o.shift) for (const k of ['hip', 'neck', 'head']) J[k] = add(J[k], o.shift); if (o.shift) for (const k of ['armL', 'armR', 'legL', 'legR']) J[k] = J[k].map(p => add(p, o.shift));
  return J;
}
// the same joints mixed: one pose fading into another (bone lengths are close enough between two poses of one body)
// path (2026-12-31): how a hand that goes up past the shoulder, or comes down past it, travels: PATHS[path] (crowd.json gives each
// rider one for the fall, `rise`, and one for going down after a crash, `drop`); none = the joints in straight lines, as before
export function mix(a, b, f, path) {
  const L = (p, q) => p.map((v, i) => v + (q[i] - v) * f), o = {};
  for (const k in a) o[k] = Array.isArray(a[k][0]) ? a[k].map((p, i) => L(p, b[k][i])) : L(a[k], b[k]);
  o.u = nrm(o.u); o.face = nrm(o.face); o.hx = o.hx.map(nrm);
  if (PATHS[path] && f > 0 && f < 1) for (const k of ['armL', 'armR']) o[k] = swing(a[k], b[k], f, o, PATHS[path]) || o[k];
  return o;
}
// an arm on its way from one pose to the next (2026-12-31). Mixing the joints in straight lines took the hand on the chord between
// the two places: from the hip to over the head that chord runs through the chin and the face (seen for about 0.1 s in every fall),
// and the bones stretched and shrank on the way. On a path the hand turns round the shoulder, at a length between the two, by way of
// a point out to the side ('side', as a raised arm goes), up beside the head with the elbow bent ('close', 'tight') or high in front,
// well clear of the face ('front'), whichever has room; the elbow is solved again for bones of the right length, bent the way the two poses bend it. plan() picks the first path
// on which the arm hits nobody and no wall; an arm that stays below the shoulder keeps the straight line.
// [out to the side, up, forward] of the point on the way, and how much the elbow bends there (the hand that much nearer the shoulder)
// 'clear' (no room for any of them, in a full car): the straight line, the hand pushed out of the way of the head only as far as it must
export const PATHS = { side: [0.62, 0.42, 0.42, 0], close: [0.3, 0.85, 0.3, 0.3], front: [0.12, 0.55, 0.82, 0.15], tight: [0.22, 0.9, 0.2, 0.45], clear: 'clear' };
const slerp = (p, q, t) => { const c = Math.max(-1, Math.min(1, dot(p, q))), w = Math.acos(c); if (w < 1e-4) return nrm(add(p, sub(q, p), t)); const s = Math.sin(w); return nrm(add(p.map(v => v * Math.sin((1 - t) * w) / s), q, Math.sin(t * w) / s)); };
const across = (v, ax) => nrm(sub(v, ax.map(x => x * dot(v, ax))));
function swing(A, B, f, o, M) {
  const sh = add(A[0], sub(B[0], A[0]), f), va = sub(A[2], A[0]), vb = sub(B[2], B[0]), la = Math.hypot(...va), lb = Math.hypot(...vb);
  const dA = nrm(va), dB = nrm(vb);
  if (M !== 'clear' && (dot(dA, o.u) < 0.15) === (dot(dB, o.u) < 0.15)) return null;   // not past the shoulder: the straight line
  if (M === 'clear') {   // (any arm: in a crouch the head comes down to the hands)   // the hand (a little past the wrist) kept out of a ball round the head, the push fading out as it arrives
    const W = add(A[2], sub(B[2], A[2]), f), E = add(A[1], sub(B[1], A[1]), f), hd = Math.hypot(...sub(o.head, o.neck)) * 0.93, hc = add(add(o.head, o.u, hd * 0.45), o.face, hd * 0.1);
    const hp = add(W, nrm(sub(W, E)), hd * 0.7), v = sub(hp, hc), dd = Math.hypot(...v), R = hd * 1.55, k = Math.min(1, (1 - f) * 10);
    if (dd >= R) return null; const to = add(W, nrm(v), (R - dd) * k);
    const L1 = Math.hypot(...sub(A[1], A[0])) * (1 - f) + Math.hypot(...sub(B[1], B[0])) * f, L2 = Math.hypot(...sub(A[2], A[1])) * (1 - f) + Math.hypot(...sub(B[2], B[1])) * f;
    return reach(sh, to, L1, L2, across(sub(E, sh), nrm(sub(to, sh)))); }
  const sg = Math.sign(dot(sub(A[0], o.neck), o.side)) || 1, mid = nrm(add(add(o.side.map(v => v * sg * M[0]), o.u, M[1]), o.front, M[2]));
  const dir = slerp(slerp(dA, mid, f), slerp(mid, dB, f), f);
  const L1 = Math.hypot(...sub(A[1], A[0])) * (1 - f) + Math.hypot(...sub(B[1], B[0])) * f, L2 = Math.hypot(...sub(A[2], A[1])) * (1 - f) + Math.hypot(...sub(B[2], B[1])) * f;
  const to = add(sh, dir, (la + (lb - la) * f) * (1 - M[3] * Math.sin(Math.PI * f))), pa = across(sub(A[1], A[0]), dA), pb = across(sub(B[1], B[0]), dB);
  return reach(sh, to, L1, L2, nrm(add(pa.map(v => v * (1 - f)), pb, f)));
}
// rough capsules of the drawn body [a, b, r] (inches, the rider's own space): for the test that nobody goes through a wall or another rider
export function caps(j, d) {
  const o = [], c = (a, b, r, part) => o.push({ a, b, r, part }), hd = add(j.head, j.u, d.head * 0.15);
  for (const sg of [-1, 1]) { const x = j.side.map(v => v * sg * d.sw * 0.13); c(add(j.hip, x), add(add(j.neck, j.u, -d.h * 0.035), x), d.rT * 0.82, 'body'); }
  // the seat: the carved pelvis and buttocks reach further back than the trunk capsules once the body crouches (2026-12-31, the mesh check
  // of 12 after a crash found hands of the row behind inside the hips in front)
  { const k = d.h / 66, back = add(j.hip, j.front, -1.2 * k); c(add(back, j.side, -2.4 * k), add(back, j.side, 2.4 * k), 3.2 * k, 'body'); }
  c(hd, add(hd, j.u, d.head * 0.75), d.head * 0.76, 'head');   // with the hair
  for (const a of [j.armL, j.armR]) { const f = nrm(sub(a[2], a[1])); c(a[0], a[1], d.rA * 1.05, 'arm'); c(a[1], a[2], d.rA * 0.85, 'arm'); c(a[2], add(a[2], f, d.h * 0.09), d.rA * 0.75, 'hand'); }
  for (const l of [j.legL, j.legR]) { c(l[0], l[1], d.rL * 1.05, 'leg'); c(l[1], l[2], d.rL * 0.75, 'leg'); c(add(add(l[2], [0, -d.h * 0.02, 0]), j.front, -d.h * 0.02), add(add(l[2], [0, -d.h * 0.025, 0]), j.front, d.h * 0.11), d.rL * 0.64, 'foot'); }   // the whole shoe, heel to toe
  return o;
}
// the bed's bones keep the hand's back toward the body's front; here it turns as stance() says, the forearm half as much
function turnHands(B, j) {
  for (const [k, i] of [['L', 0], ['R', 1]]) for (const [nm, f] of [['ha' + k, 1], ['fa' + k, 0.5]]) { const b = B.find(q => q.name === nm), want = j.hx[i];
    let x = nrm(add(b.x.map(v => v * (1 - f)), want, f)); x = sub(x, b.y.map(v => v * dot(x, b.y))); if (Math.hypot(...x) > 1e-3) b.x = nrm(x); }
  return B;
}

// per vertex colours: skin (warmer on cheeks, nose, ears), lips, the white of the eyes; shirt, trousers, cuffs, shoes
function paint(body, o) {
  const { head, geo, region } = body, P = geo.attributes.position, n = P.count, R = head.regions, hb = head.bones.find(b => b.name === 'head');
  const hx = new T.Vector3(...hb.x), hy = new T.Vector3(...hb.y), hz = new T.Vector3().crossVectors(hx, hy), ho = new T.Vector3(...hb.o), dh = hb.len;
  const c = new T.Color(), v = new T.Vector3(), skin = new T.Color(o.skin), warm = new T.Color(o.skin).lerp(new T.Color('#E0615A'), 0.32), lip = new T.Color(o.skin).lerp(new T.Color('#B8544E'), 0.42);
  const C = { shirt: new T.Color(o.shirt), pants: new T.Color(o.pants), cuff: new T.Color(o.shirt).multiplyScalar(0.86), shoe: new T.Color(o.shoe || '#2a2420'), eye: new T.Color('#F2EEE8') };
  const out = [new Float32Array(n * 3), new Float32Array(n * 3)], mk = new Float32Array(n);
  for (let i = 0; i < n; i++) for (const two of [0, 1]) {
    const r = R[(two ? body.region2 : region)[i]];
    if (C[r]) c.copy(C[r]); else if (r === 'lip') c.copy(lip);
    else {
      c.copy(skin); v.set(P.getX(i), P.getY(i), P.getZ(i)).sub(ho); const x = v.dot(hx) / dh, y = v.dot(hy) / dh, z = v.dot(hz) / dh;
      if (Math.abs(y) < 1.3 && Math.abs(x) < 1.2) {
        const cheek = Math.exp(-(((Math.abs(x) - 0.38) / 0.16) ** 2 + ((y + 0.3) / 0.14) ** 2)) * ss(0.3, 0.55, z), nose = Math.exp(-((x / 0.08) ** 2 + ((y + 0.3) / 0.1) ** 2)) * ss(0.6, 0.8, z);
        const ear = ss(0.62, 0.72, Math.abs(x)) * ss(0.35, 0.1, Math.abs(y + 0.08)) * ss(0.4, 0.2, Math.abs(z + 0.04));
        c.lerp(warm, Math.min(1, cheek * 0.62 + nose * 0.5 + ear * 0.5));
        const ly = head.kind === 'adultf' ? -0.556 : -0.588, e = Math.hypot(x / 0.185, (y - ly - 0.004) / 0.082), lp = ss(1.18, 0.78, e) * ss(0.7, 0.8, z);
        if (lp > 0) c.lerp(lip, lp * 0.8);
      }
    }
    c.toArray(out[two], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(out[0], 3)); geo.setAttribute('color2', new T.BufferAttribute(out[1], 3));
  geo.setAttribute('mark', new T.BufferAttribute(mk, 1)); geo.setAttribute('mark2', new T.BufferAttribute(mk, 1)); geo.setAttribute('flow', new T.BufferAttribute(new Float32Array(n * 3), 3));
}

/* new Rider([body, hair], { h: inches, skin, hair, shirt, pants, shoe, iris })  .g: the group (metres), .set(joints, fear 0..1) */
export class Rider {
  constructor([body, hairBody], o) {
    this.o = o; this.d = dims(o.h); this.g = new T.Group(); this.g.scale.setScalar(0.0254);
    const b = { head: body.head, region: body.region, region2: body.region2, geo: body.geo.clone() }; paint(b, o);
    const hairC = new T.Color(o.hair), lash = new T.Color(o.hair).lerp(new T.Color('#120d0b'), 0.6);
    this.calm = packInk(body.head.ink || []); this.fear = packInk(body.head.inkFear || body.head.ink || []);
    const m = this.m = surface({ ink: this.calm, inkColors: [lash, new T.Color(o.iris || '#5b3d27'), new T.Color(hairC).lerp(new T.Color(o.skin), 0.15), new T.Color(o.skin).lerp(new T.Color('#2e1010'), 0.8)],
      inkCenter: body.head.inkC, inkAxes: body.head.inkAxes, roughness: 0.72, sheen: 0.2, sheenColor: new T.Color('#FFFFFF'), sheenRoughness: 0.75, sheenTint: 1, env: 0.5 });
    const mesh = this.mesh = new T.SkinnedMesh(b.geo, m), bones = [], inv = [], M = new T.Matrix4();
    for (const r of body.head.bones) { const nb = new T.Bone(); nb.name = r.name; nb.matrixAutoUpdate = false; frame(r, nb.matrix); bones.push(nb); inv.push(nb.matrix.clone().invert()); }
    mesh.add(...bones); mesh.bind(new T.Skeleton(bones, inv), M); mesh.frustumCulled = false; mesh.castShadow = true;
    mesh.userData.rest = body.head.bones; mesh.userData.byName = Object.fromEntries(body.head.bones.map((r, i) => [r.name, i])); this.g.add(mesh);
    const hg = hairBody.geo.clone(), hn = hg.attributes.position.count, hc = new Float32Array(hn * 3), z = new Float32Array(hn);
    const hb = hairBody.head.bones.find(r => r.name === 'head'), ho = new T.Vector3(...hb.o), hx = new T.Vector3(...hb.x), hy = new T.Vector3(...hb.y), hz = new T.Vector3().crossVectors(hx, hy), fl = new T.Float32BufferAttribute(hn * 3, 3), HP = hg.attributes.position, f = new T.Vector3();
    const from = ho.clone().addScaledVector(hy, hb.len * 0.5).addScaledVector(hz, hb.len * 1.1);           // hair lies back from the forehead over the crown (as on the bed)
    for (let i = 0; i < hn; i++) { hairC.toArray(hc, i * 3); f.set(HP.getX(i), HP.getY(i), HP.getZ(i)).sub(from).normalize(); fl.setXYZ(i, f.x, f.y, f.z); }
    hg.setAttribute('color', new T.BufferAttribute(hc, 3)); hg.setAttribute('color2', new T.BufferAttribute(hc, 3)); hg.setAttribute('flow', fl); hg.setAttribute('mark', new T.BufferAttribute(z, 1)); hg.setAttribute('mark2', new T.BufferAttribute(z, 1));
    const hi = mesh.userData.byName.head, si = hg.attributes.skinIndex; for (let i = 0; i < hn; i++) si.setXYZW(i, hi, 0, 0, 0);
    this.hair = new T.SkinnedMesh(hg, surface({ fur: { scale: 1.7, streak: 0.07, bump: 0.02, along: 0.05 }, roughness: 0.6, sheen: 0.4, sheenColor: new T.Color(hairC).lerp(new T.Color('#FFFFFF'), 0.3), sheenRoughness: 0.4, env: 0.6 }));
    this.hair.bind(mesh.skeleton, M); this.hair.frustumCulled = false; this.hair.castShadow = true; this.g.add(this.hair);
    this.scared = false; this.set(stance(this.d), 0);
  }
  set(j, fear = 0) {
    const k = this.d.h / 66; pose(this.mesh, j.hx ? turnHands(humanBones(j, this.d), j) : humanBones(j, this.d), () => k);
    const sc = fear > 0.5; if (sc !== this.scared) { this.scared = sc; const p = sc ? this.fear : this.calm, u = this.m.userData.u; u.uInkA.value = p.a; u.uInkB.value = p.b; u.uInkN.value = p.n; }
  }
  dispose() { this.mesh.geometry.dispose(); this.m.dispose(); this.hair.material.dispose(); this.hair.geometry.dispose(); }
}
function frame(f, out) {
  const X = new T.Vector3(...f.x), Y = new T.Vector3(...f.y), Z = new T.Vector3().crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
  return out.set(X.x, Y.x, Z.x, f.o[0], X.y, Y.y, Z.y, f.o[1], X.z, Y.z, Z.z, f.o[2], 0, 0, 0, 1);
}

// the riders of the page: four hair styles (two heads), skin, hair and clothes taken in turn, so neighbours differ
export const HAIRS = ['p0', 'p1', 'p2', 'p3'];
const SKINS = ['#EAC3A2', '#C98F68', '#F1CDB0', '#9C6A4A', '#D9A27E', '#7A5038', '#E7BB98'], HAIRC = ['#2B211D', '#1E1714', '#6E4B32', '#2A1E18', '#A0703F', '#4A3426', '#8A8580'];
// trousers and shirts stand apart from the car's orange-brown wood (no browns, no ochre): navy, light grey, off-white, slate, blue-grey
const SHIRTS = ['#34506b', '#d8d2c4', '#4f5d3a', '#b8485e', '#6d8fb0', '#2f6e78', '#7a4a6a'], PANTS = ['#1f2a44', '#c4c6c8', '#e8e2d4', '#3a4a63', '#6f7f95'], SHOES = ['#2a2420', '#1d1d20', '#3b3430', '#e9e6df'];
// rider i stands in row r, column c of spots(): each colour is a + r*dr + c*dc over its list, with steps chosen so that no two people
// side by side, one behind the other or corner to corner share a top, trousers, skin or hair colour (a, dr, dc, a +- dr +- dc never 0 mod
// the list's length; tops also two rows apart); the four hair styles go in 2 x 2 blocks, shifted every two rows.
// Top + trousers: 10 different outfits for 12 (the two repeats stand three rows apart), none all light or all dark. Before 2026-12-31
// it went by i alone and two green and two teal tops stood corner to corner.
const cell = (i, n) => { const r = Math.floor(i / 3), k = Math.min(3, n - r * 3); return [r, k === 1 ? 1 : i % 3]; };   // a lone rider in the last row stands in the middle
export const look = (i, n = 12) => { const [r, c] = cell(i, n); return { skin: SKINS[(r + 2 * c) % 7], hair: HAIRC[(3 * r + c + 1) % 7], shirt: SHIRTS[(r + 3 * c) % 7], pants: PANTS[(r + 3 * c + 2) % 5], shoe: SHOES[(r + 2 * c) % 4], iris: (r + c) % 3 ? '#4a3424' : '#3d4f5e', style: 2 * (r % 2) + (c + (r >> 1)) % 2 }; };

/* ---------- the crowd: where each rider stands and what each one does (car metres: x across, z toward the viewer, floor y = 0) ----------
   The car inside: walls at x = ±CAR.x, the door (back) at z = CAR.zb, the open front at z = CAR.zf, the ceiling at CAR.top.
   rail: the handrails (scene.js draws them). Each rider gets a fall pose, a mild pose (steps 5 and 6: caught, stuck) and one for after a crash.
   A hand spec in a pose: null, 'up', 'knee', 'chest', 'head', ['rail'], ['wall'], ['n', j] (rider j's near shoulder). */
export const CAR = { x: 0.865, zb: -0.69, zf: 0.7, top: 2.35 };
// three columns, filled row by row from the back; a few rows when the car is full (12 people stand 3 abreast in 4 rows)
export function spots(n) {
  if (n === 1) return [[-0.18, 0.12, 0]];
  if (n === 2) return [[-0.36, 0.08, 0.2], [0.3, 0.16, -0.25]];
  const rows = Math.ceil(n / 3), zs = { 1: [0.06], 2: [-0.22, 0.22], 3: [-0.42, -0.04, 0.34], 4: [-0.5, -0.19, 0.12, 0.42] }[rows], out = [];
  for (let r = 0; r < rows; r++) { const k = Math.min(3, n - r * 3), xs = k === 3 ? [-0.53, 0, 0.53] : k === 2 ? [-0.3, 0.3] : [0];
    for (let c = 0; c < k; c++) out.push([xs[c] + (r % 2 ? 0.04 : -0.03), zs[r] + (c % 2 ? 0.02 : -0.02), ((r * 3 + c) * 5 % 7 - 3) * 0.05]); }
  return out;
}
export function plan(n, hs, rail) {
  const S = spots(n), out = [], crowd = n > 6, rows = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) {
    const [x, z, turn] = S[i], side = x < 0 ? -1 : 1, wallHand = side < 0 ? 0 : 1, other = 1 - wallHand, v = (i * 7 + 3) % 5, f = [null, null];
    const nearWall = Math.abs(x) > 0.25 && z > rail.z0 - 0.02 && z < rail.z1 + 0.06 && Math.abs(x) + 0.5 > rail.x, backRow = n > 2 && z < -0.3, mid = Math.abs(x) < 0.1;
    let crouch = 0;
    if (nearWall) { f[wallHand] = ['rail']; f[other] = n <= 2 ? 'up' : ['chest', 'head', null, 'chest', null][v]; }
    else if (backRow) { f[x < 0 ? 0 : 1] = ['wall']; f[x < 0 ? 1 : 0] = ['chest', null, 'head'][v % 3]; }
    else if (mid && n > 3 && i % 2) { crouch = 0.45; f[0] = 'knee'; f[1] = v % 2 ? 'head' : 'knee'; }
    else if (mid && n > 2) { const nb = S.findIndex((q, j) => j !== i && Math.abs(q[1] - z) < 0.1 && Math.abs(q[0] - x) < 0.7 && Math.abs(q[0]) > 0.25); if (nb >= 0) { const s2 = S[nb][0] < x ? 0 : 1; f[s2] = ['n', nb]; f[1 - s2] = ['chest', 'head', null][v % 3]; } else { f[0] = 'chest'; f[1] = 'head'; } }
    else { f[0] = n <= 2 ? 'up' : 'chest'; f[1] = n <= 2 ? 'up' : 'head'; }
    const mild = [nearWall && wallHand === 0 ? ['rail'] : null, nearWall && wallHand === 1 ? ['rail'] : null];
    const row = Math.round((z - S[0][1]) / 0.3), sink = backRow ? 0.15 : crowd ? 0.35 : 1;
    const after = { crouch: (crowd ? 0.62 : 0.85) - (v % 3) * 0.06, sink, hands: v % 3 === 0 ? ['head', 'head'] : v % 3 === 1 ? ['knee', 'knee'] : ['knee', 'head'] };
    out.push({ x, z, turn, h: hs[i], fall: { hands: f, crouch, sink }, mild: { hands: mild }, after, delay: ((i * 37) % 11) / 11 * 0.35 });
  }
  fit(out, rail); return out;
}
// make every pose fit: a rider whose pose goes through a wall, the door, the open front or someone already placed tries safer ones in turn
// (hands nearer the body; after a crash a small slide away from what it hits and a shallower crouch). Greedy, front to back of the list.
const segd = (p1, q1, p2, q2) => {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
  let s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  return Math.hypot(...sub(add(p1, d1, s), add(p2, d2, t))); };
export function carCaps(crowd, i, kind, rail) { const r = crowd[i]; return caps(poseOf(crowd, i, kind, rail), r.d).map(c => ({ part: c.part, a: toCar(c.a, r), b: toCar(c.b, r), r: c.r * 0.0254 })); }
export function clash(crowd, i, kind, rail, upto = crowd.length) {   // upto: how many riders to test against, or a list of their indices
  const others = Array.isArray(upto) ? upto : [...Array(upto).keys()];
  const C = carCaps(crowd, i, kind, rail); let worst = 0;
  for (const c of C) for (const p of [c.a, c.b]) worst = Math.max(worst, Math.abs(p[0]) + c.r - CAR.x - (c.part === 'hand' ? 0.03 : 0), CAR.zb - (p[2] - c.r), p[2] + c.r - CAR.zf, p[1] + c.r - CAR.top + 0.02);
  for (const j of others) if (j !== i) { const held = h => Array.isArray(h) && h[0] === 'n' && h[1] === j, hold = kind === 'fall' || kind.startsWith('down') || kind.startsWith('rise'), mine = hold && crowd[i].fall.hands.some(held), theirs = hold && crowd[j].fall.hands.some(h => Array.isArray(h) && h[0] === 'n' && h[1] === i);
    for (const b of carCaps(crowd, j, kind, rail)) for (const a of C) { if ((mine && a.part === 'hand') || (theirs && b.part === 'hand')) continue; worst = Math.max(worst, a.r + b.r - segd(a.a, a.b, b.a, b.b)); } }
  return worst;
}
export const DOWN = ['down25', 'down50', 'down75', 'after'];
function fit(crowd, rail) {
  // the front row first: it is the one seen, so it gets the room to go down; those behind fit round it
  const n = crowd.length, order = [...Array(n).keys()].sort((a, b) => crowd[b].z - crowd[a].z || a - b); let all = false;
  const ok = (i, kind) => kind === 'after' ? DOWN.every(k => clash(crowd, i, k, rail, all ? n : order.slice(0, order.indexOf(i))) < 0.008) : clash(crowd, i, kind, rail, all ? n : order.slice(0, order.indexOf(i))) < 0.008;   // 'after' = the pose and the way down to it
  for (const r of crowd) r.d = dims(r.h / 0.0254);
  const fall = i => { const F = crowd[i].fall, keep = F.hands.map(h => Array.isArray(h) && h[0] !== 'n' ? h : null), h0 = F.hands, c0 = F.crouch;
    for (const [t, cr] of [[h0, c0], [[keep[0] || 'chest', keep[1] || 'head'], c0], [h0, 0], [[keep[0] || 'chest', keep[1] || 'head'], 0], [[keep[0] || 'chest', keep[1]], 0], [[keep[0], keep[1]], 0], [['chest', 'chest'], 0], [['chest', null], 0], [[null, null], 0]]) { F.hands = t; F.crouch = cr; if (ok(i, 'fall')) return; } };
  const after = i => { const r = crowd[i], A = r.after, c0 = A.crouch, h0 = A.hands, sx = r.x < 0 ? 1 : -1;
    for (const cr of [c0, c0 * 0.8, c0 * 0.6, c0 * 0.4, 0.2, 0.12, 0.06]) for (const sh of [[0, 0], [0, -0.06], [sx * 0.05, -0.04], [sx * 0.08, -0.1], [0, 0.05], [sx * 0.1, 0], [-sx * 0.05, -0.05], [0, -0.1], [sx * 0.03, 0.03], [-sx * 0.08, 0], [sx * 0.04, -0.07]]) for (const hd of [h0, ['knee', 'knee'], ['head', 'head'], ['chest', 'chest'], ['head', 'chest'], [null, null]]) {
      A.crouch = cr; A.shift = [sh[0], 0, sh[1]]; A.hands = hd; if (ok(i, 'after')) return; }
    Object.assign(A, { crouch: 0, hands: [null, null], shift: [0, 0, 0] }); };   // no room to go down: stays on its feet
  const want = crowd.map(r => ({ f: r.fall.hands.slice(), c: r.fall.crouch, a: { ...r.after }, m: r.mild.hands.slice() }));
  for (const i of order) { fall(i); if (!ok(i, 'mild')) crowd[i].mild.hands = [null, null]; after(i); }
  // a rider placed early can still reach into one placed later: those few try again against everyone
  all = true; for (let k = 0; k < 3; k++) for (const i of order) { if (!ok(i, 'fall')) fall(i); if (!ok(i, 'mild')) crowd[i].mild.hands = [null, null]; if (!ok(i, 'after')) after(i); }
  // and those that had to give up their planned pose try it once more, now that everyone is placed
  for (const i of order) { const r = crowd[i], W = want[i];
    const F = r.fall, was = [F.hands, F.crouch]; let got = false; const kp = W.f.map(h => Array.isArray(h) && h[0] !== 'n' ? h : null);
    for (const [t, c] of [[W.f, W.c], [kp.map((h, k) => h || was[0][k]), 0], [kp, 0], [kp.map((h, k) => h || (k ? 'chest' : null)), 0], [kp.map((h, k) => h || (k ? null : 'chest')), 0]]) { if (t.every(h => !h) && W.f.some(h => h)) continue; F.hands = t; F.crouch = c; if (ok(i, 'fall')) { got = true; break; } }
    if (!got) [F.hands, F.crouch] = was;
    const M = r.mild.hands; r.mild.hands = W.m; if (!ok(i, 'mild')) r.mild.hands = M;
    const A = r.after, wa = { ...A }; Object.assign(A, W.a); if (!ok(i, 'after')) Object.assign(A, wa); }
  // after a crash nobody should be left just standing: whoever is still upright looks again for room to go down, now that all are placed
  for (const i of order) { const r = crowd[i], A = r.after; if (A.crouch > 0.05) continue; const wa = { ...A }, c0 = want[i].a.crouch, sx = r.x < 0 ? 1 : -1; let got = false;
    for (const cr of [c0, c0 * 0.7, c0 * 0.5, 0.3, 0.2, 0.12]) { for (const sh of [[0, 0], [sx * 0.04, -0.04], [0, -0.06], [-sx * 0.04, 0], [sx * 0.06, 0.03]]) { for (const hd of [['knee', 'knee'], ['chest', 'chest'], ['head', 'head'], ['knee', 'chest']]) { Object.assign(A, { crouch: cr, shift: [sh[0], 0, sh[1]], hands: hd }); if (ok(i, 'after')) { got = true; break; } } if (got) break; } if (got) break; }
    if (!got) Object.assign(A, wa); }
  // and once more round everyone, until nobody reaches into anybody on the way down
  for (let k = 0; k < 4; k++) { let bad = 0; for (const i of order) if (!ok(i, 'after')) { bad++; after(i); } if (!bad) break; }
  // the poses are set: now each rider's way there (2026-12-31), the first path on which the arms hit nobody and no wall, else the straight line
  // A path must keep the hand off the rider's own face too (a crouch brings the head down toward the hands). Where no path is free of
  // everyone, 'clear' is taken if it touches others no more than the straight line did (on the way down: no more than the tests allow)
  const worst = (i, kinds) => Math.max(...kinds.map(k => clash(crowd, i, k, rail, n)));
  const pick = (i, key, kinds, wantK, cap) => { const r = crowd[i]; delete r[key]; const w0 = worst(i, kinds);
    for (const p of Object.keys(PATHS)) { r[key] = p; if (faceFree(crowd, i, wantK, rail) && worst(i, kinds) < 0.008) return; }
    r[key] = 'clear'; if (faceFree(crowd, i, wantK, rail) && worst(i, kinds) <= Math.max(w0 + 0.005, 0.008) && worst(i, kinds) < cap) return; delete r[key]; };
  for (let pass = 0; pass < 2; pass++) for (const i of order) { pick(i, 'rise', RISE, 'rise', 1); pick(i, 'drop', DOWN.slice(0, 3), 'down', 0.011); }
}
export const RISE = ['rise25', 'rise50', 'rise75'];
// the hand (a little past the wrist) never touches its own head or face on the way (from 10 % to 95 % of it: 1.05 head sizes from its
// middle; where it ends, on top of the head, it is 1.2)
export const FACE = [10, 20, 30, 40, 50, 60, 70, 75, 80, 85, 90, 95];
export function faceFree(crowd, i, kind, rail) {
  for (const pc of FACE) { const j = poseOf(crowd, i, kind + pc, rail), hd = Math.hypot(...sub(j.head, j.neck)) * 0.93, hc = add(add(j.head, j.u, hd * 0.45), j.face, hd * 0.1);
    for (const a of [j.armL, j.armR]) if (Math.hypot(...sub(add(a[2], nrm(sub(a[2], a[1])), hd * 0.7), hc)) < hd * 1.05) return false; }
  return true;
}
// car metres <-> a rider's inches (the rider stands at x, off, z, turned by `turn` about the vertical)
export const toLocal = (p, r, off = 0) => { const dx = p[0] - r.x, dy = p[1] - off, dz = p[2] - r.z, c = Math.cos(r.turn), s = Math.sin(r.turn); return [(dx * c - dz * s) / 0.0254, dy / 0.0254, (dx * s + dz * c) / 0.0254]; };
export const dirLocal = (v, r) => { const c = Math.cos(r.turn), s = Math.sin(r.turn); return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; };
export const toCar = (q, r, off = 0) => { const c = Math.cos(r.turn), s = Math.sin(r.turn), x = q[0] * 0.0254, z = q[2] * 0.0254; return [r.x + x * c + z * s, off + q[1] * 0.0254, r.z - x * s + z * c]; };
// the joints of rider i of the crowd in one of its poses: 'stand', 'fall', 'mild', 'after' (a hand on a rail, a wall or a neighbour is aimed in car metres)
export function poseOf(crowd, i, kind, rail, off = 0, k = 1) {
  const r = crowd[i], d = r.d || (r.d = dims(r.h / 0.0254));
  if (kind === 'stand') return stance(d);
  if (kind.startsWith('rise')) return mix(poseOf(crowd, i, 'stand', rail), poseOf(crowd, i, 'fall', rail), +kind.slice(4) / 100, r.rise);   // on the way into the fall pose: 'rise25' = a quarter of the way
  if (kind.startsWith('down')) return mix(poseOf(crowd, i, 'fall', rail), poseOf(crowd, i, 'after', rail), +kind.slice(4) / 100, r.drop);   // on the way down after a crash: 'down25' = a quarter of the way (the page blends the joints the same way)
  if (kind === 'after') return stance(d, { crouch: r.after.crouch * k, sink: r.after.sink, hands: r.after.hands, shift: r.after.shift && dirLocal(r.after.shift, r).map(v => v * k / 0.0254) });
  const P = kind === 'fall' ? r.fall : r.mild, side = r.x < 0 ? -1 : 1;
  const hands = P.hands.map((h, hi) => {
    if (!Array.isArray(h)) return h; const sg = hi ? 1 : -1;
    let p, back;
    let pole; if (h[0] === 'rail') { p = [side * (rail.x - 0.06), rail.y + 0.035, Math.max(rail.z0 + 0.05, Math.min(rail.z1 - 0.05, r.z + 0.05))]; back = [0, 1, 0]; pole = [-side * 0.3, -1, 0.35]; }
    else if (h[0] === 'wall') { p = [r.x * 0.8 + sg * 0.05, 1.3, CAR.zb + 0.075]; back = [0, 0, 1]; pole = [0, -1, 0.5]; }
    else { const o = crowd[h[1]], od = o.d || (o.d = dims(o.h / 0.0254)), j = stance(od), sh = toCar(o.x < r.x ? j.armR[0] : j.armL[0], o, off); p = [sh[0], sh[1] + 0.07, sh[2] + 0.05]; back = [0, 1, 0]; pole = [0, -1, 0.5]; }
    return { p: toLocal(p, r, off), back: dirLocal(back, r), pole: dirLocal(pole, r) };
  });
  return stance(d, { brace: (kind === 'fall' ? 1 : 0.35) * k, crouch: (P.crouch || 0) * k, sink: P.sink, hands: k > 0.15 ? hands : [null, null] });
}
