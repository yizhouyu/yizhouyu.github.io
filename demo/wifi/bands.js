// 2.4 or 5 GHz? Six small things to do. Both bands are computed at the same time: the 5 GHz one by A.eng, the 2.4 GHz one by A.eng2.
import * as P from "./physics.js?v=4880184a";
import { clone, PLANS, raster, rg } from "./plans.js?v=4880184a";
import { toView, PAPER, INK } from "./ink.js?v=4880184a";
import { share, in1000 } from "./chapters.js?v=4880184a";

export const STEPS_N = 6, BAND_KS = [1, 2, 6], /* 2-1, 2-2, 2-3: the old 2-3, 2-4 and 2-5 links open 2-1 */ WALL_SET = ["drywall", "glass", "brick", "concrete", "door"], WIDTHS = [20, 40, 80, 160];
export const LANES = { 20: 234, 40: 468, 80: 980, 160: 1960 };                   // Wi-Fi 6 data sub-carriers
export const rate2 = (w) => 2 * LANES[w] * 10 * (5 / 6) / 13.6;                  // Mbit/s on the radio: 2 antennas, 1024-QAM 5/6, 13.6 us
export const BAND24 = [2400, 2483.5], BAND5 = [[5150, 5350], [5470, 5850]];      // MHz, United States, as open to Wi-Fi
export const CH24 = [1, 6, 11], CH5 = [42, 58, 106, 122, 138, 155];
export const ROW = 5, COL = 6, MINE = 14, OVEN = 0.5;                 // the apartment house; an oven is on the air half of the time (measured)
export const chOf = (i) => i === MINE ? 1 : (i * 2 + Math.floor(i / COL)) % 3, ch5Of = (i) => i === MINE ? 0 : (i * 5 + 1) % CH5.length; // which road each window's router uses
// every network on your channel is busy all the time and takes an equal turn
export function crowd(on, oven) {
  const of = { [MINE]: [chOf(MINE), 0] }; for (const i of on) of[i] = [chOf(i), ch5Of(i)]; const n24 = Object.values(of).filter((c) => c[0] === 1).length, n5 = Object.values(of).filter((c) => c[1] === 0).length; return { of, n24, n5, s24: P.EFFICIENCY * rate2(20) / n24 * (1 - (oven ? OVEN : 0)), s5: P.EFFICIENCY * rate2(80) / n5 };
}
// five situations in the concrete home: where the device is, what it needs (Mbit/s), and which band suits it
export const PLACES = [{ at: [1.4, 5.2], need: 15, right: "5", dev: "tv" }, { at: [9.6, 6.3], need: 3.8, right: "2.4", dev: "laptop" }, { at: [3.72, 0.45], need: 2, right: "2.4", only: "2.4", dev: "bell" }, { at: [3.5, 6.2], need: 3, right: "5", dev: "console" }, { at: [10.8, 6.6], need: 2, right: "2.4", dev: "speaker" }]; /* 3 and 4: old links only */
export const PLACES_HOME = "concrete", ASKED = [0, 1, 2]; // three questions in a row; old links with q=3 or q=4 still open that one
export const BOX = [4.4, 1.42]; // the router in its metal box by the door, as in the first question
export const HOUSE = [.35, .2, 10.7, 7.2], WALLBOX = [2.8, 1.92, 5.6, 3.84]; // what the two pictures show: the whole concrete home (with the doorbell and the balcony), or one wall
const SWAP_MS = 520, REVEAL_MS = 650;
export const pct = (x) => { const v = x * 100; return (v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, "")) + "%"; }; // 0.64 -> 64%, 0.0028 -> 0.3%
export const thick = (m) => P.WALLS[m].layers.reduce((a, l) => a + l[1], 0); // metres of material

