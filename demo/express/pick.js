// Step 5, "check your own trip": from one station to another at one moment, which train to take, and what each other train on that
// platform costs if you get on it by mistake. Only the page's timetable (engine.js); no drawing. Used by the page and by tests/pick.mjs.
//
// The way (best): the earliest arrival, standing on any platform of the station at time t (the page's rule everywhere).
// The platform: where the first train of that way leaves (one station, one direction). Every line leaving that platform in the next
// 30 minutes is looked at: you board its next train, then get off at the best of its next 7 stops (within 40 minutes of boarding),
// change (the timetable's minimum change time at that station, at least REV to the other direction) and go on the fastest way. extra = that arrival - the best arrival.
// Times are on the clock of the chosen day file (weekday, Saturday, Sunday); MTA's timetable, no delays, no planned works.
import * as E from "./engine.js?v=f2ea2d2e";

export const LIM = 3 * 3600, LOOK = 1800, OFF_STOPS = 7, OFF_SECS = 2400, FINE = 60, ROUNDS = 5;   // FINE: a train at most a minute later counts as right
export const DAYS = ["day", "sat", "sun"];
export const routeName = (D, r) => D.routes[r][1].replace(/(?<=[67F])X$/, "");   // the 6 express is still the 6 on its sign

// New York's clock now: which timetable and what minute (public holidays run a Sunday or Saturday timetable: not known here)
export function nyNow(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date).map(x => [x.type, x.value]));
  return { day: p.weekday === "Sat" ? "sat" : p.weekday === "Sun" ? "sun" : "day", m: (+p.hour % 24) * 60 + +p.minute };
}

// Changing to the platform of the other direction, where MTA's transfers.txt gives 0 s (125 St, Grand Central, Union Sq ...), takes
// the stairs: we count it as REV (our assumption, written here only; MTA's own longer times, such as Chambers St's 180 s, are kept).
// A change in the same direction (across the platform, local <-> express) keeps MTA's time.
export const REV = 120;
const revT = (D, s) => Math.max(D.self[s], REV);

