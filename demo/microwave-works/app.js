// How does a microwave oven work? Four small experiments in one oven. Steps: 1 heat, 2 turn, 3 inside, 4 door, 5 keep.
import { TXT } from './i18n.js?v=ddddab90';
import * as P from './phys.js?v=ddddab90';
import * as snd from './sound.js?v=ddddab90';
import { drawMol } from './mol.js?v=ddddab90';
import { start, track, once, first, reached } from './track.js?v=ddddab90';
import { DATA } from './data.js?v=ddddab90';
import * as step2 from './step2.js?v=ddddab90';
import * as step3 from './step3.js?v=ddddab90';
import * as step4 from './step4.js?v=ddddab90';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const store = { get(k) { try { return localStorage.getItem('mww-' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('mww-' + k, v); } catch (e) { } } };
let lang = qs.get('lang') || store.get('lang') || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'); if (lang !== 'zh') lang = 'en';
let unit = qs.get('unit') || store.get('unit') || (lang === 'zh' ? 'C' : 'F'), chosen = !!(qs.get('unit') || store.get('unit'));
const L = () => TXT[lang];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- units: every temperature is a button that switches the whole page (like /demo/microwave) ----
export const deg = (c, d) => { const v = unit === 'F' ? (d ? c * 9 / 5 : P.cToF(c)) : c; return Math.round(v) + '°' + unit; };
export const tu = (c, d) => `<button class="tu" type="button" data-c="${c}"${d ? ' data-d="1"' : ''}>${deg(c, d)}</button>`;
export function len(mm, opt = {}) { // English: inches first (written out), cm after; Chinese: cm (mm when small)
  if (lang === 'zh') { if (mm < 10) return (Math.round(mm * 10) / 10) + ' 毫米'; const cm = mm / 10; return (cm < 20 ? Math.round(cm * 10) / 10 : Math.round(cm)) + ' 厘米'; }
  const inch = mm / 25.4; const v = inch < .2 ? Math.round(inch * 100) / 100 : inch < 3 ? Math.round(inch * 10) / 10 : Math.round(inch);
  const w = v === 1 ? 'inch' : 'inches'; const cm = mm < 10 ? (Math.round(mm * 10) / 10) + ' mm' : (Math.round(mm / 10 * 10) / 10) + ' cm'; return opt.short ? `${v} ${w}` : `${v} ${w} (${cm})`;
}
function setUnit(u, where) { if (u === unit) return; unit = u; chosen = true; store.set('unit', u); track('switch_unit', { to: u, where }, [u.toLowerCase(), where]); render(true); }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.tu'); if (!b) return; setUnit(unit === 'F' ? 'C' : 'F', b.dataset.w || 'words'); });

// ---- state ----
const S = { step: 1, secs: 60, s1: { phase: 'ready', t: 0 }, gl: null, heat: {}, t0: performance.now() };
const STEP_IDS = ['', 'heat', 'turn', 'inside', 'door', 'keep'];
let sc = null, glOK = false;

// ---- step 1 numbers: power share of each item (lab/cavity.c, 3 tray angles) -> temperature after t seconds ----
function temps1(t) {
  const sh = DATA.step1.share, it = P.STEP1.items, W = P.STEP1.watts, o = {};
  for (const k of ['bowl', 'mug', 'plate']) { const J = sh[k] * W * t; o[k] = P.STEP1.t0 + J / (it[k].g / 1000 * it[k].cp); }
  return o;
}

// ---- step 1 heating time: 10 seconds to 3 minutes (the visitor picks it; the picture always takes 6 s) ----
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
function dur(t) { const m = Math.floor(t / 60), s = Math.round(t % 60), T = L().s1;
  if (lang === 'zh') return m && s ? `${m} 分 ${s} 秒` : m ? `${m} 分钟` : `${s} 秒`;
  const w = (n, a) => `${n} ${a[n === 1 ? 0 : 1]}`; return m && s ? `${w(m, T.mins)} ${w(s, T.secs)}` : m ? w(m, T.mins) : w(s, T.secs); }
const cap1 = (x) => (lang === 'zh' ? x : x.replace(/^1 minute$/, 'One minute').replace(/^./, (c) => c.toUpperCase()));
/* while heating: a big countdown where the time and the button were (their room kept, so nothing moves), and that it is played fast */
function countdown(t0, room) { return `<div class="cdw"><div class="cdroom" aria-hidden="true">${room}</div><div class="cd" role="timer"><b id="cdT">${t0}</b><span>${esc(L().fast)}</span></div></div>`; }
function timeCtl() { return `<label class="time"><span>${L().s1.time}</span><input id="secs" type="range" min="30" max="180" step="10" value="${S.secs}" aria-label="${L().s1.time}"><b>${esc(dur(S.secs))}</b></label>`; }
document.addEventListener('input', (e) => { if (e.target.id !== 'secs') return; S.secs = +e.target.value; if (sc) sc.oven.drawDisplay(clock(S.secs), false); const b = e.target.parentNode.querySelector('b'); if (b) b.textContent = dur(S.secs); const g = document.querySelector('[data-a=s1go]'); if (g) g.textContent = S.s1.phase === 'done' ? L().s1.again : L().s1.go.replace('{time}', dur(S.secs)); /* the again label has no time in it: it never changes width (the slider shows the time) */ words(true); });
document.addEventListener('change', (e) => { if (e.target.id === 'secs') track('set_time', { step: 'heat', secs: S.secs }, [String(S.secs)]); });
// ---- words ----
function setHTML(el, h) { if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } }
function fill(s, o) { return s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m)); }
function words(keepActs) {
  const t = L(), st = S.step; let ask = '', askAlt = '', say = '', acts = '', note = '';
  const stk = (a, b) => `<span class="stk"><span>${a}</span><span class="gh" aria-hidden="true">${b}</span></span>`; /* two forms in one place: the hidden one only keeps its room */
  if (st === 1) {
    const p = S.s1.phase;
    ask = p === 'done' ? t.s1.done : t.s1.ask;
    say = p === 'done' ? t.s1.why.replace('{time}', dur(S.s1.secs || S.secs)).replace('{D:2.2}', `{D:${(temps1(S.s1.secs || S.secs).plate - P.STEP1.t0).toFixed(1)}}`) : t.s1.say.replace('{time}', cap1(dur(S.secs)));
    acts = p === 'running' ? countdown(clock(S.secs), timeCtl() + `<span class="btn primary">${esc(t.s1.go.replace('{time}', dur(S.secs)))}</span>`) : p === 'done' ? `<p class="heated">${esc(t.s1.heated.replace('{time}', dur(S.s1.secs || S.secs)))}</p>` + timeCtl() + `<button class="btn primary" data-a="next">${t.s1.next}</button><button class="btn" data-a="s1go">${t.s1.again}</button>` : timeCtl() + `<button class="btn primary" data-a="s1go">${t.s1.go.replace('{time}', esc(dur(S.secs)))}</button>`;
    note = p === 'done' ? t.s1.safe : '';
    if (p === 'done' && !glOK) say += (lang === 'zh' ? '' : ' ') + ['bowl', 'mug', 'plate'].map((k) => `${t.s1.tags[k]} {T:${S.heat[k].toFixed(1)}}`).join(lang === 'zh' ? '，' : ', ') + (lang === 'zh' ? '。' : '.');
  } else if (st === 2) { const r = step2.words(t, { tu, deg, len, countdown }); ask = r.ask; say = r.say; acts = r.acts; note = r.note; }
  else if (st === 3) { const r = step3.words(t, { tu, deg, len, lang }); ask = r.ask; say = r.say; acts = r.acts; note = r.note; }
  else if (st === 4) { const r = step4.words(t, { tu, deg, len, lang }); ask = r.ask; askAlt = r.askAlt; say = r.sayAlt ? stk(esc(r.say), esc(r.sayAlt)) : r.say; acts = r.acts; note = r.note; }
  else { ask = t.end.ask; say = '<ol class="keep">' + t.end.k.map((x) => `<li>${esc(x)}</li>`).join('') + '</ol>'; acts = `<a class="btn primary" href="/demo/microwave/${lang === 'zh' ? '?lang=zh' : ''}" data-a="link">${t.end.link}</a><button class="btn" data-a="restart">${t.end.again}</button><button class="btn" data-a="copy">${t.end.copy}</button>`; }
  setHTML($('ask'), askAlt ? stk(esc(ask).replace(/\|/g, '<wbr>'), esc(askAlt).replace(/\|/g, '<wbr>')) : esc(ask).replace(/\|/g, '<wbr>')); setHTML($('say'), say.startsWith('<') ? say : esc(say).replace(/\{T:([\d.-]+)\}/g, (m, c) => tu(+c)).replace(/\{D:([\d.-]+)\}/g, (m, c) => tu(+c, true))); if (!keepActs) setHTML($('acts'), acts); setHTML($('note'), esc(note));
  // step chips
  setHTML($('steps'), t.steps.map((n, i) => `<button type="button" data-s="${i + 1}" class="${i + 1 === st ? 'on' : ''}" aria-current="${i + 1 === st ? 'step' : 'false'}"><b>${i + 1}</b><span>${n}</span></button>`).join(''));
  document.title = t.title; document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  $('home').textContent = t.home; $('aboutB').textContent = t.about; $('mute').textContent = t.sound[snd.isMuted() ? 1 : 0]; $('lang').textContent = t.lang; $('theme').title = t.theme; $('theme').setAttribute('aria-label', t.theme);
  $('cap').textContent = st === 1 ? t.cutaway + ' · ' + t.s1.mica : st === 2 || st === 3 ? t.cutTop : st === 5 ? t.cutSide : '';
}
// ---- step 1: names and temperatures in a row above the oven (leader lines down to each thing), magnifiers in the free column ----
function ovenBox() { const p = []; for (const x of [-26, 26]) for (const y of [0, 30.5]) for (const z of [-41, 0]) p.push(sc.pt([x, y, z])); return { x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)), y0: Math.min(...p.map((q) => q.y)), y1: Math.max(...p.map((q) => q.y)) }; }
const K3 = ['bowl', 'mug', 'plate'], MOLK = { bowl: 'rice', mug: 'water', plate: 'plate' };
// step 1: one callout per thing in a row above the oven: a magnifier (what its molecules do), its name and temperature, and one line down to it
let C1 = null; /* while the turntable turns, the names keep the places they had at rest */
function callouts() {
  if (C1 && S.s1.phase === 'running') return C1;
  const lay = picArea(1), phone = lay.phone, W = innerWidth, R = phone ? 29 : 44, top = lay.picTop - lay.band;
  const pts = K3.map((k) => ({ k, p: sc.at(k, k === 'plate' ? .4 : k === 'mug' ? -1 : .2) })).filter((o) => o.p).sort((a, b) => a.p.x - b.p.x);
  const gap = phone ? (W - 32) / 3 : 2 * R + 92, x0 = phone ? 16 + gap / 2 : lay.picX + 20 + R, x1 = phone ? W - 16 - gap / 2 : lay.picX + lay.picW - 230 - R;
  const xs = pts.map((o) => Math.min(x1, Math.max(x0, o.p.x))); if (phone) xs.forEach((_, i) => (xs[i] = 16 + gap * (i + .5)));
  else { for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap); for (let i = xs.length - 1; i >= 0; i--) { if (xs[i] > x1 - (xs.length - 1 - i) * gap) xs[i] = x1 - (xs.length - 1 - i) * gap; } }
  // the plate lies in front of the other two: its line goes straight down through the gap between them, so it crosses nothing
  const mid = pts.findIndex((o) => o.k === 'plate'); if (mid === 1) { const ext = (k) => { const it = sc.items[k], r = it.userData.r, v = new (it.position.constructor)(); it.getWorldPosition(v); let lo = 1e9, hi = -1e9; for (const y of [5.4, 5.4 + it.userData.foodTop + 1.5]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, q = sc.pt([v.x + r * Math.cos(a), y, v.z + r * Math.sin(a)]); lo = Math.min(lo, q.x); hi = Math.max(hi, q.x); } return [lo, hi]; };
    const gx = (ext(pts[0].k)[1] + ext(pts[2].k)[0]) / 2; pts[1].p = { x: gx, y: pts[1].p.y + (phone ? 10 : 18) }; if (!phone) xs[1] = gx; }
  const cy = top + (phone ? 38 : 14) + R * 1.25;
  return (C1 = { R, phone, top, list: pts.map((o, i) => ({ k: o.k, x: xs[i], cy, ly: cy + R + (phone ? 5 : 8), p: o.p })) });
}
function tags(now) {
  const box = $('tags');
  if (S.step !== 1 || !sc) { box.hidden = true; return; } box.hidden = false;
  const t = L(), T1 = S.heat;
  const html = K3.map((k) => `<span class="tag" id="tag-${k}"><em>${t.s1.tags[k]}</em> <b class="tu" data-c="${T1[k].toFixed(1)}" data-w="picture" tabindex="-1">${deg(T1[k])}</b></span>`).join('');
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; }
  for (const c of callouts().list) { const el = $('tag-' + c.k); if (el) el.style.transform = `translate(${c.x | 0}px,${c.ly | 0}px) translate(-50%,0)`; }
}
function mols(now) {
  const cv = $('mol'); const show = S.step === 1 && sc;
  if (!show) { if (!cv.hidden) { cv.hidden = true; } return; } cv.hidden = false;
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const C = callouts(), st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink').trim(), muted = st.getPropertyValue('--muted').trim(), bg = st.getPropertyValue('--bg').trim(), font = st.getPropertyValue('--b');
  const on = S.s1.phase === 'running', t = reduce ? 0 : (now - S.t0) / 1000, lab = L().s1, lh = C.phone ? 22 : 28;
  const la = S.s1.phase === 'running' && !reduce ? 0 : S.s1.phase === 'done' && S.s1.t1 ? Math.min(1, (now - S.s1.t1) / 500) : 1; /* the lines wait until the turntable has stopped, then point at each thing again */
  for (const c of C.list) {
    const x0 = c.x, y0 = c.ly + lh, x1 = c.p.x, y1 = c.p.y; // one line, from under the name to the thing
    if (la > 0) { g.save(); g.globalAlpha = la; 
    g.strokeStyle = bg; g.lineWidth = 3; g.globalAlpha = .6 * la; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = ink; g.lineWidth = 1; g.globalAlpha = .85 * la; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.globalAlpha = la;
    g.fillStyle = ink; g.beginPath(); g.arc(x1, y1, 2.8, 0, 7); g.fill(); g.restore(); }
    drawMol(g, c.x, c.cy, C.R, MOLK[c.k], t, { dark: isDark(), ink, muted, on, heat: ((c.k === 'plate' ? S.heat.plate : S.heat.mug) - 20) / 40 });
  }
  g.fillStyle = ink; g.font = `${C.phone ? 11 : 13}px ${font}`; g.globalAlpha = .85;
  if (C.phone) { g.textAlign = 'center'; g.fillText(`${lab.field} ↔ · ${lab.slow}`, W / 2, C.top + 11); g.globalAlpha = .7; g.fillText(lab.key.join(' · '), W / 2, C.top + 27); }
  else { const lay = picArea(1), xr = lay.picX + lay.picW; g.textAlign = 'right'; g.fillText(lab.field + ' ↔', xr, C.list[0].cy - 26); g.fillText(lab.slow, xr, C.list[0].cy - 8); g.globalAlpha = .7; lab.key.forEach((k, i) => g.fillText(k, xr, C.list[0].cy + 18 + i * 18)); }
  g.globalAlpha = 1;
}
function ov(now) { const cv = $('ov'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; } const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); if (S.step === 4 && step4.draw) step4.draw(g, now, api); }
// ---- layout: where the picture goes (desktop: right of the words; phone: between the words and the controls at the bottom) ----
function layoutBox() {
  const W = innerWidth, H = innerHeight, phone = W < 900;
  if (!phone) { const x = Math.max(Math.min(460, W * .34), 64 + Math.min(380, W * .3) + 48); /* the fade under the words ends past the words' right edge */ return { phone, picX: x, picW: W - x - 24, picTop: 64, picH: H - 64 - 28, side: 0 }; }
  const top = ($('words').getBoundingClientRect().bottom | 0) + 6, bot = $('dock').getBoundingClientRect().top | 0; return { phone, picX: 0, picW: W, picTop: top, picH: Math.max(60, bot - top - 6), side: 0 }; /* never reaches under the words or the controls, however short the screen */
}
// the part of the picture the oven is fitted into: step 1 keeps a row above (names) and a column (desktop) or a row (phone) for the magnifiers;
// step 4 keeps room for the magnifier of the door holes
function picArea(step) {
  const lay = layoutBox();
  if (step === 1) { const band = lay.phone ? 136 : 150; return { ...lay, band, picTop: lay.picTop + band, picH: Math.max(50, lay.picH - band) }; }
  if (step === 4) { if (!lay.phone) return { ...lay, picTop: lay.picTop + 30, picH: lay.picH - 30 - 160 };
    if (lay.picH >= 118 + 150) { const top = 118; return { ...lay, picTop: lay.picTop + top, picH: lay.picH - top }; }
    const side = 2 * 30 + 24; return { ...lay, short: true, picX: side, picW: lay.picW - side - 8, picTop: lay.picTop + 20, picH: Math.max(60, lay.picH - 20) }; } /* short phone: the close-up beside the oven, one line for the wave above it */
  return lay;
}
// a view from direction dir at c that fits the given points into the area (a few rounds: perspective is not linear)
function fitPts(c, dir, fov, lay, pts, fill = .94) {
  const W = innerWidth, H = innerHeight, n = Math.hypot(...dir), d = dir.map((v) => v / n), f = d.map((v) => -v);
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const r = nz(cr(f, [0, 1, 0])), u = cr(r, f), tn = Math.tan(fov * Math.PI / 360), asp = W / H;
  let dist = 120, box = null;
  const proj = (D) => { const pos = c.map((v, i) => v + d[i] * D); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const v = p.map((x, i) => x - pos[i]), zc = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], X = W / 2 + (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (zc * tn * asp) * W / 2, Y = H / 2 - (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (zc * tn) * H / 2; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return { x0, x1, y0, y1 }; };
  for (let i = 0; i < 6; i++) { box = proj(dist); const k = Math.max((box.x1 - box.x0) / (lay.picW * fill), (box.y1 - box.y0) / (lay.picH * fill)); dist *= 1 + (k - 1) * .9; }
  box = proj(dist); const sx = (lay.picX + lay.picW / 2 - (box.x0 + box.x1) / 2) / W, sy = (lay.picTop + lay.picH / 2 - (box.y0 + box.y1) / 2) / H;
  return { pos: c.map((v, i) => v + d[i] * dist), look: c, fov, sx, sy };
}
const boxPts = (x0, x1, y0, y1, z0, z1) => { const o = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) o.push([x, y, z]); return o; };
const ring = (cx, cz, R, ys) => { const o = []; for (const y of ys) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; o.push([cx + R * Math.cos(a), y, cz + R * Math.sin(a)]); } return o; };
const OVEN = boxPts(-26, 26, 0, 30.5, -41, 0), TC = [-6, -19.5];
const SPIN1 = .5;
const TURN = (() => { const n = 240, g = [0]; for (let i = 1; i <= n; i++) { const u = (i - .5) / n, a = Math.min(1, u / .06), b = Math.min(1, (1 - u) / .12); g.push(g[i - 1] + a * a * (3 - 2 * a) * b * b * (3 - 2 * b)); } return (f) => { const x = Math.max(0, Math.min(1, f)) * n, i = Math.min(n - 1, x | 0); return (g[i] + (g[i + 1] - g[i]) * (x - i)) / g[n]; }; })(); /* share of the turns made by f: soft start, slow stop */ // step 1: the tray turned so the water (left), the plate (front) and the rice (back) are all seen past the door
export const VIEW = {
  1: { c: [-2, 11, -20], dir: [-1.1, 1.2, .65], pts: OVEN, ptsP: [...ring(...TC, 15, [5]), [-6, 16, -19.5], [20, 3, 0], [20, 22, 0], [-26, 0, -6], [-26, 20, -36]] }, // from the front left and above (side and top cut away): door, handle and keys in view; phone: the tray, the door and the keys
  2: { c: [-6, 6, -19.5], dir: [-.42, 1, .62], pts: ring(...TC, 14, [5.4, 7.4]), ptsP: ring(...TC, 13.4, [5.4, 7.4]) }, // from above (top and door cut away): the whole plate, with the oven walls around it
  3: { c: [-6, 9, -19.5], dir: [-.75, .42, .55], pts: boxPts(-12, 0, 5.4, 12.4, -25.5, -13.5) },                      // close on the cut food (top, door and frame cut away)
  4: { c: [-6, 15, -1], dir: [-.1, .05, 1], pts: boxPts(-26, 26, 0, 34.5, -3, 3) },                                   // the door from the front
  5: { c: [0, 14, -20], dir: [-.7, .42, .75], pts: OVEN },
};
function camFor(step) { const lay = picArea(step), v = VIEW[step] || VIEW[5]; return fitPts(v.c, v.dir, 30, lay, (lay.phone && v.ptsP) || v.pts, step === 3 ? (lay.phone ? .8 : .62) : step === 2 ? (lay.phone ? .8 : .6) : .94); }
// the 3-D picture fades out where the words and controls are (so nothing sits under text)
function maskGL(step) {
  const cv = $('gl'), lay = picArea(step); let m = 'none';
  if (lay.phone) { const t = lay.picTop, b = lay.picTop + lay.picH; m = `linear-gradient(to bottom, transparent ${t - 10}px, #000 ${t + 8}px, #000 ${b - 8}px, transparent ${b + 10}px)`; }
  else { /* desktop: the top bar always sits on the plain page; steps 2-4 also fade out under the words */
    const top = 'linear-gradient(to bottom, transparent 44px, #000 72px)';
    m = step !== 1 && step !== 5 ? `linear-gradient(to right, transparent ${lay.picX - 40}px, #000 ${lay.picX + 60}px), ${top}` : top; }
  if (cv.dataset.m !== m) { cv.dataset.m = m; cv.style.maskImage = cv.style.webkitMaskImage = m; cv.style.maskComposite = 'intersect'; cv.style.webkitMaskComposite = 'source-in'; }
}

