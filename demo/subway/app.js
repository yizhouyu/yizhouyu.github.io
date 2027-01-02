// The page: state, camera, drawing, input. Chapters, panels, game and poster live in ui.js / more.js.
import * as E from "./engine.js?v=b24052d3";
import { makeGL } from "./gl.js?v=b24052d3";
import { makeFlat } from "./flat.js?v=b24052d3";
import { T } from "./i18n.js?v=b24052d3";
import * as sky from "./sky.js?v=b24052d3";
import { initUI } from "./ui.js?v=b24052d3";
import { makeLabels } from "./labels.js?v=b24052d3";
import { start, first } from "./track.js?v=b24052d3";
import { stations, makeMap, YAW } from "./map.js?v=b24052d3";
import { buildRace, drawRace } from "./race.js?v=b24052d3";

const $ = s => document.querySelector(s);
const store = { get: k => { try { return localStorage.getItem("subway." + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem("subway." + k, v); } catch { } } };
const qs = new URLSearchParams(location.search);
const A = window.__app = { $, store, E, sky, T };
A.lang = ["en", "zh"].includes(qs.get("lang")) ? qs.get("lang") : ["en", "zh"].includes(store.get("lang")) ? store.get("lang") : (navigator.language || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
A.t = () => T[A.lang];
A.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
A.phone = () => innerWidth < 1000 && !(innerHeight < 520);
A.LO = 5; A.HI = 90;                                              // the minutes one may ask for
const S = A.S = { cx: 0, m: 8.5 * 60, lim: 30, ch: 9, view: "map", dest: -1, step: 1, theme: "auto", tool: "", playing: false, follow: null, game: null, hide: false, alt: -1, route: false, focus: null, homes: false, trains: false, all: false };

// ---------- load
async function bin(u) { const r = await fetch(u); if (!r.ok) throw Error(u + " " + r.status); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); if (h[0] !== 31 || h[1] !== 139) return b; return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }
const load = document.createElement("div"); load.id = "load"; load.textContent = A.t().loading; document.body.append(load);
document.documentElement.lang = A.lang === "zh" ? "zh-Hans" : "en";
let D, net, city, HM, R, G = null;
try {
  const img = new Image(); img.src = "data/shore.png";
  const [a, b] = await Promise.all([bin("data/day.bin.gz"), bin("data/city.bin.gz"), img.decode()]);
  D = E.unpack(a); net = E.buildNet(D); city = E.unpack(b); HM = E.buildHomes(net, city); R = E.newReach(net);
  Object.assign(A, { D, net, city, HM, R });
  try { const bm = await createImageBitmap(img, { colorSpaceConversion: "none", premultiplyAlpha: "none" }); if (!qs.has("nogl")) G = A.G = makeGL($("#map"), net, city, bm); } catch (e) { console.info("webgl: " + e.message); G = null; }
  if (!G) { const c = document.createElement("canvas"), o = document.querySelector("#map"); for (const a of o.attributes) c.setAttribute(a.name, a.value); o.replaceWith(c); G = A.G = makeFlat(c, net, city); }
} catch (e) { load.textContent = A.t().failed; throw e; }
A.Q = E.newRounds(net, 5);

// ---------- weekday / Saturday / Sunday. The weekend timetables (sat.bin.gz, sun.bin.gz, ~25 KB each) are fetched the first time one
// is chosen and laid into the same D and net objects (every module keeps its reference); stations and tracks are the weekday ones.
const WEEK = { wk: "", sat: "data/sat.bin.gz", sun: "data/sun.bin.gz" }, wkD = { ...D, abs: 0, service: "Weekday" }, weekFiles = {};
let wkNet = null, wkR = null, weekAsk = 0; A.week = "wk";
const useWeek = (w, W) => { Object.assign(D, W ? E.withDay(wkD, W) : wkD); Object.assign(net, E.buildNet(D)); A.week = S.week = w; day.key = ""; cache.key = ""; shownN = -1; dirty = stripDirty = true; };
A.setWeek = async w => {
  if (!(w in WEEK)) w = "wk"; const ask = ++weekAsk; if (w === A.week) return true;
  let W = null; if (w !== "wk") { try { W = weekFiles[w] ??= E.unpack(await bin(WEEK[w])); } catch (e) { console.warn(e); delete weekFiles[w]; return false; } }
  if (ask !== weekAsk) return false;                                // chosen again while loading: the last choice wins
  useWeek(w, W); A.ui?.weekChanged?.(); return true;
};
A.weekLoaded = w => w === "wk" || !!weekFiles[w];
// the same question on a weekday (for "204 on a weekday" beside a weekend number)
A.countWk = (cx, m, lim = S.lim) => { wkNet ??= E.buildNet(wkD); wkR ??= E.newReach(wkNet); E.reach(wkNet, wkR, cx, m * 60, lim * 60, { countOnly: true }); return wkR.count; };
// ---------- typical (the short address only): one hour's 60 departure minutes, the median of their station counts (rounded, halves
// up); the map shows the minute whose count is that number, the one nearest half past on a tie (the earlier of two equally near).
// When no minute has it (the two middle counts two or more apart) the minute with the nearest count, same tie rule: the big number
// is always what the map lights. Computed here (60 searches a day, ~0.2 ms each), kept per day, station, minutes, changes and hour.
const dayNets = {}, rOf = new Map(), typC = new Map();
const netOf = w => w === A.week ? net : w === "wk" ? (wkNet ??= E.buildNet(wkD)) : weekFiles[w] ? (dayNets[w] ??= E.buildNet(E.withDay(wkD, weekFiles[w]))) : null;
const countOn = (nt, cx, m, lim, ch) => { let c = rOf.get(nt); if (!c) rOf.set(nt, c = { R: E.newReach(nt), Q: null });
  if (ch > 4) { E.reach(nt, c.R, cx, m * 60, lim * 60, { countOnly: true }); return c.R.count; }
  c.Q ??= E.newRounds(nt, 3); const q = { ...c.Q, K: ch + 1 }; E.reachRounds(nt, q, cx, m * 60, lim * 60); c.Q.gen = q.gen; return E.roundsCount(nt, q, ch, lim * 60); };
export const pickTypical = (c, h) => { const s = [...c].sort((a, b) => a - b), med = (s[29] + s[30]) / 2, want = Math.floor(med + .5); let k = -1;
  for (let i = 0; i < 60; i++) { const d = Math.abs(c[i] - want); if (k < 0 || d < Math.abs(c[k] - want) || d === Math.abs(c[k] - want) && Math.abs(i - 30) < Math.abs(k - 30)) k = i; }
  return { n: c[k], m: h * 60 + k, med }; };
A.typical = (w = A.week, cx = S.cx, lim = S.lim, ch = S.ch, h = S.typ ?? 13) => {
  const key = [w, cx, lim, ch, h].join(); let r = typC.get(key); if (r) return r; const nt = netOf(w); if (!nt) return null;
  const c = []; for (let i = 0; i < 60; i++) c.push(countOn(nt, cx, (h * 60 + i) % 1440, lim, ch));
  if (typC.size > 3000) typC.clear(); typC.set(key, r = pickTypical(c, h)); return r; };
// a day's number for the day switch: the typical one, or at the minute shown; null while that day's file is not here
// (the shown day at once; the other two typical numbers just after, so a new station's big number is not kept waiting)
let dayT = 0;
A.dayCount = w => { if (S.typ != null) { if (w === A.week) return A.typical(w)?.n ?? null; const r = typC.get([w, S.cx, S.lim, S.ch, S.typ].join());
    if (r || !(w === "wk" || weekFiles[w])) return r?.n ?? null; clearTimeout(dayT); dayT = setTimeout(() => { for (const d of ["wk", "sat", "sun"]) A.typical(d); A.numbers(); }, 0); return null; } const nt = netOf(w); return nt ? countOn(nt, S.cx, Math.floor(S.m) % 1440, S.lim, S.ch) : null; };
A.toTypical = (h = 13) => { S.typ = h; typKey = ""; dirty = stripDirty = true; solve(); A.saveURL(); A.numbers(); A.ui?.tools?.(); };
let typKey = "";

// ---------- stations (map.js: shared with the other subway demos)
const XY = D.stopXY, nC = net.nC, ST = stations(net, () => A.isDark), cxXY = ST.cxXY, { hopEnds, stopOff, cxOff } = ST;
for (const k of ["cxXY", "cxRoutes", "cxName", "weight", "routeName", "letters", "twin", "tag", "byId", "idOf", "dist", "big"]) A[k] = ST[k];
S.cx = A.byId("631");                                             // Grand Central-42 St

// ---------- URL
// a short address (/demo/subway-weekend/: the same files, <base href="/demo/subway/">) opens on a view of its own, data-start on
// <html>, when it has no # (a # in the link wins); it is left bare in the bar until the reader changes what is shown
const START = document.documentElement.dataset.start || ""; A.short = /(^|&)typ=/.test(START);
A.fromURL = () => {
  const h = new URLSearchParams(location.hash.length > 1 ? location.hash.slice(1) : START), n = (k, d, lo, hi) => { const v = parseInt(h.get(k), 10); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  if (h.has("s")) { const c = A.byId(h.get("s")); if (c >= 0) S.cx = c; }
  if (h.has("t")) { const x = /^(\d{1,2})(\d{2})$/.exec(h.get("t")); if (x) S.m = Math.min(1439, +x[1] * 60 + +x[2]); }
  S.lim = n("n", 30, A.LO, A.HI); S.ch = n("c", 9, 0, 9); if (S.ch > 2) S.ch = 9; S.view = h.get("v") === "min" ? "min" : "map";
  S.dest = h.has("d") ? A.byId(h.get("d")) : -1; if (S.dest === S.cx) S.dest = -1; S.alt = h.has("e") ? A.byId(h.get("e")) : -1;
  if (["auto", "light", "dark"].includes(h.get("l"))) S.theme = h.get("l");
  { const y = h.get("y") || ""; S.homes = y.includes("h"); S.trains = y.includes("t"); S.all = y.includes("s"); }
  S.week = ["sat", "sun"].includes(h.get("w")) ? h.get("w") : "wk";
  S.typ = A.short && h.has("typ") ? n("typ", 13, 0, 23) : null; if (S.typ != null) { S.m = S.typ * 60 + 30; typKey = ""; }
  S.step = n("p", [...h.keys()].length ? 0 : 1, 0, 6); S.seed = h.get("g") || null; return [...h.keys()].length > 0;
};
let urlT = 0;
A.hash = () => { const m = Math.floor(S.m), h = [["s", A.idOf(S.cx)], S.typ != null ? ["typ", S.typ] : ["t", String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0")]]; if (A.week !== "wk") h.push(["w", A.week]); if (S.lim !== 30) h.push(["n", S.lim]); if (S.ch !== 9) h.push(["c", S.ch]); if (S.view === "min") h.push(["v", "min"]); if (S.dest >= 0) h.push(["d", A.idOf(S.dest)]); if (S.alt >= 0) h.push(["e", A.idOf(S.alt)]); if (S.theme !== "auto") h.push(["l", S.theme]); { const y = (S.homes ? "h" : "") + (S.trains ? "t" : "") + (S.all ? "s" : ""); if (y) h.push(["y", y]); } if (S.step) h.push(["p", S.step]); if (S.game) h.push(["g", S.game.seed]); return "#" + h.map(x => x.join("=")).join("&"); };
A.saveURL = () => { clearTimeout(urlT); urlT = setTimeout(() => { try { const hs = A.hash(); if (START && location.hash.length <= 1 && hs === "#" + START) return; history.replaceState(null, "", location.pathname + location.search + hs); } catch { } }, 250); };

// ---------- answer
const cache = { key: "" };
export function solve() {
  if (S.typ != null) { const tk = [A.week, S.cx, S.lim, S.ch, S.typ].join();
    if (tk !== typKey) { const r = A.typical(); if (r) { typKey = tk; A.typM = r.m; if (Math.floor(S.m) !== r.m) { S.m = r.m; stripDirty = true; } } }
    else if (Math.floor(S.m) % 1440 !== A.typM) { S.typ = null; typKey = ""; A.saveURL(); A.ui?.tools?.(); } }           // the clock was moved: one minute
  const m = Math.floor(S.m) % 1440, far = S.view === "min" || A.warp > 0, lim = Math.max(far ? 7200 : 3600, S.lim * 60), key = [S.cx, m, S.ch, lim].join();
  if (key !== cache.key) {
    cache.key = key;
    if (S.ch > 4) { E.reach(net, R, S.cx, m * 60, lim); A.arr = R.arr; A.hops = R.hops; }
    else { const Q = A.QC ??= E.newRounds(net, 3), q = { ...Q, K: S.ch + 1 }; E.reachRounds(net, q, S.cx, m * 60, lim, true); Q.gen = q.gen; A.arr = Q.arr[S.ch]; A.hops = Q.hops; }
    A.raw = A.hops; A.hops = null; A.homes = E.litHomes(net, HM, { arr: A.arr }, S.lim * 60); if (G) G.uploadLit(HM.lit);
    warpDirty = true; dirty = true;
  } else if (cache.lim !== S.lim) { const top = HM.top; A.homes = E.litHomes(net, HM, { arr: A.arr }, S.lim * 60); if (G && HM.top !== top) G.uploadLit(HM.lit); dirty = true; }
  { const gk = A.ghostAt == null || S.follow ? "" : [S.cx, S.lim, A.ghostAt].join(); if (gk !== A.ghostKey) { A.ghostKey = gk; if (gk) { E.reach(net, Rt, S.cx, A.ghostAt * 60, S.lim * 60, { countOnly: true }); A.ghost = Float32Array.from(Rt.arr); } else A.ghost = null; } }
  if (!A.hops || A.hopsLim !== S.lim) tidy(m); cache.lim = S.lim; A.count = A.countOf(A.arr, S.lim * 60);
}
const hopsT = new Float32Array(net.nH * 4);
function tidy(m) {
  const lim = S.lim * 60, h = hopsT, C = net.C, r = A.raw, a = A.arr; for (let i = 0; i < h.length; i += 2) { if (r[i + 1] <= lim) { h[i] = r[i]; h[i + 1] = r[i + 1]; } else h[i] = h[i + 1] = E.INF; }
  if (S.ch > 4) { let k = net.first[m], add = 0; for (let g = 0; g < C.n; g++, k++) { if (k >= C.n) { k = 0; add += 86400; } if (C.dep[k] + add - m * 60 > lim) break; const f = C.from[k], t = C.to[k]; if (a[f] > lim || a[t] > lim) continue; const q = (C.hop[k] >> 1) * 4, o = q + (C.hop[k] & 1) * 2; if (h[q + 1] > lim && h[q + 3] > lim) { h[o] = Math.min(a[f], a[t]); h[o + 1] = Math.max(a[f], a[t]); } } }
  A.hops = h; A.hopsLim = S.lim; if (G) G.uploadHops(h); dirty = true;
}
A.countOf = (arr, lim) => { let n = 0; for (const [, mem] of D.complexes) for (const s of mem) if (arr[s] <= lim) { n++; break; } return n; };
A.arrCx = (k, arr = A.arr) => { let b = E.INF; for (const s of D.complexes[k][1]) if (arr[s] < b) b = arr[s]; return b; };
var Rt = E.newReach(net); let Qt = null;
A.countAt = (cx, m, lim = S.lim, ch = S.ch) => { if (ch > 4) { E.reach(net, Rt, cx, m * 60, lim * 60, { countOnly: true }); return Rt.count; } Qt ??= E.newRounds(net, 3); const q = { ...Qt, K: ch + 1 }; E.reachRounds(net, q, cx, m * 60, lim * 60); Qt.gen = q.gen; return E.roundsCount(net, q, ch, lim * 60); };
// 1440 counts, filled a little each frame, coarse first
export const day = A.day = { key: "", v: new Int16Array(1440).fill(-1), i: 0, order: (() => { const o = [], s = new Set(); for (const st of [32, 8, 4, 2, 1]) for (let i = 0; i < 1440; i += st) if (!s.has(i)) { s.add(i); o.push(i); } return o; })() };
function dayWork(ms) {
  const key = [S.cx, S.lim, S.ch, A.week].join(); if (day.key !== key) { day.key = key; day.v.fill(-1); day.i = 0; }
  if (day.i >= 1440) return; const t = performance.now(); while (day.i < 1440 && performance.now() - t < ms) { const m = day.order[day.i++]; day.v[m] = A.countAt(S.cx, m); } dirty = true; stripDirty = true;
}
A.dayAll = () => { while (day.i < 1440 || day.key !== [S.cx, S.lim, S.ch, A.week].join()) dayWork(50); return day.v; };

// ---------- camera
const M = A.map = makeMap({
  el: $("#map"), net, G: () => G, cxPos: k => cxPos(k), poke: () => { dirty = true; }, pt: (hop, u, out) => pt(hop, u, out),
  fewPts: () => A.warp > .01, segLen: h => A.warp > .3 ? Math.min(.5, 6 * cam.mpp / Math.max(1, Math.hypot(wp[2 * hopEnds[2 * h]] - wp[2 * hopEnds[2 * h + 1]], wp[2 * hopEnds[2 * h] + 1] - wp[2 * hopEnds[2 * h + 1] + 1])) / 2) : 0,
  canPan: () => !S.follow, canZoom: () => !(S.follow && !S.follow.race), zoomFixed: () => S.view === "min",
  onDown: () => first("s" + (S.step || 0)), onTap: (x, y, type) => A.tap(x, y, type), onMoved: () => A.ui?.tools(),
  pin: { test: (x, y, type) => { const p = G.project(...cxPos(S.cx)), pb = A.plateBox; return !S.follow && !S.hide && !S.pick && (Math.hypot(p[0] - x, p[1] - y) < (type === "touch" ? 26 : 18) || !!pb && x > pb[0] && x < pb[2] && y > pb[1] && y < pb[3]); },
         move: (x, y) => { const k = M.near(x, y, 60, true); if (k >= 0 && k !== S.cx) A.setStart(k, true); }, end: () => A.setStart(S.cx, false, true) },
  onKey: e => { if (e.key === "Enter") A.ui.find("s"); }, onLeave: () => { hoverMap = false; dirty = true; }, onEnter: e => { if (e.pointerType === "mouse") { hoverMap = true; dirty = true; } },
  noTip: () => !!S.follow, dotsOn: () => !S.follow, dotsKey: () => [S.follow ? 1 : 0, A.warp.toFixed(3), G?.cam.slot, S.cx, A.lang, S.step, $("#layers")?.hidden, $("#recentre")?.hidden, A.boxGen].join(), extra: k => k === S.cx || A.named?.has(k) || k === S.dest || k === S.alt || !!A.ui?.showPlaces?.() && A.ui.PLACES.some(p => p[0] === k),
  tip: k => tipHTML(k), pts: k => dotPts(k), gap: () => A.phone() ? 16 : 9, blocked: () => uiBoxes(true), avoid: () => tipAvoid(), bigAt: () => S.pick || S.hide ? 1e9 : 50, onHover: () => { dirty = true; },
}, ST);
const cam = A.cam = M.cam, goal = M.goal, drag = M.drag; drag.strip = false;
let W = innerWidth, H = innerHeight, dpr = 1; A.warp = 0; let warpGoal = 0, F = 1, dirty = true, stripDirty = true, warpDirty = true;
A.poke = () => { dirty = true; }; A.pokeStrip = () => { stripDirty = dirty = true; };
export const free = A.free = () => {                              // the part of the window the map may use
  const r = e => e.getBoundingClientRect(); const dock = r($("#dock")); const side = $("#side"), sr = r(side), has = side.childElementCount && sr.height > 4;
  if (A.phone()) { const ly = $("#layers"), lr = ly && !ly.hidden && ly.offsetParent ? r(ly) : null, bot = lr && lr.height ? Math.min(dock.top, lr.top) : dock.top; return [0, Math.max(54, r($("header")).bottom), W, has ? Math.min(sr.top, bot) : bot]; }
  return [S.step === 6 && W > 1150 ? 600 : Math.min(460, W * .4), 0, W, dock.top + 26];
};
function reachBox(yaw) {                                          // what can be reached now (and by day too, in the chapter that compares): centre and half sizes in camera axes, the walk included
  const c = Math.cos(yaw), s = Math.sin(yaw), lim = S.lim * 60, cmp = !!A.ghost; let a = 1e9, b = -1e9, d = 1e9, e = -1e9; const add = (x, y, r) => { const X = x * c + y * s, Y = -x * s + y * c; a = Math.min(a, X - r); b = Math.max(b, X + r); d = Math.min(d, Y - r); e = Math.max(e, Y + r); };
  for (let i = 0; i < net.nS; i++) { if (A.arr[i] <= lim) add(XY[2 * i], XY[2 * i + 1], 420); if (cmp && A.ghost[i] <= lim) add(XY[2 * i], XY[2 * i + 1], 420); }
  add(cxXY[2 * S.cx], cxXY[2 * S.cx + 1], 1300); if (A.ui?.showPlaces?.()) for (const [k] of A.ui.PLACES) add(cxXY[2 * k], cxXY[2 * k + 1], 1500); const mx = (a + b) / 2, my = (d + e) / 2; return [mx * c - my * s, mx * s + my * c, (b - a) / 2, (e - d) / 2];
}
function routeBox(yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), ks = [S.cx, ...S.focus]; let a = 1e9, b = -1e9, d = 1e9, e = -1e9; const add = (x, y) => { const X = x * c + y * s, Y = -x * s + y * c; a = Math.min(a, X); b = Math.max(b, X); d = Math.min(d, Y); e = Math.max(e, Y); }; for (const k of ks) add(cxXY[2 * k], cxXY[2 * k + 1]); if (G) for (const l of [...(A.legs || []), ...(A.legs2 || [])]) A.legPts(l, q => add(q[0], q[1])); const mx = (a + b) / 2, my = (d + e) / 2; return [mx * c - my * s, mx * s + my * c, Math.max(1900, (b - a) / 2 + 500), Math.max(1900, (e - d) / 2 + 500)]; }
A.reachBox = yaw => reachBox(yaw);
// a camera that shows these points (metres) in the map's free part, north up unless told; at least minMpp metres a pixel; around c when given
A.fitPts = (pts, yaw = 0, minMpp = 0, c0 = null) => { const [x0, y0, x1, y1] = free(), ph = A.phone(), w = Math.max(120, x1 - x0), h = Math.max(120, y1 - y0), mx = ph ? 34 : 80, my = ph ? 40 : 64, c = Math.cos(yaw), s = Math.sin(yaw), R = ([x, y]) => [x * c + y * s, -x * s + y * c];
  let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const q of pts) { const [X, Y] = R(q); a = Math.min(a, X); b = Math.max(b, X); d = Math.min(d, Y); e = Math.max(e, Y); }
  let X = (a + b) / 2, Y = (d + e) / 2, hw = (b - a) / 2, hh = (e - d) / 2; if (c0) { [X, Y] = R(c0); hw = Math.max(X - a, b - X); hh = Math.max(Y - d, e - Y); }
  const mpp = Math.max(minMpp, 1.2, hw * 2 / Math.max(60, w - 2 * mx), hh * 2 / Math.max(60, h - 2 * my)); return { x: X * c - Y * s, y: X * s + Y * c, mpp, yaw, pitch: 0, ox: (x0 + x1) / 2 - W / 2, oy: (y0 + y1) / 2 - H / 2 }; };
function frameFor() {                                             // where the camera wants to be for the current view
  const [x0, y0, x1, y1] = free(), w = Math.max(120, x1 - x0), h = Math.max(120, y1 - y0), o = { ox: (x0 + x1) / 2 - W / 2, oy: (y0 + y1) / 2 - H / 2 };
  if (S.view === "min") { const r = Math.max(60, S.lim) * MIN; return { ...o, x: cxXY[2 * S.cx], y: cxXY[2 * S.cx + 1], mpp: r / (Math.min(w, h) * .5 * (A.phone() ? 1.6 : 1.12)), yaw: 0, pitch: 0 }; }
  if (A.phone() && A.ui?.showPlaces?.()) return placesFrame(o);
  const b = S.route && S.focus?.length ? routeBox(YAW) : S.hide || S.pick ? [cxXY[2 * S.cx] * .75, cxXY[2 * S.cx + 1] * .75, 10500, 10500] : reachBox(YAW), pitch = S.homes ? .62 : 0, ph = A.phone(), tp = ph && S.step === 0 && S.typ != null, mx = tp ? 18 : ph ? 26 : 64, my = tp ? 8 : ph ? 30 : 46, need = Math.max((b[2] * 2) / Math.max(80, w - 2 * mx), (b[3] * 2) * Math.cos(pitch * .9) / Math.max(80, h - 2 * my));
  if (tp) o.ox += Math.min(40, w * .08);   // the weekend address on a phone: the reach leans on the Hudson, so a little more water on the left for its labels
  return { ...o, x: b[0], y: b[1], mpp: Math.max(9, Math.min(ph && (S.step === 6 || (S.step === 0 && S.typ != null)) ? 400 : S.lim > 60 ? 120 : 85, need)), yaw: YAW, pitch };   // the phone's ending, and the typical view (the weekend address: from Times Sq the reach runs from the Bronx to Brooklyn): the start and all its reach in a small map
}
// step 1 on a phone: the twelve places and the start in the map, the Manhattan names' column on the river to their left (labels.js placesPhone)
const mctx = document.createElement("canvas").getContext("2d");
function placesFrame(o) {
  const [x0, y0, x1, y1] = A.mapRect(), c = Math.cos(YAW), s = Math.sin(YAW), pl = A.ui.places(); let a = 1e9, b = -1e9, d = 1e9, e = -1e9;
  for (const k of [S.cx, ...pl.all.map(x => x.k)]) { const X = cxXY[2 * k] * c + cxXY[2 * k + 1] * s, Y = -cxXY[2 * k] * s + cxXY[2 * k + 1] * c; a = Math.min(a, X); b = Math.max(b, X); d = Math.min(d, Y); e = Math.max(e, Y); }
  mctx.font = `14px ${FONT()}`; const L = Math.max(0, ...pl.all.filter(x => x.m && x.k !== S.cx).map(x => mctx.measureText(x.name).width)) + 24, R = 14, T = 16, B = 16, w = Math.max(80, x1 - x0 - L - R), h = Math.max(80, y1 - y0 - T - B);
  const mpp = Math.max(9, (b - a) / w, (e - d) / h), mx = (a + b) / 2, my = (d + e) / 2;
  return { ox: (x0 + L + x1 - R) / 2 - W / 2, oy: (y0 + T + y1 - B) / 2 - H / 2, x: mx * c - my * s, y: mx * s + my * c, mpp, yaw: YAW, pitch: 0 };
}
A.recentre = (instant) => { Object.assign(goal, frameFor()); A.moved = false; if (instant) Object.assign(cam, goal); dirty = true; A.ui?.tools(); };
A.refit = () => { if (A.moved || S.follow || S.game || S.view === 'min' || drag.strip || S.playing) return; solve(); const f = frameFor(); Object.assign(goal, f); dirty = true; };
A.look = o => { Object.assign(goal, o); dirty = true; };
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, A.lowRes ? 1.25 : 2); if (G) G.resize(W, H, dpr);
  const o = $("#over"); o.width = W * dpr; o.height = H * dpr; stripDirty = true; A.fitLeft?.(); if (!S.follow) A.recentre(true); dirty = true;
}
A.resize = resize;

// ---------- distance as minutes
const MIN = 300;                                                  // metres of paper per minute in the "minutes" drawing
const wp = new Float32Array(net.nS * 2).fill(1e7), wg = new Float32Array(net.nS * 2).fill(1e7), wtex = new Float32Array(64 * Math.ceil(net.nH / 64) * 4);
function warpGoals() {
  const ox = cxXY[2 * S.cx], oy = cxXY[2 * S.cx + 1];
  for (let k = 0; k < nC; k++) {                                  // a whole complex sits at its earliest arrival
    const a = A.arrCx(k), dx = cxXY[2 * k] - ox, dy = cxXY[2 * k + 1] - oy, d = Math.hypot(dx, dy) || 1, ok = a <= 7200, r = a / 60 * MIN;
    for (const s of D.complexes[k][1]) { if (!ok) { wg[2 * s] = 1e7; continue; } const x = ox + dx / d * r, y = oy + dy / d * r; if (wg[2 * s] > 9e6 || wp[2 * s] > 9e6) { wp[2 * s] = x; wp[2 * s + 1] = y; } wg[2 * s] = x; wg[2 * s + 1] = y; }
  }
}
function warpStep(dt) {
  const k = A.calm ? 1 : 1 - Math.exp(-dt / 110); let mv = false;
  for (let i = 0; i < wp.length; i += 2) { if (wg[i] > 9e6) { wp[i] = 1e7; continue; } const dx = wg[i] - wp[i], dy = wg[i + 1] - wp[i + 1]; if (Math.abs(dx) + Math.abs(dy) > 4) { wp[i] += dx * k; wp[i + 1] += dy * k; mv = true; } }
  for (let h = 0; h < net.nH; h++) { const a = hopEnds[2 * h], b = hopEnds[2 * h + 1]; wtex[4 * h] = wp[2 * a]; wtex[4 * h + 1] = wp[2 * a + 1]; wtex[4 * h + 2] = wp[2 * b]; wtex[4 * h + 3] = wp[2 * b + 1]; }
  if (G) G.uploadWarp(wtex); return mv;
}
export const stopPos = A.stopPos = (s, out = []) => { const w = A.warp; if (w <= 0 || wp[2 * s] > 9e6) { const q = (G?.cam.slot || 0) * (1 - w); out[0] = XY[2 * s] + stopOff[2 * s] * q; out[1] = XY[2 * s + 1] + stopOff[2 * s + 1] * q; out[2] = w > .5 && wp[2 * s] > 9e6; return out; } out[0] = XY[2 * s] + (wp[2 * s] - XY[2 * s]) * w; out[1] = XY[2 * s + 1] + (wp[2 * s + 1] - XY[2 * s + 1]) * w; out[2] = false; return out; };
const onLine = k => { const c = G?.cam; ST.layout(c?.slot || 0, c?.mpp || 1); return [ST.main[2 * k], ST.main[2 * k + 1]]; };   // a station sits on its own lines (map.js)
export const cxPos = A.cxPos = k => { const w = A.warp, s = D.complexes[k][1][0]; if (w <= 0) { const q = onLine(k); return [q[0], q[1], false]; } const f = Math.min(1, w * 3), o = onLine(k), bx = o[0] + (cxXY[2 * k] - o[0]) * f, by = o[1] + (cxXY[2 * k + 1] - o[1]) * f; if (k === S.cx) return [bx, by, false]; if (wp[2 * s] > 9e6) return [bx, by, w > .5]; return [bx + (wp[2 * s] - bx) * w, by + (wp[2 * s + 1] - by) * w, false]; };
const dotPts = k => { if (A.warp > 0) return [cxPos(k)]; const m = G?.cam.mpp || 1; cxPos(k); return ST.cl[k].map(c => [c.x, c.y, false, c.r / m]); };
// where a train is drawn (map.js); on the minutes drawing a point of a hop sits between its warped ends
const trainSeg = M.trainSeg;
function pt(hop, u, out) {
  E.hopPoint(net, hop, u, out); if (A.warp > 0) { const h = hop >> 1, f = hop & 1 ? 1 - u : u, a = hopEnds[2 * h], b = hopEnds[2 * h + 1]; if (wp[2 * a] > 9e6 || wp[2 * b] > 9e6) { out[0] = 1e7; return out; } const x = wp[2 * a] + (wp[2 * b] - wp[2 * a]) * f, y = wp[2 * a + 1] + (wp[2 * b + 1] - wp[2 * a + 1]) * f; out[0] += (x - out[0]) * A.warp; out[1] += (y - out[1]) * A.warp; } return out;
}
A.trainSeg = trainSeg;
// tests (A.dbgTrain): the ridden and the coming train as drawn this frame, in screen pixels, with the centre line of the track it is on
A.trackPx = (i, x, P) => { const s = E.tripState(net, i, x, {}); if (!s) return null; const h = s.hop >> 1, o = []; for (let k = D.hopOff[h]; k < D.hopOff[h + 1]; k++) { const p = D.hopPts[k] * 2; o.push(P(D.ptXY[p], D.ptXY[p + 1], D.hopOx[2 * k] / 40, D.hopOx[2 * k + 1] / 40)); } return o; };
const dbgP = (kind, i, x) => { const sl = G.cam.slot || 0, P = (a, b, oa, ob) => { const q = G.project(a + oa * sl, b + ob * sl); return [q[0], q[1]]; }, rec = { kind, trip: i, x, seg: [], track: A.trackPx(i, x, P) }; A.trainDbg.push(rec);
  return { push: (...v) => { G.trP.push(...v); rec.seg.push([...P(v[0], v[1], v[4] / 40, v[5] / 40), ...P(v[2], v[3], v[6] / 40, v[7] / 40)]); } }; };

// ---------- drawing
const GS = { pal: sky.DAYP, night: 0, lim: 1800, reveal: 1e9, reachA: 1, warp: 0, trainN: 0, discN: 0, routeN: 0, ride: false };
let reveal = 1e9, revealT = 0, revealFrom = 0; A.startReveal = () => { if (A.calm) { reveal = 1e9; return; } revealT = performance.now(); reveal = 0; dirty = true; };
let reachA = 1;
A.palette = () => { const m = S.theme === "light" ? 720 : S.theme === "dark" ? 180 : ((S.m % 1440) + 1440) % 1440, L = sky.light(m), K = sky.dark(m); return [sky.mixPal(L, K, F), sky.isDark(m) ? K : L, sky.isDark(m)]; };
let lastCss = "";
function paint(pal) { const [bg, ink, shore] = [sky.css(pal.bg), sky.css(pal.ink), sky.css(sky.mixPal({ a: pal.ink }, { a: pal.bg }, .34).a)]; const k = bg + ink; if (k === lastCss) return; lastCss = k; const st = document.documentElement.style; st.setProperty("--bg", bg); st.setProperty("--ink", ink); st.setProperty("--soft", shore); st.setProperty("--rule", bg.replace("rgb", "rgba").replace(")", ",0)")); document.querySelector("meta[name=theme-color]").content = bg; st.colorScheme = A.isDark ? "dark" : "light"; stripDirty = true; }
let pickA = S.step === 1 ? 1 : 0, notch = 0, layA = 0, homesA = 0, trainA = 0, moveA = 0, hoverMap = false; const EMPTY = new Set();
const _s = [], INKC = [25, 27, 38], rep = new Array(net.nS).fill(null), cover = new Map();
function drawGL() {
  const lim = S.lim * 60; GS.lim = lim; GS.litTop = HM.top; GS.reveal = reveal; GS.night = F; GS.warp = A.warp; GS.reachA = reachA; GS.ride = !!S.follow && !S.follow.race; GS.reachA = reachA * (1 - .72 * trainA);
  // dots: the named ones; every reached one as a small notch in its line when you look closer, choose a start, or ask for them
  const dz = Math.max(.8, Math.min(1.35, 30 / cam.mpp)), shown = Math.min(lim, reveal), named = A.named || EMPTY, nt = notch * (S.hide ? 0 : 1);
  // and every station a quiet ring on its own lines (map.js chooses which when they would crowd: the ends of lines, then the big ones); the one pointed at grows
  const sh = M.dots(), hv = M.hover, sz = Math.max(.9, Math.min(1.3, 22 / cam.mpp)), ride = S.follow && !S.follow.race, flatW = A.warp <= 0, lwp = G.cam.lw || 2.3;
  rep.fill(null); if (flatW) for (let k = 0; k < nC; k++) for (const c of ST.cl[k]) rep[c.s] = c;
  cover.clear(); if (flatW) { const legs = S.follow?.race ? S.follow.race.legs : S.follow ? S.follow.legs : S.route ? [...(A.legs || []), ...(A.legs2 || [])] : null, rw = Math.max(3.6, lwp * 1.25), sl = G.cam.slot;   // a dot on a drawn way covers it, both sides
    if (legs) { for (const l of legs) for (const q of A.legStops(l)) { const k = net.cof[q[4]], x = q[0] + q[2] * sl, y = q[1] + q[3] * sl; let bc = null, bd = 1e18; for (const c of ST.cl[k]) { const d = Math.hypot(x - c.x, y - c.y); if (d < bd) { bd = d; bc = c; } } if (bc) { if (!cover.has(bc)) cover.set(bc, []); cover.get(bc).push(x, y); } }
      for (const [c, q] of cover) { let x = 0, y = 0; const n = q.length / 2; for (let i = 0; i < q.length; i += 2) { x += q[i]; y += q[i + 1]; } x /= n; y /= n; let r = 0; for (let i = 0; i < q.length; i += 2) r = Math.max(r, Math.hypot(q[i] - x, q[i + 1] - y)); cover.set(c, { x, y, r: r / cam.mpp + rw / 2 + .6 }); } } }
  for (let s = 0; s < net.nS; s++) {
    const p = stopPos(s, _s), j = 4 * s, a = A.arr[s], k = net.cof[s], on = a <= shown && reachA > .4, c = flatW ? rep[s] : null, one = flatW ? !!c : D.complexes[k][1][0] === s, st = sh[k] === 1, cq = c && cover.get(c); G.dotA[j] = p[0]; G.dotA[j + 1] = p[1];
    if (one && (named.has(k) || st || k === hv || S.route && (k === S.dest || k === S.alt))) { const q = cq ? [cq.x, cq.y] : c ? [c.x, c.y] : cxPos(k); G.dotA[j] = q[0]; G.dotA[j + 1] = q[1]; }
    const fit = c ? c.r / cam.mpp + (reachA > .5 && on ? lwp / 2 : .6) + .8 : 0, cv = cq?.r || 0;
    let r = 0, kind = 1; if (p[2]) r = 0; else if (S.route && (k === S.dest || k === S.alt)) r = one && !ride ? Math.max(6, cv) : 0; else if (k === S.cx) r = 0; else if (one && k === hv) { r = Math.max(5.6, fit + 1.5, cv + 1); kind = 3; } else if (cq) r = 0; else if (named.has(k)) r = one ? Math.max(3.6, fit) : 0; else if (ride) { r = 1.6; kind = on ? 1 : 0; } else if (on && nt > .02 && st && !one) r = 1.5 * dz * nt; else if (st && one) { r = Math.max((A.big[k] ? 2.9 : 2.1) * sz * (S.pick ? 1.15 : 1), fit); kind = 2; }
    G.dotA[j + 2] = r; G.dotA[j + 3] = kind;
  }
  let n = 0; if (A.warp > .5) { G.discA[0] = cxXY[2 * S.cx]; G.discA[1] = cxXY[2 * S.cx + 1]; G.discA[2] = S.lim * MIN; n = 1; } else if (reachA > .02) if (!S.pick) for (let s = 0; s < net.nS; s++) { const a = A.arr[s]; if (a <= shown) { const j = 3 * n++; G.discA[j] = XY[2 * s]; G.discA[j + 1] = XY[2 * s + 1]; G.discA[j + 2] = Math.max(300, Math.min(E.WALK_R, (lim - a) * E.WALK)); } } GS.discN = n;
  n = 0; if (A.ghost && G.ghostA) for (let s = 0; s < net.nS; s++) { const a = A.ghost[s]; if (a <= lim) { const j = 3 * n++; G.ghostA[j] = XY[2 * s]; G.ghostA[j + 1] = XY[2 * s + 1]; G.ghostA[j + 2] = Math.max(300, Math.min(E.WALK_R, (lim - a) * E.WALK)); } } GS.ghostN = n; GS.ghostK = A.ghost ? 1 : 0; GS.homesA = homesA; GS.pickA = pickA; GS.allA = Math.max(trainA, S.hide ? 1 : 0);
  // trains
  G.trP.reset(); if (A.dbgTrain) A.trainDbg = []; const sec = S.m * 60, len = Math.max(170, 5 * cam.mpp); let only = S.follow?.race;
  const INKP = F > .5 ? [244, 236, 219] : INKC;
  if (only?.cars) for (const l of only.cars) { const r = only.trips.find(q => q.trip === l.t.trip); if (!r) continue; const m = l.mot.at(sec - l.t.dep + l.t.x), L = Math.max(160, 6 * cam.mpp), rgb = INKP, vp = only.legs[0]?.via || l.path, f0 = l.path.at(m.s), sv = vp === l.path ? m.s : vp.near(f0[0], f0[1]);   // the same place as in the close-up (race.js), on the line the map draws
    let a = vp.at(sv - L, [0, 0, 0, 0]); for (let q = 1; q <= 4; q++) { const b = vp.at(sv - L + L * q / 4, [0, 0, 0, 0]), x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1, u = y / d * r.side * 40, v = -x / d * r.side * 40; G.trP.push(a[0], a[1], b[0], b[1], u, v, u, v, rgb[0], rgb[1], rgb[2], 255, 1.35, 1, 0); a = b; } }
  else if (only) for (const r of only.trips) trainSeg(r.trip, A.raceX(r, sec), G.trP, len * 1.6, 1, 1.35, r.side, INKP);
  else if (A.warp < .6 && !A.noTrains && (trainA > .02 || moveA > .02 || S.follow)) { const mine = new Set(A.cxRoutes[S.cx]); E.eachTrain(net, sec % 86400, (i, x) => { const f = S.follow && S.follow.trip === i, al = f ? 1 : S.follow ? 0 : S.hide ? 0 : Math.max(trainA, mine.has(D.patRoute[D.tripPat[i]]) ? moveA * .9 : 0); if (al > .02) trainSeg(i, x, f && A.dbgTrain ? dbgP("ride", i, x) : G.trP, f ? len * 1.4 : len, al * (1 - A.warp / .6), f ? 1.6 : 1, 0, f ? INKP : null); }); }
  { const ap = S.follow?.state?.appr; if (ap && A.warp < .6) trainSeg(ap.trip, ap.x, A.dbgTrain ? dbgP("appr", ap.trip, ap.x) : G.trP, len * 1.4, .8, 1.6, 0, INKP); }   // the train you wait for, coming in
  GS.trainN = G.trP.n; GS.trainEdge = trainA > .5 && !S.follow;   // the trains layer: each train with a dark edge (the legend under Layers says so)
  // the way to the chosen station
  G.rtP.reset(); const rideF = S.follow && !S.follow.race ? S.follow : null, legs = S.follow?.race ? S.follow.race.legs : rideF ? rideF.legs : S.route ? (A.legs2 ? [...(A.legs || []), ...A.legs2] : A.legs) : null;
  if (legs) { const st = rideF?.state, cur = st ? legs.indexOf(st.leg) : -1, wq = A.warp, sp = [], dbg = A.routeDbg = [];
    // between minutes and map the way never moves stop by stop (that folds it): the straight strokes of the minutes fade out, the real way fades in, moved and scaled as one piece
    const cl = v => Math.max(0, Math.min(1, v)), aS = wq <= 0 ? 0 : wq >= 1 ? 1 : cl((wq - .35) / .5), aG = wq <= 0 ? 1 : cl((.65 - wq) / .5);
    const w0 = A.warp; A.warp = 0; for (const l of legs) { const pc = []; A.legPts(l, (a, b, c) => pc.push([a.slice(), b.slice(), c])); sp.push([l, pc]); } A.warp = w0;
    if (aG > 0 && wq > 0) { const XY = D.stopXY, s0 = legs[0].from, s1 = legs[legs.length - 1].to, g0 = [XY[2 * s0], XY[2 * s0 + 1]], g1 = [XY[2 * s1], XY[2 * s1 + 1]], p0 = stopPos(s0, [0, 0, 0]), p1 = stopPos(s1, [0, 0, 0]);
      const gx = g1[0] - g0[0], gy = g1[1] - g0[1], px = p1[0] - p0[0], py = p1[1] - p0[1], gl = Math.hypot(gx, gy), pl = Math.hypot(px, py), k = gl > 1 && pl > 1 ? pl / gl : 1, r = gl > 1 && pl > 1 ? Math.atan2(py, px) - Math.atan2(gy, gx) : 0, c = Math.cos(r) * k, sn = Math.sin(r) * k, cr = Math.cos(r), sr = Math.sin(r);
      for (const [, pc] of sp) for (const q of pc) for (const pt of [q[0], q[1]]) { const x = pt[0] - g0[0], y = pt[1] - g0[1], ox = pt[2], oy = pt[3]; pt[0] = p0[0] + x * c - y * sn; pt[1] = p0[1] + x * sn + y * c; pt[2] = (ox * cr - oy * sr) * (1 - wq); pt[3] = (ox * sr + oy * cr) * (1 - wq); } }
    const cut = (l, pc, li) => { let k = -1; if (st && li === cur && (st.mode === "run" || st.mode === "at")) { let bd = 1e18; pc.forEach(([a, b], i) => { const d = Math.hypot((a[0] + b[0]) / 2 - st.x, (a[1] + b[1]) / 2 - st.y); if (d < bd) { bd = d; k = i; } }); } return k; };
    const push = (l, pc, done, al, pass) => pc.forEach(([a, b, c], i) => { const x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y) || 1, k = l.side || 0, u = y / L * k * (1 - wq), v = -x / L * k * (1 - wq), w = l.w || 1, dn = done(i); if (!pass) c = INKP; G.rtP.push(a[0], a[1], b[0], b[1], (a[2] + u) * 40, (a[3] + v) * 40, (b[2] + u) * 40, (b[3] + v) * 40, c[0], c[1], c[2], 255, pass ? w : w * 1.45, (dn ? (pass ? .3 : .12) : 1) * al, 0); });
    const geo = sp.map(([l, pc], li) => { const k = cut(l, pc, li); return [l, pc, i => st && st.mode !== "end" && (li < cur || li === cur && k >= 0 && i < k)]; });
    const str = aS > 0 ? sp.map(([l, pc], li) => { const P0 = stopPos(l.from, [0, 0, 0]), P1 = stopPos(l.to, [0, 0, 0]); return [l, pc.length ? [[[P0[0], P0[1], 0, 0], [P1[0], P1[1], 0, 0], pc[0][2]]] : [], () => st && st.mode !== "end" && li < cur]; }) : [];
    for (const pass of [0, 1]) { if (aG > 0) for (const [l, pc, done] of geo) push(l, pc, done, aG, pass); for (const [l, pc, done] of str) push(l, pc, done, aS, pass); }
    if (A.dbgRoute) { for (const [, pc] of geo) dbg.push({ a: aG, kind: "geo", pts: pc.map(q => [q[0].slice(0, 4), q[1].slice(0, 4)]) }); for (const [, pc] of str) dbg.push({ a: aS, kind: "str", pts: pc.map(q => [q[0].slice(0, 4), q[1].slice(0, 4)]) }); dbg.w = wq; } }
  GS.routeN = G.rtP.n;
  G.setCam(cam); const [pal] = A.palette(); GS.pal = pal; G.frame(GS);
}
A.legPts = M.legPts;
A.raceX = (r, sec) => Math.min(r.x1, r.x0 + (sec - r.clock0));
A.legStops = M.legStops;
// a change between two stops of one station is named by both: the train you leave, the one you board ("5 Av / 42 St-Bryant Pk")
A.xferNames = () => { const ls = A.legs || [], m = new Map(); for (let i = 1; i < ls.length; i++) { const a = ls[i - 1].to, b = ls[i].from, k = net.cof[b]; if (a !== b && net.cof[a] === k && D.stops[a][1] !== D.stops[b][1]) m.set(k, `${D.stops[a][1]} / ${D.stops[b][1]}`); } return m.size ? m : null; };
// labels
const oc = $("#over").getContext("2d");
const GEO = [["man", -1500, 5900, 11, 1], ["bk", 1500, -9200, 15, 0], ["qn", 12500, 1500, 15, 0], ["bx", 8200, 13200, 14, 0], ["si", -16500, -15500, 14, 0], ["nj", -13500, 2500, 14, 0], ["hud", -5900, 5200, 14, 2], ["bay", -7300, -8300, 14, 2], ["jam", 9500, -13300, 13, 2], ["sea", 4500, -20500, 15, 2], ["lb", -5500, -19000, 14, 2], ["snd", 15500, 11000, 13, 2]];
const FONT = () => A.lang === "zh" ? `OST,"OSTZ","Songti SC",serif` : `OST,Georgia,serif`;
const LB = A.labels = makeLabels(A); let placed = [], placeT = 0;
A.hopEndsPx = h => { const a = hopEnds[2 * h], b = hopEnds[2 * h + 1]; if (wp[2 * a] > 9e6 || wp[2 * b] > 9e6) return null; const p = G.project(wp[2 * a], wp[2 * a + 1]), q = G.project(wp[2 * b], wp[2 * b + 1]); return [p[0], p[1], q[0], q[1]]; };
A.mapRect = () => { const [x0, y0, x1, y1] = free(), ph = A.phone(), nav = document.querySelector("nav").getBoundingClientRect(); return [x0 + (ph ? 6 : 10), Math.max(y0 + 6, ph ? 0 : nav.bottom - 4), x1 - (ph ? 6 : 14), y1 - (ph ? 8 : 34)]; };
let pKey = "", pSize = null; const shortTag = () => S.step > 0 && S.step < 6 ? A.t().home1 : A.t().you;
const plateSize = () => { const y = $("#you"); if (y.hidden) return null; const k = [S.cx, A.lang, A.phone(), shortTag()].join(); if (k !== pKey) { y.innerHTML = shortTag(); const w2 = y.offsetWidth; y.innerHTML = A.tag(S.cx); y.dataset.s = "0"; if (y.offsetWidth) pKey = k; pSize = [y.offsetWidth, y.offsetHeight, w2]; } return pSize; };
function drawOver() {
  const g = oc, z = A.t(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); A.named = EMPTY; if (!G) return;
  const [, pal] = A.palette(), ink = sky.css(pal.ink), phone = A.phone(), view = A.mapRect(), [x0, y0, x1, y1] = view, w = A.warp, lim = Math.min(S.lim * 60, reveal), rings = [];
  if (w > .02) {                                                  // rings of 10 minutes
    const c = G.project(cxXY[2 * S.cx], cxXY[2 * S.cx + 1]); g.save(); const gr = g.createLinearGradient(x0 - 40, 0, x0 + 160, 0); gr.addColorStop(0, ink.replace('rgb', 'rgba').replace(')', ',0)')); gr.addColorStop(1, ink); g.strokeStyle = phone ? ink : gr;         for (const k of [...Array(12).keys()].map(i => 10 * i + 10).concat(S.lim % 10 ? [S.lim] : [])) { const r = k * MIN / cam.mpp; if (r > Math.hypot(W, H)) continue; g.globalAlpha = w * (k === S.lim ? .95 : .16); g.lineWidth = k === S.lim ? 1.3 : 1; g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.stroke(); }
    g.font = `15px ${FONT()}`; g.textAlign = "center"; g.lineJoin = "round"; g.fillStyle = ink; g.strokeStyle = sky.css(pal.bg); g.lineWidth = 6;
    const seg = LB.lines([x0, y0, x1, y1]); for (const k of S.lim < 10 ? [S.lim, 30, 60] : S.lim > 60 ? [10, 30, S.lim] : [10, S.lim, 60]) { const r = k * MIN / cam.mpp, tx = z.ring(k), tw = g.measureText(tx).width; if (r < 30) continue; let bb = null, bh = 1e9; for (let i = 0; i < 24; i++) { const an = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12, x = c[0] + r * Math.cos(an), yy = c[1] + r * Math.sin(an), q = [x - tw / 2 - 4, yy - 10, x + tw / 2 + 4, yy + 10]; if (q[0] < x0 || q[2] > x1 || q[1] < y0 || q[3] > y1 || rings.some(t => q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1])) continue; let n = 0; for (let j = 0; j < seg.length; j += 4) { const mx = (seg[j] + seg[j + 2]) / 2, my = (seg[j + 1] + seg[j + 3]) / 2, hw = Math.abs(seg[j] - seg[j + 2]) / 2, hh = Math.abs(seg[j + 1] - seg[j + 3]) / 2; if (Math.abs(mx - x) < tw / 2 + 6 + hw && Math.abs(my - yy) < 12 + hh) n++; } if (n < bh) { bh = n; bb = [q, x, yy]; } } if (!bb) continue; rings.push(bb[0]); g.globalAlpha = w; g.strokeText(tx, bb[1], bb[2] + 5); g.fillText(tx, bb[1], bb[2] + 5); }
    g.restore();
  }
  for (const id of ["#layers", "#recentre"]) { const e = document.querySelector(id); if (e && !e.hidden) { const r = e.getBoundingClientRect(); if (r.width) rings.push([r.left - 2, r.top + 6, r.right + 2, r.bottom - 6]); } }
  // the stops of a drawn way: a dot on each way (two ways side by side: one on each), under the names
  if (S.route && !S.follow && A.warp < .5) { const sl = G.cam.slot, ls = [...(A.legs || []), ...(A.legs2 || [])]; g.save(); g.lineWidth = 1.3; g.strokeStyle = ink; g.fillStyle = sky.css(pal.dotFill); for (const l of ls) for (const q of A.legStops(l)) { const k = net.cof[q[4]]; if (k === S.cx || k === S.dest || k === S.alt || k === M.hover) continue; const c = G.project(q[0] + q[2] * sl, q[1] + q[3] * sl); g.beginPath(); g.arc(c[0], c[1], 2.6, 0, 7); g.fill(); g.stroke(); } g.restore(); }
  // the start plate and the names
  const y = $("#you"), you = G.project(...cxPos(S.cx)), still = !S.follow; if (y.dataset.k !== S.cx + "" || y.dataset.l !== A.lang) { y.dataset.k = S.cx; y.dataset.l = A.lang; y.dataset.s = "0"; pKey = ""; y.innerHTML = A.tag(S.cx); }
  const inWin = you[0] > x0 - 30 && you[0] < W + 30 && you[1] > y0 - 60 && you[1] < y1 + 60; y.hidden = !(still && inWin && reveal > 0) || S.pick;
  const fs = phone ? 14 : 15; g.save(); g.lineJoin = "round";
  const halo = (tx, x, yy, col, lw = 4) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeText(tx, x, yy); g.fillStyle = ink; g.fillText(tx, x, yy); };
  if (still) {
    const pl = A.ui?.showPlaces?.() ? A.ui.places() : null, must = pl ? [...pl.all].sort((p, q) => (q.a <= S.lim * 60) - (p.a <= S.lim * 60)).map(x => x.k) : S.focus || []; const r0 = phone ? 6 : 9, zoom = S.view === "map" ? Math.max(1, frameFor().mpp / cam.mpp) : 1, n = Math.round((S.hide ? r0 + 4 : r0) * (zoom > 1.5 ? Math.min(2.6, zoom) : 1)), moving = drag.strip || S.playing || !!A.ui?.L?.anim || !!A.ui?.lim?.busy, quiet = !!S.route;
    placed = pl && phone ? LB.placesPhone(g, { view, font: `${fs}px ${FONT()}`, lh: fs + 3, plate: plateSize(), boxes: rings, dots: dotBoxes, shortPlate: true, items: pl.all.map(x => ({ k: x.k, text: x.name.replace(/^the /, ""), m: x.m, need: x.a <= S.lim * 60 })), key: [view.map(v => v | 0), cam.x | 0, cam.y | 0, cam.mpp.toFixed(2), cam.yaw.toFixed(3), cam.pitch.toFixed(2), cam.ox | 0, cam.oy | 0, S.cx, A.lang, S.lim, A.count, Math.floor(S.m), plateSize(), rings.map(b => b.map(v => v | 0)).join(";")].join() }) : LB.place(g, { view, n: reveal < 1e8 && !quiet ? Math.min(n, 99) : n, lim, font: `${fs}px ${FONT()}`, lh: fs + 3, plate: plateSize(), boxes: rings, space: S.hide ? (phone ? 62 : 84) : phone ? 56 : 74, must, only: quiet || !!pl, names: pl ? new Map(pl.all.map(x => [x.k, x.name])) : S.route && !S.follow ? A.xferNames() : null, soft: !!pl && phone, all: S.hide || S.pick, frozen: moving || reveal < 1e8, dots: dotBoxes });
    A.placed = placed; A.named = pl ? EMPTY : new Set(placed.filter(p => !p.plate).map(p => p.k)); if (pl) for (const x of pl.all) { if (x.k === S.cx) continue; const q = G.project(...cxPos(x.k)); if (q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1) continue; const ok = x.a <= lim; g.globalAlpha = 1; g.beginPath(); g.arc(q[0], q[1], ok ? 5.2 : 4.6, 0, 7); g.fillStyle = ok ? ink : sky.css(pal.land); g.fill(); g.lineWidth = 1.5; g.strokeStyle = ok ? sky.css(pal.bg) : ink; g.stroke(); } const bgc = sky.css(w > .5 ? pal.bg : pal.land);
    g.font = `${fs}px ${FONT()}`; g.textAlign = "left";
    for (const p of placed) { if (p.lead) { g.globalAlpha = p.plate ? 1 : .6; g.strokeStyle = ink; g.lineWidth = p.plate ? 1.3 : .9; g.beginPath(); g.moveTo(p.lead[0], p.lead[1]); g.lineTo(p.lead[2], p.lead[3]); g.stroke(); g.globalAlpha = 1; } if (p.plate) { if (y.dataset.s !== (p.short ? shortTag() : "0")) { y.dataset.s = p.short ? shortTag() : "0"; y.innerHTML = p.short ? shortTag() : A.tag(S.cx); } y.style.transform = `translate(${p.box[0].toFixed(1)}px,${p.box[1].toFixed(1)}px)`; A.plateBox = p.box; } else { g.font = `${p.k === S.dest ? "bold " : ""}${fs}px ${FONT()}`; if (pl) g.globalAlpha = A.arrCx(p.k) <= lim ? 1 : .68; halo(p.text, p.box[0], p.box[1] + fs - 1, bgc, 3); } }
    if (!placed.some(p => p.plate) && !y.hidden) { const bw = y.offsetWidth, yx = Math.max(x0 + 2, Math.min(x1 - bw, you[0] - bw / 2)), yy = Math.max(y0, you[1] - 52); y.style.transform = `translate(${yx}px,${yy}px)`; A.plateBox = null; }
    // you are here
    if (!y.hidden) { g.globalAlpha = 1; g.beginPath(); g.arc(you[0], you[1], 7.5, 0, 7); g.fillStyle = sky.css(pal.bg); g.fill(); g.lineWidth = 2.4; g.strokeStyle = ink; g.stroke(); g.beginPath(); g.arc(you[0], you[1], 2.6, 0, 7); g.fillStyle = ink; g.fill(); }
  } else {
    placed = []; A.placed = []; const bgc = sky.css(pal.land), done = [], race = !!S.follow.race;
    // the race on a phone: a narrow strip beside the trains, so only the two ends and Grand Central, short, on two lines if need be;
    // the far end's name above the two lines (the route numbers sit beside them), the others against the right edge, clear of the moving numbers (and of the north arrow at the bottom)
    const nm = S.follow.names || [], thin = race && A.phone() && A.carsBox(), pick = thin ? nm.filter((q, i) => !i || i === nm.length - 1 || q[2] === "631") : nm;
    for (const [k, full, id] of pick) { const p0 = cxPos(k), p = G.project(p0[0], p0[1]), top = thin && id === nm[nm.length - 1][2]; if (p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1) continue; const f1 = thin ? Math.round(fs * .9) : fs; g.font = `${f1}px ${FONT()}`; const own = thin ? full.split("-")[0] : full, dx = thin ? 34 : race ? 46 : 12;
      let rows = [own]; if (thin && p[0] + dx + g.measureText(own).width > W - 4 && own.includes(" ")) rows = [own.slice(0, own.lastIndexOf(" ")), own.slice(own.lastIndexOf(" ") + 1)];
      const tw = Math.max(...rows.map(t => g.measureText(t).width)), lh = f1 + 3, y0r = top ? p[1] - 30 : p[1] + 5 - (rows.length - 1) * lh / 2, bx = top ? p[0] - tw / 2 : thin ? Math.max(p[0] + dx, x1 - (p[1] > y1 - 60 ? 34 : 6) - tw) : p[0] + dx, b = [bx, y0r - 15, bx + tw, y0r + 4 + (rows.length - 1) * lh]; if (b[2] > W - 2 || done.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue; done.push(b); rows.forEach((t, i) => halo(t, b[0], y0r + i * lh, bgc, 4)); }
  }
  g.restore();
  // boroughs, faint, only where there is room
  if (w < .05 && !S.follow && !S.route) { g.save(); g.fillStyle = ink; g.textAlign = "center"; for (const [k, X, Y, sz, kind] of GEO) { if (kind) continue; const tx = z.geo[k], p = G.project(X, Y); g.font = `${sz - 2}px ${FONT()}`; if ("letterSpacing" in g) g.letterSpacing = "4px"; const tw = g.measureText(tx).width, b = [p[0] - tw / 2 - 6, p[1] - 16, p[0] + tw / 2 + 6, p[1] + 8]; if (b[0] < x0 || b[2] > x1 || b[1] < y0 || b[3] > y1 || !LB.free(...b)) continue; g.globalAlpha = .34; g.fillText(tx, p[0], p[1]); LB.mark(...b); } g.restore(); }
  // north
  if (w < .5) { g.save(); const nx = x1 - (phone ? 14 : 12), ny = y1 - (phone ? 14 : 2), a = -cam.yaw; g.translate(nx, ny); g.globalAlpha = .75; g.strokeStyle = g.fillStyle = ink; g.lineWidth = 1; const vx = Math.sin(a), vy = -Math.cos(a); g.beginPath(); g.moveTo(-vx * 8, -vy * 8); g.lineTo(vx * 9, vy * 9); g.moveTo(vx * 9, vy * 9); g.lineTo(vx * 4 - vy * 3, vy * 4 + vx * 3); g.stroke(); g.font = `13px ${FONT()}`; g.textAlign = "center"; g.globalAlpha = 1; g.lineJoin = 'round'; g.strokeStyle = sky.css(pal.land); g.lineWidth = 5; g.strokeText('N', vx * 17, vy * 17 + 4); g.globalAlpha = .75; g.fillText("N", vx * 17, vy * 17 + 4); g.restore(); }
  A.ui?.over?.(g, ink, pal, FONT);
}
// ---------- the strip of the day
function drawStrip() {
  const c = $("#strip"), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext("2d"), [, pal] = A.palette(), ink = sky.css(pal.ink), z = A.t(), top = h < 74 ? 6 : 26, bot = h - 25, v = day.v; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  let mx = 10; for (const a of v) if (a > mx) mx = a; mx *= 1.06; const X = m => m / 1440 * w, cur = X(S.m % 1440);
  // the light of each hour, a thin ribbon under the graph
  for (let x = 0; x < w; x += 3) { const m = (x + 1) / w * 1440, q = sky.isDark(m) ? sky.dark(m) : sky.light(m); g.fillStyle = sky.css(sky.isDark(m) ? q.land : q.bg); g.fillRect(x, bot + 1, 3.5, 4); }
  g.strokeStyle = ink; g.globalAlpha = .5; g.lineWidth = 1; g.strokeRect(-1, bot + .5, w + 2, 5);
  // one hairline per minute (per pixel column on small screens): its height is the number of stations
  g.globalAlpha = 1; const step = Math.max(1, Math.ceil(1440 / w * 2.2)), px = w / 1440 * step, lw = 1; let last = -1;
  if (!S.hide) { const Y = a => bot - a / mx * (bot - top), col = []; for (let x = 0; x < w; x++) { let lo = 1e9, hi = -1; for (let q = Math.floor(x / w * 1440), e = Math.max(q + 1, Math.ceil((x + 1) / w * 1440)); q < e && q < 1440; q++) if (v[q] >= 0) { lo = Math.min(lo, v[q]); hi = Math.max(hi, v[q]); } if (hi < 0) { lo = hi = last; } else last = hi; col.push([lo, hi]); } g.fillStyle = ink; for (const [k, al] of [[1, .16], [0, .2]]) { g.globalAlpha = al; g.beginPath(); g.moveTo(0, bot); col.forEach((c2, x) => g.lineTo(x + .5, Y(Math.max(0, c2[k])))); g.lineTo(w, bot); g.fill(); } g.globalAlpha = .9; g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); col.forEach((c2, x) => x ? g.lineTo(x + .5, Y(Math.max(0, c2[1]))) : g.moveTo(.5, Y(Math.max(0, c2[1])))); g.stroke(); }
  { const cx0 = w < 700 ? 18 : 48; let fz = w < 700 ? 14 : 15; g.font = `${fz}px ${FONT()}`; while (fz > 11 && g.measureText(z.cap).width > w - 2 * cx0) { fz -= .5; g.font = `${fz}px ${FONT()}`; } g.globalAlpha = .85; g.textAlign = "left"; g.fillStyle = ink; if (!S.hide && top > 10) g.fillText(z.cap, cx0, 14); }   // never cut at the right edge (360 px)
  // cursor
  g.globalAlpha = 1; g.fillStyle = ink; const cv = v[Math.floor(S.m) % 1440], cy = cv >= 0 && !S.hide ? bot - cv / mx * (bot - top) : top; g.fillRect(cur - .75, top - 6, 1.5, bot - top + 12); g.beginPath(); g.arc(cur, cy, document.activeElement === c ? 8 : 5.5, 0, 7); g.fillStyle = sky.css(pal.bg); g.fill(); g.lineWidth = 2; g.strokeStyle = ink; g.stroke(); g.beginPath(); g.arc(cur, cy, 2, 0, 7); g.fillStyle = ink; g.fill();
  // hours
  g.font = `15px ${FONT()}`; g.textAlign = "center"; g.globalAlpha = .92; const lab = w < 700 ? z.hoursS : z.hours; for (const k in lab) g.fillText(lab[k], X(k * 60), h - 4); g.globalAlpha = .55; for (let k = 0; k <= 24; k++) g.fillRect(X(k * 60) - .5, bot + 5.5, 1, k % 3 ? 2 : 4);
  A.stripGeom = { X, bot, top, mx };
}
A.redrawStrip = drawStrip;
// ---------- numbers
let shownN = -1, lastMin = -1;
// on a weekend the unit says the weekday number for the same station and minute ("204 on a weekday")
export function numbers() {
  const z = A.t(), m = Math.floor(S.m) % 1440; const key = [A.lang, m, A.count, S.lim, S.cx, S.hide, S.pick, A.ui?.showPlaces?.(), S.step, S.tool, S.ch, !!S.game, !!S.follow, S.playing, drag.strip, !!A.ui?.lim?.busy, A.week, S.typ, Object.keys(weekFiles).length, A.phone()].join(); if (key === shownN) return; shownN = key;
  $("#clock").innerHTML = z.clock(m) + (S.follow && !S.follow.race && S.follow.spd ? `<span class="spd">${z.spd(S.follow.spd)}</span>` : ""); const st = $("#strip"); st.setAttribute("aria-valuenow", m); st.setAttribute("aria-valuetext", z.slider(z.time(m), A.count, A.cxName[S.cx]));
  const p = A.homes / HM.total * 100, ptxt = p >= 9.95 ? Math.round(p) : p.toFixed(1); $("#ans").hidden = S.hide || S.pick || S.step === 6; const pl = A.ui?.showPlaces?.() ? A.ui.places() : null; $("#ans b").textContent = pl ? pl.n : A.count; $("#ans .u").textContent = pl ? z.ans1(pl.of) : !A.short && A.week !== "wk" && S.ch === 9 && !S.hide ? z.ansWk(A.countWk(S.cx, m)) : z.ans(A.count); $("#ans .h").textContent = pl ? z.ans1b(A.count) : A.phone() ? z.homesShort(ptxt) : z.homes(ptxt);
  if (A.short) typLine(z, m, pl);
  let bm = -1; if (!A.short && S.step === 0 && !S.game && !S.follow && !S.tool && !S.playing && !drag.strip && !A.ui?.lim?.busy) { const base = A.count; let bv = Math.max(base * 1.15, base + 5); for (let q = 1; q <= 15; q++) { const c = A.countAt(S.cx, (m + q) % 1440); if (c > bv) { bv = c; bm = (m + q) % 1440; } } if (bm >= 0) { $("#ans .w").dataset.v = bm; $("#ans .w").textContent = z.again1(z.time(bm), bv); } } $("#ans .w").hidden = bm < 0;
}
A.numbers = () => { shownN = -1; numbers(); };
// the short address opened bare (Times Sq, 30 minutes, no # in the link): one line under the number naming a station the weekend does change
// (Astoria-Ditmars Blvd, a tap moves the start there); gone for good once the station, the minutes or the changes are not the default any more
const cmp = { a: A.short && location.hash.length <= 1 ? A.byId(new URLSearchParams(START).get("s")) : -1, b: A.byId("R01"), t: 0 }; cmp.on = cmp.a >= 0 && cmp.b >= 0 && cmp.a !== cmp.b;
A.cmpB = cmp.b;
// the short address: under the number, "typical, 1 to 2 p.m." or the one minute with a way back; each day's number in the day switch
function typLine(z, m, pl) {
  let ty = $("#ans .ty"); if (!ty) { ty = document.createElement("span"); ty.className = "ty"; $("#ans .w").before(ty); }
  let cm = $("#ans .cmp"); if (!cm) { cm = document.createElement("span"); cm.className = "cmp"; $("#ans .w").before(cm); }
  ty.hidden = !!pl || S.hide || S.pick || S.step !== 0 || !!S.game || !!S.follow;
  if (cmp.on && (S.cx !== cmp.a || S.lim !== 30 || S.ch !== 9)) cmp.on = false;
  let txt = ""; if (cmp.on) { const n = (w, k) => typC.get([w, k, 30, 9, 13].join())?.n, v = [n("wk", cmp.b), n("sat", cmp.b), n("wk", cmp.a), n("sat", cmp.a)];
    if (v.some(x => x == null)) { if (weekFiles.sat && !cmp.t) cmp.t = setTimeout(() => { for (const w of ["wk", "sat"]) for (const k of [cmp.a, cmp.b]) A.typical(w, k, 30, 9, 13); A.numbers(); }, 0); }
    else if (v[0] - v[1] >= 10 && Math.abs(v[2] - v[3]) <= v[2] * .05) txt = (A.phone() ? z.cmpS : z.cmp)(`<button type="button" class="nw" data-a="cmp">${A.cxName[cmp.b]}</button>`, v[0], v[1]); }   // only while Times Sq really barely changes and Astoria really does
  if (cm.innerHTML !== txt) cm.innerHTML = txt; cm.hidden = !txt || ty.hidden; const on = !cm.hidden; document.body.classList.toggle("cmpon", on);
  // with that line on a phone, "typical ..." takes the place of the homes line beside the number and leaves the minute to the clock below, so the map keeps its room
  const tt = S.typ != null ? z.typ(S.typ, z.time(m), z.week?.of?.[A.week]) : "";
  ty.innerHTML = S.typ != null ? (on && A.phone() ? tt.split(" · ")[0] : tt) : `${z.one(z.time(m))} <button type="button" data-a="typ">${z.typBack(13)}</button>`;
  for (const b of document.querySelectorAll("#days [data-v]")) { let i = b.querySelector("b"); if (!i) { i = document.createElement("b"); b.append(i); } const v = A.dayCount(b.dataset.v); i.textContent = v ?? ""; }
}
// ---------- loop
let lastT = performance.now(); A.fps = [];
let placesK = "";
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(80, now - lastT); lastT = now; if (document.hidden) return;
  if (S.playing) { S.m = (S.m + dt / 1000 * 24) % 1440; dirty = stripDirty = true; A.saveURL(); }
  if (A.tick?.(dt, now)) dirty = true;
  if (A.phone() && (A.ui?.showPlaces?.() || (S.step === 0 && S.typ != null)) && !A.moved && !S.follow && !S.game && S.view === "map") { const k = [...A.mapRect().map(v => v | 0), S.cx, A.lang, S.typ, A.week, A.count].join(); if (k !== placesK) { placesK = k; Object.assign(goal, frameFor()); dirty = true; } } else placesK = "";   // step 1 on a phone, and the typical view of the weekend address: framed again when the map's room or the reach changes (the panel below grows once its text is in; the typical minute is solved after the first frame)
  const dk = A.palette()[2]; A.isDark = dk; const Ft = dk ? 1 : 0; if (F !== Ft) { F = A.calm ? Ft : F + Math.sign(Ft - F) * Math.min(Math.abs(Ft - F), dt / 420); dirty = stripDirty = true; }
  if (reveal < 1e8) { const u = (now - revealT) / 1000; reveal = u > 1.25 ? 1e9 : S.lim * 60 * 1.06 * (1 - (1 - Math.min(1, u / 1.2)) ** 2.2); dirty = true; }
  const ra = S.hide || S.pick || S.route || (S.follow && !S.follow.keepReach) ? 0 : 1; if (reachA !== ra) { reachA = A.calm ? ra : reachA + Math.sign(ra - reachA) * Math.min(Math.abs(ra - reachA), dt / 300); dirty = true; }
  { const step = (v, g, ms) => A.calm ? g : v + Math.sign(g - v) * Math.min(Math.abs(g - v), dt / ms), fr = frameFor().mpp, on = S.view === 'map'; const n0 = [notch, layA, homesA, trainA, moveA, pickA]; const close = fr / cam.mpp > 1.55; notch = step(notch, (hoverMap || close || S.all) && !S.follow ? 1 : 0, 260); layA = step(layA, S.all || S.pick ? 1 : 0, 260); pickA = step(pickA, S.pick ? 1 : 0, 500); homesA = step(homesA, S.homes && on && !S.follow && !S.hide ? 1 : 0, 500); trainA = step(trainA, S.trains && on && !S.follow && !S.hide ? 1 : 0, 400); moveA = step(moveA, S.playing || drag.strip ? 1 : 0, 250); if (n0.some((v, i) => v !== [notch, layA, homesA, trainA, moveA, pickA][i])) dirty = true; }
  warpGoal = S.view === "min" ? 1 : 0; if (A.warp !== warpGoal) { A.warpT = (A.warpT ?? (1 - warpGoal)); A.warpT += Math.sign(warpGoal - A.warpT) * Math.min(Math.abs(warpGoal - A.warpT), dt / 1500); if (A.calm) A.warpT = warpGoal; const u = A.warpT; A.warp = u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; dirty = true; }
  if (dirty || warpDirty) { solve(); numbers(); }
  if (A.warp > 0 || warpGoal) { if (warpDirty) { warpGoals(); if (A.warp < .02) wp.set(wg); } if (warpStep(dt) || warpDirty) dirty = true; } warpDirty = false;
  const k = A.calm || drag.on ? (drag.on ? .55 : 1) : 1 - Math.exp(-dt / (S.follow ? 160 : 170)); let mv = false; for (const q of ["x", "y", "mpp", "yaw", "pitch", "ox", "oy"]) { const d = goal[q] - cam[q], eps = q === "yaw" || q === "pitch" ? 1e-4 : q === "mpp" ? .01 : .4; if (Math.abs(d) > eps) { cam[q] += d * k; mv = true; } else cam[q] = goal[q]; } if (mv) dirty = true;
  dayWork(A.ui?.lim?.busy ? 1 : S.playing || drag.strip ? 2 : 7);
  const pal = A.palette()[1]; paint(pal);
  if (dirty) { dirty = false; if (G) { G.setCam(cam); } drawOver(); if (G) drawGL(); }
  drawCars(now);
  if (stripDirty) { stripDirty = false; drawStrip(); }
  A.frames = (A.frames || 0) + 1;
}
// ---------- step 4's race, close up (race.js): a canvas beside the map, the map's route moves right of it
// a browser holding the old index.html has no #cars (nor its CSS): make it, placed and tap-through by inline style
const carsC = $("#cars") || (() => { const c = document.createElement("canvas"); c.id = "cars"; c.setAttribute("aria-hidden", "true"); c.hidden = true; $("#over").after(c); return c; })(), carsG = carsC.getContext("2d"); let carsKey = "";
Object.assign(carsC.style, { position: "absolute", pointerEvents: "none" });
carsC.addEventListener("click", () => A.ui?.raceSkip?.());       // during a race a tap on the trains goes straight to the end (#cars.go takes taps only then)
A.raceLanes = trips => { try { return buildRace(A, trips); } catch (e) { console.warn(e); return null; } };
A.carsBox = () => { if (!S.follow?.race?.cars || S.view !== "map") return null; const f = free(), w = f[2] - f[0], h = f[3] - f[1];
  if (A.phone()) return [f[0] + 8, f[1] + 6, Math.round(w * .64) - 12, Math.max(180, h - 12)];
  return [f[0] + 20, 64, Math.min(640, Math.round(w * .56)), Math.max(240, Math.min(f[3] - 64 - 60, 720))]; };
