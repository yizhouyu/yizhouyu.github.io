// Bed sizes, who is in the bed, and what is left for each: numbers only, no drawing. Used by the page, the page builder and the tests. Inches.
import { shoulder, personPose, bodyDims, hipZ, person, personCaps, petPose, petDims, pet, petCaps, extent, PKEYS, QKEYS } from './rig.js?v=e301c947';
export { shoulder };

export const BEDS = { twin: [38, 75], txl: [38, 80], full: [54, 75], queen: [60, 80], king: [76, 80], cal: [72, 84] };
export const BED_IDS = Object.keys(BEDS);
export const PAIRS = ['tw2', 'tx2']; BEDS.tw2 = [76, 75]; BEDS.tx2 = [76, 80];   // two twins, two twin XLs pushed together: in the picture and in links, not among the buttons of the main page
export const MOST = 6;   // sleepers in one bed
export const CRIB = [27, 52];                                       // Better Sleep Council, crib / toddler mattress
export const ROOMS = ['9x10', '10x10', '10x11', '10x12', '11x11', '11x12', '12x12', '12x14', '14x16'];
// animals: H height at the shoulder (AKC breed pages, middle of the range), L nose to rump, tail. See data/sources.json.
export const DOGS = { s: { H: 12, L: 20, tail: 2, flat: true }, m: { H: 14, L: 25, tail: 9 }, l: { H: 23, L: 38, tail: 14 }, xl: { H: 30, L: 50, tail: 18 } };
export const CAT = { H: 10, L: 18, tail: 12, cat: true };
export const KID = 40, ADULT = [69, 64, 66];
export const cm = v => Math.round(v * 2.54);

/* ---------- who is in the bed ---------- */
// state: { bed, h:[heights of the adults], kids:[heights], cats:n, dogs:['l',...] }. Order from left to right: the first adult, then everyone who sleeps between, then the others.
export function sleepers(s) {
  const o = [], mid = [];
  s.h.forEach((h, i) => o.push({ id: 'p' + i, kind: 'person', h, d: bodyDims(h) }));
  (s.kids || []).forEach((h, i) => mid.push({ id: 'k' + i, kind: 'kid', h, d: bodyDims(h) }));
  for (let i = 0; i < (s.cats || 0); i++) mid.push({ id: 'c' + i, kind: 'cat', d: petDims(CAT) });
  (s.dogs || []).forEach((k, i) => mid.push({ id: 'd' + i, kind: 'dog', size: k, d: petDims(DOGS[k]) }));
  const a = o.shift(), last = o.pop(); return [a, ...mid, ...o, last].filter(Boolean);
}
// the strip a sleeper takes when lying straight: a cat or dog on its side takes its shoulder height; a child, the width of the shoulders
export const strip = w => w.kind === 'kid' ? Math.round(shoulder(w.h)) : w.kind === 'cat' || w.kind === 'dog' ? w.d.H : null;
// "On paper": pets and children take their strip, the adults share the rest evenly.
export function lanes(s, bed = s.bed) {
  const W = BEDS[bed][0], who = sleepers(s), adults = who.filter(w => w.kind === 'person'), taken = who.reduce((t, w) => t + (strip(w) || 0), 0);
  const k = taken > W - 8 * adults.length ? (W - 8 * adults.length) / taken : 1;                    // more animals than bed: everyone is squeezed
  const each = (W - taken * k) / adults.length; let x = -W / 2;
  const out = who.map(w => { const wd = w.kind === 'person' ? each : strip(w) * k, r = { ...w, w: wd, x: x + wd / 2, x0: x, x1: x + wd }; x += wd; return r; });
  out.each = each; out.taken = taken; out.squeezed = k < 1; return out;
}
// how a width per person compares: twin, crib, own shoulders
export const verdict = (w, h) => w >= 38 ? 'twin' : w >= 30 ? 'ok' : w >= CRIB[0] ? 'crib' : w >= Math.max(...h.map(shoulder)) ? 'tight' : 'none';
export const legroom = (bed, h) => BEDS[bed][1] - h;