// ---- actions ----
function go(step, how = 'nav') {
  const prev = S.step; S.step = step; if (prev !== step || how === 'open') { track('open_step', { step: STEP_IDS[step], how }, [STEP_IDS[step], how]); }
  if (sc) { step2.show(sc, step === 2); step3.show(sc, step === 3); step4.show(sc, step === 4); setItems(step === 1 || step === 4); sc.S.lampOn = step === 4; sc.S.fill = step === 4 ? .5 : .1; sc.cut(step === 2 || step === 3 ? 'top' : step === 1 ? 'lid' : 'side'); sc.rollers(step !== 3); if (step === 4) sc.oven.drawDisplay('0:45', true); else if (prev === 4) sc.oven.drawDisplay(clock(S.secs), false); if (S.s1.phase !== 'running') sc.S.spin = step === 4 ? -Math.PI / 2 : step === 1 ? SPIN1 : 0; /* step 4: the bowl and the glass side by side behind the door */ if (S.s1.phase !== 'running') { sc.S.running = step === 4 && !reduce; sc.S.spinOn = true; } /* step 4: the oven is on (light, waves at the door), so the turntable turns at its real speed; elsewhere it turns only while heating */ sc.view(camFor(step), reduce || prev === step ? 0 : 1100); maskGL(step); }
  document.body.dataset.step = step;
  if (step === 5) reached('keep');
  hash(); render(true);
}
function setItems(on) { if (!sc) return; for (const k in sc.items) sc.items[k].visible = on; if (!on) sc.S.heat = {}; }
function run1() {
  if (S.s1.phase === 'running') return; first('heat'); track('start_heat', { step: 'heat' }, ['heat']);
  S.s1 = { phase: 'running', t: 0, t0: performance.now(), secs: S.secs }; S.heat = temps1(0); snd.tick(1200); snd.humOn(); if (sc) { sc.S.running = true; sc.S.spinOn = false; sc.S.spin = SPIN1; sc.mark(); } C1 = null;
  render(true);
}
function tick1(now) {
  if (S.s1.phase !== 'running') return; const dur = reduce ? 600 : S.secs * 100, f = Math.min(1, (now - S.s1.t0) / dur), secs = f * S.secs; S.heat = temps1(secs); /* played 10 times faster than real time */
  /* the turntable turns at its real speed, one turn in 10 s of heating (the heating times are whole tens of seconds, so it ends where it began); it starts and stops softly; not with reduced motion */
  if (sc && !reduce) sc.S.spin = SPIN1 + Math.PI * 2 * (S.secs / 10) * TURN(f);
  const left = clock(Math.ceil(S.secs - secs - 1e-6)), cd = $('cdT'); if (cd && cd.textContent !== left) cd.textContent = left;
  if (sc) { sc.mark(); sc.oven.drawDisplay(left, true); sc.S.heat = { bowl: Math.max(0, (S.heat.bowl - 30) / 30), mug: Math.max(0, (S.heat.mug - 30) / 30), plate: 0 }; }
  if (f >= 1) { S.s1.phase = 'done'; S.s1.t1 = now; snd.humOff(); snd.bell(); if (sc) { sc.S.running = false; sc.S.spinOn = true; sc.S.spin = SPIN1; sc.oven.drawDisplay('0:00', true); } track('finish_step', { step: 'heat' }, ['heat']); render(true); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-a],[data-s]'); if (!b) return;
  if (b.dataset.s) { go(+b.dataset.s, 'chip'); return; }
  const a = b.dataset.a; snd.tick();
  if (a === 's1go') run1(); else if (a === 'next') go(S.step + 1, 'next'); else if (a === 'restart') { S.s1 = { phase: 'ready' }; S.heat = temps1(0); step2.reset(); step3.reset(); step4.reset(); if (sc) sc.oven.drawDisplay(clock(S.secs), false); go(1, 'restart'); }
  else if (a === 'copy') copy();
  else if (S.step === 2) step2.act(a, api); else if (S.step === 3) step3.act(a, api); else if (S.step === 4) step4.act(a, api);
});
function copy() { track('copy_link', { step: STEP_IDS[S.step] }, [STEP_IDS[S.step]]); const u = location.href.split('?')[0].split('#')[0] + (lang === 'zh' ? '?lang=zh' : ''); /* a friend starts at the first question, in this language */ const ok = () => { const b = document.querySelector('[data-a="copy"]'); if (b) { b.textContent = L().end.copied; setTimeout(() => render(true), 1500); } }; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(ok).catch(() => { const b = document.querySelector('[data-a="copy"]'); if (b) { b.textContent = u.replace(/^https?:\/\//, ''); setTimeout(() => render(true), 4000); } }); } /* no clipboard: show the address instead, so the tap still does something */
function hash() { const h = '#' + STEP_IDS[S.step]; if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h); }
const api = { render: () => render(true), go, track, first, reached, snd, get sc() { return sc; }, get lang() { return lang; }, get unit() { return unit; }, L, deg, tu, len, reduce, isDark, layoutBox, picArea };

// ---- top bar ----
$('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); { const q = new URLSearchParams(location.search); if (q.has('lang')) { q.set('lang', lang); history.replaceState(null, '', location.pathname + '?' + q + location.hash); } } /* a lang= in the address follows the switch, so a reload keeps it */ if (!chosen) unit = lang === 'zh' ? 'C' : 'F'; track('switch_lang', { to: lang }, [lang]); if ($('about').open) about(); render(true); layout(); };
$('theme').onclick = () => { const d = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = d; store.set('theme', d); { const q = new URLSearchParams(location.search); if (q.has('theme')) { q.set('theme', d); history.replaceState(null, '', location.pathname + '?' + q + location.hash); } } palette(); render(true); };
$('mute').onclick = () => { snd.setMuted(!snd.isMuted()); track('switch_sound', { to: snd.isMuted() ? 'off' : 'on' }, [snd.isMuted() ? 'off' : 'on']); render(true); };
function about() { import('./about.js?v=ddddab90').then((m) => { $('aboutC').innerHTML = m.aboutHTML(lang, { deg, tu, len, DATA, P }); $('aboutX').textContent = L().close; }); }
$('aboutB').onclick = () => { track('open_about', { step: STEP_IDS[S.step] }, [STEP_IDS[S.step]]); about(); $('about').showModal(); };
$('aboutX').onclick = () => $('about').close(); $('about').addEventListener('click', (e) => { if (e.target === $('about')) $('about').close(); });
function palette() { const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); $('tc').setAttribute('content', bg); if (sc) { sc.setDark(isDark()); sc.mark(); } }

// ---- render loop ----
let last = performance.now(), dirty = true;
function render(words_) { if (words_) words(); dirty = true; if (sc) sc.mark(); }
function layout() { if (!sc) return; const dpr = Math.min(2, devicePixelRatio || 1) * (innerWidth < 500 ? 1 : 1); sc.setSize(innerWidth, innerHeight, dpr); sc.view(camFor(S.step), 0); maskGL(S.step); dirty = true; }
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  tick1(now); if (S.step === 2) step2.tick(now, dt, api); if (S.step === 3) step3.tick(now, dt, api); if (S.step === 4) step4.tick(now, dt, api);
  if (S.step !== 2 && S.step !== 3 && !$('legend').hidden) $('legend').hidden = true; if (S.step !== 4 && !$('door').hidden) $('door').hidden = true; /* a step's legend never stays on the next one */
  if (sc) { if (!document.hidden) sc.frame(now, dt); tags(now); mols(now); if (S.step >= 2 && S.step <= 4) [step2, step3, step4][S.step - 2].overlay(now, api); ov(now); }
  requestAnimationFrame(loop);
}
addEventListener('resize', () => { layout(); render(true); });
addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight' && S.step < 5) go(S.step + 1, 'key'); if (e.key === 'ArrowLeft' && S.step > 1) go(S.step - 1, 'key'); });

// ---- boot ----
async function boot() {
  S.heat = temps1(0);
  const h = location.hash.slice(1), k = STEP_IDS.indexOf(h); if (k > 0) S.step = k;
  start('microwave-works', { lang }); /* before go() writes the #step into the address, so a plain visit counts as plain */
  words();
  try { const M = await import('./scene.js?v=ddddab90'); const cv = $('gl'); const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) throw new Error('no webgl'); sc = M.makeScene(cv); glOK = true; window.__sc = sc; }
  catch (e) { if (e.message !== 'no webgl') console.error(e); glOK = false; $('nogl').hidden = false; $('nogl').textContent = L().noGL; }
  if (sc) { let rt = 0; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (!sc) return; sc.view(camFor(S.step), reduce ? 0 : 450); maskGL(S.step); }, 60); }); ro.observe($('dock')); ro.observe($('words'));
    step2.init(sc, api); step3.init(sc, api); step4.init(sc, api); palette(); layout(); sc.oven.drawDisplay(clock(S.secs), false); }
  go(S.step, 'open');
  window.__mww = { S, go, run1, api, step2, step3, step4, VIEW, layout }; requestAnimationFrame(loop); window.__ready = true;
}
boot();
