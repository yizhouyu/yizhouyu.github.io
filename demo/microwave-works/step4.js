// Step 4: the door. Its metal screen has holes about 1 mm across; the visitor makes them bigger and sees when waves start to leak.
// How much gets through comes from lab/mesh.c (3-D field through one cell of the hole pattern, in data.js); light always passes.
import { DATA } from './data.js?v=ddddab90';
import { LAMBDA, LIGHT } from './phys.js?v=ddddab90';
// what would come out at the door, in mW/cm²: the share that gets through × the waves hitting the inside of the door (step 1's field)
export const leakMW = (T) => T * (DATA.door && DATA.door.S_mean ? DATA.door.S_mean : 7000) / 10;

const DMIN = .5, DMAX = 60; // mm (the computed range: lab/mesh.log, lab/mesh16.log)
let S = null, screen0 = null;
export function reset() { S = { d: 1, moved: false, big: false, nudge: 0 }; }
reset();
const toD = (u) => DMIN * Math.pow(DMAX / DMIN, u), toU = (d) => Math.log(d / DMIN) / Math.log(DMAX / DMIN);
// the hole size in the steps it is shown in (0.1 mm below 1 cm, then 1 mm: len() in app.js, both languages), so one size shown is always one result
export const snap = (d) => Math.min(DMAX, Math.max(DMIN, d < 9.95 ? Math.round(d * 10) / 10 : Math.round(d)));
const SIZES = []; for (let i = 5; i < 100; i++) SIZES.push(i / 10); for (let i = 10; i <= 60; i++) SIZES.push(i); // every size that can be shown, in order (the arrow keys go one at a time)
// power transmission for hole d (mm): the computed table (log-log interpolation); before it exists, the small-hole estimate
export function trans(d) {
  const M = DATA.mesh; if (M && M.length > 2) { const m = M.slice().sort((a, b) => a[0] - b[0]); if (d <= m[0][0]) return m[0][2] * Math.pow(d / m[0][0], 6); for (let i = 1; i < m.length; i++) if (d <= m[i][0]) { const f = Math.log(d / m[i - 1][0]) / Math.log(m[i][0] / m[i - 1][0]); return Math.exp(Math.log(m[i - 1][2]) + f * (Math.log(m[i][2]) - Math.log(m[i - 1][2]))); } return m[m.length - 1][2]; }
  const a = d / 2, s = 1.5 * d, k = 2 * Math.PI / LAMBDA, t = .5; const amp = 8 / 3 * k * a ** 3 / s ** 2, cut = Math.exp(-2 * Math.PI / (1.706 * d) * Math.sqrt(Math.max(0, 1 - (1.706 * d / LAMBDA) ** 2)) * t); return Math.min(1, (amp * cut) ** 2);
}
export function init(sc) { screen0 = sc.oven.screen; }
export function show(sc, on) { const el = document.getElementById('door'); if (el) el.hidden = !on; setHoles(sc, on ? S.d : 1); if (on && !S.moved) S.nudge = -1; /* the slider moves a little by itself once, to show it can be dragged */ }
function setHoles(sc, d) { if (!sc) return; const m = sc.oven.screen.material.alphaMap, w = sc.oven.win; m.repeat.set((w.x1 - w.x0) / (1.5 * d / 10), (w.y1 - w.y0) / (1.5 * d / 10)); sc.mark(); }
export function act(a, api) { }
export function tick(now, dt, api) { if (api.reduce || !api.sc) return; S.t4 = (S.t4 || 0) + dt; const n = 45 - Math.floor(S.t4 % 45), txt = `0:${String(n).padStart(2, '0')}`; if (txt !== S.disp) { S.disp = txt; api.sc.oven.drawDisplay(txt, true); } } /* the display counts down in real time while the oven runs (from 0:45, again and again) */
export function words(t, { len, lang }) {
  const w = t.s4, T_ = trans(S.d);
  const sig2 = (x) => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1)); return Math.round(x / p) * p; }, n = LAMBDA / S.d < 10 ? Math.round(LAMBDA / S.d * 10) / 10 : sig2(LAMBDA / S.d), m = sig2(S.d / .0005), lk = leakMW(T_);
  /* the words turn to "bigger holes let the waves out" by the share that gets through (1 in 100), not at the FDA limit; back below 1 in 200, so dragging to and fro does not flicker */
  if (!S.big && T_ >= .01) S.big = true; else if (S.big && T_ < .005) S.big = false; const big = S.big;
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (q, k) => o[k] ?? q);
  const num = lk < .01 ? null : (lk < 1 ? Number(lk.toPrecision(2)) : lk < 10 ? Math.round(lk * 10) / 10 : Math.round(lk)).toLocaleString('en-US');
  const o = { n: n.toLocaleString(), m: m.toLocaleString(), x: num === null ? w.under : w.about.replace('{v}', num) };
  /* both forms of the question and of the sentence keep their room (the hidden one is laid under the shown one), so nothing below moves when they change */
  const ratio = fill(w.ratio, o), ratioBig = fill(w.ratioBig, o);
  const say = S.moved ? (big ? ratioBig : ratio) : [w.say, ratio, w.try].join(lang === 'zh' ? '' : ' '); /* Chinese sentences join without spaces */ /* the question is answered at once; the slider is the experiment */
  const note = S.moved ? fill(w.leak, o) + (w.big.charCodeAt(0) > 255 ? '' : ' ') + w.big : ''; /* once the holes were tried, whatever their size: the leak as computed here, and the real-door warning */
  return { ask: big ? w.askBig : w.ask, askAlt: big ? w.ask : w.askBig, say, sayAlt: S.moved ? (big ? ratio : ratioBig) : '', acts: `<button class="btn primary" data-a="next">${w.next}</button>`, note }; /* the way on is there from the start */
}
function fmtFrac(x, lang) { if (x < 1e-6) return lang === 'zh' ? '不到百万分之一' : 'less than 1 in a million'; if (x > .2) return Math.round(x * 100) + '%'; const n = Math.round(1 / x); const r = n > 1000 ? Math.round(n / Math.pow(10, Math.floor(Math.log10(n)) - 1)) * Math.pow(10, Math.floor(Math.log10(n)) - 1) : n; return lang === 'zh' ? `${r.toLocaleString()} 分之一` : `1 in ${r.toLocaleString()}`; }
export function overlay(now, api) {
  const el = document.getElementById('door'); if (!el) return;
  const t = api.L().s4;
  if (!el.dataset.built) { el.dataset.built = 1; el.innerHTML = `<label class="cap" for="hole"><span id="holeL"></span> <b id="holeV"></b></label><input id="hole" type="range" min="0" max="1" step="0.001"><canvas id="ruler" height="86"></canvas><div class="meter"><div class="cap" id="thrL"></div><div class="mbar"><i id="mfill"></i></div><b id="thrV"></b><div class="mticks" id="mticks"></div></div>`;
    const inp = el.querySelector('#hole'); inp.value = toU(S.d); inp.addEventListener('input', () => { S.d = snap(toD(+inp.value)); inp.value = toU(S.d); /* the slider stops at the size it shows and works out that size: the same size shown always gives the same numbers */ if (!S.moved) { S.moved = true; api.first('door'); } setHoles(api.sc, S.d); api.render(); }); inp.addEventListener('keydown', (e) => { const k = e.key, i = SIZES.findIndex((v) => Math.abs(v - S.d) < 1e-9); const j = k === 'ArrowRight' || k === 'ArrowUp' ? i + 1 : k === 'ArrowLeft' || k === 'ArrowDown' ? i - 1 : k === 'PageUp' ? i + 10 : k === 'PageDown' ? i - 10 : k === 'Home' ? 0 : k === 'End' ? SIZES.length - 1 : null; if (j === null || i < 0) return; e.preventDefault(); inp.value = toU(SIZES[Math.max(0, Math.min(SIZES.length - 1, j))]); inp.dispatchEvent(new Event('input')); inp.dispatchEvent(new Event('change')); }); /* keys: one shown size at a time (a step of the range itself is smaller than one shown size and would snap back) */ inp.addEventListener('change', () => api.track('set_hole', { mm: Math.round(S.d) }, [String(Math.round(S.d))])); }
  { const inp = el.querySelector('#hole'); /* the nudge: 0.6 s after the step opens, the holes widen to 1.8 mm and back in 1.4 s (real numbers all the way); not with reduced motion, never once the visitor has moved it */
    if (S.nudge === -1) S.nudge = api.reduce ? 0 : now + 600;
    if (S.nudge > 0 && S.moved) S.nudge = 0;
    if (S.nudge > 0 && now >= S.nudge) { const p = (now - S.nudge) / 1400; S.d = p >= 1 ? 1 : snap(Math.exp(Math.log(1.8) * Math.sin(Math.PI * p))); if (p >= 1) S.nudge = 0; inp.value = toU(S.d); setHoles(api.sc, S.d); api.render(); } }
  const T_ = trans(S.d); el.querySelector('#holeL').textContent = t.hole; el.querySelector('#holeV').textContent = api.len(S.d);
  el.querySelector('#thrL').textContent = t.through; el.querySelector('#mticks').innerHTML = t.scale.map((x) => `<span>${x}</span>`).join(''); el.querySelector('#thrV').textContent = fmtFrac(T_, api.lang);
  el.querySelector('#mfill').style.width = Math.max(0, Math.min(100, (Math.log10(Math.max(T_, 1e-9)) + 9) / 9 * 100)) + '%';
  // one ruler (each mark 10 times the last): light, the hole, the microwave
  const cv = el.querySelector('#ruler'), W = cv.clientWidth, RH = cv.clientHeight || 86, dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== W * dpr || cv.height !== RH * dpr) { cv.width = W * dpr; cv.height = RH * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, RH); const st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink').trim(), mu = st.getPropertyValue('--muted').trim(), ac = st.getPropertyValue('--accent').trim();
  const small = RH < 80, yL = small ? 30 : 44, lo = -4, hi = 3, X = (mm) => 8 + (Math.log10(mm) - lo) / (hi - lo) * (W - 16); g.strokeStyle = mu; g.lineWidth = 1; g.beginPath(); g.moveTo(8, yL); g.lineTo(W - 8, yL); g.stroke();
  g.font = `11px ${st.getPropertyValue('--b')}`; g.fillStyle = mu;
  const TL = { '-3': '1 µm', '-1': '0.1 mm', '0': '1 mm' };
  for (let e = lo; e <= hi; e++) { const x = X(Math.pow(10, e)); g.beginPath(); g.moveTo(x, yL - 4); g.lineTo(x, yL + 4); g.stroke(); if (TL[e]) { g.textAlign = e === hi ? 'right' : 'center'; g.fillText(TL[e], e === hi ? x + 4 : x, yL + (small ? 15 : 17)); } }
  g.fillStyle = '#d9a52a'; g.fillRect(X(LIGHT[0]), yL - 6, X(LIGHT[1]) - X(LIGHT[0]), 12); g.fillStyle = ink; g.textAlign = 'left'; g.fillText(api.lang === 'zh' ? '可见光' : 'light', X(LIGHT[0]) - 4, yL - (small ? 14 : 20));
  g.fillStyle = mu; g.textAlign = 'center'; g.fillText(t.real, X(1), yL - (small ? 14 : 20)); /* the holes of a real door, over the 1 mm mark */
  g.fillStyle = ac; g.beginPath(); g.arc(X(LAMBDA), yL, 6, 0, 7); g.fill(); g.fillStyle = ink; g.textAlign = 'right'; { const free = W - 2 - (X(1) + g.measureText('1 mm').width / 2 + 10); /* room right of the 1 mm label */ const mwT = api.lang === 'zh' ? '微波 12.2 厘米' : ['microwave 4.8 in (12.2 cm)', 'microwave 4.8 in'].find((x) => g.measureText(x).width <= free) || 'microwave 4.8 in'; g.fillText(mwT, W - 2, yL + (small ? 15 : 17)); }
  g.fillStyle = ink; g.textAlign = 'center'; g.beginPath(); g.moveTo(X(S.d), yL - 5); g.lineTo(X(S.d) - 5, yL - 12); g.lineTo(X(S.d) + 5, yL - 12); g.closePath(); g.fill();
  g.fillStyle = mu; g.textAlign = 'left'; g.fillText(api.lang === 'zh' ? '每一格是前一格的 10 倍' : 'each mark is 10 times the one before', 8, RH - 5);
}
// on the picture: one microwave wavelength drawn at its true size across the door, and (when holes are big) waves getting out
export function draw(g, now, api) {
  const sc = api.sc; if (!sc) return; const w = sc.oven.win, st = getComputedStyle(document.documentElement), ac = st.getPropertyValue('--accent').trim(), ink = st.getPropertyValue('--ink').trim(), mu = st.getPropertyValue('--muted').trim(), bg = st.getPropertyValue('--bg').trim(), font = st.getPropertyValue('--b');
  const lay = api.picArea(4), phone = lay.phone, W = innerWidth;
  // one wavelength, true size, above the right part of the door: a thin sine with end marks; its words beside it (desktop) or above it (phone)
  const z = w.z + 2.2, y = 30.5 + 3.4, xa = w.x1 - 1 - LAMBDA / 10, a = sc.pt([xa, y, z]), b = sc.pt([xa + LAMBDA / 10, y, z]), pxPerCm = (b.x - a.x) / (LAMBDA / 10);
  g.strokeStyle = ac; g.lineWidth = 2; g.beginPath(); const amp = Math.min(14, 1.4 * pxPerCm); for (let i = 0; i <= 120; i++) { const f = i / 120, x = a.x + (b.x - a.x) * f, yy = a.y + (b.y - a.y) * f - Math.sin(f * Math.PI * 2) * amp; if (i) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
  g.lineWidth = 1; g.strokeStyle = ink; for (const p of [a, b]) { g.beginPath(); g.moveTo(p.x, p.y - amp - 6); g.lineTo(p.x, p.y + amp + 6); g.stroke(); }
  g.fillStyle = ink; g.font = `${phone ? 12 : 13}px ${font}`; const wl = api.L().s4.wave, [l1, l2] = wl.split(/[，,] ?/);
  if (phone) { g.textAlign = 'right'; const xr = innerWidth - 16; if (lay.short) { let f = 12; while (f > 10 && (g.font = `${f}px ${font}`, g.measureText(wl).width > innerWidth - 32)) f--; g.fillText(wl, xr, a.y - amp - 8); } else { g.fillText(l1, xr, a.y - amp - 26); g.fillText(l2 || '', xr, a.y - amp - 11); } } /* right of the magnifier's line */ else { g.textAlign = 'left'; g.fillText(l1, b.x + 14, b.y - 4); g.fillText(l2 || '', b.x + 14, b.y + 13); }
  // the magnifier: the door's metal screen 1 inch across, holes drawn to scale (they grow with the slider). Desktop: under the door, its line going up
  // into the window; phone: above the left part of the door, its line going straight down. The lines cross no keys and no words.
  const wl0 = sc.pt([w.x0, w.y0, w.z + 2.4]), wr1 = sc.pt([w.x1, w.y1, w.z + 2.4]), R = phone && lay.short ? Math.max(14, Math.min(30, (lay.picH - 34) / 2)) : phone ? 30 : 60; /* short phone: the close-up and its two lines fit in the picture's height */
  if (S.d < 8) { /* from 8 mm the holes show on the door itself, so the close-up goes */
  const side = phone && lay.short; /* short phone: the close-up sits left of the oven, its line going right into the window */
  const cx = side ? 16 + R : phone ? Math.max(16 + R, wl0.x + R + 6) : wl0.x + (wr1.x - wl0.x) * .3, cy = side ? lay.picTop + R + Math.max(0, (lay.picH - 2 * R - 34) / 2) : phone ? lay.picTop - 118 + R + 8 : Math.min(innerHeight - R - 40, lay.picTop + lay.picH + 24 + R);
  const ty = side ? (wl0.y + wr1.y) / 2 : phone ? wr1.y + 18 : wl0.y - 14, tx = side ? wl0.x + 14 : cx; // a point inside the window
  g.strokeStyle = bg; g.lineWidth = 3; g.globalAlpha = .55; g.setLineDash([3, 3]); g.beginPath(); if (side) g.moveTo(cx + R, cy); else g.moveTo(cx, phone ? cy + R : cy - R); g.lineTo(tx, ty); g.stroke(); g.strokeStyle = ink; g.lineWidth = 1; g.globalAlpha = .85; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.arc(tx, ty, 2.6, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.fillStyle = api.isDark() ? '#2b2d31' : '#3a3c40'; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  const VW = 25.4, px = 2 * R / VW, d = S.d * px, per = 1.5 * S.d * px; /* at least 3 holes across */ g.fillStyle = api.isDark() ? '#e9dfc9' : '#f1e6cc'; // the lit inside seen through each hole
  if (d >= 2 * R * 1.6) { g.fillRect(cx - R, cy - R, 2 * R, 2 * R); } else { const n = Math.ceil(R / per) + 1; g.beginPath(); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = cx + i * per, yy = cy + j * per; /* square pattern, as computed */ if (Math.abs(x - cx) > R + d || Math.abs(yy - cy) > R + d) continue; g.moveTo(x + d / 2, yy); g.arc(x, yy, Math.max(.35, d / 2), 0, 7); } g.fill(); }
  g.restore(); g.strokeStyle = mu; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
  g.fillStyle = ink; g.font = `${phone ? 12 : 13}px ${font}`; g.textAlign = 'left'; const [m1, m2] = api.L().s4.lens.replace('{w}', api.len(VW)).split(/[：:] ?/); if (side) { g.font = `11px ${font}`; g.textAlign = 'center'; g.fillText(m1 + (api.lang === 'zh' ? '：' : ':'), cx, cy + R + 13); g.fillText(m2 || '', cx, cy + R + 26); } else { g.fillText(m1 + (api.lang === 'zh' ? '：' : ':'), cx + R + 10, cy - 3); g.fillText(m2 || '', cx + R + 10, cy + 14); } }
  // waves getting out, drawn in front of the door; their strength follows the computed share (square root: amplitude)
  const T_ = trans(S.d), lk = leakMW(T_), u = Math.max(0, Math.min(1, (Math.log10(Math.max(lk, 1e-9)) + 1.5) / 4)), vis = Math.pow(u, 1.3); if (vis < .01) return; g.save(); if (!phone) { g.beginPath(); g.rect(lay.picX, 0, innerWidth - lay.picX, innerHeight); g.clip(); } /* rings stay in the picture, off the words */ const c = sc.pt([(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, w.z + 3]), R0 = (w.x1 - w.x0) / 2 * pxPerCm;
  const t = api.reduce ? 0 : now / 1000;
  /* vis: from invisible (about 0.03 mW/cm²) up to full at 300 mW/cm², smooth on a log scale: no size where the rings suddenly appear */
  for (let k = 0; k < 4; k++) { const ph = ((t * .5 + k / 4) % 1), r = R0 * (1 + ph * .9); g.globalAlpha = vis * (1 - ph * .85); g.strokeStyle = ac; g.lineWidth = 2; g.beginPath(); g.ellipse(c.x, c.y, r, r * .62, 0, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = 1; g.restore();
}