/* ---------- the room ---------- */
// head end against the middle of one wall; r = [wall the headboard is on, the other side], in feet
export function room(bed, name, turn) {
  let [a, b] = name.split('x').map(Number); if (turn) [a, b] = [b, a];
  const [w, l] = BEDS[bed], side = (a * 12 - w) / 2, foot = b * 12 - l;
  return { a: a * 12, b: b * 12, side, foot, one: a * 12 - w, fits: side >= 0 && foot >= 0, good: side >= 24 && foot >= 24 };
}
// smallest room (whole feet) with `gap` inches on both sides and at the foot
export const roomFor = (bed, gap) => [Math.ceil((BEDS[bed][0] + 2 * gap) / 12), Math.ceil((BEDS[bed][1] + gap) / 12)];

/* ---------- chance: one seed, one night ---------- */
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- poses in a strip ---------- */
const rad = Math.PI / 180;
// extent across the bed of a pose, with the hips at x = 0
const spanCache = new Map();
export function span(w, pose, flip = 1, th = 0) {
  const key = [w.kind, w.h || w.size, pose, flip, th].join(); if (spanCache.has(key)) return spanCache.get(key);
  let e; if (w.kind === 'person' || w.kind === 'kid') { const p = { x: 0, z: 0, th, ...personPose(pose, flip) }; e = extent(personCaps(person(p, w.d), w.d)); }
  else { const q = { x: 0, z: 0, th, ...petPose[pose] }; q.ro *= flip; e = extent(petCaps(pet(q, w.d), w.d)); }
  spanCache.set(key, e); return e;
}
// a person in a strip [x0,x1]: the first of the wished poses that fits, else straight on the side
export function fitPerson(w, x0, x1, wish, flip, L) {
  const room = x1 - x0;
  for (const name of [...wish, 'log']) {
    const e = span(w, name, flip); if (e.w > room + 3 && name !== 'log') continue;
    const x = (x0 + x1) / 2 - (e.x0 + e.x1) / 2, z = w.kind === 'kid' ? hipZ(w.h, 7) : hipZ(w.h, 4);
    return { x, z, th: 0, ...personPose(name, flip), pose: name };
  }
}
export function placePet(w, x0, x1, pose, z, th = 0, flip = 1) { const e = span(w, pose, flip, th); return { x: (x0 + x1) / 2 - (e.x0 + e.x1) / 2, z: z - (e.z0 + e.z1) / 2, th, ...petPose[pose], ro: petPose[pose].ro * flip, pose }; }
export const capsOf = (w, p) => w.kind === 'person' || w.kind === 'kid' ? personCaps(person(p, w.d), w.d) : petCaps(pet(p, w.d), w.d);