// earliest arrivals in rounds (round r = r + 1 trains), where you can board depends on the direction you arrived in.
// seeds: [[stop, dir (0, 1, or -1 for both), seconds after t when you can board there]]. Arrays are kept in W (one per net).
const work = net => net._pk ||= Array.from({ length: ROUNDS + 1 }, () => ({ arr: new Float64Array(net.nS), ready: new Float64Array(2 * net.nS), via: new Int32Array(2 * net.nS), vr: new Int8Array(2 * net.nS), inC: new Int32Array(net.nS), board: new Int32Array(net.nT), stamp: new Int32Array(net.nT), gen: 0 }));
function scanK(net, seeds, t, lim, K = ROUNDS + 1) {
  const { C, D } = net, W = work(net), S0 = W.seed ||= { ready: new Float64Array(2 * net.nS), via: new Int32Array(2 * net.nS), vr: new Int8Array(2 * net.nS) };
  S0.ready.fill(E.INF); S0.via.fill(-1); S0.vr.fill(-1);
  for (const [s, d, r] of seeds) for (const q of d < 0 ? [0, 1] : [d]) if (r < S0.ready[2 * s + q]) S0.ready[2 * s + q] = r;
  // a weekend file keeps its own clock past midnight (24:10 is Sunday 00:10): no wrapping there
  if (!D.abs) t = ((t % E.DAY) + E.DAY) % E.DAY;
  const k0 = (() => { let k = net.first[Math.min(1441, Math.floor(t / 60))]; while (k < C.n && C.dep[k] < t) k++; return k; })();
  for (let r = 0; r < K; r++) {
    const P = r ? W[r - 1] : S0, X = W[r], g = ++X.gen; X.arr.fill(E.INF); X.inC.fill(-1); X.ready.set(P.ready); X.via.set(P.via); X.vr.set(P.vr);
    let k = k0, add = 0, moved = false;
    for (let guard = 0; guard < C.n; guard++, k++) {
      if (k === C.n) { if (D.abs) break; k = 0; add += E.DAY; }
      const d = C.dep[k] + add - t; if (d > lim) break;
      const tr = C.trip[k], f = C.from[k], dd = D.patDir[D.tripPat[tr]];
      if (X.stamp[tr] !== g) { if (P.ready[2 * f + dd] > d) continue; X.stamp[tr] = g; X.board[tr] = k; }
      const a = C.arr[k] + add - t, s = C.to[k]; if (a >= X.arr[s]) continue; X.arr[s] = a; X.inC[s] = k;
      const set = (q, v) => { if (v < X.ready[q]) { X.ready[q] = v; X.via[q] = s; X.vr[q] = r; moved = true; } };
      set(2 * s + dd, a + D.self[s]); set(2 * s + 1 - dd, a + revT(D, s));
      const x = net.tx[s]; for (let i = 0; i < x.length; i++) { set(2 * x[i][0], a + x[i][1]); set(2 * x[i][0] + 1, a + x[i][1]); }
    }
    if (!moved) { for (let q = r + 1; q < K; q++) W[q].arr.fill(E.INF); K = r + 1; break; }   // nothing new to board from: later rounds add nothing
  }
  W.t = t; W.K = K; return W;
}
// the earliest arrival at complex k using at most rmax + 1 trains: [seconds after t, round, stop]
const atCx = (net, W, k, rmax = W.K - 1) => { let b = E.INF, rr = -1, ss = -1; for (let r = 0; r <= rmax; r++) for (const m of net.D.complexes[k][1]) if (W[r].arr[m] < b) { b = W[r].arr[m]; rr = r; ss = m; } return [b, rr, ss]; };
// the trains of that arrival: [{trip, from, to, dep, arr, route}] (seconds after t)
function legsTo(net, W, r, s) {
  const { C, D } = net, legs = [];
  for (let guard = 0; guard < 12 && r >= 0 && s >= 0; guard++) {
    const k = W[r].inC[s]; if (k < 0) break; const tr = C.trip[k], b = W[r].board[tr], f = C.from[b], dd = D.patDir[D.tripPat[tr]];
    let d = C.dep[b] - W.t; if (d < 0 && !D.abs) d += E.DAY;
    legs.unshift({ trip: tr, from: f, to: s, dep: d, arr: W[r].arr[s], route: D.patRoute[D.tripPat[tr]] });
    const P = r ? W[r - 1] : W.seed, q = 2 * f + dd; if (P.vr[q] < 0) break; s = P.via[q]; r = P.vr[q];
  }
  return legs;
}

// the next train of every line and end (its sign) leaving stop `stop` in direction `dir`, from t for `look` seconds: [{route, trip, dep (s after t), k}]
export function platformTrains(net, stop, dir, t, look = LOOK) {
  const { C, D } = net, seen = new Map(); t = ((t % E.DAY) + E.DAY) % E.DAY;
  let k = net.first[Math.floor(t / 60)], add = 0; while (k < C.n && C.dep[k] < t) k++;
  for (let g = 0; g < C.n; g++, k++) {
    if (k >= C.n) { if (D.abs) break; k = 0; add += E.DAY; }
    const d = C.dep[k] + add - t; if (d > look) break;
    if (C.from[k] !== stop) continue; const p = D.tripPat[C.trip[k]]; if (D.patDir[p] !== dir) continue;
    const r = D.patRoute[p], key = r + "|" + D.patHead[p]; if (!seen.has(key)) seen.set(key, { route: r, trip: C.trip[k], dep: d, k, head: D.heads[D.patHead[p]] });   // one line to two ends (A to Far Rockaway, A to Lefferts): two trains
  }
  return [...seen.values()].sort((a, b) => a.dep - b.dep);
}

