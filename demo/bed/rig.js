// Bodies as numbers. One small skeleton for people, one for cats and dogs. Pure functions, no drawing: the 3D figures (figures.js),
// the blanket and the "who has which part of the bed" count (model.js) all read the same joints, so the picture and the numbers agree.
// Inches. X across the bed (0 = middle, + = right seen from the foot), Y up from the mattress top, Z along the bed (0 = head end, + = foot).
const D = Math.PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (u, a, v, b, w, c) => [u[0] * a + v[0] * b + w[0] * c, u[1] * a + v[1] * b + w[1] * c, u[2] * a + v[2] * b + w[2] * c];

// shoulder width (bideltoid) for a height: line fitted through all 6,068 people of the US Army's ANSUR II survey (tests/truth.mjs refits it)
export const shoulder = h => h < 58 ? 0.285 * h : (0.2932 * h * 2.54 - 1.195) / 2.54;

/* ---------- people ---------- */
// a pose: th turn in the plane of the bed, ro roll (0 on the back, 90 facing right, -90 facing left, 180 face down), hd head turn,
// then for each limb two segments, each [away from the body sideways, forward], degrees. Left = -X side when on the back.
export const PKEYS = ['x', 'z', 'th', 'ro', 'hd', 'a1', 'a2', 'a3', 'a4', 'b1', 'b2', 'b3', 'b4', 'k1', 'k2', 'k3', 'k4', 'l1', 'l2', 'l3', 'l4'];
//                          ro  hd   left arm: upper a,f lower a,f   right arm             left leg: thigh a,f shin a,f   right leg
const P = {
  back:  [0, 8,            [14, 4, 6, 22], [16, 4, 4, 26], [7, 2, 5, 0], [9, 2, 6, 0]],
  belly: [0, -10,          [26, 8, -52, 40], [13, 2, 5, 14], [6, 2, 5, 0], [26, 6, -14, 0]],     // a hand on the belly, one knee out
  star:  [0, 14,           [84, 0, 122, 0], [78, 0, 112, 0], [24, 0, 17, 0], [27, 0, 20, 0]],
  side:  [72, 0,           [2, 34, 0, 84], [2, 50, 0, 74], [1, 56, 0, -26], [1, 40, 0, -30]],
  log:   [76, 0,           [2, 10, 0, 34], [2, 4, 0, 22], [1, 13, 0, -10], [1, 8, 0, -8]],
  front: [168, 62,         [72, -4, 138, -4], [20, -4, 8, -8], [6, 0, 4, 0], [44, 0, -18, 0]],
};
export function personPose(name, flip = 1) {
  const p = P[name], o = {}, [ro, hd, a, b, k, l] = p;
  o.ro = ro * flip; o.hd = hd * flip;
  const [A, B2, K, L] = flip < 0 && (ro === 0 || ro === 168) ? [b, a, l, k] : [a, b, k, l];
  for (let i = 0; i < 4; i++) { o['a' + (i + 1)] = A[i]; o['b' + (i + 1)] = B2[i]; o['k' + (i + 1)] = K[i]; o['l' + (i + 1)] = L[i]; }
  return o;
}
export function bodyDims(h) {
  const sw = shoulder(h), kid = h < 58;
  return { h, sw, head: h * (kid ? 0.088 : 0.07), spine: 0.335 * h, neck: 0.075 * h, sh: sw * 0.37, hip: 0.052 * h,
    ua: 0.196 * h, fa: 0.2 * h, th: 0.236 * h, sn: 0.245 * h, rT: h * 0.072, rA: h * 0.026, rL: h * 0.041, crown: 0 };
}
// where the hips are when the top of the head is `gap` inches from the head end
export const hipZ = (h, gap = 4) => { const d = bodyDims(h); return gap + d.head + d.neck + d.spine + d.head * 0.2; };

