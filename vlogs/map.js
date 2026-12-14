// The vlog map's viewer: a 2D canvas with pan / zoom / tap and round pins that merge into one numbered pin when they
// would touch. No dependencies. The base maps come from /trip/geo.js (the same shapes and projections as /trip/);
// the pointer handling follows /trip/map.js so the two maps feel the same in the hand.

const KMAX = 60;       // how far in, relative to the whole map
const FOCUS_MAX = 8;   // how far in choosing a region goes, relative to the whole map
const MERGE = 34;      // pins closer than this many screen pixels become one (about two of the biggest pins side by side)
const NEAR = 6;        // from this zoom on (relative to the whole map: a country, as choosing China gives, or a state) every place
const MERGE_NEAR = 12; // has its own pin, merged only with a place it would almost cover, and its name beside it
const FONT_NUM = '700 12px system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif';
const FONT_LABEL = '600 11.5px system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif';

export function createPinMap(canvas, opt) {
  const ctx = canvas.getContext('2d');
  let scene = null, style = null, pins = [], selKeys = new Set(), hot = null;
  let selLand = null; // the state or country that was tapped (its name is in the card)
  const probe = document.createElement('canvas').getContext('2d'); // for hit-testing shapes, never drawn
  let cw = 300, ch = 200, dpr = 1, k = 1, tx = 0, ty = 0, kMin = 1;
  let clusters = [], labels = [], raf = 0, anim = null, coarse = false, idle = 0;
  const view = { touched: false };

  function area() {
    const p = (opt.pad && opt.pad(cw, ch)) || { t: 0, r: 0, b: 0, l: 0 };
    return { p, aw: Math.max(40, cw - p.l - p.r), ah: Math.max(40, ch - p.t - p.b) };
  }
  function fitBox(b, maxRel) { // [x0, y0, x1, y1] in map units -> { k, tx, ty }
    const { p, aw, ah } = area();
    const w = Math.max(b[2] - b[0], 1e-6), h = Math.max(b[3] - b[1], 1e-6);
    let kk = Math.min(aw / w, ah / h);
    kk = Math.max(kMin, Math.min(kMin * (maxRel || KMAX), kk));
    return { k: kk, tx: p.l + aw / 2 - (b[0] + b[2]) / 2 * kk, ty: p.t + ah / 2 - (b[1] + b[3]) / 2 * kk };
  }
  function home() {
    if (!scene) return;
    const b = scene.frame || [0, 0, scene.W, scene.H];
    const { aw, ah } = area();
    kMin = Math.min(aw / (b[2] - b[0]), ah / (b[3] - b[1]));
    const f = fitBox(b, 1);
    k = f.k; tx = f.tx; ty = f.ty; view.touched = false;
  }
  function clamp() { // keep some of the map on screen
    if (!scene) return;
    const m = 60;
    tx = Math.min(cw - m, Math.max(m - scene.W * k, tx));
    ty = Math.min(ch - m, Math.max(m - scene.H * k, ty));
  }

  // how close (screen pixels) two pins may come before they merge, at zoom kk
  const mergeAt = kk => kk >= kMin * NEAR * 0.999 ? MERGE_NEAR : MERGE;
  // pins -> clusters at the current zoom: the pins with the most episodes claim first, the others join the nearest claim of the
  // same group (p.g: a region or a country), so a numbered pin never mixes two regions
  function cluster() {
    const order = pins.slice().sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1));
    const out = [], merge = mergeAt(k);
    for (const p of order) {
      const sx = p.x * k + tx, sy = p.y * k + ty;
      let best = null, bd = merge;
      for (const c of out) { if (c.g !== p.g) continue; const d = Math.hypot(c.sx - sx, c.sy - sy); if (d < bd) { bd = d; best = c; } }
      if (best) { best.pins.push(p); for (const e of p.eps) best.eps.add(e); }
      else out.push({ sx, sy, g: p.g, pins: [p], eps: new Set(p.eps) });
    }
    for (const c of out) {
      c.n = c.eps.size;
      c.r = c.n > 1 ? Math.min(18, 8 + Math.sqrt(c.n) * 2.2) : 7; // the area grows with the episodes, so a busy place reads as one
      c.keys = c.pins.map(p => p.key);
      c.key = c.keys.length === 1 ? c.keys[0] : null;
    }
    // pins of two groups may stand close together: push them apart until they only touch, so each can be seen and tapped
    for (let it = 0; it < 8; it++) {
      let moved = false;
      for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
        const a = out[i], b = out[j], need = a.r + b.r + 3;
        let dx = b.sx - a.sx, dy = b.sy - a.sy, d = Math.hypot(dx, dy);
        if (d >= need) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const push = (need - d) / 2, ux = dx / d, uy = dy / d;
        a.sx -= ux * push; a.sy -= uy * push; b.sx += ux * push; b.sy += uy * push; moved = true;
      }
      if (!moved) break;
    }
    clusters = out;
  }

  function draw() {
    raf = 0;
    if (!scene || !style) return;
    const th = style.theme;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = th.sea; ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    const px = 1 / k;
    if (scene.grat) { ctx.strokeStyle = th.seaLine; ctx.lineWidth = 0.8 * px; ctx.stroke(scene.grat); }
    if (scene.context) { // the neighbours of the US: blank land, not part of the map
      if (!coarse) { ctx.strokeStyle = th.coast; ctx.lineWidth = 2.4 * px; ctx.stroke(scene.context); }
      ctx.fillStyle = th.blank; ctx.fill(scene.context, 'evenodd');
      ctx.strokeStyle = th.blankLine; ctx.lineWidth = 0.6 * px; ctx.stroke(scene.context);
    }
    for (const f of scene.frames || []) { // the inset boxes (Alaska, Hawaii, the Caribbean): sea with a thin frame, over the neighbours
      const b = f.box; ctx.fillStyle = th.sea; ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      ctx.strokeStyle = th.coast; ctx.lineWidth = px; ctx.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    }
    if (!coarse) { ctx.strokeStyle = th.coast; ctx.lineWidth = 2.4 * px; for (const f of scene.feats) ctx.stroke(f.path); }
    for (const f of scene.feats) {
      ctx.fillStyle = f.on ? th.land : th.landOff;
      ctx.fill(f.path, 'evenodd');
    }
    if (selLand && scene.feats.includes(selLand)) { ctx.globalAlpha = 0.22; ctx.fillStyle = th.sel; ctx.fill(selLand.path, 'evenodd'); ctx.globalAlpha = 1; }
    ctx.strokeStyle = th.landLine; ctx.lineWidth = 0.75 * px;
    for (const f of scene.feats) ctx.stroke(f.path);
    if (selLand && scene.feats.includes(selLand)) { ctx.strokeStyle = th.sel; ctx.lineWidth = 1.6 * px; ctx.stroke(selLand.path); }
    ctx.restore();

    // pins, in screen pixels
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cluster();
    // the inset boxes (Alaska, Hawaii, the Caribbean) say what they are at every zoom, so they are not read as land next door;
    // the name goes in the first inner corner of the box that no pin covers (bottom left first: Florida's pins sit by the
    // Caribbean box's top left), else just under or over the box
    if (scene.frames && opt.frameName) {
      ctx.font = FONT_LABEL; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
      for (const f of scene.frames) {
        const nm = opt.frameName(f.id); if (!nm) continue;
        const x0 = f.box[0] * k + tx, y0 = f.box[1] * k + ty, x1 = f.box[2] * k + tx, y1 = f.box[3] * k + ty;
        if (x0 > cw || y0 > ch || x1 < 0 || y1 < 0) continue;
        const w = ctx.measureText(nm).width, h = 14, m = 6;
        // the inner corners of the part of the box that is on screen
        const vx0 = Math.max(x0, 0), vy0 = Math.max(y0, 0), vx1 = Math.min(x1, cw), vy1 = Math.min(y1, ch);
        // inside the box when the name fits in it, else just under or over it; where every spot has a pin, no name
        const spots = (w + 2 * m <= vx1 - vx0 ? [[vx0 + m, vy1 - m - h], [vx0 + m, vy0 + m], [vx1 - m - w, vy1 - m - h], [vx1 - m - w, vy0 + m]] : [])
          .concat([[vx0, vy1 + 3], [vx0, vy0 - h - 3]]);
        const free = ([x, y]) => x >= 0 && y >= 0 && x + w <= cw && y + h <= ch && !clusters.some(c => c.sx + c.r + 3 > x && c.sx - c.r - 3 < x + w && c.sy + c.r + 3 > y && c.sy - c.r - 3 < y + h);
        const spot = spots.find(free); if (!spot) continue;
        const [x, y] = spot;
        ctx.lineWidth = 3; ctx.strokeStyle = th.halo; ctx.strokeText(nm, x, y);
        ctx.fillStyle = th.label; ctx.fillText(nm, x, y);
      }
    }
    // the chosen place or numbered pin: its pins wear a ring, the others step back
    const chosen = c => selKeys.size && c.keys.some(x => selKeys.has(x));
    for (const c of clusters) {
      const on = chosen(c), over = hot && c === hot;
      ctx.globalAlpha = selKeys.size && !on ? 0.45 : 1;
      if (on) {
        ctx.beginPath(); ctx.arc(c.sx, c.sy, c.r + 6, 0, Math.PI * 2);
        ctx.fillStyle = th.shadow; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(c.sx, c.sy, c.r + (over ? 1.5 : 0), 0, Math.PI * 2);
      // a soft shadow lifts the pin off the land (not while the map moves)
      if (!coarse && th.drop) { ctx.shadowColor = th.drop; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1.5; }
      ctx.fillStyle = th.pin; ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = th.pinRing; ctx.stroke();
      if (on) { ctx.beginPath(); ctx.arc(c.sx, c.sy, c.r + 4.5, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = th.sel; ctx.stroke(); }
      if (c.n > 1) {
        ctx.fillStyle = th.onPin; ctx.font = FONT_NUM; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(c.n), c.sx, c.sy + 0.5);
      }
    }
    ctx.globalAlpha = 1;
    // zoomed in to a country or a state: each place's name beside its pin (in the page's language), on one line, where it
    // covers no pin, no other name and stays on screen (right, left, above, below); where none of these is free, no name
    labels = [];
    if (opt.pinName && k >= kMin * NEAR * 0.999 && !coarse) {
      ctx.font = FONT_LABEL; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
      const taken = [], h = 14, gap = 5, { p: pd } = area(); // inside the padding: clear of the zoom buttons
      const clear = (x, y, w) => x >= Math.max(2, pd.l) && y >= 2 && x + w <= cw - Math.max(2, pd.r) && y + h <= ch - 2 &&
        !clusters.some(c => c.sx + c.r + 2 > x && c.sx - c.r - 2 < x + w && c.sy + c.r + 2 > y && c.sy - c.r - 2 < y + h) &&
        !taken.some(b => b[0] < x + w + 4 && b[2] + 4 > x && b[1] < y + h && b[3] > y);
      for (const c of clusters.slice().sort((a, b) => b.n - a.n)) {
        if (!c.key) continue;
        const nm = opt.pinName(c.key); if (!nm) continue;
        const w = ctx.measureText(nm).width, d = c.r + gap;
        const spot = [[c.sx + d, c.sy - h / 2], [c.sx - d - w, c.sy - h / 2], [c.sx - w / 2, c.sy - d - h], [c.sx - w / 2, c.sy + d]].find(([x, y]) => clear(x, y, w));
        if (!spot) continue;
        const [x, y] = spot; taken.push([x, y, x + w, y + h]); labels.push({ key: c.key, name: nm, x, y, w, h });
        ctx.globalAlpha = selKeys.size && !chosen(c) ? 0.55 : 1;
        ctx.lineWidth = 3; ctx.strokeStyle = th.halo; ctx.strokeText(nm, x, y + h / 2);
        ctx.fillStyle = th.label; ctx.fillText(nm, x, y + h / 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const settle = () => { clearTimeout(idle); idle = setTimeout(() => { coarse = false; redraw(); }, 140); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    const was = { cw, ch };
    cw = Math.max(1, r.width); ch = Math.max(1, r.height); dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    if (!scene) return;
    if (!view.touched) home();
    else { // keep the centre where it was
      const cx = (was.cw / 2 - tx) / k, cy = (was.ch / 2 - ty) / k, rel = k / kMin;
      const b = scene.frame || [0, 0, scene.W, scene.H], { aw, ah } = area();
      kMin = Math.min(aw / (b[2] - b[0]), ah / (b[3] - b[1]));
      k = rel * kMin; tx = cw / 2 - cx * k; ty = ch / 2 - cy * k;
    }
    redraw();
  }

  function go(target, ms) {
    cancelAnimationFrame(anim && anim.raf);
    if (ms <= 0 || opt.still) { k = target.k; tx = target.tx; ty = target.ty; clamp(); redraw(); return; }
    const from = { k, tx, ty }, t0 = performance.now();
    // zoom in log space; the place zoomed to slides in a straight line on screen to the middle (zooming out: the place left
    // does), so the map never sweeps over empty sea on the way (China from the whole world crossed the Pacific)
    const step = now => {
      const u = Math.min(1, (now - t0) / ms), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const lk = Math.log(from.k) + (Math.log(target.k) - Math.log(from.k)) * e; k = Math.exp(lk);
      const fx = (cw / 2 - from.tx) / from.k, fy = (ch / 2 - from.ty) / from.k, gx = (cw / 2 - target.tx) / target.k, gy = (ch / 2 - target.ty) / target.k;
      const w = target.k >= from.k ? 1 - from.k * (1 - e) / k : target.k * e / k;
      const cx = fx + (gx - fx) * w, cy = fy + (gy - fy) * w; tx = cw / 2 - cx * k; ty = ch / 2 - cy * k;
      coarse = u < 1; draw();
      if (u < 1) anim.raf = requestAnimationFrame(step); else { anim = null; redraw(); }
    };
    anim = { raf: requestAnimationFrame(step) };
  }
  function zoomAt(f, x, y) {
    const k2 = Math.max(kMin, Math.min(KMAX * kMin, k * f));
    tx = x - (x - tx) * (k2 / k); ty = y - (y - ty) * (k2 / k); k = k2;
    view.touched = k > kMin * 1.001; clamp(); coarse = true; settle(); redraw();
  }
  function hit(x, y) {
    let best = null, bd = 1e9;
    const slack = matchMedia('(pointer: coarse)').matches ? 16 : 6;
    for (const c of clusters) { const d = Math.hypot(c.sx - x, c.sy - y) - c.r; if (d < slack && d < bd) { bd = d; best = c; } }
    return best;
  }

  // pointer handling: drag to pan, pinch to zoom, tap to pick (moved > 6 px = drag)
  const ptr = new Map(); let moved = 0, pinch = 0;
  const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, pos(e)); moved = ptr.size > 1 ? 99 : 0;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    cancelAnimationFrame(anim && anim.raf); anim = null;
  });
  canvas.addEventListener('pointermove', e => {
    const p = pos(e);
    if (!ptr.has(e.pointerId)) {
      if (e.pointerType === 'mouse') { const c = hit(p[0], p[1]); if (c !== hot) { hot = c; canvas.style.cursor = c ? 'pointer' : ''; redraw(); } opt.onHover && opt.onHover(c, p, c ? null : land(p[0], p[1])); }
      return;
    }
    const q = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
    if (ptr.size === 1) {
      moved += Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (moved > 6) { tx += p[0] - q[0]; ty += p[1] - q[1]; view.touched = true; clamp(); coarse = true; settle(); canvas.classList.add('drag'); redraw(); }
    } else if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch = d;
    }
  });
  const up = e => {
    if (!ptr.has(e.pointerId)) return;
    const p = ptr.get(e.pointerId); ptr.delete(e.pointerId);
    if (ptr.size < 2) pinch = 0;
    canvas.classList.remove('drag');
    if (ptr.size === 0 && moved <= 6 && e.type === 'pointerup') pick(hit(p[0], p[1]), p);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { if (hot) { hot = null; redraw(); } opt.onHover && opt.onHover(null); });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const p = pos(e); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), p[0], p[1]);
  }, { passive: false });

  // the state or country under a point of the canvas (screen pixels), or null for the sea
  function land(x, y) {
    if (!scene) return null;
    const mx = (x - tx) / k, my = (y - ty) / k;
    let best = null;
    for (const f of scene.feats) {
      if (mx < f.box[0] || mx > f.box[2] || my < f.box[1] || my > f.box[3]) continue;
      if (probe.isPointInPath(f.path, mx, my, 'evenodd') && (!best || f.area < best.area)) best = f;
    }
    return best;
  }
  // a pin with one place opens it; a numbered pin of several places zooms in just far enough for them to start coming apart
  // (never so far that only the state lines are left) and hands its places to the page, which lists their episodes; land away
  // from a pin opens the state or country there
  function pick(c, p) {
    if (!c) { const f = p && land(p[0], p[1]); if (f && opt.onLand) opt.onLand(f); else opt.onPick && opt.onPick(null); return; }
    if (c.key) { opt.onPick && opt.onPick(c.key); return; }
    spread(c.keys);
    opt.onGroup ? opt.onGroup(c.keys) : opt.onPick && opt.onPick(c.keys[0]);
  }
  // how many groups these pins make at zoom kk (the same merging as cluster(), on these pins only)
  function groupsAt(keys, kk) {
    const ps = pins.filter(p => keys.includes(p.key)).sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1)), out = [];
    const merge = mergeAt(kk);
    for (const p of ps) { const x = p.x * kk, y = p.y * kk; if (!out.some(c => Math.hypot(c[0] - x, c[1] - y) < merge)) out.push([x, y]); }
    return out.length;
  }
  // zoom in on a numbered pin: the smallest step at which it comes apart, and a little more so the parts read as separate pins;
  // at most 4 times closer in one go and never closer than its places' box needs. The centre is the middle of its places.
  function spread(keys, ms) {
    const b = boxOf(keys); if (!b) return;
    const { p, aw, ah } = area(), room = 56, w = b[2] - b[0], h = b[3] - b[1];
    const fitK = w === 0 && h === 0 ? KMAX * kMin : Math.min((aw - 2 * room) / Math.max(w, 1e-6), (ah - 2 * room) / Math.max(h, 1e-6));
    const cap = Math.max(k, Math.min(KMAX * kMin, fitK, k * 4));
    let kk = cap;
    for (let z = k * 1.15; z < cap; z *= 1.1) if (groupsAt(keys, z) > 1) { kk = Math.min(cap, z * 1.35); break; }
    view.touched = true;
    go({ k: kk, tx: p.l + aw / 2 - (b[0] + b[2]) / 2 * kk, ty: p.t + ah / 2 - (b[1] + b[3]) / 2 * kk }, ms == null ? 420 : ms);
  }
  function boxOf(keys) {
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of pins) if (keys.includes(p.key)) { b[0] = Math.min(b[0], p.x); b[1] = Math.min(b[1], p.y); b[2] = Math.max(b[2], p.x); b[3] = Math.max(b[3], p.y); }
    return b[2] < b[0] ? null : b;
  }
  // bring these pins into view: fit their box with room around it. maxStep: zoom in at most this many times in one go
  // (a numbered pin opens up in steps). A single pin is shown at four times the whole map, or closer if already closer; a few
  // pins close together (a region: Shanghai and Hangzhou) at most FOCUS_MAX times, so the coast and the neighbours still show.
  function focus(keys, maxStep, ms) {
    const b = boxOf(keys); if (!b) return;
    const { p, aw, ah } = area(), room = 56;
    const w = b[2] - b[0], h = b[3] - b[1];
    let kk = w === 0 && h === 0 ? Math.max(k, kMin * 4) : Math.min(kMin * FOCUS_MAX, (aw - 2 * room) / Math.max(w, 1e-6), (ah - 2 * room) / Math.max(h, 1e-6));
    if (maxStep) kk = Math.min(kk, k * maxStep);
    kk = Math.max(kMin, Math.min(KMAX * kMin, kk));
    view.touched = true;
    go({ k: kk, tx: p.l + aw / 2 - (b[0] + b[2]) / 2 * kk, ty: p.t + ah / 2 - (b[1] + b[3]) / 2 * kk }, ms == null ? 420 : ms);
  }
  // make sure one pin is on screen (inside the padded area), panning as little as possible
  function reveal(keys) {
    const b = boxOf(keys); if (!b) return;
    const { p, aw, ah } = area(), m = 40;
    const x0 = b[0] * k + tx, y0 = b[1] * k + ty, x1 = b[2] * k + tx, y1 = b[3] * k + ty;
    if (x0 >= p.l + m && x1 <= p.l + aw - m && y0 >= p.t + m && y1 <= p.t + ah - m) return;
    if (x1 - x0 > aw - 2 * m || y1 - y0 > ah - 2 * m) { focus(keys); return; }
    let dx = 0, dy = 0;
    if (x0 < p.l + m) dx = p.l + m - x0; else if (x1 > p.l + aw - m) dx = p.l + aw - m - x1;
    if (y0 < p.t + m) dy = p.t + m - y0; else if (y1 > p.t + ah - m) dy = p.t + ah - m - y1;
    view.touched = true; go({ k, tx: tx + dx, ty: ty + dy }, 320);
  }

  new ResizeObserver(resize).observe(canvas);
  return {
    setScene(s) { scene = s; selKeys = new Set(); selLand = null; hot = null; resize(); home(); redraw(); },
    setStyle(s) { style = s; redraw(); },
    setPins(p) { pins = p; redraw(); },
    select(keys) { selKeys = new Set(keys == null ? [] : [].concat(keys)); if (selKeys.size) selLand = null; redraw(); }, // a place, or the places of a numbered pin
    selectLand(f) { selLand = f; if (f) selKeys = new Set(); redraw(); },
    land,
    focus, reveal, spread,
    home(ms) { if (!scene) return; const b = scene.frame || [0, 0, scene.W, scene.H]; const f = fitBox(b, 1); view.touched = false; go(f, ms == null ? 360 : ms); },
    zoomBy(f) { const { p, aw, ah } = area(); zoomAt(f, p.l + aw / 2, p.t + ah / 2); },
    redraw,
    state: () => ({ k, kMin, tx, ty, cw, ch, clusters: clusters.map(c => ({ x: c.sx, y: c.sy, r: c.r, n: c.n, keys: c.keys })), labels: labels.slice() }),
  };
}
