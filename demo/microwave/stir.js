// The spoon that stirs. Display only: where it is, the trench behind it, the heap it pushes ahead, how it streaks the colours.
// The heat model (heat.js) never sees any of this: app.js applies the real stir and lets go of the picture only when the numbers are final.
import * as snd from "./sound.js?v=850909ac";
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, u) => a + (b - a) * u;
const EASE = { in: (u) => u * u * u, out: (u) => 1 - (1 - u) ** 3, io: (u) => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2, lin: (u) => u };
const H0 = norm([.52, -.42, .66]), LIFE = 2600; // the handle leans up, to the right and a little towards you
const ND = 12, OFF = { uSpoon: 0, uSpO: [0, 0, 0], uSpX: [1, 0, 0], uSpY: [0, 1, 0], uSpZ: [0, 0, 1], uDig: new Float32Array(4 * ND), uSw: [0, 0, 0], uMound: [0, 0, 0, 0], uNear: [0, 0, 0, 0], uSpB: [0, 0, 0, 0], uDigR: 1.05, uWarp: 0, uKv: 1, uTm: 0, uCovP: new Float32Array(96), uCovAll: 0 };
// A stir by itself goes once round the ring and a little more (anticlockwise seen from above, starting and ending at the front), at an even pace:
// slower only while the bowl goes in and comes out. The grip never changes: the handle keeps pointing at the hand, the bowl turns only a little with the push.
const LAP = { th0: 214, sweep: 420, D: 3200, dIn: 1.35 }, LAPS = { th0: 222, sweep: 410, D: 1900, dIn: 1.15 }, GLAP = { sweep: 380, D: 1700, dIn: 1.05 };
const VEL = (() => { const n = 400, g = new Float32Array(n + 1); let a = 0; for (let i = 1; i <= n; i++) { const u = (i - .5) / n; a += sm(0, .17, u) * (1 - sm(.85, 1, u)); g[i] = a; } for (let i = 0; i <= n; i++) g[i] /= a; return (u) => { const x = clamp(u) * n, i = Math.min(n - 1, x | 0); return lerp(g[i], g[i + 1], x - i); }; })();
// reduced motion: one short dip at the front, nothing else
const SHORT = [[0, 250, -5, 0, 0, "in"], [.4, 256, .9, 0, 0, "io"], [1, 262, -6, .2, 0, "in"]];
export function makeSpoon({ still = false } = {}) {
  let hs = () => 0, rc = 6, near = 0;
  const S = { cov: [], covAll: 0, sw: null, settle: null, flat: 1, on: false, C: [0, 0, 14], m: [1, 0, 0], ms: [1, 0, 0], a: 0, vel: [0, 0, 0], path: [], mound: 0, warp: 0, fade: 0, kv: 1, tm: 0, anim: null, aim: null, last: 0, was: false, clinkAt: 0 };
  const surf = (x, y) => hs(Math.hypot(x, y));
  function setFood(pf) { hs = (r) => pf(r * 10) / 10; let best = 0, at = 0, R = 0; for (let r = 0; r < 12.4; r += .1) { const h = hs(r); if (h > best) { best = h; at = r; } if (h > .2) R = r; } rc = at < 2 ? Math.max(3.5, R * .45) : at; }
  const ring = (th, d) => { const a = th * Math.PI / 180, x = rc * Math.cos(a), y = rc * Math.sin(a); return [x, y, d === null ? null : surf(x, y) - d]; };
  // where the bowl sits on a keyframe track at u (0..1; the short stir of reduced motion, the wait in the rice): position, depth, inward
  function track(K, u, from) { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], w = EASE[b[5]](clamp((u - a[0]) / (b[0] - a[0]))), th = lerp(a[1], b[1], w), p = ring(th, 0);
    const d = lerp(a[2] === null ? surf(from[0], from[1]) - from[2] : a[2], b[2], w); if (a[2] === null) { p[0] = lerp(from[0], p[0], w); p[1] = lerp(from[1], p[1], w); } p[2] = surf(p[0], p[1]) - d;
    return { C: p, sc: lerp(a[3] === null ? from[3] || 0 : a[3], b[3], w), inw: lerp(a[4], b[4], w), th }; }
  const thetaOf = (C) => { let t = Math.atan2(C[1], C[0]) * 180 / Math.PI; if (t < 0) t += 360; return t; };
  // the lap at u (0..1): in over the first 15 %, out over the last 13 %; the bowl rides a little in and out across the ring as it folds the rice
  function lap(L, u, from) { const g = VEL(u), th = L.th0 + L.sweep * g, inn = sm(0, .15, u), out = sm(.87, 1, u), p = ring(th, 0), wob = .45 * Math.sin(th * Math.PI / 90) * inn * (1 - out);
    const a = th * Math.PI / 180; p[0] += wob * Math.cos(a); p[1] += wob * Math.sin(a);
    if (from) { const w = sm(0, .18, u); p[0] = lerp(from[0], p[0], w); p[1] = lerp(from[1], p[1], w); }
    const d0 = from ? surf(from[0], from[1]) - from[2] : -7, d = lerp(lerp(d0, L.dIn, inn), -16, out); p[2] = surf(p[0], p[1]) - d; return { C: p, sc: 0, inw: 0, th, sw: L.sweep * g }; }
    // the bowl's hollow faces up, a little towards the person stirring and a little into the push: a function of the push alone, so the same push always shows the same face, and it never turns over
  function pose() { const m = S.ms, H = H0, md = norm([.35 * m[0], .35 * m[1] - .45, 1]);
    const X = mul(H, -1), Z = norm(sub(md, mul(X, dot(md, X)))), Y = cross(Z, X), C = S.C.slice(), low = Math.hypot(2.5 * X[2], 1.7 * Y[2], .69 * Z[2]) - .04; let lifted = 0; if (C[2] - low < .06) { lifted = .06 + low - C[2]; C[2] += lifted; }
    return { C, X, Y, Z, H, lifted }; }
  function begin(pf, now) { setFood(pf); const r = ring(250, .95); S.on = true; S.fade = 1; S.path = []; S.cov = []; S.covAll = 0; S.sw = null; S.warp = 0; S.a = 0; S.m = S.ms = norm([1, -.15, 0]); S.anim = { K: [[0, 246, -6, 0, 0, "lin"], [1, 250, .95, 0, 0, "out"]], t0: now, D: still ? 1 : 450, hold: true }; S.aim = null; }
  // the finger: the bowl goes where it points (on the rice, a centimetre deep), the way it moves is the way it pushes
  function follow(hit) { if (S.anim && !S.anim.hold) return; S.anim = null; S.on = true; S.aim = hit; }
  function release() { S.aim = null; }
  // a whole stir by itself (button, keyboard, the lid's halfway stir, free play): kEnd = how much of the hot/cold difference is left after it
  function auto(now, { kEnd = 1, tm = 0, short = false, then } = {}) { S.on = true; S.fade = 1; S.tm = tm; S.kv = kEnd; if (still) { S.anim = { K: SHORT, t0: now, D: 650, kEnd, then, auto: true }; S.C = ring(SHORT[0][1], SHORT[0][2]); return; }
    const L = short ? LAPS : LAP, from = S.path.length && S.inRice ? [...S.C] : null; S.anim = { L: from ? { ...L, th0: thetaOf(S.C) } : L, from, t0: now, D: L.D, kEnd, then, auto: true }; S.sw = { th0: S.anim.L.th0, v: 0 }; if (!from) S.C = ring(L.th0, -7); }
  // pressed again while it runs: finish the rest in about half a second
  function hurry(now) { const A = S.anim; if (!A || A.hold) return; const u = clamp((now - A.t0) / A.D); if (u >= 1) return; const D = Math.min(A.D, 520 / (1 - u)); A.t0 = now - u * D; A.D = D; A.hurried = true; }
  // after the last stroke of the finger: sweep the rice back into a ring and lift out
  function gather(now, then) { if (still) { S.anim = { K: [[0, thetaOf(S.C), null, null, 0, "io"], [1, thetaOf(S.C) + 8, -6, .2, 0, "in"]], t0: now, D: 300, from: [...S.C, S.a], then, gather: true }; return; }
    const th = thetaOf(S.C); S.anim = { L: { ...GLAP, th0: th }, from: [...S.C], t0: now, D: GLAP.D, then, gather: true }; S.sw = { th0: th, v: 0 }; }
  const busy = () => !!S.anim && !S.anim.hold, active = () => S.on || S.fade > .001 || S.warp > .001;
  function update(now, dt) { if (!active()) return false; dt = Math.min(.05, dt); const prev = S.C.slice();
    if (S.anim) { const A = S.anim, u = clamp((now - A.t0) / A.D), k = A.L ? lap(A.L, u, A.from) : track(A.K, u, A.from); S.C = k.C; S.a = 0; if (A.L && S.sw) S.sw.v = k.sw;
      const v = sub(k.C, prev), vh = [v[0], v[1], 0], th = k.th * Math.PI / 180, tang = [-Math.sin(th), Math.cos(th), 0], inw = [-Math.cos(th), -Math.sin(th), 0];
      const dir = len(vh) > 1e-4 ? norm(vh) : S.m; S.m = norm(mix(mix(dir, tang, .35), inw, k.inw));
      S.ms = norm(mix(S.ms, S.m, 1 - Math.exp(-dt / .45)));
      if (A.L) { S.warp = sm(.08, .2, u) * (1 - sm(.8, 1, u)); S.covAll = sm(.93, 1, u); } else if (A.auto || A.gather) { S.warp = Math.sin(Math.PI * u) * .6; S.covAll = sm(.2, 1, u); }
      if (u >= 1 && A.hold) { S.anim = null; /* resting in the rice, waiting for the finger */ }
      // the spoon is out: the trench settles flat (so a cut right after shows no hole), then the picture lets go and the real numbers take over
      else if (u >= 1 && !S.settle) { S.on = false; S.settle = { t0: now, D: still ? 1 : A.hurried ? 200 : 350 }; }
      if (S.settle) { const q = clamp((now - S.settle.t0) / S.settle.D); S.flat = 1 - sm(0, 1, q); if (q >= 1) { S.anim = null; S.settle = null; S.flat = 1; S.path = []; S.fade = 0; S.warp = 0; S.kv = 1; S.cov = []; S.covAll = 0; S.sw = null; if (A.then) A.then(); } } }
    else if (S.on && S.aim) { const t = S.aim.food ? [S.aim.p[0], S.aim.p[1], S.aim.p[2] - Math.min(1.05, Math.max(.35, S.aim.p[2] * .6))] : [S.aim.p[0], S.aim.p[1], 1.8], f = 1 - Math.exp(-dt / .03); S.C = mix(S.C, t, f);
      const v = sub(S.C, prev), sp = Math.hypot(v[0], v[1]) / Math.max(dt, 1e-3); if (sp > 2) S.m = norm(mix(S.m, norm([v[0], v[1], 0]), 1 - Math.exp(-dt / .05))); S.ms = norm(mix(S.ms, S.m, 1 - Math.exp(-dt / .3)));
      S.warp = Math.max(S.warp * Math.exp(-dt / 1.2), clamp(sp / 18)); }
    else if (S.on) { S.warp *= Math.exp(-dt / 1.2); }
    else { S.warp *= Math.exp(-dt / .3); if (!S.path.some((q) => now - q.t < LIFE)) { S.fade = 0; S.path = []; } }
    // trench, heap, sound
    const P = pose(), inRice = S.on && surf(P.C[0], P.C[1]) - P.C[2] > .12; S.vel = mul(sub(S.C, prev), 1 / Math.max(dt, 1e-3)); const speed = Math.hypot(S.vel[0], S.vel[1]);
    if (inRice && (!S.path.length || len(sub(P.C, S.path[0].p)) > 1.5)) { S.path.unshift({ p: P.C, t: now }); if (S.path.length > ND - 1) S.path.pop(); }
    if (inRice && !S.sw && S.cov.length < 24 && S.cov.every((q) => Math.hypot(q.p[0] - P.C[0], q.p[1] - P.C[1]) > 1.3)) S.cov.push({ p: P.C, t: now });
    S.mound = lerp(S.mound, inRice ? clamp(speed / 14) : 0, 1 - Math.exp(-dt / .12));
    snd.scrape(inRice ? clamp(speed / 30) : 0); if (inRice && !S.was) snd.plop(); S.was = inRice; if (P.lifted > .02 && S.vel[2] < -5 && now - S.clinkAt > 180) { S.clinkAt = now; snd.clink(clamp(-S.vel[2] / 30, .2, 1)); }
    S.pose = P; S.inRice = inRice; return true; }
  function uniforms(now) { if (!active() || !S.pose) { snd.scrape(0); return OFF; } const P = S.pose, dig = new Float32Array(4 * ND), age = (q) => Math.pow(clamp(1 - (now - q.t) / LIFE), .6) * S.fade * S.flat;
    dig.set([...P.C, S.on && S.inRice ? S.fade : 0], 0); S.path.slice(0, ND - 1).forEach((q, i) => dig.set([...q.p, age(q)], 4 * (i + 1)));
    const m = [S.m[0], S.m[1], 0], mh = norm(m), mc = add(P.C, mul(mh, 1.8)); mc[2] = surf(mc[0], mc[1]) - .35;
    let c = [0, 0, 0], n = 0; for (let i = 0; i < ND; i++) if (dig[4 * i + 3] > 0) { c = add(c, [dig[4 * i], dig[4 * i + 1], dig[4 * i + 2]]); n++; } c = n ? mul(c, 1 / n) : P.C; let r = 0; for (let i = 0; i < ND; i++) if (dig[4 * i + 3] > 0) r = Math.max(r, len(sub(c, [dig[4 * i], dig[4 * i + 1], dig[4 * i + 2]]))); r = Math.max(r, len(sub(c, mc)));
    const O = sub(P.C, mul(P.Z, .42)), sb = add(P.C, mul(P.H, 5.8)), cov = new Float32Array(96); S.cov.forEach((q, i) => cov.set([...q.p, sm(0, 750, now - q.t)], 4 * i));
    return { uSpoon: S.on ? 1 : 0, uSpO: O, uSpX: P.X, uSpY: P.Y, uSpZ: P.Z, uDig: dig, uMound: [...mc, S.mound * S.fade * (S.inRice ? 1 : 0)], uNear: n || S.mound > .01 ? [...c, r + 3.2] : [0, 0, 0, 0], uSpB: S.on ? [...sb, 9.2] : [0, 0, 0, 0], uDigR: 1.05, uWarp: S.warp, uKv: S.kv, uTm: S.tm, uCovP: cov, uCovAll: S.covAll, uSw: S.sw ? [S.sw.th0 * Math.PI / 180, S.sw.v * Math.PI / 180, 1] : [0, 0, 0] }; }
  function stop() { S.on = false; S.anim = null; S.aim = null; S.fade = 0; S.warp = 0; S.kv = 1; S.path = []; S.cov = []; S.covAll = 0; S.sw = null; S.settle = null; S.flat = 1; snd.scrape(0); }
  return { begin, follow, release, auto, hurry, gather, update, uniforms, busy, active, stop, S, get rest() { return ring(250, .95); } };
}