export function person(p, d) {
  const th = p.th * D, ro = p.ro * D, u = [Math.sin(th), 0, -Math.cos(th)], s0 = [Math.cos(th), 0, Math.sin(th)], Y = [0, 1, 0];
  const front = mix3(Y, Math.cos(ro), s0, Math.sin(ro), u, 0), side = mix3(s0, Math.cos(ro), Y, -Math.sin(ro), u, 0);
  const lying = Math.abs(Math.sin(ro)), base = d.rT * (1 - lying) + d.sw * 0.36 * lying;
  const hip = [p.x, base, p.z], neck = add(hip, u, d.spine), hd = (p.hd || 0) * D;
  neck[1] = base + 0.4;
  const head = add(neck, u, d.neck); head[1] = Math.max(d.head * 0.95, base * 0.8) + 2.4 + lying * 1.4; head[0] += front[0] * lying * 1.2;           // on the pillow
  const f2 = mix3(front, Math.cos(hd), side, Math.sin(hd), u, 0);                                    // where the face looks
  const dir = (sg, a, f) => { a *= D; f *= D; return mix3(u, -Math.cos(f) * Math.cos(a), side, sg * Math.sin(a), front, Math.sin(f) * Math.cos(a)); };
  const sag = (q, r) => { q[1] = q[1] > r ? r + (q[1] - r) * (0.35 + 0.4 * lying) : r; return q; };
  const limb = (root, sg, l1, l2, v, r) => { const m = sag(add(root, dir(sg, v[0], v[1]), l1), r), e = sag(add(m, dir(sg, v[2], v[3]), l2), r); return [root, m, e]; };
  const shl = add(neck, u, -d.h * 0.028);
  const sh = d.sh * (1 - 0.3 * lying), shL = add(shl, side, -sh), shR = add(shl, side, sh), hL = add(hip, side, -d.hip), hR = add(hip, side, d.hip);
  for (const q of [shL, shR]) q[1] = Math.max(d.rA * 1.2, q[1]); for (const q of [hL, hR]) q[1] = Math.max(d.rL, q[1]);
  return { hip, neck, head, u, front, side, face: f2,
    armL: limb(shL, -1, d.ua, d.fa, [p.a1, p.a2, p.a3, p.a4], d.rA), armR: limb(shR, 1, d.ua, d.fa, [p.b1, p.b2, p.b3, p.b4], d.rA),
    legL: limb(hL, -1, d.th, d.sn, [p.k1, p.k2, p.k3, p.k4], d.rL * 0.8), legR: limb(hR, 1, d.th, d.sn, [p.l1, p.l2, p.l3, p.l4], d.rL * 0.8) };
}
// 3D capsules [ax,ay,az,bx,by,bz,r]: for the blanket and, seen from above, for the count
export function personCaps(j, d) {
  const c = (a, b, r) => [a[0], a[1], a[2], b[0], b[1], b[2], r], flat = 1 - Math.abs(j.front[1] === 0 ? 1 : Math.sqrt(Math.max(0, 1 - j.front[1] ** 2)));
  const rt = d.rT * (1 - flat) + d.sw * 0.4 * flat, chest = add(j.neck, j.u, -d.sw * 0.3);
  const T = c(chest, j.hip, rt); T.top = d.rT; T.tag = 'torso';
  return [T, Object.assign(c(j.head, j.neck, d.head), { tag: 'head' }),
    c(j.armL[0], j.armL[1], d.rA), c(j.armL[1], j.armL[2], d.rA), c(j.armR[0], j.armR[1], d.rA), c(j.armR[1], j.armR[2], d.rA),
    c(j.legL[0], j.legL[1], d.rL * 1.1), c(j.legL[1], j.legL[2], d.rL * 0.8), c(j.legR[0], j.legR[1], d.rL * 1.1), c(j.legR[1], j.legR[2], d.rL * 0.8),
    ...[j.legL[2], j.legR[2]].map(e => Object.assign(c(e, add(e, j.front, d.h * 0.03), d.h * 0.044), { foot: true }))];
}

