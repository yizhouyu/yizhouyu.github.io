// Geometry for the two maps. No dependencies.
//   world: world-atlas countries-50m (Natural Earth 1:50m), Natural Earth I projection: the same base map and
//          projection as /demo/visa/, so the two pages line up.
//   us:    Natural Earth 1:50m admin-1 states, Albers equal-area conic, with Alaska, Hawaii and the Caribbean
//          territories moved into insets (the usual "Albers USA" layout).

const RAD = Math.PI / 180;

/* ---------- decoding ---------- */
// Both decoders return [{ key, name, polys: [ [ring, ring...], ... ] }] with rings as [[lon, lat], ...] (not closed).
export function decodeWorld(topo) {
  const tr = topo.transform, sx = tr.scale[0], sy = tr.scale[1], ox = tr.translate[0], oy = tr.translate[1];
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(d => { x += d[0]; y += d[1]; return [x * sx + ox, y * sy + oy]; }); });
  const ring = idx => {
    const out = [];
    for (const i of idx) {
      const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
      for (let j = out.length ? 1 : 0; j < a.length; j++) out.push(a[j]);
    }
    if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
    return out;
  };
  const out = [];
  for (const g of topo.objects.countries.geometries) {
    if (g.id === '010') continue; // Antarctica: nobody lives there, it is not on the map
    const polys = (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []).map(p => p.map(ring));
    out.push({ key: g.id || '', name: g.properties.name, polys });
  }
  return out;
}

export function decodeStates(data) {
  const q = data.q;
  return (data.states || data.provinces).map(s => ({
    key: s.id, name: s.en, meta: s,
    polys: s.p.map(poly => poly.map(flat => {
      const r = []; let x = 0, y = 0;
      for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; r.push([x / q, y / q]); }
      return r;
    })),
  }));
}

/* ---------- measures on the sphere ---------- */
// Area of a lon/lat ring in km2 (spherical excess, trapezoid form). Good to well under 1% for country-sized rings.
function ringKm2(r) {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    let dl = q[0] - p[0]; if (dl > 180) dl -= 360; else if (dl < -180) dl += 360;
    s += dl * RAD * (2 + Math.sin(p[1] * RAD) + Math.sin(q[1] * RAD));
  }
  return Math.abs(s) * 6371.0088 * 6371.0088 / 2;
}
export function km2(geom) {
  let a = 0;
  for (const poly of geom.polys) poly.forEach((r, i) => { a += (i === 0 ? 1 : -1) * ringKm2(r); });
  return a;
}

// Which shapes share a border: they share at least two vertices (the source data is topologically clean).
export function neighbours(geoms) {
  const seen = new Map(), adj = geoms.map(() => new Set()), hits = new Map();
  geoms.forEach((g, gi) => {
    for (const poly of g.polys) for (const r of poly) for (const p of r) {
      const k = Math.round(p[0] * 2000) + ':' + Math.round(p[1] * 2000);
      const o = seen.get(k);
      if (o === undefined) seen.set(k, gi);
      else if (o !== gi) { const h = o < gi ? o + '|' + gi : gi + '|' + o; hits.set(h, (hits.get(h) || 0) + 1); }
    }
  });
  for (const [h, n] of hits) if (n >= 2) { const [a, b] = h.split('|').map(Number); adj[a].add(b); adj[b].add(a); }
  return adj;
}

/* ---------- projections ---------- */
// Natural Earth I (Tom Patterson; polynomial form by Bojan Savric), cropped to 84N..57S like the visa map.
export const LAT_TOP = 84, LAT_BOT = -63; // a little sea below South America and Africa, room for the Southern Ocean's name
function ne1(lon, lat) {
  const l = lon * RAD, p = lat * RAD, p2 = p * p, p4 = p2 * p2;
  return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))];
}
// Albers equal-area conic. Returns x right, y down, in earth radii.
function albers(p1, p2, lon0, lat0) {
  const s1 = Math.sin(p1 * RAD), s2 = Math.sin(p2 * RAD), n = (s1 + s2) / 2;
  const C = Math.cos(p1 * RAD) ** 2 + 2 * n * s1, r0 = Math.sqrt(C - 2 * n * Math.sin(lat0 * RAD)) / n;
  return (lon, lat) => {
    let dl = lon - lon0; if (dl > 180) dl -= 360; else if (dl < -180) dl += 360;
    const r = Math.sqrt(Math.max(0, C - 2 * n * Math.sin(lat * RAD))) / n, th = n * dl * RAD;
    return [r * Math.sin(th), -(r0 - r * Math.cos(th))];
  };
}

// world-atlas stitches polygons across the antimeridian: cut every ring where it jumps between +180 and -180.
function splitRing(pts) {
  const segs = [[]];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    segs[segs.length - 1].push(p);
    if (Math.abs(q[0] - p[0]) > 180) {
      const sgn = p[0] > 0 ? 1 : -1, qx = q[0] + 360 * sgn, f = (180 * sgn - p[0]) / ((qx - p[0]) || 1), lat = p[1] + (q[1] - p[1]) * f;
      segs[segs.length - 1].push([180 * sgn, lat]);
      segs.push([[-180 * sgn, lat]]);
    }
  }
  if (segs.length > 1) { const last = segs.pop(); segs[0] = last.concat(segs[0]); }
  return segs;
}

