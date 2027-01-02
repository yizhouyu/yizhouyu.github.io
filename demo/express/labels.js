// Which names to write, and where. Useful anchors keep one place for a start and a camera, whatever the clock says; at most three names say how far you get now.
// No name ever lies on a track (ridden or not), a dot, the start plate or another name.
const ANCHORS = ["127", "R20", "D24", "719", "G14", "A15", "414", "229", "L08", "125", "631", "701", "D43", "A51", "A41", "G05", "G08", "R01", "A02", "L29", "R45", "601", "401", "247", "H11", "M18", "250", "A32", "120", "626", "H03", "A09", "D40", "G22", "142", "225", "A24"];
export function makeLabels(A) {
  const { net, D, E } = A, C = 3, ids = [...new Set(ANCHORS.map(A.byId).filter(k => k >= 0))], rank = new Map(ids.map((k, i) => [k, i])); let W = 0, H = 0, occ = null, base = null, key = "", plateAt = null, spots = new Map(), front = [], frontKey = "", dirs = new Map();
  const mark = (x0, y0, x1, y1) => { const a = Math.max(0, Math.floor(x0 / C)), b = Math.min(W - 1, Math.floor(x1 / C)), c = Math.max(0, Math.floor(y0 / C)), d = Math.min(H - 1, Math.floor(y1 / C)); if (b < a) return; for (let y = c; y <= d; y++) occ.fill(1, y * W + a, y * W + b + 1); };
  const free = (x0, y0, x1, y1) => { const a = Math.floor(x0 / C), b = Math.floor(x1 / C), c = Math.floor(y0 / C), d = Math.floor(y1 / C); if (a < 0 || c < 0 || b >= W || d >= H) return false; for (let y = c; y <= d; y++) for (let x = y * W + a, e = y * W + b; x <= e; x++) if (occ[x]) return false; return true; };
  // every piece of track in view, in pixels (in the minutes drawing: the ones within reach)
  const segs = [], prev = [0, 0];
  function lines(view, ridden) {
    segs.length = 0; const G = A.G, sl = G.cam.slot || 0, w = A.warp > .5, [X0, Y0, X1, Y1] = view, lim = A.S.lim * 60;
    const add = (q, p) => { if (Math.max(q[0], p[0]) > X0 && Math.min(q[0], p[0]) < X1 && Math.max(q[1], p[1]) > Y0 && Math.min(q[1], p[1]) < Y1) segs.push(p[0], p[1], q[0], q[1]); };
    for (let h = 0; h < net.nH; h++) {
      if (w) { const o = 4 * h; if (Math.min(A.hops[o + 1], A.hops[o + 3]) > lim) continue; const e = A.hopEndsPx(h); if (e) add([e[2], e[3]], [e[0], e[1]]); continue; }
      const o4 = 4 * h, t0 = A.hops[o4], t1 = A.hops[o4 + 1], u0 = A.hops[o4 + 2], u1 = A.hops[o4 + 3], a = D.hopOff[h], L = net.hopLen[D.hopOff[h + 1] - 1] || 1; if (ridden && Math.min(t0, u0) > lim) continue; let was = false;
      for (let i = a; i < D.hopOff[h + 1]; i++) { const f = net.hopLen[i] / L, on = !ridden || Math.min(t0 + (t1 - t0) * f, u0 + (u1 - u0) * (1 - f)) <= lim, p = D.hopPts[i] * 2, q = G.project(D.ptXY[p] + D.hopOx[2 * i] / 40 * sl, D.ptXY[p + 1] + D.hopOx[2 * i + 1] / 40 * sl); if (i > a && on && was) add(q, prev); prev[0] = q[0]; prev[1] = q[1]; was = on; }   // ridden: the part of a hop within reach, point by point
    }
    return segs;
  }
  const legs = () => { segs.length = 0; const G = A.G, sl = G.cam.slot || 0; for (const l of [...(A.legs || []), ...(A.legs2 || [])]) A.legPts(l, (a, b) => { const k = l.side || 0, x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y) || 1, u = y / L * k, v = -x / L * k, p = G.project(a[0] + (a[2] + u) * sl, a[1] + (a[3] + v) * sl), q = G.project(b[0] + (b[2] + u) * sl, b[1] + (b[3] + v) * sl); segs.push(p[0], p[1], q[0], q[1]); }); return segs; };
  const P = k => { const p = A.cxPos(k); return p[2] ? null : A.G.project(p[0], p[1]); };
  const inV = (p, v) => p && p[0] > v[0] + 10 && p[0] < v[2] - 10 && p[1] > v[1] + 10 && p[1] < v[3] - 10;
  const RN = [9, 14, 20, 28, 38, 50, 66, 84], RP = [15, 20, 26, 34, 44, 56, 70, 86, 104, 124, 150, 180, 215];
  function find(p, w, h, plate, old, must) {
    let best = null, bc = 1e9;
    const at = (d, a, bonus) => { const c = Math.cos(a), s = Math.sin(a), px = p[0] + c * d, py = p[1] + s * d, x = c > .35 ? px : c < -.35 ? px - w : px - w / 2, y = s > .75 ? py : s < -.75 ? py - h : py - h / 2; if (!free(x - 3, y - 2, x + w + 3, y + h + 2)) return; let hits = 0; if (d > 11) for (let q = plate ? 13 : 7; q < d; q += 3) if (occ[Math.floor((p[1] + s * q) / C) * W + Math.floor((p[0] + c * q) / C)]) hits++; const cost = d + hits * (plate || must ? 1.5 : 9) - bonus + (Math.abs(c) < .35 ? 5 : 0) + (c < -.35 ? -2 : 0); if (cost < bc) { bc = cost; best = { x, y, d, a }; } };
    if (old) at(old.d, old.a, plate ? 60 : 24); for (const d of plate || must ? RP : RN) { for (let i = 0; i < 16; i++) at(d, i * Math.PI / 8, 0); if (best && bc < d * .9) break; }
    if (!best && (plate || must)) { let m = 1e9; for (let y = C * 2; y + h < H * C; y += 6) for (let x = C * 2; x + w < W * C; x += 6) { const qx = Math.max(x, Math.min(x + w, p[0])), qy = Math.max(y, Math.min(y + h, p[1])), d = Math.hypot(qx - p[0], qy - p[1]); if (d < m && d > 12 && free(x - 3, y - 2, x + w + 3, y + h + 2)) { m = d; best = { x, y, d, a: Math.atan2(qy - p[1], qx - p[0]) }; } } }
    return best;
  }
  const take = (p, b, w, h) => { mark(b.x - 4, b.y - 3, b.x + w + 4, b.y + h + 3); for (let q = 5; q < b.d; q += 2) { const x = p[0] + Math.cos(b.a) * q, y = p[1] + Math.sin(b.a) * q; mark(x - 1, y - 1, x + 1, y + 1); } };
  const out = (k, text, p, b, w, h, plate) => ({ k, text, w, plate, box: [b.x, b.y, b.x + w, b.y + h], dot: p, lead: b.d > 11 ? [p[0] + Math.cos(b.a) * (plate ? 9 : 4.5), p[1] + Math.sin(b.a) * (plate ? 9 : 4.5), p[0] + Math.cos(b.a) * (b.d - 2), p[1] + Math.sin(b.a) * (b.d - 2)] : null });
  const text = k => A.cxName[k] + (A.twin(k) ? ` (${[...new Set(A.cxRoutes[k].map(A.routeName))].slice(0, 4).join(" ")})` : "");
  // o: view, n (most names), must [k…], only (just the musts), all (names whatever is reached), frozen (do not choose new frontier names)
  function place(g, o) {
    const { view, n, lim, font, lh, plate, boxes, space } = o, cx = A.S.cx, cam = A.G.cam, [X0, Y0, X1, Y1] = view; g.font = font;
    const nw = Math.ceil((X1 + 4) / C), nh = Math.ceil((Y1 + 4) / C), start = P(cx), okey = [cx, A.lang, A.phone(), cam.x.toFixed(0), cam.y.toFixed(0), cam.mpp.toFixed(2), cam.yaw.toFixed(3), cam.pitch.toFixed(2), cam.ox | 0, cam.oy | 0, A.warp > .5 ? A.S.m | 0 : A.warp, nw, nh, plate + "", o.only, !!o.names, o.must + "", boxes.map(b => b.map(v => v | 0)).join(";"), o.all].join();
    if (okey !== key) {
      const sameStart = key.split(",")[0] === cx + ""; if (!sameStart) dirs.clear(); key = okey; frontKey = ""; if (nw !== W || nh !== H || !occ) { W = nw; H = nh; occ = new Uint8Array(W * H); } else occ.fill(0);
      mark(0, 0, X0, Y1 + 9); mark(0, 0, X1 + 9, Y0); for (const b of boxes) mark(...b); if (o.dots) for (const d of o.dots()) mark(d[0] - d[2] - 1, d[1] - d[2] - 1, d[0] + d[2] + 1, d[1] + d[2] + 1);   // station dots (map.js)
      const pad = (cam.lw || 3) / 2 + 2.5, ink = s => { for (let i = 0; i < s.length; i += 4) { const dx = s[i + 2] - s[i], dy = s[i + 3] - s[i + 1], m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2)); for (let q = 0; q <= m; q++) { const x = s[i] + dx * q / m, y = s[i + 1] + dy * q / m; mark(x - pad, y - pad, x + pad, y + pad); } } }; ink(o.only && !o.names ? legs() : lines(view));
      spots.clear(); plateAt = null; mark(start[0] - 11, start[1] - 11, start[0] + 11, start[1] + 11);
      for (const k of o.must) { const p = P(k); if (p) mark(p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8); }
      if (plate) {                                                  // the full name if there is room close by, else a short word (the question above names the station)
        let [w, h, w2] = plate, b = find(start, w, h, true, dirs.get("start")), short = false; if (!b || b.d > 64) { const c = find(start, w2, h, true, dirs.get("start2")); if (c && (!b || c.d < b.d * .8)) { b = c; short = true; w = w2; } }
        if (!b) { const keep = occ; occ = new Uint8Array(W * H); mark(0, 0, X0, Y1 + 9); mark(0, 0, X1 + 9, Y0); for (const q of boxes) mark(...q); ink(lines(view, true)); mark(start[0] - 11, start[1] - 11, start[0] + 11, start[1] + 11); w = w2; short = true; b = find(start, w2, h, true, null); occ = keep; }
        if (b) { plateAt = { ...out(cx, "", start, b, w, h, true), short }; dirs.set(short ? "start2" : "start", b); take(start, b, w, h); }
      }
      const put = (k, must) => { const p = P(k); if (!inV(p, view) || k === cx && !o.names || spots.has(k)) return false; if (k === cx) return false; const t = o.names?.get(k) ?? text(k), w = g.measureText(t).width, b = find(p, w, lh, false, dirs.get(k), must); if (!b) return false; mark(p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5); take(p, b, w, lh); dirs.set(k, b); spots.set(k, { ...out(k, t, p, b, w, lh, false), must }); return true; };
      for (const k of o.must) put(k, !o.soft);
      if (!o.only) { const cap = o.all ? n : n + 5, apart = k => { const p = P(k); return inV(p, view) && Math.hypot(p[0] - start[0], p[1] - start[1]) > space * .5 && [...spots.keys()].every(q => { const r = P(q); return Math.hypot(p[0] - r[0], p[1] - r[1]) > space; }) && !covered(p); }; const covered = p => [plateAt, ...spots.values()].some(r => r && p[0] > r.box[0] - 7 && p[0] < r.box[2] + 7 && p[1] > r.box[1] - 7 && p[1] < r.box[3] + 7);
        const order = [...Array(net.nC).keys()].sort((a, b) => (rank.get(a) ?? 99) - (rank.get(b) ?? 99) || A.weight[b] - A.weight[a]); let c = 0; for (const k of order) { if (c >= cap) break; if (apart(k) && put(k, false)) c++; } }
      base = occ.slice();
    }
    const res = []; if (plateAt) res.push(plateAt); const musts = [...spots.values()].filter(r => r.must || o.names); res.push(...musts); if (o.only) return res;
    const reached = k => o.all || A.arrCx(k) <= lim, anchors = [...spots.values()].filter(r => !r.must && reached(r.k)), nf = o.all ? 0 : Math.min(3, Math.max(0, n - musts.length)); const main = anchors.slice(0, Math.max(0, n - musts.length - nf)), fk = okey + "|" + (A.S.m | 0) + "|" + lim;
    if (fk !== frontKey && !o.frozen) {                            // the farthest you get now, in each direction
      frontKey = fk; occ.set(base); const far = [], shownK = new Set([...musts, ...anchors].map(r => r.k)), best = new Array(8).fill(-1), bd = new Array(8).fill(0); let max = 0;
      for (let k = 0; k < net.nC; k++) { if (k === cx || !reached(k)) continue; const p = P(k); if (!inV(p, view)) continue; const d = Math.hypot(p[0] - start[0], p[1] - start[1]) * (shownK.has(k) ? 1.08 : 1) * (front.some(r => r.k === k) ? 1.06 : 1), s = Math.round(Math.atan2(p[1] - start[1], p[0] - start[0]) / Math.PI * 4 + 8) % 8; max = Math.max(max, d); if (d > bd[s]) { bd[s] = d; best[s] = k; } }
      for (const [k, d] of best.map((k, s) => [k, bd[s]]).filter(x => x[0] >= 0 && x[1] > max * .42).sort((a, b) => b[1] - a[1])) { if (far.length >= nf) break; if (shownK.has(k)) continue; const p = P(k); if ([...musts, ...main, ...far].some(r => Math.hypot(p[0] - r.dot[0], p[1] - r.dot[1]) < space * .8) || [plateAt, ...spots.values()].some(r => r && p[0] > r.box[0] - 7 && p[0] < r.box[2] + 7 && p[1] > r.box[1] - 7 && p[1] < r.box[3] + 7)) continue; const t = text(k), w = g.measureText(t).width, b = find(p, w, lh, false, dirs.get(k)); if (!b) continue; mark(p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5); take(p, b, w, lh); dirs.set(k, b); far.push(out(k, t, p, b, w, lh, false)); }
      front = far;
    }
    const fr = front.filter(r => reached(r.k) && !main.some(q => q.k === r.k)), rest = anchors.slice(main.length, Math.max(main.length, n - musts.length - fr.length)); res.push(...main, ...rest, ...fr);
    occ.set(base); return res.slice(0, n + 1);
  }
  // the twelve places of the lesson on a phone (Yizhou, 2027-01-01): every name beside its dot, short leaders that never cross. The Manhattan
  // ones in one column on the river to their left, top to bottom in the order of their dots; the others next to their dot; the start plate
  // close to the start. Tracks and station dots only cost (the names have a halo); names, the plate, the twelve dots and the screen edge may not be crossed.
  // o: view, font, lh, items [{k, text, m (Manhattan), need (reached: always named)}], plate [w, h, w2], shortPlate (only the short word), boxes, dots, key
  let pKey2 = "", pRes = [];
  function placesPhone(g, o) {
    const { view, font, lh, items, plate, boxes } = o, [X0, Y0, X1, Y1] = view, cx = A.S.cx; if (o.key === pKey2) return pRes; pKey2 = o.key; g.font = font;
    const nw = Math.ceil((X1 + 4) / C), nh = Math.ceil((Y1 + 4) / C); if (nw !== W || nh !== H || !occ) { W = nw; H = nh; occ = new Uint8Array(W * H); } else occ.fill(0); key = "";   // the general placer starts again after this
    const pad = (A.G.cam.lw || 3) / 2 + 1.5; { const s = lines(view); for (let i = 0; i < s.length; i += 4) { const dx = s[i + 2] - s[i], dy = s[i + 3] - s[i + 1], m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2)); for (let q = 0; q <= m; q++) { const x = s[i] + dx * q / m, y = s[i + 1] + dy * q / m; mark(x - pad, y - pad, x + pad, y + pad); } } }
    if (o.dots) for (const d of o.dots()) mark(d[0] - d[2], d[1] - d[2], d[0] + d[2], d[1] + d[2]);
    const ink = (x0, y0, x1, y1) => { let n = 0, t = 0; for (let y = Math.max(0, Math.floor(y0 / C)); y <= Math.min(H - 1, Math.floor(y1 / C)); y++) for (let x = Math.max(0, Math.floor(x0 / C)); x <= Math.min(W - 1, Math.floor(x1 / C)); x++) { t++; n += occ[y * W + x]; } return t ? n / t : 0; };
    const hard = [...boxes.map(b => [...b])], leads = [], res = [], start = P(cx), dots = items.map(it => [it.k, P(it.k)]).filter(d => d[1]);
    if (start) hard.push([start[0] - 9, start[1] - 9, start[0] + 9, start[1] + 9]);
    for (const [k, p] of dots) if (k !== cx) hard.push([p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6]);
    const cross = (a, b) => { const d = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), p1 = [a[0], a[1]], p2 = [a[2], a[3]], p3 = [b[0], b[1]], p4 = [b[2], b[3]]; return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0; };
    const segBox = (l, b) => { for (let i = 1; i < 12; i++) { const x = l[0] + (l[2] - l[0]) * i / 12, y = l[1] + (l[3] - l[1]) * i / 12; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; } return false; };
    const leadOk = l => !l || (!leads.some(q => cross(l, q)) && !hard.some(b => segBox(l, b)));
    // a label of w x h whose nearest edge is d pixels from p in direction a; its leader from the dot to that edge (none when it touches the dot)
    const cand = (p, w, h, d, a, r0) => { const c = Math.cos(a), s = Math.sin(a), px = p[0] + c * d, py = p[1] + s * d, x = c > .35 ? px : c < -.35 ? px - w : px - w / 2, y = s > .35 ? py : s < -.35 ? py - h : py - h / 2, b = [x, y, x + w, y + h], qx = Math.max(b[0], Math.min(b[2], p[0])), qy = Math.max(b[1], Math.min(b[3], p[1])), L = Math.hypot(qx - p[0], qy - p[1]); return { b, lead: L > 13 ? [p[0] + (qx - p[0]) / L * r0, p[1] + (qy - p[1]) / L * r0, qx - (qx - p[0]) / L * 2, qy - (qy - p[1]) / L * 2] : null, L }; };
    const best = (p, w, h, ds, r0, must, extra = 0) => { let bb = null, bc = 1e9; for (const d of ds) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = cand(p, w, h, d, a, r0); const b = q.b, out = b[0] < X0 || b[1] < Y0 || b[2] > X1 || b[3] > Y1, over = hard.reduce((n, r) => n + Math.max(0, Math.min(b[2], r[2]) - Math.max(b[0], r[0])) * Math.max(0, Math.min(b[3], r[3]) - Math.max(b[1], r[1])), 0), cost = q.L + ink(...b) * 40 + (Math.abs(Math.cos(a)) < .35 ? 3 : 0) + (out ? 1e6 : 0) + (leadOk(q.lead) ? 0 : 1e5) + (over ? 1e4 + over : 0) + extra; if (cost < bc) { bc = cost; bb = q; } } return bb && (bc < 1e4 || must) ? { ...bb, cost: bc } : null; };
    const keep = (k, text, w, q, p, isPlate) => { hard.push(q.b); if (q.lead) leads.push(q.lead); res.push({ k, text, w, plate: isPlate, box: q.b, dot: p, lead: q.lead, must: true }); };
    // 1. Manhattan: one column, right-aligned to the left of the leftmost dot, in the order of the dots
    const man = items.filter(it => it.m && it.k !== cx).map(it => ({ ...it, p: P(it.k), w: g.measureText(it.text).width })).filter(it => it.p && it.p[0] >= X0 && it.p[0] <= X1 && it.p[1] >= Y0 && it.p[1] <= Y1).sort((a, b) => a.p[1] - b.p[1]);
    if (man.length) {
      const right = Math.max(X0 + Math.max(...man.map(it => it.w)), Math.min(...man.map(it => it.p[0])) - 12), gap = lh + 3, ys = man.map(it => it.p[1] - lh / 2);
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
      ys[ys.length - 1] = Math.min(ys[ys.length - 1], Y1 - lh); for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - gap); ys[0] = Math.max(ys[0], Y0);
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
      man.forEach((it, i) => { const b = [right - it.w, ys[i], right, ys[i] + lh], ey = Math.max(b[1] + 3, Math.min(b[3] - 3, it.p[1])), L = Math.hypot(it.p[0] - right, it.p[1] - ey), lead = L > 13 ? [it.p[0] - (it.p[0] - right) / L * 6.5, it.p[1] - (it.p[1] - ey) / L * 6.5, right + 2, ey] : null; keep(it.k, it.text, it.w, { b, lead }, it.p, false); });
    }
    // 2. the start plate: the full name close by, else the short word
    if (plate && start) { const [w, h, w2] = plate, a = o.shortPlate ? null : best(start, w, h, [12, 18, 26, 36, 50, 68], 10, false), b = best(start, w2, h, [12, 18, 26, 36, 50, 68], 10, true, 14), q = a && (!b || a.cost <= b.cost) ? a : b; if (q) { keep(cx, "", q === a ? w : w2, q, start, true); res[res.length - 1].short = q !== a; } }
    // 3. the others beside their dots: the ones reached first (always named), then the others where there is room
    const rest = items.filter(it => !it.m && it.k !== cx).map(it => ({ ...it, p: P(it.k) })).filter(it => it.p && it.p[0] >= X0 && it.p[0] <= X1 && it.p[1] >= Y0 && it.p[1] <= Y1).sort((a, b) => (b.need - a.need) || (a.p[1] - b.p[1]));
    for (const it of rest) { const w = g.measureText(it.text).width, own = hard.find(q => q[0] === it.p[0] - 6 && q[1] === it.p[1] - 6); if (own) hard.splice(hard.indexOf(own), 1); const q = best(it.p, w, lh, [6, 10, 16, 24, 34, 46], 6.5, it.need); if (own) hard.push(own); if (q) keep(it.k, it.text, w, q, it.p, false); }
    pRes = res; return res;
  }
  return { place, placesPhone, lines, free: (...b) => !!occ && free(...b), mark: (...b) => occ && mark(...b), segs };
}