/* ---------- nobody lies on anybody ---------- */
// A body as discs [x, z, r, weight]; a person's head weighs more, so an animal never ends up on a face.
const discs = (w, p) => { const o = [], man = w.kind === 'person' || w.kind === 'kid'; for (const c of capsOf(w, p)) { if (c.tail) continue; const l = Math.hypot(c[3] - c[0], c[5] - c[2]), n = Math.max(1, Math.ceil(l / (c[6] * 1.5))); for (let i = 0; i <= n; i++) o.push([c[0] + (c[3] - c[0]) * i / n, c[2] + (c[5] - c[2]) * i / n, c[6], man && c.tag === 'head' ? 4 : 1]); } let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const q of o) { a = Math.min(a, q[0] - q[2]); b = Math.max(b, q[0] + q[2]); e = Math.min(e, q[1] - q[2]); f = Math.max(f, q[1] + q[2]); } o.box = [a, b, e, f]; return o; };
export const overlap = (A, B) => { const p = A.box, t = B.box; if (p[0] > t[1] || p[1] < t[0] || p[2] > t[3] || p[3] < t[2]) return 0; let s = 0; for (const a of A) if (a[0] + a[2] > t[0] && a[0] - a[2] < t[1] && a[1] + a[2] > t[2] && a[1] - a[2] < t[3]) for (const b of B) { const q = a[2] + b[2], x = a[0] - b[0], z = a[1] - b[1]; if (x < q && x > -q && z < q && z > -q) { const d = q - Math.sqrt(x * x + z * z); if (d > 0.8) s += (d - 0.8) * a[3] * b[3]; } } return s; };
const outside = (A, W, L) => { let s = 0; for (const a of A) s += Math.max(0, Math.abs(a[0]) + a[2] * 0.6 - W / 2) + Math.max(0, a[1] + a[2] * 0.6 - L) + Math.max(0, a[2] * 0.6 - a[1]); return s; };
export const hits = (w, p, others) => { const A = discs(w, p); return others.reduce((s, [v, q]) => s + overlap(A, discs(v, q)), 0); };
// Moves the guests that lie on somebody to the nearest place where they do not: along the bed, to the side, turned, and in the end curled up.
function makeRoom(who, pos, W, L, near) {
  const done = who.filter(w => w.kind === 'person').map(w => discs(w, pos[w.id])), rest = who.filter(w => w.kind !== 'person').sort((a, b) => (b.kind === 'kid') - (a.kind === 'kid') || b.d.H - a.d.H);
  for (const w of rest) {
    const p0 = pos[w.id], kid = w.kind === 'kid', at = (A, dx, dz) => { if (!dx && !dz) return A; const o = A.map(a => [a[0] + dx, a[1] + dz, a[2], a[3]]), b = A.box; o.box = [b[0] + dx, b[1] + dx, b[2] + dz, b[3] + dz]; return o; }, score = (A, max = 1e9) => { let s = outside(A, W, L) * 2; for (const B of done) { if (s >= max) return s; s += overlap(A, B); } return s; };
    let best = p0, low = score(discs(w, p0)); if (low > 2) {
      let val = low; const tries = [];
      const shapes = kid ? [p0, { ...p0, ...personPose('side', 1), pose: 'side', th: 0 }, { ...p0, ...personPose('log', -1), pose: 'log', th: 0 }] : [p0, { ...p0, th: 0 }, { ...p0, th: 90 }, { ...p0, ...petPose.curl, pose: 'curl' }, { ...p0, ...petPose.curl, ro: -petPose.curl.ro, pose: 'curl', th: 180 }];
      shapes.forEach((q, k) => { const A = discs(w, q); for (const dz of near ? [0, -8, 8, -16, 16, -24, 24] : [0, -7, 7, -14, 14, -21, 21, -30, 30, -40, 40]) for (const dx of [0, -4, 4, -9, 9, -15, 15, -22, 22, -30, 30]) { if (near && Math.abs(dx) > 9) continue; if (kid && dz > 21) continue; tries.push([A, q, dx, dz, k * 1.5 + (Math.abs(dx) + Math.abs(dz)) * 0.12]); } });
      tries.sort((a, b) => a[4] - b[4]); for (const [A, q, dx, dz, cost] of tries) { if (cost >= val) break; const v = score(at(A, dx, dz), val - cost) + cost; if (v < val) { val = v; best = { ...q, x: p0.x + dx, z: p0.z + dz }; } }
    }
    pos[w.id] = best; done.push(discs(w, best));
  }
  return pos;
}

// everyone in their own strip (the "on paper" picture)
const W0 = s => BEDS[s.bed][0];
export function paper(s, seed = 1) {
  const L = BEDS[s.bed][1], ln = lanes(s), r = rng(seed), out = {}; let n = 0;
  for (const w of ln) {
    if (w.kind === 'person') out[w.id] = fitPerson(w, w.x0, w.x1, w.w >= 58 ? ['star', 'back'] : n++ % 2 ? ['side', 'back'] : ['back', 'side'], w.x > 0 ? -1 : 1, L);
    else if (w.kind === 'kid') out[w.id] = fitPerson(w, w.x0 - 3, w.x1 + 3, ['back', 'side'], 1, L);
    else out[w.id] = placePet(w, w.x0, w.x1, 'flat', w.kind === 'cat' ? L * 0.52 : L * 0.56, 0, r() < 0.5 ? 1 : -1);
  }
  return { pos: makeRoom(ln, out, W0(s), L, true), lanes: ln };
}