/* ---------- shapes ---------- */
// Turn projected polygons into one drawable shape: path, bounding box, area, a label point,
// and `sbox`, the box the scratch animation sweeps (the main landmass, not far-off islands).
function shape(key, name, ppolys) {
  const path = new Path2D();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, total = 0, big = 0, bx = 0, by = 0;
  const parts = [];
  for (const poly of ppolys) {
    let pa = 0, px0 = 1e9, py0 = 1e9, px1 = -1e9, py1 = -1e9;
    const one = new Path2D();
    poly.forEach((pts, ri) => {
      if (pts.length < 3) return;
      let a = 0, cx = 0, cy = 0;
      one.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) one.lineTo(pts[i][0], pts[i][1]);
      one.closePath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1];
        a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c;
        if (ri === 0) { if (p[0] < px0) px0 = p[0]; if (p[0] > px1) px1 = p[0]; if (p[1] < py0) py0 = p[1]; if (p[1] > py1) py1 = p[1]; }
      }
      if (ri === 0) {
        pa = Math.abs(a) / 2;
        if (pa > big) { big = pa; bx = cx / (3 * a); by = cy / (3 * a); }
      } else pa -= Math.abs(a) / 2;
    });
    if (px1 < px0) continue;
    total += Math.max(0, pa);
    path.addPath(one);
    parts.push([pa, px0, py0, px1, py1, one]);
    if (px0 < x0) x0 = px0; if (px1 > x1) x1 = px1; if (py0 < y0) y0 = py0; if (py1 > y1) y1 = py1;
  }
  let s = [1e9, 1e9, -1e9, -1e9];
  for (const p of parts) if (p[0] >= big * 0.03) { s[0] = Math.min(s[0], p[1]); s[1] = Math.min(s[1], p[2]); s[2] = Math.max(s[2], p[3]); s[3] = Math.max(s[3], p[4]); }
  if (s[2] < s[0]) s = [x0, y0, x1, y1];
  return { key, name, path, box: [x0, y0, x1, y1], sbox: s, area: total, big, c: [bx, by], pieces: parts.length > 1 ? parts.map(p => ({ w: p[3] - p[1], h: p[4] - p[2], path: p[5] })) : null };
}

export function worldScene(geoms) {
  const W = 1000, S = W / (2 * ne1(180, 0)[0]), Y0 = ne1(0, LAT_TOP)[1], H = (Y0 - ne1(0, LAT_BOT)[1]) * S;
  const project = (lon, lat) => { const r = ne1(lon, Math.max(LAT_BOT - 4, Math.min(LAT_TOP + 3, lat))); return [W / 2 + r[0] * S, (Y0 - r[1]) * S]; };
  const feats = geoms.map(g => {
    const pp = [];
    for (const poly of g.polys) {
      // a ring cut at the antimeridian becomes several pieces: each piece is its own polygon (holes never cross it at this scale)
      const outer = splitRing(poly[0]).map(seg => seg.map(p => project(p[0], p[1])));
      if (outer.length === 1) pp.push([outer[0]].concat(poly.slice(1).map(r => r.map(p => project(p[0], p[1])))));
      else for (const o of outer) pp.push([o]);
    }
    return shape(g.key, g.name, pp);
  });
  return { id: 'world', W, H, feats, project, frames: [] };
}