// you board `trip` at `stop`, leaving dep seconds after t: the best arrival at complex `to` (seconds after t), and how
export function rideWrong(net, trip, stop, dep, t, to) {
  const D = net.D, L = E.tripStops(net, trip), dw = D.patDir[D.tripPat[trip]]; let i = -1;
  for (let q = 0; q < L.length; q++) if (L[q].stop === stop) { i = q; break; }
  if (i < 0) return null;
  const off = t + dep - L[i].dep; let best = { arr: E.INF }, skips = true, first = L[i + 1] ? L[i + 1].stop : -1;
  for (let q = i + 1; q < L.length; q++) { if (net.cof[L[q].stop] === to) { skips = false; const a = L[q].arr + off - t; if (a < best.arr) best = { arr: a, direct: true, at: L[q].stop }; break; } }
  for (let q = i + 1; q < Math.min(L.length, i + 1 + OFF_STOPS); q++) {
    const a = L[q].arr + off - t; if (a - dep > OFF_SECS) break; const s = L[q].stop; if (net.cof[s] === to) break;
    // a change here: on the same station, or through a passage to another station of the complex
    const W = scanK(net, [[s, dw, D.self[s]], [s, 1 - dw, revT(D, s)], ...net.tx[s].map(([b, w]) => [b, -1, w])], t + a, Math.min(LIM, best.arr) - a), [x, rx, sx] = atCx(net, W, to);   // only a way that beats the best so far
    if (x < E.INF && a + x < best.arr) best = { arr: a + x, off: s, back: legsTo(net, W, rx, sx).map(l => ({ ...l, dep: l.dep + a, arr: l.arr + a })) };
  }
  return { ...best, skips, next: first, stops: L.slice(i + 1).map(x => net.cof[x.stop]) };
}

// the whole answer. from, to: complex numbers; t: second of the day on the chosen day's file
// The way shown: the fewest changes among the ways at most SLACK slower than the fastest (as the page's own routes do);
// `opt` is the fastest with any number of changes (what the independent check computes).
export const SLACK = 300;
export function pick(net, from, to, t) {
  const D = net.D;
  if (from === to) return { kind: "here" };
  const seeds = D.complexes[from][1].map(s => [s, -1, 0]); let W = scanK(net, seeds, t, LIM); const [opt] = atCx(net, W, to);
  if (opt >= E.INF) { W = scanK(net, seeds, 12 * 3600, LIM); return { kind: "none", never: atCx(net, W, to)[0] >= E.INF }; }   // never: not even at noon
  let r = 0; while (r < ROUNDS - 1 && atCx(net, W, to, r)[0] > opt + SLACK) r++;
  const [best, rb, sb] = atCx(net, W, to, r), legs = legsTo(net, W, rb, sb), L0 = legs[0], dir = D.patDir[D.tripPat[L0.trip]], stop = L0.from;
  const trains = platformTrains(net, stop, dir, t, Math.max(LOOK, L0.dep + 60)).map(c => {
    const w = rideWrong(net, c.trip, stop, c.dep, t, to), arr = w ? w.arr : E.INF;
    return { ...c, arr, extra: arr >= E.INF ? null : (arr - best) / 60, skips: w ? w.skips : true, direct: !!(w && w.direct), next: w ? w.next : -1, off: w?.off ?? -1, back: w?.back || null, ok: arr - best <= FINE, stops: w ? w.stops : [] };
  });
  // a train that skips `to` runs through it (an express) when, between two of its stops, it jumps from one before `to` on the way's train
  // to one after it; otherwise it goes another way (another line, or the other end of the same line)
  const pos = new Map(); let jTo = -1;
  if (legs.length === 1) { const L = E.tripStops(net, L0.trip), i = L.findIndex(x => x.stop === stop); for (let q = i; q < L.length; q++) { const k = net.cof[L[q].stop]; if (!pos.has(k)) pos.set(k, q - i); if (k === to) { jTo = q - i; } if (jTo >= 0 && q - i > jTo + 12) break; } }
  for (const c of trains) { const seq = [net.cof[stop], ...c.stops]; c.through = false;
    if (c.skips && !c.direct && jTo > 0) for (let q = 1; q < seq.length; q++) { const a = pos.get(seq[q - 1]), b = pos.get(seq[q]); if (a !== undefined && b !== undefined && a < jTo && b > jTo) { c.through = true; break; } }
    c.faster = c.arr < best - FINE; c.toChange = legs.length > 1 && !c.through && c.stops.includes(net.cof[legs[1].from]); delete c.stops; }
  // the one you should take first: the way's own train, then the others that are as good
  return { kind: "ok", best, opt, legs, stop, dir, changes: legs.length - 1, trains, wrong: trains.filter(c => !c.ok && c.arr < E.INF), right: trains.filter(c => c.ok) };
}

