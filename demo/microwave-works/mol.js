// Two magnifiers: water molecules twisting back and forth with the field, and the plate's atoms held in a network.
// The field flips every 1.02 s here; in the oven it flips 4.9 billion times a second (2.45 GHz: 5 billion times slower).
const TAU = Math.PI * 2, PERIOD = 2.04; let K = 0, lastT = -1; // K: how far the molecules follow the field (0 off, 1 on)
let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const WATER = []; for (let i = 0; i < 15; i++) { let x, y, ok; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; ok = x * x + y * y < .62 && WATER.every((m) => (m.x - x) ** 2 + (m.y - y) ** 2 > .09); } while (!ok); WATER.push({ x, y, a: rnd() * TAU, ph: rnd() * .6, amp: .7 + rnd() * .5 }); }
const STARCH = [[[-.55, -.35], [-.2, -.42], [.15, -.3], [.5, -.38]], [[-.6, .32], [-.25, .22], [.1, .35], [.45, .25]]]; // two starch chains in the rice (sketch)
const NET = []; for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) { const x = (c + (r & 1) * .5) * .3, y = r * .26; if (x * x + y * y < .72) NET.push({ x, y, o: (r + c) & 1 }); }
function ball(g, x, y, r, c0, c1) { const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
export function drawMol(g, cx, cy, R, kind, t, opt) {
  const E = Math.cos(TAU * t / PERIOD), dark = opt.dark, ink = opt.ink, muted = opt.muted;
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = dark ? 'rgba(24,26,29,.94)' : 'rgba(250,249,246,.96)'; g.fill(); g.clip();
  const s = R * .92;
  if (kind === 'water' || kind === 'rice') {
    const heat = opt.heat || 0;
    if (kind === 'rice') for (const ch of STARCH) { g.strokeStyle = dark ? 'rgba(220,210,190,.5)' : 'rgba(150,130,100,.5)'; g.lineWidth = R * .05; g.beginPath(); ch.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s))); g.stroke(); for (const [x, y] of ch) ball(g, cx + x * s, cy + y * s, R * .085, '#f3ead8', '#b9a684'); }
    if (t !== lastT) { const dt = t - lastT; K += (opt.on ? 1 : -1) * (dt > 0 && dt < .5 ? dt / .6 : 1); lastT = t; } else if (t === 0) K = opt.on ? 1 : 0; K = Math.min(1, Math.max(0, K)); /* the field comes on and goes off over about half a second (called twice a frame, water and rice, with the same t; reduced motion keeps t at 0 and switches at once) */
    (kind === 'rice' ? WATER.filter((w) => Math.abs(w.y) < .2 || Math.abs(w.y) > .55) : WATER).forEach((m, i) => {
      // the dipole: the two hydrogens are the positive end, so they turn with the field, the way the arrow points (oxygen, the negative end, away from it).
      // A little behind the field, each a little off, a few only part of the way, some swinging over the top and some under: on average they lean with the field, not in step.
      const w = Math.tanh(2.2 * Math.cos(TAU * t / PERIOD - .35 - m.ph)), al = Math.max(-1, Math.min(1, m.amp * w)), side = i & 1 ? 1 : -1, off = ((m.a * 7.31) % 1 - .5) * .7;
      const lined = side * (Math.PI / 2) * (1 - al) + off + Math.sin(t * 2.3 + m.a * 4) * .16, rest = m.a + Math.sin(t * 1.7 + m.a) * .08; /* with no field they point every way */
      let d = (lined - rest) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; const ang = rest + d * K;
      const j = (opt.on ? .012 + heat * .02 : .006), x = cx + (m.x + Math.sin(t * 7.1 + m.a * 3) * j) * s, y = cy + (m.y + Math.cos(t * 6.3 + m.a * 5) * j) * s, r = R * .085;
      const hx = Math.cos(ang), hy = Math.sin(ang), sp = 52.25 * Math.PI / 180;
      for (const q of [-1, 1]) { const a = ang + q * sp; ball(g, x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, r * .58, '#ffffff', dark ? '#9aa1a8' : '#c4c8cc'); }
      ball(g, x, y, r, '#f0806f', '#b3362a'); void hx; void hy;
    });
  } else {
    g.strokeStyle = dark ? 'rgba(200,205,210,.35)' : 'rgba(60,65,72,.35)'; g.lineWidth = Math.max(1, R * .018);
    for (const a of NET) for (const b of NET) { const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2; if (d > 0 && d < .1 && a.x < b.x + 1e-6) { g.beginPath(); g.moveTo(cx + a.x * s, cy + a.y * s); g.lineTo(cx + b.x * s, cy + b.y * s); g.stroke(); } }
    for (const a of NET) { const j = .008, x = cx + (a.x + Math.sin(t * 9 + a.y * 20) * j) * s, y = cy + (a.y + Math.cos(t * 8 + a.x * 20) * j) * s; if (a.o) ball(g, x, y, R * .075, '#d8dde2', '#7d8690'); else ball(g, x, y, R * .06, '#b6c6d6', '#4f6478'); /* no red in the plate: red and white means water on this page */ }
  }
  g.restore();
  // the field arrow above the circle (grows, shrinks and flips)
  const ay = cy - R - R * .16, L = R * .7 * E;
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = Math.max(1.2, R * .022); g.globalAlpha = opt.on ? .85 : .25;
  g.beginPath(); g.moveTo(cx - L, ay); g.lineTo(cx + L, ay); g.stroke();
  if (Math.abs(L) > 4) { const d = Math.sign(L), hs = Math.min(R * .09, Math.abs(L) * .5); g.beginPath(); g.moveTo(cx + L, ay); g.lineTo(cx + L - d * hs, ay - hs * .6); g.lineTo(cx + L - d * hs, ay + hs * .6); g.closePath(); g.fill(); }
  g.globalAlpha = 1;
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.strokeStyle = muted; g.lineWidth = 1; g.stroke();
}
