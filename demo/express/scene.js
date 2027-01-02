// scene.js: the station scenes of "Express or local?" on a 2D canvas, drawn with the subway page's trains (cars.js).
// One example = one platform (a station and a direction), the station you want, and the two trains that come next: one that stops
// there (right) and one that runs through it (wrong), both from the timetable at the chosen minute.
//   platform(t): you stand on the island, both trains pull in one after the other, the countdown sign over the platform.
//   ride(t, which): you are inside the train you took, at your station: the wrong one runs through (columns and name signs sweep
//   past the window), the right one pulls in and opens its doors.
import { makePath, makeMotion, drawLane, CARS } from "./cars.js?v=f2ea2d2e";
import * as E from "./engine.js?v=f2ea2d2e";
import { VER as PVER, PPM, SPRITES } from "./people.js?v=f2ea2d2e";

// the people: the elevator page's carved people (Blender Studio Human Base Meshes, CC0) rendered standing, from behind and from the
// front, in one small picture (build/people/people.py). Until it is in, or where it cannot be drawn, the flat figures of cars.js stand in.
const PIMG = new Image(); let pOK = false;
export const peopleReady = new Promise(res => { PIMG.onload = () => { pOK = true; res(true); }; PIMG.onerror = () => res(false); });
PIMG.decoding = "async"; PIMG.src = new URL("people.webp?v=" + PVER, import.meta.url).href;
function drawPerson(g, p, A, H) {
  if (!pOK || p.pic == null) return false; const m = SPRITES[`${p.pic % 8}-${p.front ? "front" : "back"}`]; if (!m) return false;
  const k = H / (p.h || 1.72) / PPM, x = A[0], y = A[1];                  // screen px per picture px
  const sh = g.createRadialGradient(x, y, 1, x, y, .34 * k * PPM); sh.addColorStop(0, "rgba(0,0,0,.26)"); sh.addColorStop(1, "rgba(0,0,0,0)");
  g.save(); g.fillStyle = sh; g.beginPath(); g.ellipse(x, y, .34 * k * PPM, .07 * k * PPM, 0, 0, 7); g.fill(); g.restore();
  g.drawImage(PIMG, m[0], m[1], m[2], m[3], x - m[4] * k, y - m[5] * k, m[2] * k, m[3] * k); return true;
}

const GAP = .55, LOC_O = 9.84, LOC_D = -4.2;                  // the local track: right of the express at the start (across the island), left of it at your station
export const carOf = name => /^[1-7S]$/.test(name) ? (/^[16S]$/.test(name) ? "R62A" : "R142") : "R179";
const nCars = type => type === "R179" ? 10 : 10;
const trainLen = type => nCars(type) * CARS[type].len + (nCars(type) - 1) * GAP;

// the track a trip runs on, from its stop a to stop b (indexes into its stops), as points in metres
export function tripPath(D, trip, a, b) {
  const p = D.tripPat[trip], s0 = D.patOff[p], pts = [];
  for (let k = Math.max(0, a); k < b; k++) { const hop = D.patHops[s0 + k], h = hop >> 1, q = [];
    for (let m = D.hopOff[h]; m < D.hopOff[h + 1]; m++) { const P = D.hopPts[m] * 2; q.push([D.ptXY[P], D.ptXY[P + 1]]); }
    if (hop & 1) q.reverse(); pts.push(...(pts.length ? q.slice(1) : q)); }
  return pts;
}