export function createBands(A) {
  const { S } = A, el = A.el, empty = () => clone({ walls: [], feats: [], boxes: [], labels: [] }); let dots = null, lastK4 = 0;
  const sc = () => S.sc, b = () => A.t.bands;
  function scene(k) {
    if (k === 1) return { plan: clone(PLANS.concrete), view: null, router: [...BOX], phone: [1.85, 5.6], main: "phone", dual: { mode: "twin", crop: HOUSE }, rooms: 1 }; /* the phone starts at the living room's left, so its label leaves the Study's number free */
    if (k === 2) { const plan = empty(); plan.walls.push({ m: "drywall", x1: 5.6, y1: .1, x2: 5.6, y2: 7.58 }); return { plan, view: [...WALLBOX], router: [3.9, 3.84], phone: [-5, -5], main: "wall", dual: { mode: "twin", crop: WALLBOX }, tried: ["drywall"] }; }
    if (k === 3) { const plan = empty(); for (const [x, m] of [[3.3, "drywall"], [5.4, "brick"], [7.6, "concrete"]]) plan.walls.push({ m, x1: x, y1: .1, x2: x, y2: 7.58 }); return { plan, view: [.9, .86, 9.8, 5.96 * 9.8 / 8.69], router: [1.9, 3.84], phone: [2.8, 3.84], main: "phone", dual: { mode: "py", at: .5 }, curve: [], rail: 3.84 }; }
    if (k === 4) return { plan: empty(), view: null, router: [-9, -9], phone: [-5, -5], main: "road", still: 1, width: 20, tried: [20] };
    if (k === 5) return { plan: empty(), view: null, router: [-9, -9], phone: [-5, -5], main: "windows", still: 1, on: [], oven: 0 };
    return { plan: clone(PLANS.concrete), view: null, router: [...BOX], phone: [...PLACES[0].at], main: null, dual: { mode: "twin", crop: HOUSE }, i: 0, j: 0, seq: [...ASKED], picks: [], rooms: 1 };
  }
  function enter(k, q) {
    if (!BAND_KS.includes(k)) k = 1; const s = { k, stage5: 1, band: "5", won: false, held: 0, ...scene(k) }; if (s.view && k === 3) { s.view = [.9, 3.84 - 9.8 * P.H0 / P.W0 / 2, 9.8, 9.8 * P.H0 / P.W0]; }
    if (q) { if (k === 2 && WALL_SET.includes(q)) { s.plan.walls[0].m = q; s.tried = [q]; } if (k === 3) { const v = parseFloat(q); if (v > 2 && v < 10.6) s.phone = [v, 3.84]; } if (k === 4 && WIDTHS.includes(+q)) { s.width = +q; s.tried = [+q]; } if (k === 5) { const m = parseInt(q, 36); if (Number.isFinite(m)) s.on = [...Array(ROW * COL).keys()].filter((i) => i !== MINE && Math.floor(m / 2 ** i) % 2); } if (k === 6) { const i = parseInt(q); if (i === 5) { s.i = 5; s.j = s.seq.length; } if (i >= 0 && i < 5) { if (!s.seq.includes(i)) s.seq = [i]; s.j = s.seq.indexOf(i); s.i = i; s.phone = [...PLACES[i].at]; } } }
    return s;
  }
  function state() { const s = sc(); return s.k === 1 ? "" : s.k === 2 ? s.plan.walls[0].m : s.k === 3 ? s.phone[0].toFixed(2) : s.k === 4 ? String(s.width) : s.k === 5 ? s.on.reduce((m, i) => m + 2 ** i, 0).toString(36) : String(s.i >= 5 ? s.seq[s.seq.length - 1] : s.i); }
  const win = (v) => { const s = sc(); s.say = v || {}; const first = !s.won; s.won = true; const t = b().steps[s.k - 1].aft(s.say); if (first) { A.bandDone(s.k); A.panel(); } A.say(t, 1); };

  // ---------- text column
  function bars2(rows, max, unit) { // rows: [name, v5, v24]
    const d = el("div", "mat two5"); d.append(el("small", "", unit)); for (const [name, a, c, on] of rows) { const r = el("div", on ? "on" : ""); if (name) r.append(el("span", "", name)); else r.classList.add("solo"); const bx = el("div", "pair"); for (const [cls, v, tx] of [["f5", a, b().b5], ["f24", c, b().b24]]) { const l = el("div", cls), u = el("u"); u.style.backgroundSize = (v == null ? 0 : Math.max(.6, 100 * v / max)) + "% 100%"; l.append(el("i", "", tx), u, el("b", "", v == null ? "" : unit === b().per ? in1000(v / 1000) : A.fmt(v))); bx.append(l); } r.append(bx); d.append(r); } return d;
  }
  function panel(X, R) {
    const s = sc(), B = b(), st = B.steps[s.k - 1]; if (!s.won && st.goal) { const gl = el("p", "goal", st.goal(s)); gl.id = "goal"; X.append(gl); }
    if (s.k === 2) { const g = el("div", "seg mats" + (s.won ? " done" : "")); g.setAttribute("role", "group"); if (s.won) { const h = el("p", "mhead"); h.append(el("span", "", B.sumT), el("b", "c5", B.b5), el("b", "c24", B.b24)); X.append(h); } for (const m of WALL_SET) { const q = A.btn("", "", () => setWall(m)), nm = el("span", "nm", A.t.mats[m]); nm.append(el("small", "", size(m))); q.append(nm); if (s.won) { const pp = el("span", "pp"); pp.append(el("b", "c5", pct(share(m, "5"))), el("b", "c24", pct(share(m, "2.4")))); q.append(pp); } q.dataset.m = m; q.setAttribute("aria-pressed", s.plan.walls[0].m === m); g.append(q); } X.append(g); }
    if (s.k === 3) { const c = el("canvas"); c.id = "walk"; X.append(c); const l = el("div", "tl"); l.innerHTML = `<span class="k5">${B.b5} <b id="w5"></b></span><span class="k24">${B.b24} <b id="w24"></b></span>`; X.append(l); drawWalk(); }
    if (s.k === 4) { const g = el("div", "seg four"); for (const [n, w] of [20, 40, 80].entries()) { const q = A.btn("", B.wide[n], () => setWidth(w)); q.dataset.w = w; q.setAttribute("aria-pressed", s.width === w); g.append(q); } X.append(g, bars2([["", rate2(s.width) * P.EFFICIENCY, rate2(20) * P.EFFICIENCY, 1]], rate2(80) * P.EFFICIENCY, B.lanes)); }
    if (s.k === 5) { const c = crowd(s.on, s.oven); X.append(bars2([["", c.s5, c.s24, 1]], rate2(80) * P.EFFICIENCY, B.left)); X.append(el("p", "fine", s.last != null && s.on.includes(s.last) && chOf(s.last) !== 1 ? B.other(CH24[chOf(s.last)]) : B.share(c.n24, c.n5))); const ch = el("div", "chips"); for (const [k, tx] of [["oven", B.oven]]) { const q = A.btn("", tx, () => { s[k] = s[k] ? 0 : 1; redraw(); checkCrowd(); A.panel(); }); q.setAttribute("aria-pressed", !!s[k]); q.dataset.k = k; ch.append(q); } const all = A.btn("", s.on.length ? B.none : B.all, () => { s.on = s.on.length ? [] : [...Array(ROW * COL).keys()].filter((i) => i !== MINE); checkCrowd(); redraw(); A.panel(); }); all.dataset.k = "all"; ch.append(all); X.append(ch); X.append(el("p", "fine", B.model)); }
    if (s.k === 6) choosePanel(X);
  }
  const size = (m) => { const t = thick(m); return t < .01 ? Math.round(t * 1000) + b().mm : Math.round(t * 100) + b().cm; };
  function choosePanel(X) {
    const s = sc(), B = b(), i = s.i, AC = document.getElementById("acts"); AC.querySelector("#nextq")?.remove(); if (i >= 5) { const u = el("ul", "take"); for (const tx of B.end) u.append(el("li", "", tx)); X.append(u); if (B.endFine) X.append(el("p", "fine", B.endFine)); return; }
    const p = PLACES[i], pick = s.picks[i], q = B.places[i]; X.append(el("p", "situ", `${s.j + 1} / ${s.seq.length}  ${q.q}`)); const g = el("div", "seg wide"); for (const bd of ["5", "2.4"]) { const c = A.btn("", bd === "5" ? B.net5 : B.net24, () => choose(bd)); c.append(el("small", "", bd === "5" ? B.b5 : B.b24)); c.dataset.pick = bd; c.setAttribute("aria-pressed", pick === bd); if (pick) c.disabled = true; g.append(c); } X.append(g);
    if (pick) { const ok = pick === p.right, v = el("p", "verdict" + (ok ? " ok" : "")); v.append(el("b", "", ok ? B.yes : B.no(p.right === "5" ? B.net5 : B.net24)), document.createTextNode(q.why)); X.append(v); AC.prepend(A.btn("solid", A.t.next, () => { /* in the row of Next buttons: on a phone it stays at the bottom like the others */ s.j++; s.i = s.j < s.seq.length ? s.seq[s.j] : 5; if (s.i < 5) { s.phone = [...PLACES[s.i].at]; S.phone = s.phone; } s.reveal = null; s.m5 = s.m24 = null; if (s.i >= 5) { win({ n: s.seq.filter((j) => s.picks[j] === PLACES[j].right).length }); } A.panel(); A.place(true); A.saveHash(); }, "nextq")); }
  }
  function choose(bd) { const s = sc(), p = PLACES[s.i]; if (s.picks[s.i]) return; s.picks[s.i] = bd; s.m5 = P.mbps(S.areaDb ?? -120, "5"); s.m24 = P.mbps(S.area2 ?? -120, "2.4"); s.reveal = performance.now(); A.touched(); A.panel(); A.ink(); const v = document.querySelector(".verdict"); if (v && matchMedia("(orientation: portrait) and (max-width: 900px)").matches) requestAnimationFrame(() => v.scrollIntoView({ block: "nearest", behavior: A.calm ? "auto" : "smooth" })); /* phone: the two lines of why sit just above the Next bar */ }
  function setWall(m) { // the waves meet the new wall at once; only the drawing shows the old one going and the new one coming
    const s = sc(), w = s.plan.walls[0]; if (w.m === m) return; const from = w.m; w.m = m; if (!s.tried.includes(m)) s.tried.push(m); s.swap = A.calm ? null : { from, to: m, t: performance.now() }; s.held = 0; A.touched(); A.walls(); A.panel(); A.saveHash(); }
  const nextWall = () => setWall(WALL_SET[(WALL_SET.indexOf(sc().plan.walls[0].m) + 1) % WALL_SET.length]);
  function moveWall(x) { const w = sc().plan.walls[0]; x = Math.max(4.7, Math.min(7.6, x)); w.x1 = w.x2 = x; A.walls(); }
  function setWidth(w) { const s = sc(); s.width = w; if (!s.tried.includes(w)) s.tried.push(w); dots = null; A.touched(); if (w >= 80) s.won || win({}); A.panel(); A.saveHash(); }
  function checkCrowd() { const s = sc(), c = crowd(s.on, s.oven), v = { n: s.on.length, a: c.n24 - 1, x: A.fmt(c.s24), y: A.fmt(c.s5) }; if (c.s24 <= 40 && !s.won) win(v); else if (s.last != null && s.on.includes(s.last) && chOf(s.last) !== 1) A.say(b().other(CH24[chOf(s.last)]), 1); else if (s.on.length) { s.say = v; A.say(b().steps[4].aft(v), 1); } else A.say(s.won ? b().steps[4].aft({ n: 0, a: 0, x: A.fmt(c.s24), y: A.fmt(c.s5) }) : b().steps[4].say, 0); }
  function toggle(i) { const s = sc(); if (i === MINE) return; s.last = i; s.on = s.on.includes(i) ? s.on.filter((x) => x !== i) : [...s.on, i]; A.touched(); A.panel(); checkCrowd(); A.saveHash(); }

  // ---------- what happens over time
  function tick(dt) {
    const s = sc(); if (!s || !s.stage5) return;
    if (s.k === 1) { const k = S.rooms.findIndex((r) => r.key === "bed1"); if (k >= 0 && s.moved && S.vals2.length && A.roomIdx(S.phone) === k && !A.dragging()) { s.held += dt; const a = A.twinNum("5"), c = A.twinNum("2.4"); if (s.held > 500 && a && c) { const v = { a: a.text, b: c.text }; if (!s.won || v.a !== s.say.a || v.b !== s.say.b) win(v); } } else s.held = 0; }
    if (s.k === 2 && s.plan.walls[0].m === "concrete" && !s.swap && !A.dragging()) { s.held += dt; if (s.held > 700 && !s.won) win(wallV()); }
    if (s.k === 3 && A.eng.n > 2200 && S.areaDb != null && S.area2 != null) { const x = Math.round((S.phone[0] - 1.9) / .14); const m5 = P.mbps(S.areaDb, "5"), m24 = P.mbps(S.area2, "2.4"); s.curve[x] = [m5, m24]; s.now = [m5, m24]; drawWalk(); if (m24 > 1.15 * m5 && A.eng.n > 2400) { s.held += dt; if (!s.flip) s.flip = S.phone[0]; if (s.held > 500 && !s.won) win({ x: Math.round(P.mbps(-30, "5") / P.mbps(-30, "2.4")), a: A.fmt(m24), b: A.fmt(m5) }); } else s.held = 0; }
  }
  const wallV = () => { const p5 = pct(share("concrete", "5")), p24 = pct(share("concrete", "2.4")); return { p5, p24, x: Math.round(parseFloat(p24) / parseFloat(p5)) /* as the reader would divide the two numbers shown */, lo: pct(Math.min(...WALL_SET.filter((m) => m !== "concrete").flatMap((m) => [share(m, "5"), share(m, "2.4")]))) }; };
  function frame(now, dt) { // moving things
    const s = sc(); if (S.dual && S.dual.goal != null) { const d = S.dual.goal - S.dual.at, e = 1 - Math.exp(-dt / 160); if (Math.abs(d) < .002) { S.dual.at = S.dual.goal; S.dual.goal = null; } else S.dual.at += d * e; A.ink(); }
    if (!s || !s.stage5) return; if (s.swap) { if (A.calm || now - s.swap.t > SWAP_MS) s.swap = null; A.ink(); } if (s.k === 6 && s.reveal && now - s.reveal < REVEAL_MS + 60) A.ink();
    if (s.slide) { const k = Math.min(1, (now - s.slide.t) / 420), e = 1 - (1 - k) ** 3; moveWall(s.slide.from + (5.6 - s.slide.from) * (A.calm ? 1 : e)); if (k >= 1 || A.calm) s.slide = null; A.ink(); }
    if ((s.k === 4 || s.k === 5) && (!A.calm || s.dirty !== false)) { if (now - lastK4 > 30) { lastK4 = now; s.dirty = false; redraw(now); } }
  }
  function redraw(now = performance.now()) { if (!A.box.w || A.box.w < 60) return; const c = A.inkCanvas(), g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); (sc().k === 4 ? road : house)(g, A.box.w, A.box.h, A.calm ? 0 : now / 1000); }

  // ---------- 4: the roads, one line for every lane
  function road(g, W, H, time) {
    const s = sc(), B = b(), m = Math.max(26, W * .05), f = A.font, small = W < 500, fs = small ? 12.5 : 15; g.textBaseline = "middle";
const lab = (tx, x, y, al = "left", c = "#f3f5f3") => { g.font = `${fs}px ${f}`; g.textAlign = al; g.fillStyle = c; g.fillText(tx, x, y); }, sel = s.width;
    // the two roads in use
    const top = H * .1, bot = H - m * .8, mid = (top + bot) / 2, maxH = bot - top - (small ? 46 : 54), unit = maxH / (80 + 20); const h24 = Math.max(6, 20 * unit), h5 = sel * unit; const yA = top + (small ? 16 : 20), yB = yA + h24 + (small ? 30 : 36);
    lab(`${B.b24}: ${A.fmt(rate2(20) * P.EFFICIENCY)} Mbps`, m, yA - 12); lab(`${B.b5}: ${A.fmt(rate2(sel) * P.EFFICIENCY)} Mbps`, m, yB - 12); for (const [y, h, n, seed] of [[yA, h24, LANES[20], 1], [yB, h5, LANES[sel], 2]]) lanes(g, m, y, W - 2 * m, h, n, time, seed);
  }
  function lanes(g, x, y, w, h, n, time, seed) { // one thin line per lane, packets of light running along each
    g.fillStyle = "rgba(9,34,74,.95)"; g.fillRect(x, y, w, h); const lh = h / n, show = Math.min(n, Math.round(h * A.dpr * .9)), step = n / show, lw = Math.max(.5, Math.min(1.3, h / show * .7)); g.lineWidth = lw; g.strokeStyle = "rgba(120,180,220,.16)"; g.beginPath(); for (let i = 0; i < show; i++) { const yy = y + (i * step + .5) * lh; g.moveTo(x, yy); g.lineTo(x + w, yy); } g.stroke();
    const rnd = (k) => { const v = Math.sin(k * 12.9898 + seed * 7.1) * 43758.5453; return v - Math.floor(v); }, parts = [[1, .30], [.62, .5], [.3, .95]];
    for (const [f, al] of parts) { g.strokeStyle = `rgba(226,243,252,${al})`; g.beginPath(); for (let i = 0; i < show; i++) { const k = Math.round(i * step), yy = y + (i * step + .5) * lh, L = 26 + 46 * rnd(k + 3), gap = 130 + 190 * rnd(k + 7), p = (time * (95 + 50 * rnd(k + 1)) + rnd(k) * gap) % gap; for (let xx = x - gap + p; xx < x + w; xx += gap) { const v = Math.min(x + w, xx + L), u = Math.max(x, xx + L * (1 - f)); if (v > u) { g.moveTo(u, yy); g.lineTo(v, yy); } } } g.stroke(); }
    g.strokeStyle = "rgba(243,245,243,.8)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.stroke();
  }
  // ---------- 5: an apartment house, every lit window a router
  function grid(W, H) { const m = Math.max(24, W * .05), top = m + (W < 500 ? 34 : 30), bot = H - m - 14, cols = W < H ? ROW : COL, rows = W < H ? COL : ROW; return { m, top, cw: (W - 2 * m) / cols, ch: (bot - top) / rows, cols, rows, bot }; }
  const cell = (i, G) => G.cols === COL ? [i % COL, Math.floor(i / COL)] : [Math.floor(i / COL), COL - 1 - i % COL];
  function house(g, W, H, time) {
    const s = sc(), B = b(), G = grid(W, H), c = crowd(s.on, s.oven), f = A.font, small = W < 500; g.strokeStyle = "rgba(243,245,243,.85)"; g.lineWidth = 1.4; g.strokeRect(G.m, G.top, W - 2 * G.m, G.bot - G.top); g.lineWidth = .7; for (let r = 1; r < G.rows; r++) { g.beginPath(); g.moveTo(G.m, G.top + r * G.ch); g.lineTo(W - G.m, G.top + r * G.ch); g.stroke(); } g.lineWidth = 2.4; g.beginPath(); g.moveTo(G.m - 8, G.top); g.lineTo(W - G.m + 8, G.top); g.stroke(); g.font = `${small ? 13 : 15}px ${f}`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = PAPER; g.fillText(B.houseT, G.m, G.top - 16, W - 2 * G.m);
    const turn = [0, 1, 2].map((ch) => { const L = Object.keys(c.of).map(Number).filter((i) => c.of[i][0] === ch).sort((p, q) => p - q); return L.length ? L[Math.floor(time * 2.2 + ch * .37) % L.length] : -1; });
    for (let i = 0; i < ROW * COL; i++) { const [cx, cy] = cell(i, G), x = G.m + (cx + .5) * G.cw, y = G.top + (cy + .5) * G.ch, w = G.cw * .52, h = G.ch * .58, lit = c.of[i], talk = lit && turn[lit[0]] === i; g.fillStyle = lit ? (talk ? "#eaf6fc" : lit[0] === 1 ? "#4f9bd0" : "#3a5d80") : "rgba(8,30,66,.85)"; g.fillRect(x - w / 2, y - h / 2, w, h); if (lit && talk) { g.save(); g.globalAlpha = .3; g.strokeStyle = "#eaf6fc"; for (let r = 1; r < 4; r++) { const q = ((time * 1.4 + r / 3) % 1); g.globalAlpha = .4 * (1 - q); g.beginPath(); g.arc(x, y, Math.min(w, h) * (.5 + q * .8), 0, 7); g.stroke(); } g.restore(); }
      g.strokeStyle = i === MINE ? "#ff5f52" : "rgba(243,245,243,.75)"; g.lineWidth = i === MINE ? 3 : 1; g.strokeRect(x - w / 2, y - h / 2, w, h); g.beginPath(); g.lineWidth = .8; g.strokeStyle = lit ? "rgba(6,26,56,.35)" : "rgba(243,245,243,.35)"; g.moveTo(x, y - h / 2); g.lineTo(x, y + h / 2); g.stroke();
      if (!lit) { g.fillStyle = chOf(i) === 1 ? "rgba(243,245,243,.95)" : "rgba(243,245,243,.32)"; g.textAlign = "center"; g.font = `${Math.max(11, Math.min(20, h * .3))}px ${f}`; g.fillText(String(CH24[chOf(i)]), x, y + 1); if (chOf(i) === 1) { g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2; g.strokeRect(x - w / 2, y - h / 2, w, h); } }
      if (lit) { g.fillStyle = INK; g.textAlign = "center"; g.font = `${Math.max(12, Math.min(22, h * .34))}px ${f}`; g.fillText(String(CH24[lit[0]]), x, y + 1); } if (i === MINE) { g.fillStyle = "#ff8075"; g.font = `${small ? 11.5 : 13}px ${f}`; g.textAlign = "center"; g.fillText(B.you, x, y + h / 2 + 9); } }
    g.textAlign = "left"; g.font = `${small ? 11.5 : 13}px ${f}`; g.fillStyle = PAPER; if (s.oven) g.fillStyle = "#ff8075"; g.fillText(s.oven && small ? B.ovenOn : B.chan + (s.oven ? ".  " + B.ovenOn : ""), G.m, G.bot + 15);
  }
  function windowAt(X, Y) { const G = grid(A.box.w, A.box.h), cx = Math.floor((X - G.m) / G.cw), cy = Math.floor((Y - G.top) / G.ch); if (cx < 0 || cy < 0 || cx >= G.cols || cy >= G.rows) return -1; return G.cols === COL ? cy * COL + cx : cx * COL + (COL - 1 - cy); }
  // ---------- 3: the two speeds along the way
  function drawWalk() {
    const c = document.getElementById("walk"); if (!c) return; const s = sc(), d = A.dpr, w = Math.round(c.clientWidth * d) || 300, h = Math.round((c.clientHeight || 130) * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext("2d"), N = 62, x0 = 34 * d, X = (i) => x0 + i / N * (w - x0 - 6 * d), Y = (v) => h - 17 * d - Math.max(0, v) / 760 * (h - 24 * d), ink = A.css("--ink"), blue = A.css("--blue"); g.clearRect(0, 0, w, h); g.font = `${11 * d}px ${A.css("--b")}`; g.lineWidth = d; g.textBaseline = "middle"; for (const v of [0, 170, 720]) { g.strokeStyle = A.css("--hair"); g.beginPath(); g.moveTo(x0, Math.round(Y(v)) + .5); g.lineTo(w, Math.round(Y(v)) + .5); g.stroke(); g.fillStyle = A.css("--ink2"); g.textAlign = "right"; g.fillText(String(v), x0 - 6 * d, Y(v)); }
    g.textBaseline = "top"; g.setLineDash([2 * d, 3 * d]); g.strokeStyle = A.css("--hair"); for (const p of s.plan.walls) { const x = X((p.x1 - 1.9) / .14); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Y(0)); g.stroke(); g.textAlign = "center"; g.fillText(A.t.mats[p.m], x, Y(0) + 4 * d); } g.setLineDash([]);
    for (const [j, col, lw] of [[1, blue, 2.2], [0, ink, 2.2]]) { g.strokeStyle = col; g.lineWidth = lw * d; g.lineJoin = "round"; g.beginPath(); let pen = false, lastI = -9; for (let i = 0; i <= N; i++) { const q = s.curve[i]; if (!q) continue; const x = X(i), y = Y(q[j]); pen && i - lastI < 9 ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; lastI = i; } g.stroke(); }
    if (s.now) { const x = X((S.phone[0] - 1.9) / .14); for (const [v, col] of [[s.now[1], blue], [s.now[0], ink]]) { g.fillStyle = col; g.beginPath(); g.arc(x, Y(v), 4 * d, 0, 7); g.fill(); } const a = document.getElementById("w5"), q = document.getElementById("w24"); if (a) a.textContent = A.fmt(s.now[0]) + " " + A.t.mbps; if (q) q.textContent = A.fmt(s.now[1]) + " " + A.t.mbps; }
    if (s.flip) { const x = X((s.flip - 1.9) / .14); g.strokeStyle = A.css("--red"); g.lineWidth = 2 * d; g.beginPath(); g.arc(x, Y(130), 11 * d, 0, 7); g.stroke(); }
  }
  const lesson = () => { const s = sc(); if (s.won || !A.bandIsDone(s.k)) return null; const v = s.k === 2 ? wallV() : s.k === 4 ? {} : null; return v ? b().steps[s.k - 1].aft(v) : null; };
  // the loupe: half a metre beside the router, 5 GHz on its left, 2.4 GHz on its right, with a phone and a hand at the same scale
  const LP = () => { const W = A.box.w, p = A.portrait, s = p ? Math.max(70, W * .235) : Math.min(190, Math.max(104, W * .15)); return p ? { x: W * .14, y: A.box.h * .135, w: s, h: s } : { x: 34, y: A.box.h - s - 44, w: s, h: s }; }, LM = .44, LC = [3.55, 2.35];
  function loupe(w, h, k) { const L = LP(), px = Math.round(L.w * k), py = Math.round(L.h * k), y0 = Math.round(h - (L.y + L.h) * k), view = (i) => ({ x: LC[0] - LM / 2, y: LC[1] - LM / 2, w: LM, h: LM }); A.eng.draw(px, py, { at: [Math.round(L.x * k), y0], keep: 1, view: view(0), upright: 1 }); A.eng2.draw(px, py, { at: [Math.round((L.x + L.w) * k), y0], keep: 1, view: view(1), upright: 1 }); }
  function loupeInk(g, q) { const L = LP(), x = L.x * q, y = L.y * q, w = L.w * q, h = L.h * q, k = w / LM, fs = 12.5 * q; g.shadowBlur = 0; g.strokeStyle = PAPER; g.lineWidth = 2 * q; g.strokeRect(x, y, w * 2, h); g.lineWidth = 1.2 * q; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.stroke(); for (let i = 0; i < 2; i++) { const X = x + w * (i + .5); g.strokeStyle = "rgba(4,18,44,.95)"; for (const [lw, col] of [[4.4, "rgba(4,18,44,.9)"], [1.7, PAPER]]) { g.lineWidth = lw * q; g.strokeStyle = col; if (i) hand(g, X, y + h * .86, k); else { const pw = .072 * k, ph = .15 * k; g.beginPath(); g.roundRect(X - pw / 2, y + h * .86 - ph, pw, ph, .009 * k); g.stroke(); } } } g.font = `${fs}px ${A.font}`; g.textBaseline = "middle"; const lab = (tx, cx, cy) => { const tw = g.measureText(tx).width + 12 * q; g.fillStyle = "rgba(4,18,44,.88)"; g.fillRect(cx - tw / 2, cy - fs * .8, tw, fs * 1.6); g.fillStyle = PAPER; g.textAlign = "center"; g.fillText(tx, cx, cy); }; const sm = L.w < 110; lab(sm ? `5.7${A.t.cm}` : `${b().b5}  5.7${A.t.cm}`, x + w / 2, y + fs * .9); lab(sm ? `12.3${A.t.cm}` : `${b().b24}  12.3${A.t.cm}`, x + w * 1.5, y + fs * .9); if (!sm) { lab(b().phone15, x + w / 2, y + h + fs * .2); lab(b().hand9, x + w * 1.5, y + h + fs * .2); } }
  function hand(g, xh, y, k) { const u = .01 * k; g.beginPath(); g.moveTo(xh - 4.2 * u, y); g.lineTo(xh - 4.5 * u, y - 6 * u); for (const [fx, len] of [[-3.5, 14.6], [-1.35, 17.2], [.85, 18], [3, 16.6]]) { const a = xh + (fx - .92) * u, c = xh + (fx + .92) * u, ty = y - (len - .9) * u, by = y - 9.6 * u; g.lineTo(a, by); g.lineTo(a, ty); g.arc(xh + fx * u, ty, .92 * u, Math.PI, 0); g.lineTo(c, by); } g.lineTo(xh + 4.4 * u, y - 7.4 * u); g.lineTo(xh + 6.6 * u, y - 10.4 * u); g.arc(xh + 7.3 * u, y - 9.8 * u, .95 * u, Math.PI * 1.2, Math.PI * .25); g.lineTo(xh + 4.6 * u, y - 2.4 * u); g.lineTo(xh + 3.6 * u, y); g.closePath(); g.stroke(); }
  // ---------- the two pictures (5 GHz, 2.4 GHz)
  const ease = (k) => 1 - (1 - k) ** 3;
  function title(i) { const s = sc(), B = b(); return s && s.k === 6 ? (i ? `${B.net24} · ${B.b24}` : `${B.net5} · ${B.b5}`) : s && s.k === 1 ? (i ? `${B.b24} · ${B.ripple("12.3")}` : `${B.b5} · ${B.ripple("5.7")}`) : i ? B.b24 : B.b5; }
  function veil() { const s = sc(); if (!s || s.k !== 6 || s.i >= 5) return 0; if (!s.picks[s.i] || !s.reveal) return 1; return A.calm ? 0 : Math.max(0, 1 - (performance.now() - s.reveal) / REVEAL_MS); } // no waves before the pick: they would give the answer away
  function planFor() { // while the wall is swapped: the old one leaves downwards, the new one comes in from above (drawing only)
    const s = sc(); if (!s || s.k !== 2 || !s.swap) return S.plan; const e = ease(Math.min(1, (performance.now() - s.swap.t) / SWAP_MS)), x = s.plan.walls[0].x1, y0 = WALLBOX[1] - .1, y1 = WALLBOX[1] + WALLBOX[3] + .1, L = y1 - y0 + .1;
    return { ...S.plan, walls: [{ m: s.swap.from, x1: x, x2: x, y1: y0 + e * L, y2: y1 + e * L }, { m: s.swap.to, x1: x, x2: x, y1: y0 - (1 - e) * L, y2: y1 - (1 - e) * L }] };
  }
  const masks = {};
  function mask(dev, lit) { // lit: the room of the device; else every other room
    const key = dev + "|" + lit + "|" + S.map.length + "|" + S.rooms.length; if (masks.k !== S.map) { for (const q in masks) delete masks[q]; masks.k = S.map; } if (masks[key]) return masks[key];
    const G = rg(), nx = Math.round(P.W / G), ny = Math.round(S.map.length / nx), c = document.createElement("canvas"); c.width = nx; c.height = ny; const g = c.getContext("2d"), im = g.createImageData(nx, ny), col = lit ? [30, 80, 138] : [6, 24, 54];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const r = S.map[j * nx + i]; if (lit ? r === dev : r >= 0 && r !== dev) { const o = (j * nx + i) * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; } } g.putImageData(im, 0, 0); return masks[key] = c;
  }
  function under(g, p, v) { // 2-3: only the room of the device stays lit
    const s = sc(); if (!s || s.k !== 6 || s.i >= 5 || !S.map || S.map.length < 2) return; const ve = veil(), dev = A.roomIdx(S.phone), [x0, y0] = toView(0, 0, v), G = rg(), nx = Math.round(P.W / G), w = nx * G * v.k, h = Math.round(S.map.length / nx) * G * v.k;
    g.save(); g.imageSmoothingEnabled = true; if (ve > 0) { g.globalAlpha = ve; g.drawImage(mask(dev, 1), x0, y0, w, h); } g.globalAlpha = .55; g.drawImage(mask(dev, 0), x0, y0, w, h); g.restore();
  }
  function over(g, p, v, q, i) { // 2-2: the wall's name and thickness, and how much of the signal is left behind it
    const s = sc(); if (!s || s.k !== 2) return; const B = b(), m = s.plan.walls[0].m, f = A.font, sm = p.w < 420, e = s.swap ? ease(Math.min(1, (performance.now() - s.swap.t) / SWAP_MS)) : 1, [wx] = toView(s.plan.walls[0].x1, 0, v);
    const plate = (lines, cx, cy, al) => { g.save(); g.globalAlpha = al; let w = 0; for (const [tx, fs] of lines) { g.font = `${fs * q}px ${f}`; w = Math.max(w, g.measureText(tx).width); } const pad = 8 * q, hh = lines.reduce((a, [, fs]) => a + fs * 1.25 * q, 0) + pad * 1.2; let x = cx - w / 2 - pad; x = Math.max(p.x * q + 4 * q, Math.min((p.x + p.w) * q - w - 2 * pad - 4 * q, x)); g.fillStyle = "rgba(4,18,44,.88)"; g.fillRect(x, cy, w + 2 * pad, hh); g.fillStyle = PAPER; g.textAlign = "center"; g.textBaseline = "top"; let y = cy + pad * .7; for (const [tx, fs] of lines) { g.font = `${fs * q}px ${f}`; g.fillText(tx, x + pad + w / 2, y); y += fs * 1.25 * q; } g.restore(); };
    plate([[`${A.t.mats[m]}, ${size(m)}`, sm ? 12.5 : 14.5]], wx, p.y * q + 10 * q, e);
    const [bx] = toView(s.plan.walls[0].x1 + 1.45, 0, v), by = (p.y + p.h * .2) * q; plate([[B.leftT, sm ? 11 : 13], [pct(share(m, i ? "2.4" : "5")), sm ? 22 : 30]], bx, by, s.swap ? Math.max(0, e * 2 - 1) : 1);
  }
  function speeds() { // what each of the two phones says: the number of the room it is in
    const s = sc(); if (!s || !s.stage5) return null; const f = (q) => q ? { text: `${A.fmt(q.m)} ${A.t.mbps}`, n: q.n } : null;
    if (s.k === 1) { const i = A.roomIdx(S.phone), r = i >= 0 ? S.rooms[i] : null, nm = r ? A.roomName(r) : "", a = A.twinNum("5"), c = A.twinNum("2.4"), w = (q) => ({ text: nm ? nm + (q ? "\n" + q.text : "") : q ? q.text : "", n: q ? q.n : 0 }); /* the phone hides its room's name, so it says it */ return nm || (a && c) ? [w(a && c ? a : null), w(a && c ? c : null)] : null; }
    if (s.k === 6 && s.i < 5) { const B = b(), nm = B.places[s.i].n, p = PLACES[s.i], a = A.twinNum("5"), c = A.twinNum("2.4"); if (!s.picks[s.i]) return [{ text: nm, n: 0 }, { text: nm, n: 0 }]; const w = (q) => q ? { text: `${nm}\n${q.text}`, n: q.n } : { text: `${nm}\n…`, n: 0 }; return [p.only ? { text: `${nm}\n${B.no5}`, n: 0 } : w(a), w(c)]; }
    return null;
  }
  const device = () => { const s = sc(); return s && s.k === 6 && s.i < 5 ? PLACES[s.i].dev || null : null; };
  return { device, title, veil, planFor, under, over, speeds, loupeBox: LP, loupe, loupeInk, lesson, enter, state, panel, tick, frame, redraw, nextWall, setWall, moveWall, toggle, windowAt, setWidth, choose, drawWalk, cellCentre: (i) => { const G = grid(A.box.w, A.box.h), [x, y] = cell(i, G); return [G.m + (x + .5) * G.cw, G.top + (y + .5) * G.ch]; } };
}