// the strings (they move into i18n.js with the page)
export const STR = {
  en: { pkNote: `Changing to the platform for the other direction counts as ${REV / 60} minutes.`, pkHere: "You are already there.", pkNone: "No train gets you there in the next three hours at this time.", pkNever: "No subway line connects these two stations (Staten Island: take the ferry).",
    pkTake: (r, w, n) => `Take the ${r}${w ? ` (leaves in ${w} min)` : ""}: there in ${n} min.`,
    pkTakeChange: (r, w, ch, n) => `Take the ${r}${w ? ` (leaves in ${w} min)` : ""}, ${ch.map(([s, q]) => `change at ${s} to the ${q}`).join(", then ")}: there in ${n} min.`,
    pkAlso: rs => `Just as good: the ${rs.join(" or the ")}, from this station in the same direction.`, pkFaster: (r, n) => `The ${r}, from this station in the same direction, gets there ${n} min sooner, but with more changes.`,
    pkNoWrong: "Every train leaving here in that direction gets you there about as fast.",
    pkAlsoVia: (rs, r, sooner, at) => `The ${rs.join(" and the ")} ${sooner ? (rs.length > 1 ? "leave" : "leaves") + " sooner but" : ""} ${rs.length > 1 ? "don't" : "doesn't"} go there: you would change to this same ${r} ${at ? "at " + at : "on the way"} and arrive no sooner.`.replace("  ", " "),
    pkOnly: r => `Only the ${r} leaves here in that direction now: you can't take the wrong one.`,
    pkWrongSkip: (rs, s, n) => rs.length > 1 ? `The ${rs.join(" and the ")} don't stop there; their next stop is ${s}. Get on one by mistake and you arrive ${n} min later.` : `The ${rs[0]} doesn't stop there; its next stop is ${s}. Get on it by mistake and you arrive ${n} min later.`,
    pkWrongSlow: (r, n) => `The ${r} also gets there, ${n} min later.`,
    pkWrongAway: (r, h, n) => `The ${r} to ${h} goes another way: get on it by mistake and you arrive ${n} min later.`,
    pkWrongSlowTo: (rs, s, n) => `The ${rs.join(" and the ")} also ${rs.length > 1 ? "go" : "goes"} to ${s}, but you arrive ${n} min later.` },
  zh: { pkNote: `换到对面站台按 ${REV / 60} 分钟算。`, pkHere: "你已经在这一站了。", pkNone: "这个时间，三小时内没有车能到那里。", pkNever: "这两站之间没有地铁相连（去史泰登岛要坐渡轮）。",
    pkTake: (r, w, n) => `坐 ${r}${w ? `（${w} 分钟后开）` : ""}，${n} 分钟到。`,
    pkTakeChange: (r, w, ch, n) => `坐 ${r}${w ? `（${w} 分钟后开）` : ""}，${ch.map(([s, q]) => `在 ${s} 换 ${q}`).join("，再")}，${n} 分钟到。`,
    pkAlso: rs => `这一站同方向的 ${rs.join(" 或 ")} 一样快。`, pkFaster: (r, n) => `这一站同方向的 ${r} 早 ${n} 分钟到，但换车次数更多。`,
    pkNoWrong: "这一站往这个方向的车，坐哪趟都差不多快。",
    pkAlsoVia: (rs, r, sooner, at) => `${rs.join("、")} ${sooner ? "先开，但" : ""}不到那里：${at ? "要在 " + at + " " : "路上还是要"}换这趟 ${r}，不会早到。`,
    pkOnly: r => `现在这一站往这个方向只有 ${r}，不会坐错。`,
    pkWrongSkip: (rs, s, n) => `${rs.join("、")} 不停这一站，下一站是 ${s}。坐错了要多花 ${n} 分钟。`,
    pkWrongSlow: (r, n) => `${r} 也到，但晚 ${n} 分钟。`,
    pkWrongAway: (r, h, n) => `开往 ${h} 的 ${r} 走另一条路，坐错了要多花 ${n} 分钟。`,
    pkWrongSlowTo: (rs, s, n) => `${rs.join("、")} 也到 ${s}，但最后晚 ${n} 分钟。` } };