// ex: { stop (the platform's stop index), dir, to (complex), name (your station's short name), sub (its second line) }
// right, wrong: trains from pick.js ({trip, dep: seconds after t, route, head}); wrong may be null (nothing to get wrong now)
export function makeExample(net, ST, ex, t, right, wrong, opt = {}) {
  const D = net.D, nm = s => D.stops[s][0], rn = i => ST.routeName(D.patRoute[D.tripPat[i]]);
  const stopsOf = tr => E.tripStops(net, tr.trip), at0 = (L, s) => L.findIndex(x => x.stop === s);
  // absolute times: the trip's own stop times moved to this day (pick.js gives dep as seconds after t)
  const abs = (tr, L) => { const k = at0(L, ex.s), off = t + tr.dep - L[k].dep; return L.map(x => ({ ...x, arr: x.arr + off, dep: x.dep + off })); };
  const R = { ...right, L: abs(right, stopsOf(right)) }; R.k = at0(R.L, ex.s); R.kd = R.L.findIndex((x, i) => i > R.k && net.cof[x.stop] === ex.toCx);
  const Wr = wrong ? { ...wrong, L: abs(wrong, stopsOf(wrong)) } : null; if (Wr) Wr.k = at0(Wr.L, ex.s);
  // the path: the express's way from its stop before this one to its next stop (and one more), else the local's
  const base = Wr || R, kEnd = Wr ? Math.min(Wr.L.length - 1, Wr.k + 2) : Math.min(R.L.length - 1, R.kd + 1);
  const path = makePath(tripPath(D, base.trip, Math.max(0, base.k - 1), kEnd));
  const XY = D.stopXY, at = s => path.near(XY[2 * s], XY[2 * s + 1]);
  const cO = at(ex.s), dStop = R.L[R.kd].stop, cD = at(dStop), next = Wr ? Wr.L[Wr.k + 1] : null, cN = next ? at(next.stop) : null;
  const tyR = carOf(rn(R.trip)), tyW = Wr ? carOf(rn(Wr.trip)) : tyR, lenR = trainLen(tyR), lenW = trainLen(tyW), LEN = Math.max(lenR, lenW);
  const STOP = cO + Math.min(56, LEN / 2 - 30);                  // the fronts stop near the north end of the platform; you stand ahead of them
  // each train stands at this platform from its arrival until it leaves; the first one in waits until the second has been in 24 s
  // (a transfer station holds), and everything after is moved on by that wait
  const aR = R.L[R.k].arr, aW = Wr ? Wr.L[Wr.k].arr : 1e12, first = aR <= aW ? "R" : "W";
  const dR0 = R.L[R.k].dep, dW0 = Wr ? Wr.L[Wr.k].dep : 0, dR = Math.max(dR0, aR + 20, Wr ? (first === "R" ? aW + 24 : 0) : 0), dW = Wr ? Math.max(dW0, aW + 20, first === "W" ? aR + 24 : 0) : 0;
  const shiftR = dR - dR0, shiftW = dW - dW0;
  const p0R = R.L[Math.max(0, R.k - 1)], stopsR = [{ s: at(p0R.stop) + lenR / 2, t: p0R.dep, mode: "dep" }, { s: STOP, t: dR, mode: "dep" }];
  for (let q = R.k + 1; q <= R.kd; q++) stopsR.push({ s: q === R.kd ? cD + lenR / 2 : at(R.L[q].stop) + lenR / 2, t: R.L[q].arr + shiftR });
  const motR = makeMotion(stopsR, k => k === 1 ? dR - aR : 25);
  let motW = null; if (Wr) { const p0 = Wr.L[Math.max(0, Wr.k - 1)];
    // between its stops the timetable allows for slow stretches; past your station it runs at speed (about 35 mph): the picture's
    // train reaches its next stop sooner than the timetable's, and the page's minutes come from the timetable, not from this motion
    const L1 = cN + lenW / 2 - STOP, fast = L1 / 16 + 16 * .82;
    motW = makeMotion([{ s: at(p0.stop) + lenW / 2, t: p0.dep, mode: "dep" }, { s: STOP, t: dW, mode: "dep" }, { s: cN + lenW / 2, t: Math.min(next.arr + shiftW, dW + fast) }], k => k === 1 ? dW - aW : 25); }
  const dRtrack = Wr ? LOC_O : 0;
  const sp = { path, cO, cD, cN, STOP, LEN, lenR, lenW, tyR, tyW, dR: dRtrack, R, W: Wr, motR, motW, first, rR: rn(R.trip), rW: Wr ? rn(Wr.trip) : null, ex, opt,
    colR: "#" + D.routes[D.patRoute[D.tripPat[R.trip]]][2], colW: Wr ? "#" + D.routes[D.patRoute[D.tripPat[Wr.trip]]][2] : null };
  // moments: both in (the choice), the right one at your station, the wrong one running past it
  sp.bothIn = Math.max(motR.stand[1].arr, motW ? motW.stand[1].arr : 0);
  sp.start = Math.min(aR, aW) - 60;
  sp.rightAt = motR.stand[motR.stand.length - 1].arr;
  return sp;
}