/* ---------- a night ---------- */
export const HOURS = 8, SHIFTS = 1.6;                               // 11 pm to 7 am; position changes per hour: Skarpsno et al. 2017
const pick = (r, list) => { let t = list.reduce((s, x) => s + x[1], 0) * r(); for (const x of list) if ((t -= x[1]) < 0) return x[0]; return list[0][0]; };
export function night(s, seed) {
  const [W, L] = BEDS[s.bed], who = sleepers(s), r = rng(seed), people = who.filter(w => w.kind === 'person'), first = paper(s, seed).pos;
  const T = {}, log = [], blanket = [{ t: 0, tl: 0, tr: 0, dx: 0 }], st = {};
  who.forEach(w => { T[w.id] = [{ t: 0, p: first[w.id] }]; const hog = 0.6 + r() * 1.1; st[w.id] = { hog, greed: hog, pose: first[w.id].pose, flip: Math.sign(first[w.id].ro) || 1, on: 'lane', turns: 0 }; });
  const ev = [];
  for (const w of who) {
    if (w.kind === 'person' || w.kind === 'kid') {
      const n = Math.max(6, Math.round(HOURS * SHIFTS * (0.8 + r() * 0.4) * (w.kind === 'kid' ? 1.25 : 1)));
      for (let i = 0; i < n; i++) ev.push({ t: 0.25 + (HOURS - 0.6) * (i + 0.15 + r() * 0.7) / n, w, k: 'turn' });
    } else {
      // an animal keeps a post for a while, then finds a better one; the last hours are the greedy ones
      const plan = w.kind === 'cat' ? ['foot', 'across', pick(r, [['lane', 1], ['pillow', 1.2]]), 'across', pick(r, [['belly', 1], ['slant', 1]])] : ['foot', 'lane', pick(r, [['belly', 1], ['slant', 1]]), pick(r, [['across', 1.4], ['slant', 1]]), 'lane'];
      const at = w.kind === 'cat' ? [0.02, 0.11, 0.42, 0.55, 0.86] : [0.02, 0.17, 0.38, 0.56, 0.82]; plan.forEach((to, i) => ev.push({ t: HOURS * (at[i] + (i ? (r() - 0.5) * 0.07 : 0)), w, k: 'move', to }));
    }
  }
  if (people.length) for (let i = 0; i < 5; i++) ev.push({ t: HOURS * (0.12 + 0.18 * i + r() * 0.08), k: 'blanket' });
  ev.sort((a, b) => a.t - b.t);

  // width of bed an animal or child holds at its post; a post at the foot or on the pillow leaves the middle free
  const post = w => { const o = st[w.id].on;
    if (w.kind === 'kid') { const a = Math.abs(st[w.id].th || 0) * rad; return Math.min(w.h * 0.94, shoulder(w.h) * 1.15 * Math.cos(a) + w.h * 0.94 * Math.sin(a)); }
    if (o === 'foot' || o === 'pillow') return 0; if (o === 'across') return w.d.L * (w.kind === 'dog' ? 0.86 : 1.05); if (o === 'slant') return w.d.H * 0.8 + w.d.L * 0.34; return w.d.H * (o === 'belly' ? 0.9 : 1); };
  const need = w => Math.max(13, w.h * 0.21);
  const settle = (t, actor) => {
    let F = who.reduce((q, w) => q + (w.kind === 'person' ? 0 : post(w)), 0); const N = people.reduce((q, w) => q + need(w), 0);
    const over = 5 * (people.length ? 2 : 0), k = F > W + over - N && F > 0 ? Math.max(0.3, (W + over - N) / F) : 1; F *= k;
    const free = Math.max(0, W - F - N), G = people.reduce((q, w) => q + st[w.id].greed, 0);
    let x = -(F + N + free) / 2; const pos = {};
    for (const w of who) {
      const S = st[w.id], wide = w.kind === 'person' ? need(w) + free * S.greed / G : post(w) * k, x0 = x, x1 = x + wide; x = x1; let p;
      if (w.kind === 'person') {
        p = fitPerson(w, x0, x1, [S.wish || S.pose, ...(wide > 25 ? ['back'] : []), 'side'], S.flip, L); S.pose = p.pose;
        const slack = wide - span(w, p.pose, S.flip).w; if (slack > 6) p.x += (S.lean || 0) * slack * 0.3;
        p.th = S.tilt || 0; { const e = extent(personCaps(person(p, w.d), w.d)), lim = W / 2 + 2.5; if (e.x1 > lim && e.x0 > -lim) p.x -= e.x1 - lim; else if (e.x0 < -lim && e.x1 < lim) p.x += -lim - e.x0; }   // at the very edge, not in the air
      } else if (w.kind === 'kid') { const e = S.th || 0, pz = hipZ(w.h, 7) + Math.abs(e) * 0.09; p = { ...personPose(S.pose, S.flip), th: e, z: pz, x: 0, pose: S.pose }; const q = extent(personCaps(person(p, w.d), w.d)); p.x = (x0 + x1) / 2 - (q.x0 + q.x1) / 2; }
      else {
        const o = S.on, mid = (x0 + x1) / 2, fl = S.flip;
        if (o === 'foot') p = placePet(w, S.fx - 1, S.fx + 1, 'curl', L - w.d.L * 0.34, 0, fl);
        else if (o === 'pillow') p = placePet(w, S.fx - 1, S.fx + 1, 'flat', w.d.H * 0.5 + 0.5, 90 * fl, fl);
        else if (o === 'across') p = placePet(w, mid - 1, mid + 1, 'flat', L * S.fz, 90 * fl, fl);
        else if (o === 'slant') p = placePet(w, mid - 1, mid + 1, 'flat', L * 0.55, 28 * fl, fl);
        else p = placePet(w, mid - 1, mid + 1, o === 'belly' ? 'belly' : 'flat', L * 0.54, 0, fl);
      }
      pos[w.id] = p;
    }
    makeRoom(who, pos, W, L);
    for (const w of who) { const p = pos[w.id];
      const last = T[w.id][T[w.id].length - 1], was = last.p, d = Math.hypot(p.x - was.x, p.z - was.z);
      const changed = w === actor || p.pose !== was.pose || d > 1.2 || Math.abs(p.th - was.th) > 4;
      if (changed) { const tt = Math.max(t + (w === actor ? 0 : 0.05), last.t + 0.12); if (tt < HOURS - 0.05) T[w.id].push({ t: tt, p, by: w === actor ? 'self' : 'pushed' }); }
    }
  };
  for (const e of ev) {
    if (e.k === 'blanket') {
      const b = { ...blanket[blanket.length - 1], t: e.t }, a = r();
      if (a < 0.45 && people.length > 1) { const to = r() < 0.5 ? -1 : 1; b.dx = to * (7 + r() * 7); b.tl = to > 0 ? 14 : 0; b.tr = to > 0 ? 0 : 14; log.push({ t: e.t, k: 'steal', who: people[to < 0 ? 0 : people.length - 1].id }); }
      else if (a < 0.8) { const q = Math.floor(r() * 2); b[q ? 'tl' : 'tr'] = 14 + r() * 12; log.push({ t: e.t, k: 'kick', who: people[q ? 0 : people.length - 1].id }); }
      else { b.tl = b.tr = 0; b.dx *= 0.3; }
      blanket.push(b); continue;
    }
    const S = st[e.w.id];
    if (e.k === 'turn') {
      S.turns++; S.greed = S.hog * (0.45 + r() * 1.3); S.lean = r() * 2 - 1; S.tilt = (r() - 0.5) * 12;
      // Skarpsno et al.: 54% of the time on the side, 38% on the back, 7% on the front
      const w = pick(r, [['side', 38], ['log', 16], ['back', 18], ['belly', 12], ['star', 8], ['front', 8]]);
      if (e.w.kind === 'kid') { S.pose = pick(r, [['star', 3], ['back', 2], ['side', 2]]); S.th = pick(r, [[0, 2], [25, 2], [-30, 2], [70, 1.6], [-80, 1.6]]); S.flip = r() < 0.5 ? -1 : 1; }
      else { S.wish = w; S.flip = w === S.pose || r() < 0.5 ? -S.flip : S.flip; }
    } else { S.on = e.to; S.turns++; S.flip = r() < 0.5 ? -1 : 1; S.fz = 0.36 + r() * 0.2; const half = W / 2 - w2(e.w); S.fx = (r() * 2 - 1) * half * 0.7; }
    settle(e.t, e.w);
    if (e.k === 'move') { const K = T[e.w.id], p = K[K.length - 1].p, side = Math.abs(Math.cos(p.th * rad)) < 0.5; log.push({ t: e.t + 0.3, k: p.pose === 'curl' ? (p.z > L * 0.55 ? 'foot' : 'curl') : p.pose === 'belly' ? 'belly' : side ? (p.z < L * 0.22 ? 'pillow' : 'across') : Math.abs(Math.sin(p.th * rad)) > 0.35 ? 'slant' : 'lane', who: e.w.id }); }   // says what the picture shows
  }
  function w2(w) { return w.d.L * 0.55; }
  return { seed, who, T, blanket, log, turns: Object.fromEntries(who.map(w => [w.id, st[w.id].turns])) };
}
// where everyone is at hour t. `dur`: how long a move takes, in hours of the night
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export function tween(a, b, f, w) {
  const o = {}, e = ease(Math.min(1, Math.max(0, f))), man = w.kind === 'person' || w.kind === 'kid', keys = man ? PKEYS : QKEYS;
  for (const k of keys) { let x = a[k] || 0, y = b[k] || 0; if (k === 'ro') { if (y - x > 180) x += 360; else if (x - y > 180) x -= 360; } o[k] = x + (y - x) * e; }
  if (!man && f > 0 && f < 1) {                                      // animals get up, walk, lie down again
    const far = Math.hypot(b.x - a.x, b.z - a.z) + Math.abs(b.th - a.th) * 0.12;
    if (far > 5) { const g = Math.min(1, Math.min(f, 1 - f) * 4.5), q = petPose.stand, m = ease(g); const f2 = Math.min(1, Math.max(0, (f - 0.2) / 0.6)), e2 = f2;
      const L = f < 0.5 ? a : b; for (const k of ['ro', 'cu', 'lg', 'nk', 'tl']) o[k] = L[k] + (q[k] - L[k]) * m;
      for (const k of ['x', 'z', 'th']) o[k] = a[k] + (b[k] - a[k]) * e2; o.sw = Math.sin(f * 26) * m; }
  } else if (man) o.lift = Math.sin(Math.PI * e) * (Math.abs((b.ro || 0) - (a.ro || 0)) > 30 ? 1 : 0);
  return o;
}
export function sample(n, w, t, dur = 0.2) {
  const K = n.T[w.id]; let i = K.length - 1; while (i > 0 && K[i].t > t) i--;
  if (i === 0) return tween(K[0].p, K[0].p, 1, w);
  const slow = w.kind === 'cat' || w.kind === 'dog' ? 2.2 : 1, span = Math.min(dur * slow, i + 1 < K.length ? K[i + 1].t - K[i].t : 9);
  return tween(K[i - 1].p, K[i].p, (t - K[i].t) / span, w);
}
export function blanketAt(n, t, dur = 0.25) { const K = n.blanket; let i = K.length - 1; while (i > 0 && K[i].t > t) i--; if (!i) return { ...K[0] }; const f = ease(Math.min(1, (t - K[i].t) / dur)), a = K[i - 1], b = K[i]; return { tl: a.tl + (b.tl - a.tl) * f, tr: a.tr + (b.tr - a.tr) * f, dx: a.dx + (b.dx - a.dx) * f }; }

