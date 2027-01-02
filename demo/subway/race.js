// race.js: step 4's race seen close up. Two lanes, the express (5) above and the local (6) below, each a camera riding beside its
// train on the real track. Where the platforms are and which tracks run beside: Lexington Av line, northbound (CHECKPOINT.md).
import { makePath, makeMotion, drawLane } from "./cars.js?v=b24052d3";

const GREEN = "#00933C", LEN = 10 * 15.6 + 9 * .55;             // Lexington line green; a train of ten cars, metres
// northbound platforms: side of the train (+1 right, -1 left), island (shared with the other northbound track) or side platform;
// express: where the 4 / 5 stop. Other stations the express passes by on the local's far side (4 tracks on one level south of 42 St).
const LOCAL = { "636": [1, "side"], "635": [-1, "island"], "634": [1, "side"], "633": [1, "side"], "632": [1, "side"], "631": [-1, "island"], "630": [1, "side"], "629": [1, "side"], "628": [1, "side"], "627": [1, "side"], "626": [1, "side"], "625": [1, "side"] };
const EXPRESS = { "640": [1, "island"], "635": [1, "island"], "631": [1, "island"], "629": [1, "side"], "626": [1, "side"], "621": [1, "island"] };
const FOUR_TRACK_END = "631", SMALL = .5;                                    // north of Grand Central local and express run on two levels

export function buildRace(A, trips) {
  const { D, net, E } = A;
  return trips.map(t => {
    const st = E.tripStops(net, t.trip), i = st.findIndex(s => s.stop === t.from), j = st.findIndex(s => s.stop === t.to), a = Math.max(0, i - 1), b = Math.min(st.length - 1, j + 1);
    const p = D.tripPat[t.trip], s0 = D.patOff[p], pts = [];
    for (let k = a; k < b; k++) { const hop = D.patHops[s0 + k], h = hop >> 1, q = []; for (let m = D.hopOff[h]; m < D.hopOff[h + 1]; m++) { const P = D.hopPts[m] * 2; q.push([D.ptXY[P], D.ptXY[P + 1]]); } if (hop & 1) q.reverse(); pts.push(...(pts.length ? q.slice(1) : q)); }
    const path = makePath(pts), express = t.stops < 6, id = s => D.stops[s][0], at = s => path.near(D.stopXY[2 * s], D.stopXY[2 * s + 1]);
    const stops = st.slice(a, j + 1).map((s, k) => ({ id: id(s.stop), name: D.stops[s.stop][1], c: at(s.stop), t: s.arr, stop: s.stop, mode: a + k === i ? "dep" : "" }));   // the path goes on one stop further, the train stops at the end of the race
    const table = express ? EXPRESS : LOCAL, big = new Set(["635", "631", "629", "626"]);
    const mot = makeMotion(stops.map(s => ({ s: s.c + LEN / 2, t: s.t, mode: s.mode })), k => big.has(stops[k].id) ? 38 : 24);
    const platforms = [], tracks = [], columns = [], side = [];
    const gc = stops.find(s => s.id === FOUR_TRACK_END)?.c ?? path.len;
    for (const s of stops) { const [sd, kind] = table[s.id] || [1, "side"]; side.push(sd); const w = kind === "island" ? 7 : 4.6, d0 = sd > 0 ? 1.42 : -1.42 - w, d1 = sd > 0 ? 1.42 + w : -1.42; platforms.push({ s0: s.c - 80, s1: s.c + 80, d0, d1, name: s.name, island: kind === "island" }); }
    // the other northbound track beside this one (south of Grand Central), moved out where an island platform sits between them
    const islands = platforms.filter(q => q.island), out = sd => s => { let d = 3.8; for (const q of islands) { const u = Math.max(0, Math.min(1, Math.min(s - (q.s0 - 60), (q.s1 + 60) - s) / 60)); if ((q.d0 > 0) === (sd > 0)) d = Math.max(d, 3.8 + (9.85 - 3.8) * u * u * (3 - 2 * u)); } return sd * d; };
    const oside = express ? 1 : -1; tracks.push({ d: out(oside), to: gc + 60 });
    if (express) for (const k of LOCAL_PASS(D, t, st, a, b)) { const c = at(k); if (c > gc) continue; platforms.push({ s0: c - 80, s1: c + 80, d0: 3.8 + 1.42, d1: 3.8 + 1.42 + 4.6, name: D.stops[k][1], pass: true }); }
    columns.push({ d: oside * 1.9, to: gc - 90 });
    // how much the race's clock slows near each stop: the express pulling out at the start, both trains at Grand Central, the end; a short look elsewhere
    const di = stops.findIndex(s => s.mode === "dep"), weigh = k => k === stops.length - 1 || stops[k].id === FOUR_TRACK_END || (express && k === di) ? 1 : k > di ? SMALL : 0;
    return { t, path, stops, mot, weigh, platforms, tracks, columns, side, express, local: !express, route: A.routeName(D.patRoute[p]), type: /^[1-3]$|^6/.test(A.routeName(D.patRoute[p])) ? "R62A" : "R142" };
  });
}
// the local stations between two express stops (from a local trip of the same line): the express passes them
function LOCAL_PASS(D, t, st, a, b) { const ids = new Set(st.slice(a, b + 1).map(s => s.stop)), o = []; for (const k of ["634", "633", "632", "630", "628", "627"]) { const i = D.stops.findIndex(s => s[0] === k); if (i >= 0 && !ids.has(i)) o.push(i); } return o; }

