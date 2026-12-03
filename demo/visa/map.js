// World map on a 2D canvas: Equal Earth projection, pan / zoom / tap. No dependencies.
// Geometry: world-atlas countries-50m (Natural Earth), TopoJSON decoded here.

export const W = 1000;
const LAT_TOP = 84, LAT_BOT = -57;
// Natural Earth I projection (Tom Patterson, polynomial form by Bojan Savric)
function raw(lon, lat) {
  const l = lon * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2;
  return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))];
}
const S = W / (2 * raw(180, 0)[0]);
const Y0 = raw(0, LAT_TOP)[1];
export const H = (Y0 - raw(0, LAT_BOT)[1]) * S;
export function project(lon, lat) {
  const r = raw(lon, Math.max(LAT_BOT - 4, Math.min(LAT_TOP + 3, lat)));
  return [W / 2 + r[0] * S, (Y0 - r[1]) * S];
}

// world-atlas stitches polygons across the antimeridian (good on a sphere, a streak across a flat map):
// cut every ring where it jumps between +180 and -180 and close each piece along that edge.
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

function decode(topo) {
  const tr = topo.transform, sx = tr.scale[0], sy = tr.scale[1], ox = tr.translate[0], oy = tr.translate[1];
  const arcs = topo.arcs.map(a => {
    let x = 0, y = 0;
    return a.map(d => { x += d[0]; y += d[1]; return [x * sx + ox, y * sy + oy]; });
  });
  const ring = idx => {
    const out = [];
    for (const i of idx) {
      const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
      for (let j = out.length ? 1 : 0; j < a.length; j++) out.push(a[j]);
    }
    if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
    return out;
  };
  const feats = [];
  for (const g of topo.objects.countries.geometries) {
    if (g.id === '010') continue; // Antarctica
    const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
    const path = new Path2D();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, big = 0, bx = 0, by = 0;
    for (const poly of polys) {
      poly.forEach((r, ri) => {
        for (const seg of splitRing(ring(r))) {
          const pts = seg.map(p => project(p[0], p[1]));
          if (pts.length < 3) continue;
          let a = 0, cx = 0, cy = 0;
          path.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
          path.closePath();
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1];
            a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c;
            if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
          }
          if (ri === 0 && Math.abs(a) > big) { big = Math.abs(a); bx = cx / (3 * a); by = cy / (3 * a); }
        }
      });
    }
    feats.push({ id: g.id || '', name: g.properties.name, path, box: [x0, y0, x1, y1], area: big / 2, c: [bx, by] });
  }
  return feats;
}

