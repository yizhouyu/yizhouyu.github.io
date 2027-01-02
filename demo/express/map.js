// The shared New York subway map: stations, camera, mouse and finger, zoom, station dots and their tip, a route and trains drawn
// along the tracks. Source: demos/_shared/nycmap/ (README.md); sync.py copies it unchanged into every demo that uses it — never edit a copy.
// Nothing here knows what a demo asks (reach, puzzles): those come in through the hooks h.*.
import * as E from "./engine.js?v=f2ea2d2e";

export const YAW = -0.506;                                         // Manhattan's avenues run up the page (north is 29 degrees to the right)

// what every page needs to know about the 444 stations (complexes)
export function stations(net, isDark = () => false) {
  const D = net.D, XY = D.stopXY, nC = net.nC, S = {};
  const cxXY = S.cxXY = new Float32Array(nC * 2); S.cxRoutes = []; S.cxName = D.complexes.map(c => c[0]);
  const rs = Array.from({ length: nC }, () => new Map());
  for (let i = 0; i < net.nT; i++) { const p = D.tripPat[i], r = D.patRoute[p]; for (let k = D.patOff[p]; k < D.patOff[p + 1]; k++) { const c = net.cof[D.patStops[k]]; rs[c].set(r, (rs[c].get(r) || 0) + 1); } }
  for (let k = 0; k < nC; k++) {
    let x = 0, y = 0; const m = D.complexes[k][1]; for (const s of m) { x += XY[2 * s]; y += XY[2 * s + 1]; } cxXY[2 * k] = x / m.length; cxXY[2 * k + 1] = y / m.length;
    S.cxRoutes.push([...rs[k]].filter(([, n]) => n >= 4).map(([r]) => r).sort((a, b) => a - b));
  }
  S.weight = rs.map(m => { let n = 0; for (const v of m.values()) n += v; return n; });
  S.routeName = r => D.routes[r][1].replace(/^6X$/, "6").replace(/^7X$/, "7").replace(/^FX$/, "F");
  S.letters = list => { const seen = new Set(); const up = c => isDark() && c.toUpperCase() === "08179C" ? "5B74FF" : c; return list.map(r => [S.routeName(r), D.routes[r][2]]).filter(([n, c]) => !seen.has(n + c) && seen.add(n + c)).map(([n, c]) => `<i class="ln" style="--c:#${up(c)}">${n}</i>`).join(""); };
  { const n = {}; for (const c of S.cxName) n[c] = (n[c] || 0) + 1; S.twin = k => n[S.cxName[k]] > 1; }   // 125 St is four stations: then the lines say which
  S.tag = k => S.cxName[k].replace(/&/g, "&amp;") + (S.twin(k) ? ` <small class="tw">${[...new Set(S.cxRoutes[k].map(S.routeName))].join(" ")}</small>` : "");
  S.byId = id => { const s = D.stops.findIndex(x => x[0] === id); return s < 0 ? -1 : net.cof[s]; };
  S.idOf = cx => D.stops[D.complexes[cx][1][0]][0];
  S.dist = (a, b) => Math.hypot(cxXY[2 * a] - cxXY[2 * b], cxXY[2 * a + 1] - cxXY[2 * b + 1]);
  // a station where lines meet: more than one line letter, or more than one platform
  S.big = Array.from({ length: nC }, (_, k) => new Set(S.cxRoutes[k].map(S.routeName)).size > 1 || D.complexes[k][1].length > 1);
  // the two ends of every hop, the sideways shift of every stop and station (lines that run together are drawn apart)
  const hopEnds = S.hopEnds = new Uint16Array(net.nH * 2); { const C = net.C; for (let k = 0; k < C.n; k++) { const h = C.hop[k] >> 1; if (C.hop[k] & 1) { hopEnds[2 * h] = C.to[k]; hopEnds[2 * h + 1] = C.from[k]; } else { hopEnds[2 * h] = C.from[k]; hopEnds[2 * h + 1] = C.to[k]; } } }
  const stopOff = S.stopOff = new Float32Array(net.nS * 2), cxOff = S.cxOff = new Float32Array(nC * 2);
  { const n = new Float32Array(net.nS); for (let h = 0; h < net.nH; h++) for (const [i, s] of [[D.hopOff[h], hopEnds[2 * h]], [D.hopOff[h + 1] - 1, hopEnds[2 * h + 1]]]) { stopOff[2 * s] += D.hopOx[2 * i] / 40; stopOff[2 * s + 1] += D.hopOx[2 * i + 1] / 40; n[s]++; } for (let s = 0; s < net.nS; s++) if (n[s]) { stopOff[2 * s] /= n[s]; stopOff[2 * s + 1] /= n[s]; } for (let k = 0; k < nC; k++) { const m = D.complexes[k][1]; for (const s of m) { cxOff[2 * k] += stopOff[2 * s] / m.length; cxOff[2 * k + 1] += stopOff[2 * s + 1] / m.length; } } }
  // where a station's dot goes: on its own lines. Each platform (stop) sits where its lines pass, in the middle of the ones side by side,
  // with how far the outermost is (sw, in slot units); platforms that are drawn together become one dot, big enough to cover their lines.
  const ends = Array.from({ length: net.nS }, () => []); for (let h = 0; h < net.nH; h++) { ends[hopEnds[2 * h]].push(D.hopOff[h]); ends[hopEnds[2 * h + 1]].push(D.hopOff[h + 1] - 1); }
  const sw = S.stopSpread = new Float32Array(net.nS); for (let s = 0; s < net.nS; s++) for (const i of ends[s]) sw[s] = Math.max(sw[s], Math.hypot(D.hopOx[2 * i] / 40 - stopOff[2 * s], D.hopOx[2 * i + 1] / 40 - stopOff[2 * s + 1]));
  const nEnd = ends.map(e => e.length); let laySlot = -1, layMpp = -1;
  S.cl = Array.from({ length: nC }, () => []); S.main = new Float32Array(nC * 2);
  S.layout = (slot, mpp) => {                                     // world positions for this zoom (slot = metres between lines side by side)
    if (slot === laySlot && mpp === layMpp) return; laySlot = slot; layMpp = mpp;   // same zoom, same spread: reuse
    for (let k = 0; k < nC; k++) {
      const cl = []; for (const s of D.complexes[k][1]) { const x = XY[2 * s] + stopOff[2 * s] * slot, y = XY[2 * s + 1] + stopOff[2 * s + 1] * slot; cl.push({ x, y, r: sw[s] * slot, n: nEnd[s], s }); }
      for (let again = true; again && cl.length > 1;) { again = false; for (let i = 0; i < cl.length && !again; i++) for (let j = i + 1; j < cl.length; j++) { const a = cl[i], b = cl[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > a.r + b.r + 6 * mpp) continue;
        const f = b.n / (a.n + b.n || 1), x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, r = Math.max(Math.hypot(a.x - x, a.y - y) + a.r, Math.hypot(b.x - x, b.y - y) + b.r); cl[i] = { x, y, r, n: a.n + b.n, s: a.n >= b.n ? a.s : b.s }; cl.splice(j, 1); again = true; break; } }
      let m = cl[0]; for (const c of cl) if (c.n > m.n) m = c; S.cl[k] = cl; S.main[2 * k] = m.x; S.main[2 * k + 1] = m.y;
    }
  };
  // the ends of every line: each always has its dot (a pattern that carries at least a sixth of its route's trips)
  S.term = new Uint8Array(nC); { const n = new Map(); for (let i = 0; i < net.nT; i++) { const p = D.tripPat[i]; n.set(p, (n.get(p) || 0) + 1); } const top = new Map(); for (const [p, c] of n) { const r = D.patRoute[p]; top.set(r, Math.max(top.get(r) || 0, c)); }
    for (const [p, c] of n) if (c >= top.get(D.patRoute[p]) / 6) { S.term[net.cof[D.patStops[D.patOff[p]]]] = 1; S.term[net.cof[D.patStops[D.patOff[p + 1] - 1]]] = 1; } }
  return S;
}