// words for the answer; T = STR.en or STR.zh; name(k) = a complex's name, rn(r) = a route's letter
export function words(a, T, name, stopName, rn) {
  if (a.kind === "here") return [T.pkHere];
  if (a.kind === "none") return [a.never ? T.pkNever : T.pkNone];
  const out = [], L = a.legs, first = rn(L[0].route), wait = Math.max(0, Math.round(L[0].dep / 60));
  out.push(a.changes ? T.pkTakeChange(first, wait, L.slice(1).map(l => [stopName(l.from), rn(l.route)]), Math.round(a.best / 60)) : T.pkTake(first, wait, Math.round(a.best / 60)));
  const said = new Set([rn(L[0].route)]), once = c => { const n = rn(c.route); if (said.has(n)) return false; said.add(n); return true; };   // each letter once: the first train of it
  for (const c of a.right.filter(c => c.faster).sort((x, y) => x.arr - y.arr)) if (once(c)) out.push(T.pkFaster(rn(c.route), Math.round((a.best - c.arr) / 60)));   // the way has fewer changes; this one is quicker
  // trains that do not go there themselves, on a way without changes, only help you catch the same train further on: say so
  const altC = a.right.filter(c => !c.faster).filter(once), via = altC.filter(c => !a.changes && !c.direct), alt = altC.filter(c => !via.includes(c)).map(c => rn(c.route));
  if (alt.length) out.push(T.pkAlso(alt));
  if (via.length) out.push(T.pkAlsoVia(via.map(c => rn(c.route)), first, via.some(c => c.dep < L[0].dep), new Set(via.map(c => c.off)).size === 1 && via[0].off >= 0 ? stopName(via[0].off) : null));
  if (!a.wrong.length && !via.length) out.push(a.trains.length > 1 ? T.pkNoWrong : T.pkOnly(first));
  // trains that run through to the same next stop and cost the same are said in one sentence
  const skipAt = new Map();
  for (const c of a.wrong.filter(once)) { const n = Math.round(c.extra), r = rn(c.route);
    const grp = c.through ? ["skip", stopName(c.next)] : !(c.direct || !c.skips) && c.toChange ? ["to", stopName(L[1].from)] : null;
    if (grp) { const k = grp.join(":") + ":" + n; if (skipAt.has(k)) { skipAt.get(k).rs.push(r); continue; } const it = { f: grp[0], rs: [r], s: grp[1], n }; skipAt.set(k, it); out.push(it); continue; }
    out.push(c.direct || !c.skips ? T.pkWrongSlow(r, n) : T.pkWrongAway(r, c.head, n)); }
  for (let i = 0; i < out.length; i++) if (typeof out[i] === "object") out[i] = (out[i].f === "skip" ? T.pkWrongSkip : T.pkWrongSlowTo)(out[i].rs, out[i].s, out[i].n);
  return out;
}