/* ---------- who has which part of the bed ---------- */
// The mattress is cut into cells; each cell belongs to whoever's body is nearest. Shares add up to the whole bed.
export function territory(caps, W, L, step = 2, out) {
  const nx = Math.round(W / step), nz = Math.round(L / step), own = out && out.length === nx * nz ? out : new Uint8Array(nx * nz), sum = new Array(caps.length).fill(0);
  const flat = caps.map(list => list.map(c => { const dx = c[3] - c[0], dz = c[5] - c[2]; return [c[0], c[2], dx, dz, dx * dx + dz * dz || 1e-9, c[6]]; }));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * W / nx - W / 2, z = (j + 0.5) * L / nz; let best = 1e9, who = 0;
    for (let k = 0; k < flat.length; k++) for (const c of flat[k]) { const px = x - c[0], pz = z - c[1]; let t = (px * c[2] + pz * c[3]) / c[4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - t * c[2], ez = pz - t * c[3], d = Math.sqrt(ex * ex + ez * ez) - c[5]; if (d < best) { best = d; who = k; } }
    own[j * nx + i] = who; sum[who]++;
  }
  return { own, nx, nz, share: sum.map(v => v / (nx * nz)) };
}
// the whole night: each sleeper's average share, counted every 10 minutes
export function tally(s, n, every = 1 / 6) {
  const [W, L] = BEDS[s.bed], sum = n.who.map(() => 0), peak = n.who.map(() => 0), low = n.who.map(() => 1); let k = 0;
  for (let t = every / 2; t < HOURS; t += every, k++) { const v = territory(n.who.map(w => capsOf(w, sample(n, w, t))), W, L, 2).share; v.forEach((x, i) => { sum[i] += x; if (x > peak[i]) peak[i] = x; if (x < low[i]) low[i] = x; }); }
  return n.who.map((w, i) => ({ id: w.id, kind: w.kind, share: sum[i] / k, width: sum[i] / k * W, peak: peak[i] * W, low: low[i] * W }));
}
// whole percents that add up to 100
export function percents(v) { const f = v.map(x => Math.floor(x * 100)); let left = 100 - f.reduce((a, b) => a + b, 0); v.map((x, i) => [x * 100 - f[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) f[i]++; }); return f; }