export function createMap(canvas, topo, opt) {
  const ctx = canvas.getContext('2d');
  const feats = decode(topo);
  let cw = 300, ch = 200, dpr = 1, k = 1, tx = 0, ty = 0, kMin = 1;
  let style = null, sel = null, hover = null, dots = [], raf = 0, coarse = false, idle = 0, hatch = {};
  const KMAX = 40;

  let ib = 0, it = 0; // strips covered by the title (top) and by the legend and notice (bottom): the whole-world view sits between them
  function fit() { // whole world
    const ins = opt.inset ? opt.inset() : [0, 0];
    it = Math.min(ins[0], ch * 0.25); ib = Math.min(ins[1], ch * 0.5);
    const h = ch - ib - it;
    kMin = Math.min(cw / W, h / H);
    const kf = Math.max(kMin, Math.min(cw / (W * 0.92), h / (H * 0.96)));
    return { k: kf, tx: (cw - W * kf) / 2, ty: it + (h - H * kf) / 2 };
  }
  function clamp() {
    k = Math.max(kMin * 0.9, Math.min(KMAX * kMin, k));
    const mw = W * k, mh = H * k, px = cw * 0.35, py = ch * 0.35;
    tx = mw <= cw ? (cw - mw) / 2 : Math.min(px, Math.max(cw - mw - px, tx));
    ty = mh <= ch - ib - it ? it + (ch - ib - it - mh) / 2 : Math.min(py, Math.max(ch - mh - py, ty));
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    const first = cw === 300 && ch === 200 && k === 1;
    const cxw = (cw / 2 - tx) / k, cyw = (ch / 2 - ty) / k, rel = k / (kMin || 1);
    cw = Math.max(50, r.width); ch = Math.max(50, r.height);
    const f = fit();
    if (first || !view.touched) { k = f.k; tx = f.tx; ty = f.ty; }
    else { k = rel * kMin; tx = cw / 2 - cxw * k; ty = ch / 2 - cyw * k; }
    clamp(); draw(true);
  }
  const view = { touched: false };

  function pattern(color) {
    const key = color + '|' + dpr;
    if (hatch[key]) return hatch[key];
    const n = Math.round(7 * dpr), c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d');
    g.strokeStyle = color; g.lineWidth = Math.max(1.2, 1.5 * dpr); g.lineCap = 'square';
    g.beginPath(); g.moveTo(-1, n + 1); g.lineTo(n + 1, -1); g.moveTo(-1, 1); g.lineTo(1, -1); g.moveTo(n - 1, n + 1); g.lineTo(n + 1, n - 1); g.stroke();
    return hatch[key] = ctx.createPattern(c, 'repeat');
  }

  function paint() {
    raf = 0;
    if (!style) return;
    const d = coarse ? Math.min(dpr, 1.25) : dpr;
    const pw = Math.round(cw * d), ph = Math.round(ch * d);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const th = style.theme;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = th.sea; ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(k * d, 0, 0, k * d, tx * d, ty * d);
    const vx0 = -tx / k, vy0 = -ty / k, vx1 = (cw - tx) / k, vy1 = (ch - ty) / k;
    ctx.lineJoin = 'round';
    const vis = [];
    for (const f of feats) {
      const b = f.box;
      if (b[2] < vx0 || b[0] > vx1 || b[3] < vy0 || b[1] > vy1) continue;
      vis.push(f);
      const st = style.of(f); f._skip = !!st.skip;
      ctx.fillStyle = st.fill; ctx.fill(f.path);
      if (st.hatch) {
        const p = pattern(st.hatch);
        if (p.setTransform) p.setTransform(new DOMMatrix().scale(1 / (k * d)));
        ctx.fillStyle = p; ctx.fill(f.path);
      }
    }
    ctx.lineWidth = 0.55 / k;
    for (const f of vis) { ctx.strokeStyle = f._skip ? th.ghostLine : th.border; ctx.stroke(f.path); }
    for (const f of vis) if (!f._skip) { ctx.strokeStyle = th.border; ctx.stroke(f.path); }
    for (const f of vis) if (f === hover && f !== sel) { ctx.strokeStyle = th.ink; ctx.lineWidth = 1 / k; ctx.stroke(f.path); }
    if (sel && sel.path) { ctx.strokeStyle = th.ink; ctx.lineWidth = 2 / k; ctx.stroke(sel.path); }
    // dots for places too small to hit (screen space)
    ctx.setTransform(d, 0, 0, d, 0, 0);
    dots = [];
    const R = (style.touch ? 3.2 : 3) * (k / kMin < 1.6 ? 0.82 : 1);
    for (const p of style.points) {
      const f = p.f;
      if (f && f.area * k * k > 14) continue;
      const x = p.x * k + tx, y = p.y * k + ty;
      if (x < -10 || y < -10 || x > cw + 10 || y > ch + 10) continue;
      const st = style.ofPoint(p);
      if (st.skip) continue;
      const on = sel && sel.pid === p.id;
      ctx.beginPath(); ctx.arc(x, y, on ? R + 2.2 : R, 0, 6.2832);
      ctx.fillStyle = st.fill; ctx.fill();
      ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? th.ink : (st.ring || th.dotRing); ctx.stroke();
      if (st.hatch) { ctx.beginPath(); ctx.arc(x, y, R + 2, 0, 6.2832); ctx.lineWidth = 1.6; ctx.strokeStyle = st.hatch; ctx.stroke(); }
      dots.push({ x, y, p });
    }
    // labels: the selected place, and a few big ones when zoomed in
    const labels = [];
    if (sel && sel.label) labels.push({ x: sel.lx * k + tx, y: sel.ly * k + ty, t: sel.label, on: 1 });
    if (k / kMin > 2.6) {
      const cand = style.points.filter(p => p.f && p.f.area * k * k > 2600 && (!sel || sel.pid !== p.id))
        .map(p => ({ x: p.x * k + tx, y: p.y * k + ty, t: style.label(p), a: p.f.area }))
        .filter(l => l.x > 30 && l.y > 20 && l.x < cw - 30 && l.y < ch - 16).sort((a, b) => b.a - a.a).slice(0, 8);
      for (const c of cand) labels.push(c);
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const placed = [];
    for (const l of labels) {
      ctx.font = (l.on ? '600 13px ' : '500 11.5px ') + style.font;
      const w = ctx.measureText(l.t).width / 2 + 4, hgt = 9;
      const y = l.on ? l.y - 16 : l.y;
      if (placed.some(q => Math.abs(q.x - l.x) < q.w + w && Math.abs(q.y - y) < 2 * hgt)) continue;
      placed.push({ x: l.x, y, w });
      ctx.lineWidth = 3.5; ctx.strokeStyle = th.halo; ctx.strokeText(l.t, l.x, y);
      ctx.fillStyle = l.on ? th.ink : th.label; ctx.fillText(l.t, l.x, y);
    }
  }
  function draw(now) {
    if (now) { coarse = false; if (raf) cancelAnimationFrame(raf); paint(); return; }
    coarse = true;
    if (!raf) raf = requestAnimationFrame(paint);
    clearTimeout(idle); idle = setTimeout(() => { coarse = false; paint(); }, 160);
  }

  function hit(px, py) {
    let dot = null, bd = style.touch ? 22 : 11;
    for (const d of dots) { const q = Math.hypot(d.x - px, d.y - py); if (q < bd) { bd = q; dot = d.p; } }
    const x = (px - tx) / k, y = (py - ty) / k;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    let found = null;
    for (const f of feats) {
      const b = f.box;
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      if (ctx.isPointInPath(f.path, x, y)) { found = f; break; }
    }
    ctx.restore();
    // a dot wins over the country under the finger only when the tap is really on it, or that country is itself tiny
    if (dot && found && bd > (style.touch ? 9 : 6) && found.area * k * k > 60 && style.known(found)) dot = null;
    if (dot) return { point: dot };
    return found ? { feat: found } : null;
  }
  function zoomAt(px, py, f) {
    const k2 = Math.max(kMin * 0.9, Math.min(KMAX * kMin, k * f));
    tx = px - (px - tx) * (k2 / k); ty = py - (py - ty) * (k2 / k); k = k2;
    view.touched = true; clamp(); draw();
  }
  let anim = 0;
  function flyTo(box, pad) { // box in map units
    const p = pad == null ? 40 : pad;
    const bw = Math.max(box[2] - box[0], 6), bh = Math.max(box[3] - box[1], 6);
    let k2 = Math.min((cw - 2 * p) / bw, (ch - 2 * p) / bh);
    k2 = Math.max(kMin, Math.min(KMAX * kMin * 0.6, k2));
    const tx2 = cw / 2 - (box[0] + box[2]) / 2 * k2, ty2 = ch / 2 - (box[1] + box[3]) / 2 * k2;
    const k0 = k, x0 = tx, y0 = ty, t0 = performance.now(), dur = opt.reduced ? 0 : 420;
    cancelAnimationFrame(anim);
    view.touched = true;
    const step = now => {
      const u = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - u, 3);
      // interpolate zoom geometrically, centre linearly in map space
      const kk = k0 * Math.pow(k2 / k0, e);
      const c0x = (cw / 2 - x0) / k0, c0y = (ch / 2 - y0) / k0, c1x = (cw / 2 - tx2) / k2, c1y = (ch / 2 - ty2) / k2;
      k = kk; tx = cw / 2 - (c0x + (c1x - c0x) * e) * kk; ty = ch / 2 - (c0y + (c1y - c0y) * e) * kk;
      clamp();
      if (u < 1) { draw(); anim = requestAnimationFrame(step); } else draw(true);
    };
    anim = requestAnimationFrame(step);
  }
  function home() { const f = fit(); cancelAnimationFrame(anim); k = f.k; tx = f.tx; ty = f.ty; view.touched = false; clamp(); draw(true); return f; }

  // pointer handling: drag to pan, pinch to zoom, tap to pick (moved > 6 px = drag)
  const ptr = new Map();
  let moved = 0, down = null, pinch = 0, lastTap = 0;
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e); ptr.set(e.pointerId, p);
    cancelAnimationFrame(anim);
    if (ptr.size === 1) { down = p; moved = 0; }
    if (ptr.size === 2) { const a = [...ptr.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); moved = 99; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pos(e);
    if (!ptr.has(e.pointerId)) {
      if (e.pointerType === 'mouse') { const h = hit(p[0], p[1]); opt.onHover && opt.onHover(h, p); }
      return;
    }
    const q = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
    if (ptr.size === 1) {
      moved += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
      if (moved > 6) { tx += p[0] - q[0]; ty += p[1] - q[1]; view.touched = true; clamp(); draw(); canvas.classList.add('drag'); }
    } else if (ptr.size === 2) {
      const a = [...ptr.values()], dist = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      const mx = (a[0][0] + a[1][0]) / 2, my = (a[0][1] + a[1][1]) / 2;
      if (pinch > 0) zoomAt(mx, my, dist / pinch);
      pinch = dist;
    }
  });
  const up = e => {
    if (!ptr.has(e.pointerId)) return;
    const p = ptr.get(e.pointerId); ptr.delete(e.pointerId);
    canvas.classList.remove('drag');
    if (ptr.size === 0 && moved <= 6 && e.type === 'pointerup') {
      const now = performance.now();
      if (now - lastTap < 300 && e.pointerType !== 'mouse') { zoomAt(p[0], p[1], 2.2); lastTap = 0; return; }
      lastTap = now;
      opt.onPick && opt.onPick(hit(p[0], p[1]));
    }
    if (ptr.size < 2) pinch = 0;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => opt.onHover && opt.onHover(null));
  canvas.addEventListener('dblclick', e => { const p = pos(e); zoomAt(p[0], p[1], 2.2); });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const p = pos(e), dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    zoomAt(p[0], p[1], Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0022)));
  }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const s = 60;
    if (e.key === '+' || e.key === '=') zoomAt(cw / 2, ch / 2, 1.5);
    else if (e.key === '-' || e.key === '_') zoomAt(cw / 2, ch / 2, 1 / 1.5);
    else if (e.key === '0') home();
    else if (e.key === 'ArrowLeft') { tx += s; view.touched = true; clamp(); draw(); }
    else if (e.key === 'ArrowRight') { tx -= s; view.touched = true; clamp(); draw(); }
    else if (e.key === 'ArrowUp') { ty += s; view.touched = true; clamp(); draw(); }
    else if (e.key === 'ArrowDown') { ty -= s; view.touched = true; clamp(); draw(); }
    else return;
    e.preventDefault();
  });
  new ResizeObserver(() => { dpr = Math.min(window.devicePixelRatio || 1, 2); resize(); }).observe(canvas);
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  return {
    feats,
    setStyle(s) { style = s; draw(true); },
    setSel(s) { sel = s; draw(true); },
    setHover(f) { if (hover !== f) { hover = f; draw(true); } },
    redraw: () => draw(true), refit: () => resize(),
    zoom: f => zoomAt(cw / 2, ch / 2, f),
    flyTo, home,
    state: () => ({ k, tx, ty, kMin, cw, ch }),
    screen: (x, y) => [x * k + tx, y * k + ty],
    canvas,
  };
}