// the second at which a motion's front is at s, between t0 and t1
export const when = (mot, s, t0, t1) => { let a = t0, b = t1; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (mot.at(m).s < s) a = m; else b = m; } return (a + b) / 2; };

// people waiting, coats of a January afternoon: on the island (backs to you) and at your station (facing the track)
const COATS = ["#7a6650", "#1f2a3a", "#5e3b36", "#44513d", "#2c2c30", "#3a3f47", "#6b5a47", "#34404f", "#8a5a3c", "#3d4a5c"], LEGS = ["#2b2e35", "#1b1d22", "#24262c", "#1f2127"], HAIR = ["#3b2b20", "#2a211c", "#d8c6a6", "#111", "#3a2a1e", "#1e1915"];
const person = (i, s, d, o = {}) => ({ s, d, pic: i, coat: COATS[i % COATS.length], legs: LEGS[i % 4], hair: HAIR[i % HAIR.length], ...o });

export function makeDrawer(sp, env) {
  const { path, STOP, cO, cD } = sp, ex = sp.ex;
  const PAL = env.dark ? { tile: "#cfc9bb", band: "#4a443d", ceil: "#bdb7a9", wall: "#5d5a54", rock: "#2a2b2e", fog: "rgba(40,42,48," } : { tile: "#ece6d8", band: "#6b6257", ceil: "#d9d3c4", wall: "#8f8a80" };
  const theme = "light";
  const GL = [];   // dark: the lit screens (the countdown sign, the screen in the car) drawn again over the dimmed picture, as bright as in light
  // ---------- the platform you start on: two islands, express and local across from each other
  // you stand on the island a few metres behind where the fronts stop, looking back along the platform: the trains pull in beside you
  const eye0 = phone => [STOP - (phone ? 4 : 7), 4.6, 2.72];
  const plats0 = [{ s0: cO - 150, s1: cO + 110, d0: 1.42, d1: 8.42, name: ex.fromName, island: true, noNames: true, colTo: STOP - 45 }, { s0: cO - 150, s1: cO + 110, d0: -12.62, d1: -5.62, name: ex.fromName, island: true, noNames: true }];
  const people0 = phone => { const e = eye0(phone)[0]; return [person(0, e - 13, 2.35, { longHair: 1, tote: "#c9b48e", h: 1.64 }), person(1, e - 19, 6.0, { cap: "#2d2f33", phone: 1 }), person(2, e - 29, 4.3, { long: 1, h: 1.62, skin: "#e3bfa2" }),
    person(3, e - 40, 2.6, { h: 1.78, bag: "#2a2b2f" }), person(4, e - 53, 6.3, { bag: "#5b4a3a" }), person(5, e - 67, 3.9, {}), person(6, e - 82, 5.6, { longHair: 1 })]; };
  const train = (who, m, extra) => ({ type: who === "R" ? sp.tyR : sp.tyW, route: who === "R" ? sp.rR : sp.rW, colour: who === "R" ? sp.colR : sp.colW, cars: 10, s: m.s, v: m.v, doors: m.doors, d: who === "R" ? sp.dR : 0,
    kind: env.bare ? "" : who === "R" ? env.T.local : env.T.express, head: env.bare ? "" : short(who === "R" ? sp.R.head : sp.W.head), ...extra });
  const short = h => (h || "").replace(/-.*$/, "").replace(/ St$/, " St");
  function platform(g, w, h, t, phone) {
    GL.length = 0;
    const mR = sp.motR.at(t), mW = sp.motW ? sp.motW.at(t) : null, trains = [train("R", mR)]; if (mW) trains.unshift(train("W", mW));
    const eye = eye0(phone);
    const r = drawLane(g, w, h, { path, theme, pal: PAL, inside: true, train: trains[0], trains, rate: 1, people: people0(phone), drawPerson,
      tracks: [{ d: () => LOC_O }, { d: () => -4.2 }, { d: () => -14.04 }], platforms: plats0, columns: [{ d: -2.1, every: 4.6 }],
      onWalls: ({ onPlane, wp, ext }) => { for (let s = cO - 84; s < cO + 90; s += 24) { const d = ext(s)[1] - .04; onPlane(wp(s + 1.6, d, 3.05), wp(s - 1.6, d, 3.05), wp(s + 1.6, d, 2.6), 150, 21, q => { q.fillStyle = "#111"; q.fillRect(0, 0, 150, 21); q.fillStyle = "#fff"; q.font = "600 10.5px Helvetica, Arial, sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(ex.fromName, 75, 11, 140); }); } },
      cam: { at: eye, look: [eye[0] - 100, 4.75, 2.3], range: [cO - 300, eye[0] + 12], fovX: phone ? 1.25 : 1.2, horizon: phone ? .52 : .47, cxf: phone ? .5 : .68 },
      after: ({ onPlane, wp }) => {                             // the countdown sign over the platform: each train's letter in our own square, where it goes, minutes
        const s = eye[0] - (phone ? 6.5 : 12), d = 4.92, top = 3.98, bot = 3.18, hw = 1.4, rows = sign(t);   // near enough to read on a phone
        const lit = () => onPlane(wp(s, d + hw, top), wp(s, d - hw, top), wp(s, d + hw, bot), 210, 60, q => {
          q.fillStyle = "#0b0c0e"; q.fillRect(0, 0, 210, 60); q.fillStyle = "#1d1f22"; q.fillRect(0, 29, 210, 2);
          rows.forEach(([rt, col, head, min], i) => { const y0 = 15 + 30 * i; q.beginPath(); q.roundRect(5, y0 - 9, 18, 18, 3.5); q.fillStyle = col; q.fill(); q.fillStyle = rt === "N" || rt === "Q" || rt === "R" || rt === "W" ? "#111" : "#fff"; q.font = "700 13px Helvetica, Arial, sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(rt, 14, y0 + 1);
            q.textAlign = "left"; q.fillStyle = "#ffbf3c"; q.font = "600 12px Helvetica, Arial, sans-serif"; q.fillText(head, 30, y0 + .5, 130); q.textAlign = "right"; q.fillText(min, 202, y0 + .5); });
        });
        lit(); if (env.dark) GL.push(lit);
      } });
    return r;
  }
  // the sign's rows: [letter, colour, "Local 168 St", "1 min" | "now"], the next train first; a train that has left drops off
  function sign(t) {
    const rows = [], add = (who, mot, arr) => { if (t > mot.stand[1].dep - 4) return; const dt = arr - t; rows.push([arr, [who === "R" ? sp.rR : sp.rW, who === "R" ? sp.colR : sp.colW, `${who === "R" ? env.T.local : env.T.express}  ${short(who === "R" ? sp.R.head : sp.W.head)}`, dt <= 20 ? env.T.now : env.T.min(Math.max(1, Math.round(dt / 60)))]]); };
    add("R", sp.motR, sp.motR.stand[1].arr); if (sp.motW) add("W", sp.motW, sp.motW.stand[1].arr);
    return rows.sort((a, b) => a[0] - b[0]).map(r => env.bare ? [r[1][0], r[1][1], "", ""] : r[1]);
  }
  // is a train moving close to you (the clock slows to real time then)
  const busy0 = (t, phone) => { const e = eye0(phone)[0]; return [sp.motR, sp.motW].some(m => { if (!m) return false; const q = m.at(t); return (q.moving && q.s > e - 260 && q.s - sp.LEN < e + 20) || (q.doors > 0 && q.doors < 1); }); };

  // ---------- your station: the platform on the left across the local track; columns between the tracks
  const CW = CARS[sp.tyW || sp.tyR].len, JCAR = 5;
  const offMid = ty => JCAR * (CARS[ty].len + GAP) + CARS[ty].len / 2;   // you ride in the sixth car, in its middle
  const cDf = cD + sp.lenR / 2, TAB = cDf - offMid(sp.tyR) + 2.29;        // the right train stops with its front there; a name sign faces its middle door
  const platsD = [{ s0: cD - 96, s1: cD + 96, d0: -10.4, d1: LOC_D - 1.6, name: ex.name, noNames: true }];
  const peopleD = [[-7.2, -7.5, {}], [-1.6, -8.9, { tote: "#b79b73", longHair: 1, h: 1.63, skin: "#e3bfa2" }], [5.6, -7.3, {}], [9.8, -8.4, { longHair: 1, h: 1.62 }],
    [14.5, -7.6, { h: 1.8 }], [-13.5, -9.0, {}], [21, -8.6, { phone: 1 }], [-20.5, -7.8, { longHair: 1, h: 1.65 }], [29, -7.4, {}], [-28, -8.2, {}], [37, -8.8, {}], [-36, -7.5, { phone: 1 }]]
    .map(([ds, d, o], i) => person(i + 2, TAB + ds, d, { front: 1, ...o }));
  // and along the rest of the platform, one every few metres, not in rows (the express passes all of them)
  for (let k = 0, s = cD - 90; s < cD + 90; k++, s += 5.5 + (k * 37 % 7) * .9) if (Math.abs(s - TAB) > 40) peopleD.push(person(k + 5, s, -7.2 - (k * 53 % 19) / 10, { front: 1, longHair: k % 3 === 0 ? 1 : 0, phone: k % 4 === 1 ? 1 : 0, h: 1.6 + (k * 29 % 23) / 100 }));
  const signs = ({ onPlane, wp, ext }) => { for (let s = TAB - 90; s < TAB + 91; s += 15) { if (s < cD - 94 || s > cD + 94) continue; const d = ext(s)[0] + .03;
      if (ex.tablet === "amnh") onPlane(wp(s - 1.55, d, 3.1), wp(s + 1.55, d, 3.1), wp(s - 1.55, d, 2.2), 310, 90, q => { q.fillStyle = "#f4f1e8"; q.fillRect(0, 0, 310, 90); q.strokeStyle = "#7b4a2a"; q.lineWidth = 6; q.strokeRect(3, 3, 304, 84); q.fillStyle = "#15171b"; q.textAlign = "center"; q.textBaseline = "middle";
        q.font = "700 42px Helvetica, Arial, sans-serif"; q.fillText(ex.name, 155, 36, 290); q.font = "600 18px Helvetica, Arial, sans-serif"; q.fillText(ex.sub || "", 155, 70, 290); });
      else onPlane(wp(s - 1.55, d, 3.05), wp(s + 1.55, d, 3.05), wp(s - 1.55, d, 2.4), 310, 65, q => { q.fillStyle = "#121315"; q.fillRect(0, 0, 310, 65); q.fillStyle = "#fff"; q.textAlign = "center"; q.textBaseline = "middle";
        q.font = "700 30px Helvetica, Arial, sans-serif"; q.fillText(ex.name, 155, ex.sub ? 24 : 33, 290); if (ex.sub) { q.font = "600 15px Helvetica, Arial, sans-serif"; q.fillText(ex.sub, 155, 50, 290); } }); } };
  // the motion as seen from inside: the picture is several exposures a few tenths of a metre apart, averaged (a real camera's blur)
  let blur = null, tmp = null;
  function ride(g, w, h, t, who, phone, dpr, still) {
    GL.length = 0;
    const W_ = who === "W", mot = W_ ? sp.motW : sp.motR, m = mot.at(t), ty = W_ ? sp.tyW : sp.tyR, v = W_ ? Math.max(m.v, 0) : 0, d0 = W_ ? 0 : LOC_D, mid = m.s - offMid(ty);
    const eyeU = W_ ? 0 : 2.29, lookU = eyeU + (phone ? (W_ ? 1.3 : .45) : W_ ? 2.1 : -.25), eyeH = 2.72, fov = phone ? 1.3 : 1.6;
    const N = v > .5 && !still ? 5 : v > .5 ? 12 : 1, exp = still ? .032 : .018, span = v * exp;
    const look0 = [mid + eyeU + (lookU - eyeU) * 4.4, -10.4, eyeH];
    const opts = ds => ({ path, theme, pal: PAL, inside: true, rate: 1, drawPerson, people: W_ ? peopleD : peopleD.filter((p, i) => i !== 0 && i !== 2), train: { type: ty, route: W_ ? sp.rW : sp.rR, colour: W_ ? sp.colW : sp.colR, cars: 0, s: m.s, v: 0 }, trains: [],
      tracks: [{ d: () => LOC_D }], platforms: platsD, columns: [{ d: -2.1, every: 4.6, from: cD - 100, to: cD + 100 }], onWalls: signs,
      cam: { at: [mid + eyeU + ds, d0 + 1.25, eyeH], look: still && W_ ? look0 : [look0[0] + ds, look0[1], look0[2]], fovX: fov, horizon: phone ? .5 : .42, cxf: phone ? .5 : .66, range: [mid - 70, mid + 70] } });
    if (!blur || blur.width !== Math.round(w * dpr) || blur.height !== Math.round(h * dpr)) { blur = document.createElement("canvas"); blur.width = Math.round(w * dpr); blur.height = Math.round(h * dpr); tmp = document.createElement("canvas"); tmp.width = blur.width; tmp.height = blur.height; }
    const b = blur.getContext("2d"); let R0 = null;
    for (let i = 0; i < N; i++) { const k = i ? (i % 2 ? -1 : 1) * Math.ceil(i / 2) : 0, ds = N > 1 ? k * span / (N - 1) : 0, c2 = i ? tmp : blur, q = c2.getContext("2d");
      q.setTransform(dpr, 0, 0, dpr, 0, 0); const r = drawLane(q, w, h, opts(ds)); if (!i) R0 = r;
      if (i) { b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1 / (i + 1); b.drawImage(tmp, 0, 0); b.globalAlpha = 1; } }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(blur, 0, 0); g.restore();
    carInside(g, R0, { mid, d0, route: W_ ? sp.rW : sp.rR, colour: W_ ? sp.colW : sp.colR, doors: W_ ? 0 : m.doors, next: W_ ? env.T.nextStop(sp.nextName) : env.T.thisStop(ex.name), glow: env.dark ? GL : null });
    return m;
  }
  // the right train pulls in: from 14 s before it stops until its doors have been open a while
  const rideR = { t0: sp.rightAt - 16, t1: sp.rightAt + 9 };
  // the wrong one: from 110 m before your station until its end is 120 m past
  const rideW = sp.motW ? { t0: when(sp.motW, cD - 130 + offMid(sp.tyW), sp.motW.stand[1].dep, sp.motW.arriveEnd), t1: when(sp.motW, cD + 130 + offMid(sp.tyW), sp.motW.stand[1].dep, sp.motW.arriveEnd) } : null;
  const stillW = sp.motW ? when(sp.motW, TAB + offMid(sp.tyW) - 1, sp.motW.stand[1].dep, sp.motW.arriveEnd) : 0;
  return { platform, ride, sign, busy0, rideR, rideW, stillW, eye0, glow: () => { for (const f of GL) f(); } };
}

// the car's inside, in the car's own measures (u along the car from its middle, + = ahead; v across, - = the platform side; h above the rail)
function carInside(g, R, o) {
  const { cam, scr, wp } = R, NEAR = .06, Lc = (u, v, h) => wp(o.mid + u, o.d0 + v, h);
  const proj = pts => { const cs = pts.map(p => cam(p)), out = []; for (let i = 0; i < cs.length; i++) { const a = cs[i], b = cs[(i + 1) % cs.length], ia = a[2] > NEAR, ib = b[2] > NEAR; if (ia) out.push(a); if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); } } return out.map(scr); };
  const path = (P2, pts) => { const s = proj(pts); if (s.length < 3) return; s.forEach((p, i) => i ? P2.lineTo(p[0], p[1]) : P2.moveTo(p[0], p[1])); P2.closePath(); };
  const fill = (pts, c, st, lw) => { const P2 = new Path2D(); path(P2, pts); g.fillStyle = c; g.fill(P2); if (st) { g.strokeStyle = st; g.lineWidth = lw || 1; g.stroke(P2); } };
  const rectV = (v, u0, u1, h0, h1) => [Lc(u0, v, h0), Lc(u1, v, h0), Lc(u1, v, h1), Lc(u0, v, h1)];
  const WV = -1.42, IN = .09, FL = 1.12, CEIL = 3.22, DOORS = [-6.88, -2.29, 2.29, 6.88], DW = .635, DT = 3.0, open = o.doors || 0;
  const WINS = [[-11.6, -7.75], [-5.95, -3.2], [-1.38, 1.38], [3.2, 5.95], [7.75, 11.6]];
  // the floor; the wall with its windows and doorways cut out (what is behind them is the station)
  fill([Lc(-12, WV, FL), Lc(12, WV, FL), Lc(12, 1.4, FL), Lc(-12, 1.4, FL)], "#8e8c86");
  const wall = new Path2D(); path(wall, rectV(WV, -12, 12, FL, CEIL - .3));
  for (const [a, b] of WINS) path(wall, rectV(WV, a + .06, b - .06, 1.98, 2.86));
  for (const c of DOORS) path(wall, rectV(WV, c - DW - .08, c + DW + .08, FL, DT + .08));
  g.fillStyle = "#e3e4df"; g.fill(wall, "evenodd");
  for (const [a, b] of WINS) { const P2 = new Path2D(); path(P2, rectV(WV + .01, a + .06, b - .06, 1.98, 2.86)); g.strokeStyle = "#3c4043"; g.lineWidth = 3.2; g.stroke(P2); }
  // each doorway: a frame standing out of the wall, its sides going back into the car body (you see its depth), the leaves set back
  // in it; open, the leaves slide into the wall and the doorway shows the platform down to its edge
  for (const c of DOORS) {
    const a = c - DW, b = c + DW, f = .08;
    fill([Lc(a - f, WV + .005, FL), Lc(a, WV + .005, FL), Lc(a, WV + .005, DT), Lc(a - f, WV + .005, DT)], "#9aa0a5");             // the frame: two sides and a header
    fill([Lc(b, WV + .005, FL), Lc(b + f, WV + .005, FL), Lc(b + f, WV + .005, DT), Lc(b, WV + .005, DT)], "#9aa0a5");
    fill([Lc(a - f, WV + .005, DT), Lc(b + f, WV + .005, DT), Lc(b + f, WV + .005, DT + .08), Lc(a - f, WV + .005, DT + .08)], "#9aa0a5");
    fill([Lc(a, WV, FL), Lc(a, WV - IN, FL), Lc(a, WV - IN, DT), Lc(a, WV, DT)], "#b9bec2");                                    // the jambs: the doorway's depth
    fill([Lc(b, WV, FL), Lc(b, WV - IN, FL), Lc(b, WV - IN, DT), Lc(b, WV, DT)], "#b9bec2");
    fill([Lc(a, WV, DT), Lc(b, WV, DT), Lc(b, WV - IN, DT), Lc(a, WV - IN, DT)], "#c9cdd0");
    fill([Lc(a, WV, FL + .002), Lc(b, WV, FL + .002), Lc(b, WV - IN, FL + .002), Lc(a, WV - IN, FL + .002)], "#a9a59c");           // the threshold plate
    const half = DW * (1 - open * .98); if (half < .02) continue;
    for (const sgn of [-1, 1]) { const u0 = sgn < 0 ? a : b - half, u1 = sgn < 0 ? a + half : b, v = WV - IN + .015, lf = new Path2D(); path(lf, [Lc(u0, v, FL + .01), Lc(u1, v, FL + .01), Lc(u1, v, DT - .01), Lc(u0, v, DT - .01)]);
      if (u1 - u0 > .3) path(lf, [Lc(u0 + .11, v, 2.02), Lc(u1 - .11, v, 2.02), Lc(u1 - .11, v, 2.78), Lc(u0 + .11, v, 2.78)]);
      g.fillStyle = "#c3c7ca"; g.fill(lf, "evenodd"); g.strokeStyle = "#7f858b"; g.lineWidth = 1.2; g.stroke(lf);
      const e = sgn < 0 ? u1 : u0; fill([Lc(e - .015, v - .005, FL + .01), Lc(e + .015, v - .005, FL + .01), Lc(e + .015, v - .005, DT - .01), Lc(e - .015, v - .005, DT - .01)], "#2d3034"); }   // the rubber edges meeting in the middle
  }
  // the cove over the windows with the advertising frames (all one paper colour), the ceiling with its two strips of light
  fill([Lc(-12, WV, CEIL - .3), Lc(12, WV, CEIL - .3), Lc(12, WV + .32, CEIL), Lc(-12, WV + .32, CEIL)], "#d9dad5");
  WINS.forEach(([a, b]) => fill([Lc(a + .2, WV + .04, CEIL - .27), Lc(b - .2, WV + .04, CEIL - .27), Lc(b - .2, WV + .3, CEIL - .03), Lc(a + .2, WV + .3, CEIL - .03)], "#ece6d6", "#a3a7a9", 1));
  fill([Lc(-12, WV + .32, CEIL), Lc(12, WV + .32, CEIL), Lc(12, 1.4, CEIL), Lc(-12, 1.4, CEIL)], "#eceae4");
  for (const v of [-.72, .72]) fill([Lc(-12, v - .12, CEIL - .01), Lc(12, v - .12, CEIL - .01), Lc(12, v + .12, CEIL - .01), Lc(-12, v + .12, CEIL - .01)], "#fffdf3");
  // the benches under the windows (seat, back, the front down to the floor) and the poles beside the doors; the bar overhead
  for (const [a, b] of WINS) { fill([Lc(a, WV, 1.98), Lc(b, WV, 1.98), Lc(b, WV + .08, 1.58), Lc(a, WV + .08, 1.58)], "#4c6785"); fill([Lc(a, WV + .08, 1.58), Lc(b, WV + .08, 1.58), Lc(b, -.98, 1.56), Lc(a, -.98, 1.56)], "#5b7898");
    fill([Lc(a, -.98, 1.56), Lc(b, -.98, 1.56), Lc(b, -1.05, FL), Lc(a, -1.05, FL)], "#34495f"); }
  const pole = (u, v, h0, h1) => { const p0 = cam(Lc(u, v, h0)), p1 = cam(Lc(u, v, h1)); if (p0[2] < NEAR || p1[2] < NEAR) return; const a = scr(p0), b = scr(p1), lw = Math.max(2, (R.F || 1400) * .04 / p0[2]);
    const gr = g.createLinearGradient(a[0] - lw / 2, 0, a[0] + lw / 2, 0); gr.addColorStop(0, "#8d949a"); gr.addColorStop(.35, "#f4f6f7"); gr.addColorStop(1, "#7d8489"); g.strokeStyle = gr; g.lineWidth = lw; g.lineCap = "butt"; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  for (const [a, b] of WINS) { pole(a - .05, -.96, FL, 2.97); pole(b + .05, -.96, FL, 2.97); }
  { const p = proj([Lc(-12, -.96, 2.95), Lc(12, -.96, 2.95), Lc(12, -.96, 2.99), Lc(-12, -.96, 2.99)]); if (p.length > 2) { g.fillStyle = "#c5cace"; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); } }
  // the screen over the middle door: the line and the next stop (the right train: this stop)
  const sc = [Lc(2.29 - .62, WV + .06, 3.2), Lc(2.29 + .62, WV + .06, 3.2), Lc(2.29 - .62, WV + .06, 3.03)].map(p => scr(cam(p)));
  const lit = () => { g.save(); g.transform((sc[1][0] - sc[0][0]) / 248, (sc[1][1] - sc[0][1]) / 248, (sc[2][0] - sc[0][0]) / 34, (sc[2][1] - sc[0][1]) / 34, sc[0][0], sc[0][1]);
  g.fillStyle = "#0b0c0e"; g.fillRect(0, 0, 248, 34); g.beginPath(); g.roundRect(5, 5, 24, 24, 4.5); g.fillStyle = o.colour; g.fill(); g.fillStyle = /^[NQRW]$/.test(o.route) ? "#111" : "#fff"; g.font = "700 18px Helvetica, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(o.route, 17, 18);
  g.textAlign = "left"; g.fillStyle = "#ffbf3c"; g.font = "600 14px Helvetica, Arial, sans-serif"; g.fillText(o.next, 37, 18, 205); g.restore(); };
  lit(); if (o.glow) o.glow.push(lit);
}