// states: decoded admin-1 shapes; extra: decoded world shapes to show in the Caribbean inset (Puerto Rico, US Virgin Islands)
export function usScene(states, extra) {
  const main = albers(29.5, 45.5, -96, 37.5), ak = albers(55, 65, -154, 50), hi = albers(8, 18, -157, 20), pr = albers(8, 18, -66, 18);
  const groups = { main: [], ak: [], hi: [], pr: [] };
  for (let g of states) {
    // Hawaii: keep the eight main islands; the far north-western atolls would shrink them to a dot in the inset
    if (g.key === 'US-HI') g = Object.assign({}, g, { polys: g.polys.filter(poly => poly[0].some(p => p[0] > -160.7)) });
    groups[g.key === 'US-AK' ? 'ak' : g.key === 'US-HI' ? 'hi' : 'main'].push(g);
  }
  for (const g of extra) groups.pr.push(g);
  const proj = { main, ak, hi, pr };
  const raw = {};
  for (const k in groups) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const items = groups[k].map(g => ({ g, pp: g.polys.map(poly => poly.map(r => r.map(p => { const q = proj[k](p[0], p[1]); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; return q; }))) }));
    raw[k] = { items, box: [x0, y0, x1, y1] };
  }
  const W = 1000, M = 14, mb = raw.main.box, S = (W - 2 * M) / (mb[2] - mb[0]), H48 = (mb[3] - mb[1]) * S;
  const H = H48 * 1.075 + 2 * M;
  // slots for the insets, in map units: [x, y, w, h]
  const slots = {
    main: [M, M, W - 2 * M, H48],
    ak: [M, M + H48 * 0.705, W * 0.215, H48 * 0.37],
    hi: [M + W * 0.235, M + H48 * 0.93, W * 0.125, H48 * 0.145],
    pr: [W * 0.835, M + H48 * 0.905, W * 0.15, H48 * 0.14],
  };
  const feats = [], frames = []; let mainT = null;
  for (const k in raw) {
    const b = raw[k].box, sl = slots[k];
    const sc = k === 'main' ? S : Math.min(sl[2] / (b[2] - b[0]), sl[3] / (b[3] - b[1]));
    const ox = sl[0] + (sl[2] - (b[2] - b[0]) * sc) / 2 - b[0] * sc, oy = sl[1] + (sl[3] - (b[3] - b[1]) * sc) / 2 - b[1] * sc;
    if (k === 'main') mainT = [sc, ox, oy];
    for (const it of raw[k].items) {
      const f = shape(it.g.key, it.g.name, it.pp.map(poly => poly.map(r => r.map(p => [p[0] * sc + ox, p[1] * sc + oy]))));
      f.inset = k === 'main' ? null : k;
      f.meta = it.g.meta || null;
      const cap = f.meta && f.meta.cap;
      if (cap) { const q = proj[k](cap.ll[0], cap.ll[1]); f.cap = { list: [{ at: [q[0] * sc + ox, q[1] * sc + oy], zh: cap.zh, en: cap.en }] }; }
      feats.push(f);
    }
    if (k !== 'main') frames.push({ id: k, box: [sl[0] - 5, sl[1] - 5, sl[0] + sl[2] + 5, sl[1] + sl[3] + 5] });
  }
  return { id: 'us', W, H, feats, frames, project: (lon, lat) => { const q = main(lon, lat); return [q[0] * mainT[0] + mainT[1], q[1] * mainT[0] + mainT[2]]; } };
}

// provinces: decoded province shapes; dash: the dashed line in the South China Sea, as flat [lon, lat, ...] lists times q.
// Albers equal-area conic with the parallels China's own maps use (25N, 47N, centre 105E); the whole country in one frame.
export function cnScene(provinces, dash, q) {
  const proj = albers(25, 47, 105, 36);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const see = p => { const r = proj(p[0], p[1]); if (r[0] < x0) x0 = r[0]; if (r[0] > x1) x1 = r[0]; if (r[1] < y0) y0 = r[1]; if (r[1] > y1) y1 = r[1]; return r; };
  const items = provinces.map(g => ({ g, pp: g.polys.map(poly => poly.map(r => r.map(see))) }));
  const lines = dash.map(flat => { const pts = []; for (let i = 0; i < flat.length; i += 2) pts.push(see([flat[i] / q, flat[i + 1] / q])); return pts; });
  const W = 1000, M = 16, S = (W - 2 * M) / (x1 - x0), H = (y1 - y0) * S + 2 * M;
  const at = p => [(p[0] - x0) * S + M, (p[1] - y0) * S + M];
  const feats = items.map(it => {
    const f = shape(it.g.key, it.g.name, it.pp.map(poly => poly.map(r => r.map(at)))); f.meta = it.g.meta;
    const cap = f.meta && f.meta.cap;
    if (cap) f.cap = { list: [{ at: at(proj(cap.ll[0], cap.ll[1])), zh: cap.zh, en: cap.en }] };
    return f;
  });
  // the mainland, Hainan and Taiwan: what a small screen frames first (the dashed line runs far to the south)
  const main = [1e9, 1e9, -1e9, -1e9];
  for (const f of feats) { main[0] = Math.min(main[0], f.sbox[0]); main[1] = Math.min(main[1], f.sbox[1]); main[2] = Math.max(main[2], f.sbox[2]); main[3] = Math.max(main[3], f.sbox[3]); }
  return { id: 'cn', W, H, feats, frames: [], lines: lines.map(l => l.map(at)), main: [main[0] - 8, main[1] - 8, main[2] + 8, main[3] + 8], project: (lon, lat) => at(proj(lon, lat)) };
}

// Neighbouring land around a country map, as one path in that scene's units: the polygons of the world shapes that pass `keep`.
// Drawn blank: it is there so the country does not float in an empty sea, it is not part of the count.
export function contextPath(geoms, project, keep) {
  const path = new Path2D();
  for (const g of geoms) for (const poly of g.polys) {
    if (!keep(g, poly[0])) continue;
    for (const r of poly) { r.forEach((p, i) => { const q = project(p[0], p[1]); i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]); }); path.closePath(); }
  }
  return path;
}
// Graticule every `step` degrees as one path in map units (meridians pole to pole of the frame, parallels 60S to 60N).
export function graticule(project, step) {
  const p = new Path2D();
  for (let lon = -180 + step; lon < 180; lon += step) for (let lat = LAT_BOT, i = 0; lat <= LAT_TOP; lat += 2, i++) { const q = project(lon, lat); i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); }
  for (let lat = -60; lat <= 60; lat += step) for (let lon = -180, i = 0; lon <= 180; lon += 3, i++) { const q = project(lon, lat); i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]); }
  return p;
}