// h: { el, net, G() (the renderer), cxPos(k) -> [x, y, hidden], free() -> [x0, y0, x1, y1] the part of the window the map may use,
//      poke() redraw, pt(hop, u, out) a point on a hop (default: the track), canPan(), canZoom(), onDown(e), onTap(x, y, type),
//      pin: { test(x, y, type), move(x, y), end() } dragging something on the map, onMoved(), onKey(e) -> handled,
//      dotsOn() -> whether station dots are drawn, tip(k) -> html or "" (no tip), onHover(k) }
export function makeMap(h, st) {
  const { net, el } = h, D = net.D, nC = net.nC, $ = s => document.querySelector(s), G = () => h.G();
  const cam = { x: 0, y: 2500, mpp: 46, yaw: YAW, pitch: 0, ox: 0, oy: 0 }, goal = { ...cam }, m = { cam, goal, hover: -1, moved: false };
  m.clamp = () => { goal.mpp = Math.max(2.5, Math.min(120, goal.mpp)); goal.x = Math.max(-26000, Math.min(24000, goal.x)); goal.y = Math.max(-30000, Math.min(26000, goal.y)); };
  m.look = o => { Object.assign(goal, o); h.poke(); };
  m.setMoved = () => { if (!m.moved) { m.moved = true; h.onMoved?.(); } };
  // the camera eases to its goal; k = how much of the way this frame
  m.step = k => { let mv = false; for (const q of ["x", "y", "mpp", "yaw", "pitch", "ox", "oy"]) { const d = goal[q] - cam[q], eps = q === "yaw" || q === "pitch" ? 1e-4 : q === "mpp" ? .01 : .4; if (Math.abs(d) > eps) { cam[q] += d * k; mv = true; } else cam[q] = goal[q]; } return mv; };

  // ---------- station dots: every station that can be pointed at has one; when they would crowd, the big ones first
  const shown = m.shown = new Uint8Array(nC), order = [...Array(nC).keys()].sort((a, b) => (st.term[b] - st.term[a]) || (st.big[b] - st.big[a]) || st.weight[b] - st.weight[a]);
  let dotKey = null, lastCam = [], gap = 0; const cell = new Map();
  const pts = k => h.pts ? h.pts(k) : [h.cxPos(k)];                // a station's dots (world x, y, and how far they must reach); [2] true = not drawn
  m.pts = pts; m.term = st.term;
  m.dots = () => {                                                // which dots, for this camera
    const g = G(); if (!g) return shown; const kk = h.dotsKey?.() ?? "", k6 = [cam.x, cam.y, cam.mpp, cam.yaw, cam.pitch, cam.ox, cam.oy, g.W, g.H];
    if (kk === dotKey && k6.every((v, i) => Math.abs(v - lastCam[i]) < 1e-6)) return shown; dotKey = kk; lastCam = k6; shown.fill(0); cell.clear(); const on = h.dotsOn ? h.dotsOn() : true; if (!on) return shown;
    gap = h.gap?.() ?? 9; const C = 12, bigOnly = cam.mpp > (h.bigAt?.() ?? 34), off = h.blocked?.() || [];   // far out: only where lines meet, and the ends of lines; never on a button or words
    for (const k of order) {
      if (bigOnly && !st.big[k] && !st.term[k]) continue; const p0 = h.cxPos(k); if (p0[2]) continue; const p = g.project(p0[0], p0[1]); if (p[0] < -20 || p[1] < -20 || p[0] > g.W + 20 || p[1] > g.H + 20) continue;
      if (off.some(b => p[0] > b[0] - 8 && p[0] < b[2] + 8 && p[1] > b[1] - 8 && p[1] < b[3] + 8)) continue;
      const cx = Math.floor(p[0] / C), cy = Math.floor(p[1] / C); let ok = true; if (!st.term[k]) for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) { const l = cell.get((cx + a) * 4096 + cy + b); if (l) for (const q of l) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < gap) { ok = false; break; } }
      if (!ok) continue; shown[k] = 1; const id = cx * 4096 + cy; if (!cell.has(id)) cell.set(id, []); cell.get(id).push(p);
    }
    return shown;
  };
  m.isShown = k => (m.dots(), shown[k] === 1);
  // the station under (x, y): only among the dots that are drawn (and whatever the page says can be pointed at as well: h.extra(k))
  m.near = (x, y, r, any) => { const g = G(); if (!g) return -1; if (!any) m.dots(); let best = r, bk = -1; m.nearAt = null; for (let k = 0; k < nC; k++) { if (!any && !shown[k] && !h.extra?.(k)) continue; for (const q of any ? [h.cxPos(k)] : pts(k)) { if (q[2]) continue; const p = g.project(q[0], q[1]), d = Math.max(0, Math.hypot(p[0] - x, p[1] - y) - (q[3] || 0)); if (d < best) { best = d; bk = k; m.nearAt = p; } } } m.nearK = bk; return bk; };

  // ---------- the tip: beside its dot, so that it is plain which station it speaks of
  const tip = $("#tip"); let tipT = 0;
  m.hideTip = () => { tip.hidden = true; if (m.hover !== -1) { m.hover = -1; h.onHover?.(-1); h.poke(); } };
  m.showTip = (k, hold) => {
    const html = h.tip ? h.tip(k) : st.cxName[k]; if (!html) return m.hideTip(); const g = G(), p0 = h.cxPos(k), p = g.project(p0[0], p0[1]);
    tip.innerHTML = html; tip.hidden = false; const w = tip.offsetWidth, ht = tip.offsetHeight, W = innerWidth, H = innerHeight, q = m.nearK === k && m.nearAt ? m.nearAt : p, g2 = 14;
    // beside its dot: right, then the other sides; never over the page's own words, names on the map or the lines being compared (h.avoid)
    const av = h.avoid?.() || { boxes: [], pts: [] }, R = q[0] + g2, Lx = q[0] - g2 - w, C = q[0] - w / 2, M = q[1] - ht / 2, B = q[1] + g2 + (hold ? 10 : 0), T = q[1] - ht - g2 - (hold ? 10 : 0);
    const cand = hold ? [[R, M], [C, B], [Lx, M], [R, B], [Lx, B], [C, T], [R, T], [Lx, T]] : [[R, M], [Lx, M], [C, B], [C, T], [R, B], [Lx, B], [R, T], [Lx, T]];
    let bx = null, bs = 1e18; cand.forEach(([x0, y0], i) => { const x = Math.max(6, Math.min(W - w - 6, x0)), y = Math.max(6, Math.min(H - ht - 6, y0)), r = [x, y, x + w, y + ht]; let sc = i * 60;
      if (q[0] > r[0] - 10 && q[0] < r[2] + 10 && q[1] > r[1] - 10 && q[1] < r[3] + 10) sc += 1e8;   // never over its own dot (or the finger)
      for (const b of av.boxes) sc += Math.max(0, Math.min(r[2], b[2]) - Math.max(r[0], b[0])) * Math.max(0, Math.min(r[3], b[3]) - Math.max(r[1], b[1])) * 40; for (const t of av.pts) if (t[0] > r[0] - 3 && t[0] < r[2] + 3 && t[1] > r[1] - 3 && t[1] < r[3] + 3) sc += 3000; if (sc < bs) { bs = sc; bx = [x, y]; } });
    const [x, y] = bx;
    tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    if (m.hover !== k) { m.hover = k; h.onHover?.(k); h.poke(); } clearTimeout(tipT); if (hold) tipT = setTimeout(m.hideTip, hold);
  };
  function hover(e) { if (e.pointerType === "touch" || h.noTip?.()) return; const k = m.near(e.clientX, e.clientY, 14); el.classList.toggle("hit", k >= 0); if (k < 0) return m.hideTip(); m.showTip(k); }

  // ---------- mouse and finger
  const drag = m.drag = { on: false, pts: new Map(), moved: 0, pin: false }; let last = null, pinch = 0;
  el.addEventListener("pointerdown", e => {
    h.onDown?.(e); if (!G()) return; el.setPointerCapture(e.pointerId); drag.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (drag.pts.size === 1) { drag.moved = 0; last = [e.clientX, e.clientY]; drag.pin = !!h.pin?.test(e.clientX, e.clientY, e.pointerType); } else { drag.pin = false; const [a, b] = [...drag.pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); last = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; drag.moved = 99; }
    if (e.pointerType !== "touch") m.hideTip();
  });
  m.zoomAt = (x, y, f, noMove) => { const p = G().unproject(x, y); const old = goal.mpp; goal.mpp *= f; m.clamp(); if (!p) return; const q = goal.mpp / old; if (noMove) return; goal.x = p[0] + (goal.x - p[0]) * q; goal.y = p[1] + (goal.y - p[1]) * q; m.clamp(); m.setMoved(); h.poke(); };
  el.addEventListener("pointermove", e => {
    if (!G()) return; if (!drag.pts.has(e.pointerId)) { hover(e); return; } drag.pts.set(e.pointerId, [e.clientX, e.clientY]);
    let x = e.clientX, y = e.clientY; if (drag.pts.size >= 2) { const [a, b] = [...drag.pts.values()]; x = (a[0] + b[0]) / 2; y = (a[1] + b[1]) / 2; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 10 && d > 10) { m.zoomAt(x, y, pinch / d, h.zoomFixed?.()); Object.assign(cam, { mpp: goal.mpp, x: goal.x, y: goal.y }); } pinch = d; }
    drag.moved += Math.abs(x - last[0]) + Math.abs(y - last[1]);
    if (drag.pin && drag.moved > 5) { el.classList.add("drag"); h.pin.move(x, y); last = [x, y]; return; }
    if (drag.moved > 7 && (!h.canPan || h.canPan())) { const a = G().unproject(last[0], last[1]), b = G().unproject(x, y); if (a && b) { goal.x += a[0] - b[0]; goal.y += a[1] - b[1]; m.clamp(); cam.x = goal.x; cam.y = goal.y; G().setCam(cam); m.setMoved(); h.poke(); } el.classList.add("drag"); }
    last = [x, y];
  });
  const up = e => {
    if (!drag.pts.has(e.pointerId)) return; drag.pts.delete(e.pointerId); el.classList.remove("drag"); if (drag.pts.size) { last = [...drag.pts.values()][0]; return; }
    if (drag.pin && drag.moved > 5) { drag.pin = false; h.pin.end(); return; } drag.pin = false;
    if (e.type === "pointerup" && drag.moved <= 7) h.onTap?.(e.clientX, e.clientY, e.pointerType);
  };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", e => { if (!G()) return; e.preventDefault(); if (h.canZoom && !h.canZoom()) return; m.zoomAt(e.clientX, e.clientY, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0032), h.zoomFixed?.()); }, { passive: false });
  el.addEventListener("pointerleave", e => { if (e.pointerType === "touch") return; m.hideTip(); h.onLeave?.(); });   // a finger leaves on every lift: its tip stays
  el.addEventListener("pointerenter", e => h.onEnter?.(e));
  el.addEventListener("touchend", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // no second, ghost click on whatever appears under the finger
  el.addEventListener("keydown", e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (d) { const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), u = goal.mpp * 70; goal.x += (c * d[0] - s * d[1]) * u; goal.y += (s * d[0] + c * d[1]) * u; m.clamp(); m.setMoved(); h.poke(); e.preventDefault(); }
    else if (e.key === "+" || e.key === "=") { goal.mpp /= 1.25; m.clamp(); m.setMoved(); h.poke(); } else if (e.key === "-") { goal.mpp *= 1.25; m.clamp(); m.setMoved(); h.poke(); } else h.onKey?.(e);
  });

  // ---------- a route and trains along the tracks
  const pt = (hop, u, out) => h.pt ? h.pt(hop, u, out) : E.hopPoint(net, hop, u, out);
  m.legPts = (l, f) => {                                          // every little piece of track a leg (one train from one stop to another) runs over; l.bare: on the track itself, not moved aside in a bundle of lines
    const p = D.tripPat[l.trip], s0 = D.patOff[p], s1 = D.patOff[p + 1]; let i = -1, j = -1; for (let k = s0; k < s1; k++) { if (i < 0 && D.patStops[k] === l.from) i = k; else if (i >= 0 && D.patStops[k] === l.to) { j = k; break; } }
    if (i < 0 || j < 0) return; const rgb = G().rgb, few = h.fewPts?.();
    if (l.via) { const c = rgb[D.hopCol[D.patHops[i] >> 1]], v = l.via, XY = D.stopXY, s0 = v.near(XY[2 * l.from], XY[2 * l.from + 1]), s1 = v.near(XY[2 * l.to], XY[2 * l.to + 1]), n = Math.max(2, Math.ceil((s1 - s0) / 25));   // l.via: drawn along this path instead ({at(s), near(x, y)}, metres)
      let a = v.at(s0, [0, 0, 0, 0]); a[2] = a[3] = 0; for (let q = 1; q <= n; q++) { const b = v.at(s0 + (s1 - s0) * q / n, [0, 0, 0, 0]); b[2] = b[3] = 0; f(a, b, c); a = b; } return; } for (let k = i; k < j; k++) { const hop = D.patHops[k], hh = hop >> 1, c = rgb[D.hopCol[hh]], n = few ? 4 : D.hopOff[hh + 1] - D.hopOff[hh]; let a = pt(hop, 0, [0, 0, 0, 0]); if (l.bare) a[2] = a[3] = 0; for (let q = 1; q <= n; q++) { const b = pt(hop, q / n, [0, 0, 0, 0]); if (l.bare) b[2] = b[3] = 0; if (a[0] < 9e6 && b[0] < 9e6) f(a, b, c); a = b; } }
  };
  m.legStops = l => {                                             // where a leg's stops are drawn when it runs on one side of its track
    if (l.via) { const p = D.tripPat[l.trip], o = [], XY = D.stopXY; let on = false; for (let k = D.patOff[p]; k < D.patOff[p + 1]; k++) { const s = D.patStops[k]; if (s === l.from) on = true; if (!on) continue; const q = l.via.at(l.via.near(XY[2 * s], XY[2 * s + 1]), [0, 0, 0, 0]); o.push([q[0], q[1], q[3] * l.side, -q[2] * l.side, s]); if (s === l.to) break; } return o; }
    const p = D.tripPat[l.trip], s0 = D.patOff[p], s1 = D.patOff[p + 1], o = []; let i = -1; for (let k = s0; k < s1; k++) { const s = D.patStops[k]; if (i < 0 && s === l.from) i = k; if (i < 0) continue; const end = s === l.to, hop = end ? D.patHops[k - 1] : D.patHops[k], a = pt(hop, end ? .97 : 0, [0, 0, 0, 0]), b = pt(hop, end ? 1 : .03, [0, 0, 0, 0]), x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y) || 1, q = end ? b : a, z = l.bare ? 0 : 1; o.push([q[0], q[1], q[2] * z + y / L * l.side, q[3] * z - x / L * l.side, s]); if (end) break; } return o;
  };
  // one train as a short stroke along its track: pushes it into a packer, returns [x, y, ox, oy, state]
  const _p = [0, 0, 0, 0], _q = [0, 0, 0, 0], _r = [0, 0, 0, 0], _e = [0, 0, 0, 0], _o = {};
  m.trainSeg = (i, x, push, len, alpha, width, side = 0, colour = null) => {
    const s = E.tripState(net, i, x, _o); if (!s) return null; const hh = s.hop >> 1, L = net.hopLen[D.hopOff[hh + 1] - 1] || 1, u = s.at ? s.u : .45 * s.u + .55 * s.u * s.u * (3 - 2 * s.u); let d = Math.min(.5, len / L / 2);
    const sh = h.segLen?.(hh); if (sh) d = sh;
    const a = Math.max(0, Math.min(1 - 2 * d, u - d)), b = a + 2 * d; pt(s.hop, a, _p); pt(s.hop, b, _q);
    const ddx = _q[0] - _p[0], ddy = _q[1] - _p[1], dl = Math.hypot(ddx, ddy) || 1, sd = [ddy / dl * side, -ddx / dl * side];
    if (push && _p[0] < 9e6) {                                    // along the track's own bends: one piece between each two of its points inside [a, b]
      const c = colour || G().rgb[D.hopCol[hh]], o0 = D.hopOff[hh], o1 = D.hopOff[hh + 1], us = [a];
      if (!h.fewPts?.()) { const k0 = o0 + 1, k1 = o1 - 1; if (s.hop & 1) { for (let k = k1 - 1; k >= k0; k--) { const v = 1 - net.hopLen[k] / L; if (v > a && v < b) us.push(v); } } else for (let k = k0; k < k1; k++) { const v = net.hopLen[k] / L; if (v > a && v < b) us.push(v); } }
      if (!colour && us.length > 9) { const k = Math.ceil((us.length - 1) / 8); for (let q = us.length - 1; q > 0; q--) if (q % k) us.splice(q, 1); }   // a train among hundreds: eight pieces at most
      us.push(b); _r[0] = _p[0]; _r[1] = _p[1]; _r[2] = _p[2]; _r[3] = _p[3];
      for (let q = 1; q < us.length; q++) { const e = q === us.length - 1 ? _q : pt(s.hop, us[q], _e); push.push(_r[0], _r[1], e[0], e[1], (_r[2] + sd[0]) * 40, (_r[3] + sd[1]) * 40, (e[2] + sd[0]) * 40, (e[3] + sd[1]) * 40, c[0], c[1], c[2], 255, width, alpha, 0); _r[0] = e[0]; _r[1] = e[1]; _r[2] = e[2]; _r[3] = e[3]; }
    }
    pt(s.hop, (a + b) / 2, _e); if (_e[0] > 9e6) { _e[0] = (_p[0] + _q[0]) / 2; _e[1] = (_p[1] + _q[1]) / 2; _e[2] = (_p[2] + _q[2]) / 2; _e[3] = (_p[3] + _q[3]) / 2; }
    return [_e[0], _e[1], _e[2] + sd[0], _e[3] + sd[1], s];       // the middle of the train, on the track
  };
  return m;
}