const PHONE_END = { wB: 28, wF: .76 };                          // a phone's lane is tall and narrow: the end shot looks further ahead, wider, so the front stays in
// draw both lanes into one canvas: box = [x, y, w, h] CSS px; sec = the clock's second (service day)
export function drawRace(g, box, lanes, sec, o) {
  const [x, y, w, h] = box, gap = 8, lh = (h - gap) / 2;
  lanes.forEach((L, i) => {
    const tt = sec - L.t.dep + L.t.x, m = L.mot.at(tt), k = m.stop, end = L.mot.arriveEnd; if (tt < end) L._arr = 0; else if (!L._arr) L._arr = o.now || 1;
    const u = tt < end ? 0 : o.calm ? 1 : Math.max(0, Math.min(1, ((o.now || 0) - L._arr - 500) / 2000)), wide = u * u * (3 - 2 * u);
    const top = y + (i ? lh + gap : 0);
    g.save(); g.beginPath(); g.rect(x, top, w, lh); g.clip(); g.translate(x, top);
    drawLane(g, w, lh, { path: L.path, theme: o.dark ? "dark" : "light", rate: o.rate, train: { type: L.type, route: L.route, colour: GREEN, cars: 10, s: m.s, v: m.v, doors: m.doors, side: k >= 0 ? L.side[k] : 0 }, tracks: L.tracks, platforms: L.platforms, columns: L.columns, cam: { wide, ...(o.small ? PHONE_END : {}), ...o.cam } });
    g.restore(); label(g, L, m, x + (o.small ? 6 : 10), top + (o.small ? 6 : 10), o);
  });
}
// top left of a lane: the route's bullet, local or express, and what the train does now
function label(g, L, m, x, y, o) {
  const z = o.z, s = m.s - LEN / 2, pass = m.moving && L.platforms.find(p => p.pass && m.s > p.s0 + 20 && m.s - LEN < p.s1), k = m.stop, n = L.stops.length;
  const nx = L.stops.find(q => q.c + LEN / 2 > m.s + 1);
  const what = k === n - 1 && !m.moving ? z.carIn(L.stops[k].name, o.time(L.mot.arriveEnd - L.t.x + L.t.dep)) : k >= 0 && !m.moving ? (m.doors > .05 ? z.carAt : z.carStand)(L.stops[k].name) : pass ? z.carPass(pass.name) : nx ? z.carTo(nx.name) : "";
  const kind = L.route + "  " + (L.local ? z.s4local : z.s4exp);
  const k1 = o.small ? .84 : 1, f1 = Math.round(16 * k1), f2 = Math.round(14 * k1), r = 11 * k1, h = 48 * k1;
  g.save(); g.font = `${f1}px ${o.font}`; const w1 = 36 * k1 + g.measureText(L.local ? z.s4local : z.s4exp).width; g.font = `${f2}px ${o.font}`; const w = Math.max(w1, 10 * k1 + g.measureText(what).width) + 12;
  g.fillStyle = o.dark ? "rgba(15,18,24,.82)" : "rgba(246,241,230,.88)"; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill();
  g.beginPath(); g.arc(x + 18 * k1, y + 17 * k1, r, 0, 7); g.fillStyle = GREEN; g.fill(); g.fillStyle = "#fff"; g.font = `700 ${Math.round(14 * k1)}px Helvetica, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(L.route, x + 18 * k1, y + 17.5 * k1);
  g.textAlign = "left"; g.fillStyle = o.dark ? "#f1ece0" : "#191b26"; g.font = `${f1}px ${o.font}`; g.fillText(L.local ? z.s4local : z.s4exp, x + 36 * k1, y + 17 * k1); g.globalAlpha = .78; g.font = `${f2}px ${o.font}`; g.fillText(what, x + 10 * k1, y + 37 * k1); g.restore();
}