/* ---------- who could fall off ---------- */
// An estimate, not safety advice. A sleeper is marked when all three hold:
//  1. nobody lies between them and that edge of the mattress along their body (someone squeezed in the middle cannot roll off),
//  2. their body is within EDGE inches of the edge,
//  3. the width of bed they have is less than they need to turn over: a person or child about 1.2 times their shoulder width,
//     a cat or dog its shoulder height (the strip it takes lying on its side).
// "The width they have" is the number the ruler shows: the strip on paper, and during the night the share of the bed that is nearest
// to them at that moment, times the width of the bed. The same function serves the bed as set up, every moment of the night and the morning.
export const EDGE = 4, TURN = 1.2;
export const need = w => w.kind === 'person' || w.kind === 'kid' ? shoulder(w.h) * TURN : w.d.H;
export function edges(who, pos, W, width) {
  const box = who.map(w => ({ ...extent(capsOf(w, pos[w.id])), w })), out = [];
  for (const b of box) {
    const side = b.x0 + b.x1 > 0 ? 1 : -1, gap = side > 0 ? W / 2 - b.x1 : b.x0 + W / 2, have = width[b.w.id], n = need(b.w);
    if (gap > EDGE || !(have < n)) continue;
    if (box.some(o => o !== b && Math.min(o.z1, b.z1) - Math.max(o.z0, b.z0) > 6 && (side > 0 ? o.x1 > b.x1 : o.x0 < b.x0))) continue;   // somebody is further out
    out.push({ id: b.w.id, kind: b.w.kind, side, gap, have, need: n, x: side > 0 ? b.x1 : b.x0, z: (b.z0 + b.z1) / 2 });
  }
  return out;
}
export const paperWidths = lanes => Object.fromEntries(lanes.map(l => [l.id, l.w]));
// over a night: hours each sleeper spent marked, counted every 10 minutes like the shares
export function edgeHours(s, n, every = 1 / 6) {
  const [W, L] = BEDS[s.bed], h = {}; for (const w of n.who) h[w.id] = 0;
  for (let t = every / 2; t < HOURS; t += every) { const pos = {}; for (const w of n.who) pos[w.id] = sample(n, w, t); const sh = territory(n.who.map(w => capsOf(w, pos[w.id])), W, L, 2).share, width = {}; n.who.forEach((w, i) => { width[w.id] = sh[i] * W; }); for (const e of edges(n.who, pos, W, width)) h[e.id] += every; }
  return h;
}