/* ---------- cats and dogs ---------- */
// ro 0 standing, 90 on its side with the back to the right, -90 back to the left, 180 belly up; cu curl; lg how far the legs are drawn in (0 straight, 1 tucked);
// sw leg swing while walking; up height off the bed while hopping; nk head: 0 in line with the back, 1 raised; tl tail to the side
export const QKEYS = ['x', 'z', 'th', 'ro', 'cu', 'lg', 'sw', 'up', 'nk', 'tl'];
export const petPose = {
  flat:  { ro: 90, cu: 7, lg: 0.14, sw: 0, up: 0, nk: 0.1, tl: 20 },
  curl:  { ro: 84, cu: 47, lg: 0.85, sw: 0, up: 0, nk: -0.5, tl: 95 },
  belly: { ro: 168, cu: 16, lg: 0.92, sw: 0, up: 0, nk: 0, tl: 30 },
  loaf:  { ro: 0, cu: 5, lg: 1, sw: 0, up: 0, nk: 0.8, tl: 60 },
  stand: { ro: 0, cu: 0, lg: 0, sw: 0, up: 0, nk: 1, tl: 0 },
};
// H = height at the shoulder, L = nose to rump. A cat or dog flat on its side with the legs out covers a strip H wide: H is measured along the legs.
export function petDims(sp) {
  const { H, L } = sp, k = sp.cat;
  return { H, L, cat: k, leg: H * (k ? 0.5 : 0.52), rB: H * (k ? 0.285 : 0.25), trunk: L * (k ? 0.6 : sp.flat ? 0.6 : 0.62), neck: L * (k ? 0.13 : 0.15), head: k ? 2.45 : H * (sp.flat ? 0.25 : 0.195), rL: H * (k ? 0.065 : 0.06), tail: sp.tail };
}
export function pet(p, d) {
  const th = p.th * D, ro = p.ro * D, u = [Math.sin(th), 0, -Math.cos(th)], s0 = [Math.cos(th), 0, Math.sin(th)], Y = [0, 1, 0];
  const back = mix3(Y, Math.cos(ro), s0, Math.sin(ro), u, 0), side = mix3(s0, Math.cos(ro), Y, -Math.sin(ro), u, 0);
  const leg = d.leg * (1 - 0.72 * p.lg), up = Math.cos(ro) > 0 ? Math.cos(ro) : 0;
  const cy = d.rB + leg * 0.94 * up + p.up;                                       // height of the spine's middle
  // the body sits so that back to paws is centred on x,z when it lies on its side
  const off = Math.abs(Math.sin(ro)) * (d.H / 2 - d.rB) * (1 - p.lg * 0.7), mid = add([p.x, cy, p.z], [back[0], 0, back[2]], off);
  const n = 6, seg = d.trunk / (n - 1), spine = []; let a = -p.cu * D * (n - 1) / 2;
  // walk from the rump to the chest, bending toward the belly
  let q = [0, 0, 0]; const pts = [q], dirs = [];
  const dirAt = t => mix3(u, Math.cos(t), back, Math.sin(-t), side, 0);
  a = p.cu * D * (n - 2) / 2; for (let i = 0; i < n - 1; i++) { const dd = dirAt(-a + i * p.cu * D); dirs.push(dd); q = add(q, dd, seg); pts.push(q); }
  const c = pts.reduce((s, v) => add(s, v, 1 / n), [0, 0, 0]);
  for (const v of pts) spine.push(add(mid, [v[0] - c[0], v[1] - c[1], v[2] - c[2]]));
  const chest = spine[n - 1], rump = spine[0], fA = p.cu * D * (n - 2) / 2, nk = p.nk;
  const nd = nk >= 0 ? mix3(dirAt(fA), 1 - 0.45 * nk, back, 0.9 * nk, u, 0) : dirAt(fA - nk * 1.1);
  const nl = Math.hypot(...nd), neck = add(chest, nd, d.neck / nl), head = add(neck, nd, d.head * 0.8 / nl);
  const fl = Math.sin(ro) ** 2, ha = nk >= 0 ? fA + 0.8 * fl : fA - nk * 1.5, fd = add(dirAt(ha), Y, 0.25 * fl), hup = mix3(back, Math.cos(ha), u, Math.sin(ha), u, 0);  // muzzle; on its side the face turns a little toward the room
  const lift = (v, r) => { v[1] = Math.max(r + p.up * 0, v[1]); return v; };
  lift(head, d.head); lift(neck, d.rB * 0.6);
  const legs = [], down = [-back[0], -back[1], -back[2]];
  for (const [front, sg] of [[1, -1], [1, 1], [0, -1], [0, 1]]) {
    const at = front ? chest : rump, along = front ? dirs[n - 2] : dirs[0], dn = mix3(down, 1, u, 0, u, 0);
    const root = add(add(at, side, sg * d.rB * 0.55), along, front ? -d.rB * 0.2 : d.rB * 0.35), sw = p.sw * (front ? sg : -sg) * 0.55;
    const l = d.leg, bend = p.lg, belly = d.rB * 0.55, r0 = add(root, dn, belly * 0.6);
    const k = add(r0, mix3(dn, Math.cos(bend * 1.0), along, (front ? -1 : 1) * Math.sin(bend * 1.0) * 0.9 + sw, u, 0), l * 0.55);
    const e = add(k, mix3(dn, Math.cos(bend * 2.0), along, (front ? 1 : -1) * Math.sin(bend * 1.4) + sw * 0.7, u, 0), l * 0.62);
    legs.push([root, lift(k, d.rL), lift(e, d.rL)]);
  }
  const tail = [rump], n2 = 5, tdir = dirAt(-fA); let ta = 0;
  for (let i = 1; i <= n2; i++) { ta = p.tl * D * i / n2; const back2 = mix3(tdir, -Math.cos(ta), down, Math.sin(ta) * (Math.abs(ro) > 0.8 ? 1 : 0), side, Math.sin(ta) * (Math.abs(ro) > 0.8 ? 0 : 0.6)); const v = add(tail[i - 1], back2, d.tail / n2); v[1] = Math.max(d.rL * 0.8, v[1] - (Math.abs(ro) > 0.8 ? 0.5 : -0.25)); tail.push(v); }
  return { spine, neck, head, back, side, u, fd, hup, legs, tail };
}
export function petCaps(j, d) {
  const c = (a, b, r) => [a[0], a[1], a[2], b[0], b[1], b[2], r], o = [];
  for (let i = 0; i < 5; i += 1) o.push(c(j.spine[i], j.spine[i + 1], d.rB)); o.push(c(j.neck, j.head, d.head));
  for (const l of j.legs) o.push(c(l[0], l[1], d.rL * 1.3), c(l[1], l[2], d.rL));
  for (let i = 0; i < 5; i++) o.push(Object.assign(c(j.tail[i], j.tail[i + 1], d.rL * 0.7), { tail: true }));   // counted as space taken, not as body width
  return o;
}
// extent across the bed and along it, from the capsules
export function extent(caps, tail) { let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const c of caps) { if (c.tail && !tail) continue; a = Math.min(a, c[0] - c[6], c[3] - c[6]); b = Math.max(b, c[0] + c[6], c[3] + c[6]); e = Math.min(e, c[2] - c[6], c[5] - c[6]); f = Math.max(f, c[2] + c[6], c[5] + c[6]); } return { x0: a, x1: b, z0: e, z1: f, w: b - a, l: f - e }; }