A.raceFree = () => { const f = free(), b = A.carsBox(); return b ? [b[0] + b[2] + 12, f[1], f[2], f[3]] : f; };
function drawCars(now) {
  const b = A.carsBox(); if (!b) { if (!carsC.hidden) { carsC.hidden = true; carsKey = ""; } return; }
  const [x, y, w, h] = b, sz = [x, y, w, h, dpr].join(); if (carsC.hidden) carsC.hidden = false; const go = !!S.follow.tick; if (carsC.classList.contains("go") !== go) { carsC.classList.toggle("go", go); carsC.style.pointerEvents = go ? "auto" : "none"; }
  if (carsC._sz !== sz) { carsC._sz = sz; carsC.style.left = x + "px"; carsC.style.top = y + "px"; carsC.style.width = w + "px"; carsC.style.height = h + "px"; carsC.width = Math.round(w * dpr); carsC.height = Math.round(h * dpr); carsKey = ""; }
  const anim = S.follow.race.cars.some(l => l._arr && now - l._arr < 2600), k = [sz, S.m, A.isDark ? 1 : 0].join();
  if (k === carsKey && !anim) return; carsKey = k;
  carsG.setTransform(dpr, 0, 0, dpr, 0, 0); drawRace(carsG, [0, 0, w, h], S.follow.race.cars, S.m * 60, { dark: A.isDark, rate: A.raceRate || 50, now, cam: A.carsCam, calm: A.calm, small: A.phone(), z: A.t(), font: FONT(), time: sec => { const m = Math.floor(sec / 60 + 1e-6), x = Math.round(sec - m * 60); return x ? A.t().time(m).replace(/(\d+:\d\d)/, `$1:${String(x).padStart(2, "0")}`) : A.t().time(m); } });
}
A.drawNow = () => { solve(); if (G) { G.setCam(cam); } drawOver(); if (G) drawGL(); };
A.renderTo = (w, h, over, fn) => {                                // one still at another size (poster)
  const keep = [W, H, dpr, { ...cam }, F, A.warp, S.m, reveal, reachA]; const lay = [homesA, trainA, notch, layA]; homesA = trainA = layA = 0; notch = 1; A.named = EMPTY; W = w / 1.6; H = h / 1.6; dpr = 1.6; reveal = 1e9; reachA = 1; Object.assign(S, over); F = sky.isDark(over.m) ? 1 : 0; G.resize(W, H, dpr); cache.key = ""; solve(); A.warp = over.view === "min" ? 1 : 0; if (A.warp) { warpGoals(); wp.set(wg); warpStep(1e9); } Object.assign(cam, over.cam); drawGL(); G.gl.finish(); const out = fn(G.gl.canvas, G.project); [W, H, dpr] = keep; Object.assign(cam, keep[3]); F = keep[4]; A.warp = keep[5]; S.m = keep[6]; reveal = keep[7]; reachA = keep[8]; [homesA, trainA, notch, layA] = lay; G.resize(W, H, dpr); cache.key = ""; dirty = true; return out;
};