/* ---------- the address ---------- */
export const DEFAULT = { bed: 'queen', h: [69, 64], kids: [], cats: 1, dogs: [], vs: '', side: false, room: '', turn: false, unit: 'in', seed: 0 };
const num = (v, a, b, d) => { const n = Math.round(Number(v)); return v !== null && v !== '' && n >= a && n <= b ? n : d; };
const has = (o, k) => k !== null && Object.prototype.hasOwnProperty.call(o, k);
export function parse(search) {
  const q = new URLSearchParams(search), s = { ...DEFAULT, h: [...DEFAULT.h] }, any = ['bed', 'h', 'kids', 'cats', 'dogs', 'vs', 'room', 'night'].some(k => q.has(k));
  if (any) s.cats = 0; if (has(BEDS, q.get('bed'))) s.bed = q.get('bed');
  if (q.has('h')) { const h = q.get('h').split(',').slice(0, 3).map(v => num(v, 58, 82, 0)).filter(Boolean); if (h.length) s.h = h; }
  if (q.has('kids')) s.kids = q.get('kids').split(',').slice(0, 2).map(v => num(v, 32, 57, 0)).filter(Boolean);
  if (q.has('cats')) s.cats = num(q.get('cats'), 0, 2, 0);
  if (q.has('dogs')) s.dogs = q.get('dogs').split(',').slice(0, 2).filter(v => has(DOGS, v));
  while (s.h.length + s.kids.length + s.cats + s.dogs.length > MOST) { if (s.cats) s.cats--; else if (s.dogs.length) s.dogs.pop(); else s.kids.pop(); }
  if (has(BEDS, q.get('vs')) && q.get('vs') !== s.bed) { s.vs = q.get('vs'); s.side = q.get('view') === 'side'; }
  if (ROOMS.includes(q.get('room'))) { s.room = q.get('room'); s.turn = q.get('turn') === '1'; if (s.room) s.vs = ''; }
  if (q.get('u') === 'cm') s.unit = 'cm'; s.seed = num(q.get('night'), 1, 9999, 0); s.any = any; return s;
}
export function query(s) {
  const q = ['bed=' + s.bed, 'h=' + s.h.join(',')]; if (s.kids.length) q.push('kids=' + s.kids.join(',')); if (s.cats) q.push('cats=' + s.cats); if (s.dogs.length) q.push('dogs=' + s.dogs.join(','));
  if (s.vs) { q.push('vs=' + s.vs); if (s.side) q.push('view=side'); } if (s.room) { q.push('room=' + s.room); if (s.turn) q.push('turn=1'); } if (s.unit === 'cm') q.push('u=cm'); if (s.seed) q.push('night=' + s.seed); return q.join('&');
}
