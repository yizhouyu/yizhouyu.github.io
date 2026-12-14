// The scratch map viewer: a 2D canvas with pan / zoom / tap, a gold foil over everything not visited yet,
// and a coin-scratch animation that takes the foil off the visited places. No dependencies.
// Pointer handling follows /demo/visa/map.js so the two maps feel the same in the hand.

// Centred text with letter spacing, drawn glyph by glyph (ctx.letterSpacing is not in every Safari).
function spaced(ctx, text, x, y, sp) {
  const ch = [...text], w = ch.map(c => ctx.measureText(c).width), total = w.reduce((a, b) => a + b, 0) + sp * (ch.length - 1);
  const al = ctx.textAlign; ctx.textAlign = 'left';
  let cx = x - total / 2;
  ch.forEach((c, i) => { ctx.fillText(c, cx, y); cx += w[i] + sp; });
  ctx.textAlign = al;
}
const spacedWidth = (ctx, text, sp) => [...text].reduce((a, c) => a + ctx.measureText(c).width, 0) + sp * ([...text].length - 1);
export function createMap(canvas, opt) {
  const ctx = canvas.getContext('2d');
  const off = document.createElement('canvas'), octx = off.getContext('2d');
  let scene = null, feats = [];
  let cw = 300, ch = 200, dpr = 1, k = 1, tx = 0, ty = 0, kMin = 1;
  let style = null, sel = null, hover = null, press = null, dots = [], raf = 0, coarse = false, idle = 0;
  let foilPath = null, lit = [], noise = {}, capSpot = [], waterSpot = [];
  let intro = null, introSeen = -1;
  const KMAX = 40;
  const view = { touched: false };
  let userMoves = 0; // how many times the visitor moved the map (drag, pinch, wheel, the zoom buttons, the keys)
  let zoomed = null;

  function area() {
    const p = (opt.pad && opt.pad(cw, ch)) || { t: 0, r: 0, b: 0, l: 0 };
    return { p, aw: Math.max(40, cw - p.l - p.r), ah: Math.max(40, ch - p.t - p.b) };
  }
  function fit() { // the whole map inside the padded area, or the part named by scene.focus (the mainland, on a phone)
    const { p, aw, ah } = area(), b = scene.focus || [0, 0, scene.W, scene.H];
    const kf = Math.min(aw / (b[2] - b[0]), ah / (b[3] - b[1]));
    kMin = Math.min(kf, aw / scene.W * 4);
    return { k: kf, tx: p.l + aw / 2 - (b[0] + b[2]) / 2 * kf, ty: p.t + ah / 2 - (b[1] + b[3]) / 2 * kf };
  }
  function clamp() {
    const { p, aw, ah } = area();
    k = Math.max(kMin * 0.9, Math.min(KMAX * kMin, k));
    const mw = scene.W * k, mh = scene.H * k, px = cw * 0.35, py = ch * 0.35;
    tx = mw <= aw ? p.l + (aw - mw) / 2 : Math.min(px, Math.max(cw - mw - px, tx));
    ty = mh <= ah ? p.t + (ah - mh) / 2 : Math.min(py, Math.max(ch - mh - py, ty));
    // not zoomed in: an up-or-down swipe on the map belongs to the page; zoomed in: one finger moves the map
    const z = view.touched && k > kMin * 1.04;
    if (z !== zoomed) { zoomed = z; canvas.style.touchAction = z ? 'none' : 'pan-y'; }
  }
  function resize() {
    if (!scene) return;
    const r = canvas.getBoundingClientRect();
    const cxw = (cw / 2 - tx) / k, cyw = (ch / 2 - ty) / k, rel = k / (kMin || 1);
    cw = Math.max(50, r.width); ch = Math.max(50, r.height);
    const f = fit();
    if (!view.touched) { k = f.k; tx = f.tx; ty = f.ty; }
    else { k = rel * kMin; tx = cw / 2 - cxw * k; ty = ch / 2 - cyw * k; }
    clamp(); draw(true);
  }

  /* ---------- foil ---------- */
  function noiseTile(th) {
    const key = th.name;
    if (noise[key]) return noise[key];
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), img = g.createImageData(n, n);
    let s = 20261203;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < n * n; i++) {
      const v = rnd(), light = v > 0.5, a = Math.pow(Math.abs(v - 0.5) * 2, 2.2) * th.speck;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = light ? 255 : 0; img.data[i * 4 + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    // a few brushed streaks, as on real scratch-off foil
    g.globalAlpha = th.speck * 0.55; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) { const y = rnd() * n, x = rnd() * n, w = 18 + rnd() * 60; g.strokeStyle = rnd() > 0.5 ? '#fff' : '#000'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - w * 0.18); g.stroke(); }
    return noise[key] = c;
  }
  // Fill `path` with foil. The sheen is fixed to the screen, so it slides over the land as the map moves, like light on metal.
  function foil(c, path, d, fine) {
    const th = style.theme;
    const g = c.createLinearGradient(-tx / k, -ty / k, (cw - tx) / k, (ch * 0.62 - ty) / k);
    th.foil.forEach((col, i) => g.addColorStop(i / (th.foil.length - 1), col));
    c.fillStyle = g; c.fill(path);
    if (fine) {
      const p = c.createPattern(noiseTile(th), 'repeat');
      if (p.setTransform) p.setTransform(new DOMMatrix().scale(1 / (k * d)));
      c.fillStyle = p; c.fill(path);
    }
  }
  // The coin: a zigzag across the place, drawn as far as `p` (0..1).
  function scratch(c, f, p) {
    const b = f.sbox, bw = Math.max(b[2] - b[0], 0.5), bh = Math.max(b[3] - b[1], 0.5);
    const n = Math.max(3, Math.min(9, Math.round(4.5 * bw / bh))), lw = 2.1 * bw / n, pad = lw * 0.35;
    let s = f.seed;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5;
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push([b[0] + bw * (i / n) + rnd() * bw / n * 0.5, (i % 2 ? b[3] + pad : b[1] - pad) + rnd() * bh * 0.12]);
    let L = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
    let left = p * L;
    c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#000';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < seg.length && left > 0; i++) {
      const u = Math.min(1, left / seg[i]);
      c.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u);
      left -= seg[i];
    }
    c.stroke();
  }

  function restyle() {
    foilPath = new Path2D(); lit = [];
    for (const f of feats) {
      f.st = style.state(f); f.col = f.st ? style.color(f) : null;
      if (f.st) lit.push(f); else foilPath.addPath(f.path);
    }
  }

  function paint() {
    raf = 0;
    if (!style || !scene) return;
    const now = performance.now();
    let active = null;
    if (intro) {
      const t = now - intro.t0; let done = 0;
      active = [];
      for (const it of intro.items) { const p = (t - it.at) / it.dur; if (p < 1) active.push([it.f, Math.max(0, p)]); if (p >= 0.55) done++; }
      if (done !== introSeen) { introSeen = done; opt.onIntro && opt.onIntro(done, intro.items.length); }
      if (!active.length) { intro = null; active = null; introSeen = -1; opt.onIntro && opt.onIntro(-1, 0); }
    }
    const fine = !coarse;
    const d = coarse ? Math.min(dpr, 1.25) : dpr;
    const pw = Math.round(cw * d), ph = Math.round(ch * d);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const th = style.theme;
    const vx0 = -tx / k, vy0 = -ty / k, vx1 = (cw - tx) / k, vy1 = (ch - ty) / k;
    const seen = f => !(f.box[2] < vx0 || f.box[0] > vx1 || f.box[3] < vy0 || f.box[1] > vy1);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = th.sea; ctx.fillRect(0, 0, cw, ch);                       // the sea, edge to edge
    ctx.setTransform(k * d, 0, 0, k * d, tx * d, ty * d);
    ctx.lineJoin = 'round';
    if (scene.grat) { ctx.strokeStyle = th.seaLine; ctx.lineWidth = 0.8 / k; ctx.stroke(scene.grat); }
    if (scene.context) { // neighbouring land on the country maps: blank, not part of the count
      ctx.strokeStyle = th.coast; ctx.lineWidth = 2.2 / k; ctx.stroke(scene.context);
      ctx.fillStyle = th.blank; ctx.fill(scene.context);
      ctx.strokeStyle = th.blankLine; ctx.lineWidth = 0.8 / k; ctx.stroke(scene.context);
    }
    for (const fr of scene.frames) { // inset boxes on the US map: a piece of sea in a hairline frame
      const b = fr.box;
      ctx.fillStyle = th.sea; ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      ctx.strokeStyle = th.coast; ctx.lineWidth = 1 / k; ctx.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    }
    if (fine) { ctx.strokeStyle = th.coast; ctx.lineWidth = 2.4 / k; for (const f of feats) if (seen(f)) ctx.stroke(f.path); } // waterline: a darker rim just outside the land
    if (scene.lines) { // the dashed line in the South China Sea
      ctx.strokeStyle = th.coast; ctx.lineWidth = Math.max(1.4 / k, 1.1); ctx.lineCap = 'butt';
      for (const l of scene.lines) { ctx.beginPath(); ctx.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length; i++) ctx.lineTo(l[i][0], l[i][1]); ctx.stroke(); }
    }
    foil(ctx, foilPath, d, fine);
    const paintLit = f => { ctx.fillStyle = f.col; ctx.fill(f.path); }; // the colour says who has been: both of us, only me, only my wife
    const refill = f => { if (f.st) paintLit(f); else { const P = new Path2D(); P.addPath(f.path); foil(ctx, P, d, fine); } };
    for (const f of lit) if (seen(f)) paintLit(f);
    if (active) { // foil still on the places waiting for the coin, with the scratched part cut out
      if (off.width !== pw || off.height !== ph) { off.width = pw; off.height = ph; }
      octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, pw, ph);
      octx.setTransform(k * d, 0, 0, k * d, tx * d, ty * d);
      const P = new Path2D();
      for (const a of active) P.addPath(a[0].path);
      foil(octx, P, d, true);
      octx.globalCompositeOperation = 'destination-out';
      for (const a of active) if (a[1] > 0) { octx.save(); octx.clip(a[0].path); scratch(octx, a[0], 1 - Math.pow(1 - a[1], 1.6)); octx.restore(); }
      octx.globalCompositeOperation = 'source-over';
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0);
      ctx.setTransform(k * d, 0, 0, k * d, tx * d, ty * d);
    }
    ctx.strokeStyle = th.border; ctx.lineWidth = 0.75 / k;
    for (const f of feats) if (seen(f)) ctx.stroke(f.path);
    if (hover && hover !== sel) { ctx.fillStyle = th.hover; ctx.fill(hover.path); }   // hover: a lighter wash, no outline
    if (press && press !== sel) { ctx.fillStyle = th.press; ctx.fill(press.path); }   // pressed: a darker wash
    if (sel) { // selected: lifted off the map. A soft shadow and a ring, the shape again, a white key line. No black outline.
      let ring = sel.path;
      if (sel.pieces) { // far-off specks (under 6x6 px on screen) keep their colour but get no ring: no string of little circles
        ring = new Path2D();
        for (const p of sel.pieces) if (p.w * k >= 6 || p.h * k >= 6) ring.addPath(p.path);
      }
      ctx.save();
      ctx.shadowColor = th.shadow; ctx.shadowBlur = 14 * d; ctx.shadowOffsetY = 3 * d;
      ctx.strokeStyle = th.sel; ctx.lineWidth = 5 / k; ctx.stroke(ring);
      ctx.restore();
      refill(sel);
      ctx.strokeStyle = th.selKey; ctx.lineWidth = 2 / k; ctx.stroke(ring);
    }

    // screen space: dots for places too small to see or tap, then names
    ctx.setTransform(d, 0, 0, d, 0, 0);
    dots = [];
    const R = k / kMin < 1.6 ? 3.6 : 4.6; // smaller on the whole map, where Europe's dots would run together (the tap range stays the same)
    for (const f of feats) {
      const wpx = (f.sbox[2] - f.sbox[0]) * k, hpx = (f.sbox[3] - f.sbox[1]) * k;
      if ((!f.st && !scene.dotsAll) || (wpx >= 12 && hpx >= 12)) continue; // smaller than 12x12 px on screen (on the US and China maps also the ones not visited)
      const x = f.c[0] * k + tx, y = f.c[1] * k + ty;
      if (x < -10 || y < -10 || x > cw + 10 || y > ch + 10) continue;
      const on = f === sel, wait = active && active.some(a => a[0] === f && a[1] < 0.5);
      ctx.beginPath(); ctx.arc(x, y, on ? R + 2 : R, 0, 6.2832);
      ctx.fillStyle = wait || !f.st ? th.foil[2] : f.col; ctx.fill();
      ctx.lineWidth = on ? 2 : 1.5; ctx.strokeStyle = on ? th.selKey : th.border; ctx.stroke();
      if (on) { ctx.beginPath(); ctx.arc(x, y, R + 3.8, 0, 6.2832); ctx.lineWidth = 1.5; ctx.strokeStyle = th.sel; ctx.stroke(); }
      dots.push({ x, y, f });
    }
    if (active) { raf = requestAnimationFrame(paint); return; }
    const wt = style.lang === 'zh' ? '500' : '600';
    const placed = [];
    let capAts = []; capSpot = []; waterSpot = [];
    const caps = sel && sel.cap && !sel.cap.self ? sel.cap.list : []; // a city-state has no extra mark: its own dot is the capital
    for (const c of caps) { // the capital (or capitals) of the selected place: a star now, the names after the place names
      const x = c.at[0] * k + tx, y = c.at[1] * k + ty;
      ctx.beginPath(); // a five-pointed star (a dot would read as "been there")
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 6; i ? ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
      ctx.closePath(); ctx.lineJoin = 'round';
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = th.label; ctx.fill();
      capAts.push([x, y, c]);
    }
    const labels = [];
    if (sel) labels.push({ f: sel, on: 1 });
    for (const f of feats) if (f.st && f !== sel && seen(f)) labels.push({ f });
    labels.sort((a, b) => (b.on || 0) - (a.on || 0) || b.f.big - a.f.big);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // names: written in full when they fit; if many do not (a phone, long names), every name on the map becomes its short form
    ctx.font = wt + ' 12px ' + style.font;
    let cand = 0, tight = 0;
    for (const l of labels) {
      const f = l.f;
      if (l.on || f.big * k * k < 520) continue;
      cand++; l.fit = ctx.measureText(style.label(f, 0)).width <= (f.sbox[2] - f.sbox[0]) * k * 0.92;
      if (!l.fit && style.label(f, 1)) tight++;
    }
    const short = tight > 0 && tight >= cand * 0.34;
    const putLabel = l => {
      const f = l.f, bwid = (f.sbox[2] - f.sbox[0]) * k, small = bwid < 12 || (f.sbox[3] - f.sbox[1]) * k < 12;
      let x = f.c[0] * k + tx, y = f.c[1] * k + ty, t = style.label(f, 0), above = false;
      ctx.font = (l.on ? '700 13px ' : wt + ' 12px ') + style.font;
      if (!l.on) {
        if (f.big * k * k < 520) return;
        if (short) { t = style.label(f, 1); if (!t || ctx.measureText(t).width > bwid * 0.92) return; }
        else if (!l.fit) return;
      } else if (small || ctx.measureText(t).width > bwid * 0.92) { y -= (small ? 15 : Math.min(40, (f.sbox[3] - f.sbox[1]) * k / 2 + 10)); above = true; }
      const w = ctx.measureText(t).width / 2 + 4;
      if (l.on && !above) { // the middle of a shape that curls round another one (Hebei round Beijing and Tianjin) is not in the shape: write the name where it is
        const ins = (px, py) => [[-w, -8], [w, -8], [-w, 8], [w, 8], [0, 0]].every(o => ctx.isPointInPath(f.path, (px + o[0] - tx) / k, (py + o[1] - ty) / k));
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (!ins(x, y)) search: for (let r = 6; r <= 90; r += 6) for (let a = 0; a < 16; a++) { const px = x + r * Math.cos(a * Math.PI / 8), py = y + r * Math.sin(a * Math.PI / 8); if (ins(px, py)) { x = px; y = py; break search; } }
        ctx.restore();
      }
      for (const q of capAts) if (l.on && Math.abs(x - q[0]) < w + 8 && Math.abs(y - q[1]) < 16) y = q[1] + (y <= q[1] ? -18 : 18); // never on top of a capital's star
      if (x < w || x > cw - w || y < 10 || y > ch - 10) { if (!l.on) return; }
      if (placed.some(q => Math.abs(q.x - x) < q.w + w && Math.abs(q.y - y) < 17)) return;
      placed.push({ x, y, w });
      // a name sits on its own colour: a thin halo of that colour (invisible inside the shape, a soft backing where it spills over), dark text
      ctx.lineWidth = l.on ? 4 : 3; ctx.strokeStyle = above ? th.halo : f.st ? f.col : th.foil[1]; ctx.lineJoin = 'round'; ctx.strokeText(t, x, y);
      ctx.fillStyle = above && th.dark ? th.ink : th.label; ctx.fillText(t, x, y);
    };
    // the selected name first, then the capitals' names, then every other name: a neighbour's name never takes the place of a capital's
    for (const l of labels) if (l.on) putLabel(l);
    for (const [x, y, c] of capAts) { // a capital's name: right of its dot, else left, else above; it gives way to the place name
      const t = (c.label || c)[style.lang]; ctx.font = wt + ' 12px ' + style.font;
      const w = ctx.measureText(t).width;
      // right, left, above, below: the first place where the whole name lies inside its own state or province
      // (so it never crosses a border or the selection ring); failing that, the first that is free
      const tries = [[x + 12 + w / 2, y], [x - 12 - w / 2, y], [x, y - 16], [x, y + 16]];
      const free = q => q[0] - w / 2 > 4 && q[0] + w / 2 < cw - 4 && q[1] > 10 && q[1] < ch - 10 && !placed.some(p => Math.abs(p.x - q[0]) < p.w + w / 2 + 4 && Math.abs(p.y - q[1]) < 17);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const within = q => [[-w / 2 - 2, -8], [w / 2 + 2, -8], [-w / 2 - 2, 8], [w / 2 + 2, 8], [0, 0]].every(o => ctx.isPointInPath(sel.path, (q[0] + o[0] - tx) / k, (q[1] + o[1] - ty) / k));
      const spot = tries.find(q => free(q) && within(q)) || tries.find(free), inShape = !!spot && within(spot);
      ctx.restore();
      capSpot.push(spot ? [spot[0], spot[1], w] : null);
      if (spot) {
        ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = !inShape ? th.halo : sel.st ? sel.col : th.foil[1]; ctx.lineJoin = 'round'; ctx.strokeText(t, spot[0], spot[1]); // a name that falls outside its own shape (at sea) gets the neutral halo, not the shape's colour
        ctx.fillStyle = th.label; ctx.fillText(t, spot[0], spot[1]);
        placed.push({ x: spot[0], y: spot[1], w: w / 2 + 4 });
      }
    }
    for (const l of labels) if (!l.on) putLabel(l);
    if (scene.waters) { // names of the oceans and seas: decoration, drawn last, dropped when they touch a place name, a dot, land, an inset, the edge or something over the map
      const zh = style.lang === 'zh', size = (cw < 600 ? (zh ? 12 : 10) : 12) + (k / kMin > 2.2 ? 1 : 0), sp = size * (zh ? 0.5 : 0.2), lh = size * 1.35;
      ctx.font = `500 ${size}px ${style.font}`; ctx.fillStyle = th.seaLabel; ctx.textAlign = 'center';
      const covers = style.covers ? style.covers() : []; // boxes of what floats over the canvas (the key, the zoom buttons), in canvas pixels
      const land = (x0, y0, x1, y1) => { // does any of a grid of points in the box fall on land (a place, a neighbour) or inside an inset frame?
        ctx.setTransform(k * d, 0, 0, k * d, tx * d, ty * d);
        let hit = false;
        for (let i = 0; i <= 6 && !hit; i++) for (let j = 0; j <= 3 && !hit; j++) {
          const px = x0 + (x1 - x0) * i / 6, py = y0 + (y1 - y0) * j / 3, mx = (px - tx) / k, my = (py - ty) / k;
          const inBox = b => mx >= b[0] && mx <= b[2] && my >= b[1] && my <= b[3];
          hit = scene.frames.some(fr => inBox(fr.box)) || (!!scene.context && ctx.isPointInPath(scene.context, px * d, py * d)) ||
            feats.some(f => inBox(f.box) && ctx.isPointInPath(f.path, px * d, py * d));
        }
        ctx.setTransform(d, 0, 0, d, 0, 0);
        return hit;
      };
      for (const group of scene.waters) for (const it of [].concat(group)) { // a list: the first of these places that fits
        const x = it.x * k + tx, y = it.y * k + ty, lines = zh ? [it.zh] : it.en;
        const w = Math.max(...lines.map(l => spacedWidth(ctx, l, sp))) / 2 + 6, h = lines.length * lh / 2 + 3;
        if (x < w - 4 || x > cw - w + 4 || y < h || y > ch - h - (style.bottom || 0)) continue;
        if (placed.some(q => Math.abs(q.x - x) < q.w + w && Math.abs(q.y - y) < (q.h || 9) + h)) continue;
        if (dots.some(q => Math.abs(q.x - x) < w + 6 && Math.abs(q.y - y) < h + 6)) continue;
        if (covers.some(c => x + w > c[0] && x - w < c[2] && y + h > c[1] && y - h < c[3])) continue;
        if (scene.watersOffLand && land(x - w + 4, y - h + 2, x + w - 4, y + h - 2)) continue; // (the US map only: the world and China maps keep their names as they were placed)
        placed.push({ x, y, w, h }); waterSpot.push({ x, y, w, h, text: lines.join(' ') });
        lines.forEach((l, i) => spaced(ctx, l, x, y + (i - (lines.length - 1) / 2) * lh, sp));
        break;
      }
    }
  }
  function draw(now) {
    if (now) { coarse = false; if (raf) cancelAnimationFrame(raf); paint(); return; }
    coarse = true;
    if (!raf) raf = requestAnimationFrame(paint);
    clearTimeout(idle); idle = setTimeout(() => { coarse = false; if (!raf) paint(); }, 160);
  }

  function hit(px, py) {
    let dot = null, bd = style.touch ? 20 : 10;
    for (const d of dots) { const q = Math.hypot(d.x - px, d.y - py); if (q < bd) { bd = q; dot = d.f; } }
    const x = (px - tx) / k, y = (py - ty) / k;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    let found = null;
    for (const f of feats) {
      const b = f.box;
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      if (ctx.isPointInPath(f.path, x, y)) { found = f; break; }
    }
    ctx.restore();
    // the land under the finger wins: a tap inside a country's shape opens that country, and a dot only counts where it covers
    // no other country (so a tap in Italy near the Vatican is Italy; the Vatican is picked from the list, or by zooming in).
    // On the US and China maps, where every small state has a dot, one exception: a tap right on the dot opens it, which is the only way
    // to hit Washington DC, a few pixels wide between Maryland and Virginia.
    if (dot && found && found !== dot && !(scene.dotsAll && bd <= (style.touch ? 8 : 5))) dot = null;
    return dot || found;
  }
  function zoomAt(px, py, f) {
    const k2 = Math.max(kMin * 0.9, Math.min(KMAX * kMin, k * f));
    tx = px - (px - tx) * (k2 / k); ty = py - (py - ty) * (k2 / k); k = k2;
    view.touched = true; userMoves++; clamp(); draw(); opt.onMove && opt.onMove();
  }
  let anim = 0;
  function flyTo(box, margin) { // box in map units; lands in the middle of the padded area
    const { p, aw, ah } = area(), m = margin == null ? 36 : margin;
    const bw = Math.max(box[2] - box[0], 4), bh = Math.max(box[3] - box[1], 4);
    let k2 = Math.min((aw - 2 * m) / bw, (ah - 2 * m) / bh);
    k2 = Math.max(kMin, Math.min(KMAX * kMin * 0.5, k2));
    flyView({ k: k2, tx: p.l + aw / 2 - (box[0] + box[2]) / 2 * k2, ty: p.t + ah / 2 - (box[1] + box[3]) / 2 * k2 });
  }
  function flyView(v) { // to a view taken earlier with getView() (closing a place's card goes back to where the map was)
    const k2 = v.k, tx2 = v.tx, ty2 = v.ty;
    const k0 = k, x0 = tx, y0 = ty, t0 = performance.now(), dur = opt.reduced ? 0 : 460;
    cancelAnimationFrame(anim);
    view.touched = v.touched != null ? v.touched : k2 > kMin * 1.001;
    const step = now => {
      const u = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - u, 3);
      const kk = k0 * Math.pow(k2 / k0, e);
      const c0x = (cw / 2 - x0) / k0, c0y = (ch / 2 - y0) / k0, c1x = (cw / 2 - tx2) / k2, c1y = (ch / 2 - ty2) / k2;
      k = kk; tx = cw / 2 - (c0x + (c1x - c0x) * e) * kk; ty = ch / 2 - (c0y + (c1y - c0y) * e) * kk;
      clamp();
      if (u < 1) { draw(); anim = requestAnimationFrame(step); } else draw(true);
    };
    anim = requestAnimationFrame(step);
  }
  function home() { flyTo(scene.focus || [0, 0, scene.W, scene.H], 0); view.touched = false; userMoves++; }

  // pointer handling: drag to pan, pinch to zoom, tap to pick (moved > 6 px = drag)
  const ptr = new Map();
  let moved = 0, pinch = 0;
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e); ptr.set(e.pointerId, p);
    cancelAnimationFrame(anim);
    if (ptr.size === 1) { moved = 0; if (style && scene) { press = hit(p[0], p[1]); draw(true); } }
    if (ptr.size === 2) { const a = [...ptr.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); moved = 99; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pos(e);
    if (!ptr.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && style && scene) opt.onHover && opt.onHover(hit(p[0], p[1]), p);
      return;
    }
    const q = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
    if (ptr.size === 1) {
      moved += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
      if (moved > 6) { press = null; tx += p[0] - q[0]; ty += p[1] - q[1]; view.touched = true; userMoves++; clamp(); draw(); canvas.classList.add('drag'); opt.onHover && opt.onHover(null); opt.onMove && opt.onMove(); }
    } else if (ptr.size === 2) {
      const a = [...ptr.values()], dist = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      if (pinch > 0) zoomAt((a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2, dist / pinch);
      pinch = dist;
    }
  });
  const up = e => {
    if (!ptr.has(e.pointerId)) return;
    const p = ptr.get(e.pointerId); ptr.delete(e.pointerId);
    canvas.classList.remove('drag');
    if (press) { press = null; draw(true); }
    if (ptr.size === 0 && moved <= 6 && e.type === 'pointerup') {
      opt.onPick && opt.onPick(hit(p[0], p[1]), p); // (p: where, in canvas pixels) touch: no double-tap zoom (pinch and the + button do that), a tap always picks
    }
    if (ptr.size < 2) pinch = 0;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => opt.onHover && opt.onHover(null));
  canvas.addEventListener('dblclick', e => { if (!style.touch) { const p = pos(e); zoomAt(p[0], p[1], 2.2); } });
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
    userMoves++; e.preventDefault(); opt.onMove && opt.onMove();
  });
  const ratio = () => opt.dpr || Math.min(window.devicePixelRatio || 1, 2); // opt.dpr: a fixed pixel ratio (the picture to save)
  new ResizeObserver(() => { dpr = ratio(); resize(); }).observe(canvas);
  dpr = ratio();

  return {
    setScene(s) {
      scene = s; feats = s.feats; sel = hover = press = null; intro = null; view.touched = false;
      feats.forEach((f, i) => { if (!f.seed) f.seed = (i + 1) * 2654435761 >>> 0; });
      const r = canvas.getBoundingClientRect(); cw = Math.max(50, r.width); ch = Math.max(50, r.height);
      const f = fit(); k = f.k; tx = f.tx; ty = f.ty; clamp();
      if (style) { restyle(); draw(true); }
    },
    setStyle(s) { style = s; if (scene) { restyle(); draw(true); } },
    setSel(f) { sel = f; draw(true); },
    setHover(f) { if (hover !== f) { hover = f; if (!intro) draw(true); } },
    // scratch the foil off `order` (visited shapes, first to last)
    play(order, total) {
      if (!order.length) return;
      const span = Math.min(total, 260 * order.length), dur = Math.max(520, Math.min(900, total * 0.45));
      intro = { t0: performance.now() + 60, items: order.map((f, i) => ({ f, at: 250 + (order.length > 1 ? i / (order.length - 1) : 0) * span, dur })) };
      introSeen = -1; if (raf) cancelAnimationFrame(raf); raf = 0; coarse = false; paint();
    },
    playing: () => !!intro,
    refit(keep) { if (!keep) view.touched = false; resize(); },
    redraw: () => draw(true),
    zoom: f => zoomAt(cw / 2, ch / 2, f),
    flyTo, home, flyView,
    getView: () => ({ k, tx, ty, touched: view.touched }),
    moves: () => userMoves,
    state: () => ({ k, tx, ty, kMin, cw, ch, capSpot, waterSpot }),
    screen: (x, y) => [x * k + tx, y * k + ty],
    canvas,
  };
}