// ---------- input: the map (map.js); what a station's tip says
const near = (x, y, r) => M.near(x, y, r);
A.near = near; A.setMoved = () => M.setMoved(); Object.defineProperty(A, "moved", { get: () => M.moved, set: v => { M.moved = v; } }); Object.defineProperty(A, "hover", { get: () => M.hover });
const map = $("#map");
// the page's own words and buttons over the map: no station dot there; and what a tip must not cover
function uiBoxes(dots) {
  const o = [], add = e => { if (!e || e.hidden || e.closest("[hidden]")) return; const r = e.getBoundingClientRect(); if (r.width && r.height) o.push([r.left, r.top, r.right, r.bottom]); };
  for (const e of document.querySelectorAll("nav > *, #layers, #recentre, #ans, h1, #side > *")) add(e);
  if (dots) { const [, , x1, y1] = A.mapRect(), ph = A.phone(), nx = x1 - (ph ? 14 : 12), ny = y1 - (ph ? 14 : 2); o.push([nx - 24, ny - 30, nx + 24, ny + 12]); }   // the N
  return o;
}
function dotBoxes() {                                              // every station dot drawn now, in pixels [x, y, r] (names keep off them)
  const o = []; if (!G || A.warp > 0) return o; const sh = M.dots(), m = cam.mpp; for (let k = 0; k < nC; k++) if (sh[k] || A.named?.has(k)) for (const c of ST.cl[k]) { const p = G.project(c.x, c.y); o.push([p[0], p[1], Math.max(A.big[k] ? 3.2 : 2.4, c.r / m + 2)]); } return o;
}
function tipAvoid() {
  const boxes = uiBoxes(false); for (const p of A.placed || []) boxes.push(p.box); if (A.plateBox) boxes.push(A.plateBox); { const y = $("#you"); if (!y.hidden) { const r = y.getBoundingClientRect(); boxes.push([r.left, r.top, r.right, r.bottom]); } }
  const pts = [], legs = S.follow?.race ? S.follow.race.legs : S.route ? [...(A.legs || []), ...(A.legs2 || [])] : null, sl = G.cam.slot;
  if (legs) for (const l of legs) A.legPts(l, (a, b) => { for (const q of [a, b]) pts.push(G.project(q[0] + q[2] * sl, q[1] + q[3] * sl)); });
  return { boxes, pts };
}
function tipHTML(k) {
  const z = A.t(), a = A.arrCx(k), quiet = S.hide || S.pick || S.step === 5 && !A.ui?.L?.g5, from = A.tag(S.cx);
  return `<b>${A.cxName[k].replace(/&/g, "&amp;")}</b><span>${A.letters(A.cxRoutes[k])}</span>${quiet ? "" : `<em>${k === S.cx ? z.tipStart : a <= Math.max(3600, S.lim * 60) ? z.tipMin(Math.ceil(a / 60)) : z.tipNo(Math.max(60, S.lim))}</em>${k === S.cx ? "" : `<small class="fr">${z.tipFrom(from, z.time(Math.floor(S.m) % 1440))}</small>`}`}`;
}
A.tap = (x, y, type) => { const hitN = (A.placed || []).find(r => !r.plate && x > r.box[0] - 5 && x < r.box[2] + 5 && y > r.box[1] - 5 && y < r.box[3] + 5), k = hitN ? hitN.k : near(x, y, type === "touch" ? 30 : 20); if (k < 0) return M.hideTip(); if (type === "touch" && !S.follow) M.showTip(k, 2800); if (A.ui.tapStation(k)) return; A.setStart(k, false, true); };
A.setStart = (k, live, done) => {
  const was = S.cx; S.cx = k; if (S.dest === k) S.dest = -1; if (!live && was !== k) A.startReveal(); dirty = true; stripDirty = true; A.saveURL();  if (S.view === "min") { Object.assign(goal, frameFor()); wp.set(wg); } A.ui.ask(); if (!live) { const p = G ? G.project(...cxPos(k)) : null, [x0, y0, x1, y1] = free(); if (p && S.view === "map" && (p[0] < x0 + 30 || p[0] > x1 - 30 || p[1] < y0 + 40 || p[1] > y1 - 30 || !A.moved)) { solve(); const f = frameFor(); if (A.moved) f.mpp = goal.mpp; Object.assign(goal, f); } } if (done || !live) A.ui.startChanged();
};
A.setTime = (m, end) => { if (A.ui.L) A.ui.L.anim = null; S.m = ((m % 1440) + 1440) % 1440; dirty = stripDirty = true; A.saveURL(); A.ui.scene?.(); A.ui.timeChanged(end); clearTimeout(A.rf); A.rf = setTimeout(A.refit, end ? 60 : 320); };
// ---------- input: the strip
const strip = $("#strip"); const sx = e => { const r = strip.getBoundingClientRect(); return Math.max(0, Math.min(1439, (e.clientX - r.left) / r.width * 1440)); };
let fine = null;
for (const q of ["focus", "blur"]) strip.addEventListener(q, () => { stripDirty = true; });
strip.addEventListener("pointerdown", e => { if (S.game && S.hide || S.follow) return; strip.setPointerCapture(e.pointerId); drag.strip = true; S.playing = false; A.ui.tools(); A.setTime(Math.round(sx(e))); });
strip.addEventListener("pointermove", e => { if (drag.strip) A.setTime(Math.round(sx(e))); });
const su = () => { if (drag.strip) { drag.strip = false; dirty = true; A.refit(); A.setTime(S.m, true); } }; strip.addEventListener("pointerup", su); strip.addEventListener("pointercancel", su);
const key = (e, d) => { if (S.hide || S.follow) return; S.playing = false; A.setTime(Math.floor(S.m) + d, true); e.preventDefault(); };
strip.addEventListener("keydown", e => { const k = e.key, f = e.shiftKey ? 10 : 1; if (k === "ArrowLeft" || k === "ArrowDown") key(e, -f); else if (k === "ArrowRight" || k === "ArrowUp") key(e, f); else if (k === "PageUp") key(e, 60); else if (k === "PageDown") key(e, -60); else if (k === "Home") key(e, -Math.floor(S.m)); else if (k === "End") key(e, 1439 - Math.floor(S.m)); });
for (const [id, d] of [["#back1", -1], ["#fwd1", 1]]) { let t = 0, n = 0; const b = $(id), go = () => { S.playing = false; A.setTime(Math.floor(S.m) + d, true); }, stop = () => { clearTimeout(t); t = 0; }; b.addEventListener("pointerdown", e => { if (S.hide) return; n = 0; const rep = () => { n++; go(); t = setTimeout(rep, n < 2 ? 380 : 90); }; rep(); }); for (const q of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(q, stop); b.addEventListener("click", e => { if (e.detail === 0) go(); }); }

// ---------- go
addEventListener("resize", () => { clearTimeout(A.rz); A.rz = setTimeout(resize, 60); }); addEventListener("orientationchange", () => setTimeout(resize, 120));
document.addEventListener("visibilitychange", () => { lastT = performance.now(); });
map.addEventListener("webglcontextlost", e => { e.preventDefault(); A.lost = true; G = A.G = null; document.body.classList.add("nogl"); }); map.addEventListener("webglcontextrestored", () => location.reload());
const restored = A.fromURL(); F = A.palette()[2] ? 1 : 0; A.isDark = !!F;
start(document.documentElement.dataset.page || "subway", { lang: A.lang }); initUI(A, { solve, numbers, frameFor });
try { await document.fonts.load("16px OST"); } catch { }
if (S.week !== "wk" && (S.step || !(await A.setWeek(S.week)))) S.week = "wk";   // only an address with w=sat / w=sun fetches a weekend file (not in the lesson)
solve(); resize(); load.remove(); document.body.classList.add("ready"); if (S.view === "min") { A.warpT = 1; A.warp = 1; warpGoals(); wp.set(wg); A.recentre(true); }
A.startReveal(); A.ui.start(restored); requestAnimationFrame(frame); A.ready = true;
if (A.short) (async () => { for (const w of ["sat", "sun"]) { try { weekFiles[w] ??= E.unpack(await bin(WEEK[w])); } catch (e) { console.warn(e); } } A.ui?.tools?.(); A.numbers(); })();   // every day's number in the switch
// a slow device gets fewer pixels
{ let n0 = 0, t0 = 0; setTimeout(() => { n0 = A.frames; t0 = performance.now(); dirty = true; setTimeout(() => { const f = (A.frames - n0) / (performance.now() - t0) * 1000; if (f < 24 && !document.hidden) { A.lowRes = true; resize(); } }, 2500); }, 1500); }
addEventListener("hashchange", async () => { A.fromURL(); if (S.step) S.week = "wk"; if (S.week !== A.week && !(await A.setWeek(S.week))) S.week = A.week; solve(); dirty = stripDirty = true; A.ui.start(true); });
{ const ro = new ResizeObserver(() => document.documentElement.style.setProperty("--dock", $("#dock").getBoundingClientRect().height + "px")); ro.observe($("#dock")); }
// a phone's map is what the panel and the dock leave: when either changes height after the panel was written (the ending's list, a route folding the hours away), frame again, unless the reader moved the map
{ let k = ""; const ro = new ResizeObserver(() => { const n = [$("#side"), $("#dock")].map(e => e.getBoundingClientRect().height | 0).join(); if (n === k) return; k = n; if (!A.phone() || A.moved || S.follow || S.game || S.view !== "map" || !G) return; const f = frameFor(); A.look({ ox: f.ox, oy: f.oy, mpp: f.mpp, x: f.x, y: f.y }); }); ro.observe($("#side")); ro.observe($("#dock")); }
{ A.boxGen = 0; const ro = new ResizeObserver(() => { A.boxGen++; dirty = true; }); for (const q of ["header", "#side", "nav"]) ro.observe($(q)); }   // the words over the map moved: dots chosen again
