import * as M from './model.js?v=6473fdc5';
import { T } from './i18n.js?v=6473fdc5';
import { track, visit } from './track.js?v=6473fdc5';
const $ = q => document.querySelector(q), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
const qs = new URLSearchParams(location.search);
let lang = qs.get('lang') || store.get('bed.lang') || (((navigator.languages || [])[0] || navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'); if (lang !== 'zh') lang = 'en';
const s = M.parse(location.search); if (!qs.has('u') && lang === 'zh') s.unit = 'cm'; if (qs.get('u') === 'in') s.unit = 'in';
let t = T[lang], stage = null, night = null, playing = false, clock = 0, result = null; const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, NIGHT = 21000;

/* ---------- words for numbers ---------- */
const half = v => Math.round(v * 2 - 1e-6) / 2;
const len = v => s.unit === 'cm' ? Math.round(v * 2.54) + (lang === 'zh' ? ' 厘米' : ' cm') : half(v) + '″';
const short = v => s.unit === 'cm' ? Math.round(v * 2.54) + '' : half(v) + '″';
const tall = h => s.unit === 'cm' ? Math.round(h * 2.54) + (lang === 'zh' ? ' 厘米' : ' cm') : `${Math.floor(h / 12)}′${h % 12}″`;
const dims = id => { const [w, l] = M.BEDS[id]; return s.unit === 'cm' ? `${M.cm(w)} × ${M.cm(l)} ${lang === 'zh' ? '厘米' : 'cm'}` : `${w} × ${l} ${lang === 'zh' ? '英寸' : 'in'}`; };
const roomName = r => { let [a, b] = r.split('x').map(Number); return s.unit === 'cm' ? `${(a * 0.3048).toFixed(1)} × ${(b * 0.3048).toFixed(1)} ${lang === 'zh' ? '米' : 'm'}` : `${a} × ${b} ${lang === 'zh' ? '英尺' : 'ft'}`; };

function headline() {
  const ln = M.lanes(s), solo = s.h.length === 1, w = ln.each, B = t.beds;
  $('#h').textContent = t.h1;
  let num, unit, sub = t.size(B[s.bed], dims(s.bed)), ver;
  if (s.room) { const r = M.room(s.bed, s.room, s.turn); num = r.fits ? len(r.side) : '✕'; unit = r.fits ? t.side : ''; sub = `${B[s.bed]} · ${roomName(s.room)}`; ver = !r.fits ? t.rv.no(roomName(s.room)) : (r.good ? t.rv.ok(len(24)) : t.rv.tight(len(24))) + (lang === 'zh' ? '；' : '. ') + t.rv.foot(len(r.foot)); }
  else if (s.vs) { const o = M.lanes(s, s.vs), d = o.each - w, dl = M.BEDS[s.vs][1] - M.BEDS[s.bed][1]; num = d ? `${len(w)} → ${len(o.each)}` : t.same; unit = d ? (solo ? '' : t.each) : ''; sub = t.vs(B[s.bed], B[s.vs]); ver = (solo ? t.vsv1(B[s.bed], len(M.BEDS[s.bed][0]), B[s.vs], len(M.BEDS[s.vs][0])) : t.vsv(B[s.bed], len(w), B[s.vs], len(o.each))); if (dl) ver = ver.replace(/[.。]$/, '') + (dl > 0 ? t.longer(len(dl)) : t.shorter(len(-dl))) + (lang === 'zh' ? '' : '.'); }
  else { num = len(w); unit = solo ? t.forYou : t.each; const big = Math.max(...s.h), left = M.legroom(s.bed, big), v = M.verdict(w, s.h);
    ver = ln.squeezed ? t.v.full : left < 4 ? t.feet(tall(big), len(left)).replace(/−|-/, '') : solo && s.bed !== 'twin' && s.bed !== 'txl' ? (w >= 38 ? t.solo(w, w > 38) : t.v[v === 'ok' ? 'less' : v](v === 'ok' ? len(38 - w) : v === 'none' ? len(M.shoulder(big)) : len(27))) : solo ? (w >= 38 ? t.solo(w, false) : t.v[v === 'ok' ? 'less' : v](v === 'ok' ? len(38 - w) : v === 'none' ? len(M.shoulder(big)) : len(27))) : v === 'twin' ? t.v.twin() : v === 'ok' ? t.v.less(len(38 - w)) : t.v[v](v === 'none' ? len(M.shoulder(big)) : len(27)); }
  $('#num').textContent = num; $('#unitw').textContent = unit; $('#sub').textContent = sub; $('#ver').textContent = ver; $('#say').classList.toggle('long', String(num).length > 7);
}

/* ---------- controls ---------- */
function controls() {
  const B = $('#beds'); if (!B.children.length) M.BED_IDS.forEach(id => { const b = el('button'), i = el('i'), [w, l] = M.BEDS[id]; b.type = 'button'; b.dataset.b = id; b.setAttribute('role', 'radio'); i.style.width = w * 0.36 + 'px'; i.style.height = l * 0.36 + 'px'; b.append(i, el('span')); b.onclick = () => { if (s.bed === id) return; if (s.vs === id) s.vs = s.bed; s.bed = id; track('pick_bed', { bed: id }, [id]); update(); }; B.append(b); });
  for (const b of B.children) { b.setAttribute('aria-checked', b.dataset.b === s.bed); b.lastChild.textContent = t.beds[b.dataset.b]; b.title = dims(b.dataset.b); }
  B.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const k = M.BED_IDS, n = k[(k.indexOf(s.bed) + d + k.length) % k.length]; B.querySelector(`[data-b=${n}]`).click(); B.querySelector(`[data-b=${n}]`).focus(); e.preventDefault(); } };
  const W = $('#who'); W.textContent = ''; const chip = (id, name, sub, pop) => { const b = el('button', 'ch'); b.type = 'button'; b.dataset.id = id; b.style.setProperty('--c', `var(--${id})`); b.append(el('em'), el('span', '', name)); if (sub) b.append(el('small', '', sub)); b.setAttribute('aria-expanded', 'false'); b.onclick = e => { e.stopPropagation(); popup(b, id, pop); }; W.append(b); };
  s.h.forEach((h, i) => chip('p' + i, t.who['p' + i], tall(h), 'h')); s.kids.forEach((h, i) => chip('k' + i, t.who['k' + i], tall(h), 'h')); for (let i = 0; i < s.cats; i++) chip('c' + i, t.who['c' + i], '', 'c'); s.dogs.forEach((d, i) => chip('d' + i, t.who['d' + i], t.dogs[d], 'd'));
  const add = (k, on, f) => { if (!on) return; const b = el('button', 'ch add'); b.type = 'button'; b.dataset.add = k; b.append(el('b', '', '+'), el('span', '', t.add[k])); b.setAttribute('aria-label', t.addA + t.add[k]); b.onclick = () => { f(); track('add_sleeper', { kind: k }, [{ p: 'person', k: 'kid', c: 'cat', d: 'dog' }[k]]); update(); }; W.append(b); };
  const room = M.sleepers(s).length < M.MOST; add('p', room && s.h.length < 3, () => s.h.push(M.ADULT[s.h.length])); add('k', room && s.kids.length < 2, () => s.kids.push(s.kids.length ? 48 : M.KID)); add('c', room && s.cats < 2, () => s.cats++); add('d', room && s.dogs.length < 2, () => s.dogs.push(s.dogs.length ? 's' : 'l'));
  $('#play').textContent = s.seed ? t.replay : t.night; $('#cmpl').textContent = t.cmp; $('#rooml').textContent = t.room;
  const fill = (q, list, v) => { const e = $(q); e.textContent = ''; list.forEach(([a, b]) => { const o = el('option', '', b); o.value = a; e.append(o); }); e.value = v; };
  fill('#cmp', [['', t.none], ...M.BED_IDS.filter(b => b !== s.bed).map(b => [b, t.beds[b]])], s.vs); fill('#room', [['', t.noroom], ...M.ROOMS.map(r => [r, roomName(r)])], s.room);
  const X = $('#extra'); X.textContent = ''; if (s.vs) { const g = el('span', 'seg'); [[false, t.over], [true, t.sideby]].forEach(([v, x]) => { const b = el('button', '', x); b.type = 'button'; b.setAttribute('aria-pressed', s.side === v); b.onclick = () => { s.side = v; track('compare_view', { view: v ? 'side' : 'over' }, [v ? 'side' : 'over']); update(); }; g.append(b); }); X.append(g); }
  if (s.room && s.room.split('x')[0] !== s.room.split('x')[1]) { const b = el('button', 'ch', t.turn); b.type = 'button'; b.onclick = () => { s.turn = !s.turn; track('turn_bed', {}, []); update(); }; X.append(b); }
  document.querySelectorAll('#unit button').forEach(b => { b.textContent = t.unit[b.dataset.u]; b.setAttribute('aria-pressed', b.dataset.u === s.unit); });
}
function closePop(focus) { const p = $('#pop'); if (!p || p.hidden) return; p.hidden = true; const b = document.querySelector('#who [aria-expanded=true]'); if (b) { b.setAttribute('aria-expanded', 'false'); if (focus) b.focus(); } }
function popup(b, id, kind) {
  const was = b.getAttribute('aria-expanded') === 'true'; closePop(); if (was) return; const p = $('#pop'), k = id[0], i = +id[1]; p.textContent = ''; b.setAttribute('aria-expanded', 'true');
  const head = el('div', 'r'); head.append(el('span', '', t.who[id])); p.append(head);
  if (kind === 'h') { const list = k === 'p' ? s.h : s.kids, v = el('b', '', tall(list[i])), r = el('input'); r.type = 'range'; r.min = k === 'p' ? 58 : 32; r.max = k === 'p' ? 82 : 57; r.value = list[i]; r.setAttribute('aria-label', t.height); r.setAttribute('aria-valuetext', tall(list[i])); head.append(v);
    r.oninput = () => { list[i] = +r.value; v.textContent = tall(list[i]); r.setAttribute('aria-valuetext', tall(list[i])); b.querySelector('small').textContent = tall(list[i]); headline(); save(); if (stage) stage.set(s, true); }; r.onchange = () => track('set_height', { kind: k === 'p' ? 'person' : 'kid' }, [k === 'p' ? 'person' : 'kid']); p.append(r); }
  if (kind === 'd') { const g = el('div', 'dg'); for (const z of ['s', 'm', 'l', 'xl']) { const q = el('button', '', t.dogs[z]); q.type = 'button'; q.append(el('small', '', t.dogsE[z])); q.setAttribute('aria-pressed', s.dogs[i] === z); q.onclick = () => { s.dogs[i] = z; track('pick_dog', { size: z }, [z]); closePop(); update(); }; g.append(q); } p.append(g); }
  if (!(k === 'p' && s.h.length === 1)) { const x = el('button', 'rm', t.remove); x.type = 'button'; x.onclick = () => { if (k === 'p') s.h.splice(i, 1); else if (k === 'k') s.kids.splice(i, 1); else if (k === 'c') s.cats--; else s.dogs.splice(i, 1); track('remove_sleeper', { kind: k }, [k]); closePop(); update(); }; p.append(x); }
  p.hidden = false; const a = $('#app').getBoundingClientRect(), c = b.getBoundingClientRect(); p.style.left = Math.max(12, Math.min(a.width - p.offsetWidth - 12, c.left - a.left)) + 'px'; p.style.top = Math.max(6, c.top - a.top - p.offsetHeight - 8) + 'px'; (p.querySelector('input,[aria-pressed=true]') || p.querySelector('button') || p).focus({ preventScroll: true });
}
const url = () => { const q = M.query(s) + (s.unit === 'in' && lang === 'zh' ? '&u=in' : ''); return q; };
function save() { const keep = [...qs.entries()].filter(([k]) => /^(utm_|lang$|notrack$)/.test(k)).map(([k, v]) => k + '=' + encodeURIComponent(v)); history.replaceState(null, '', location.pathname + '?' + [url(), ...keep].join('&') + location.hash); }
let started = false, insets = null;
function update(quiet) { if (!quiet) { s.seed = 0; night = null; } headline(); controls(); if (started && !quiet) save(); if (stage) { stage.inset = insets(); stage.set(s); } }

/* ---------- a night ---------- */
const seed = () => 1 + Math.floor(Math.random() * 9999);
function play(sd) {
  if (!stage) return; closePop(); s.vs = ''; s.room = ''; s.seed = sd || s.seed || seed(); headline(); controls(); save(); stage.set(s, true); night = M.night(s, s.seed); result = null; $('#result').hidden = true; $('#dock').hidden = false; stage.play(night); stage.nd = 0.24; playing = true; clock = 0; document.body.classList.add('night'); $('#say').hidden = true; $('#clock').hidden = false; $('#skip').hidden = false; $('#hint').hidden = true; caption = -1; tell(0);
  track('play_night', { bed: s.bed, sleepers: M.sleepers(s).length }, [s.bed, 'sleepers_' + M.sleepers(s).length]); if (matchMedia('(max-width:640px)').matches) $('#app').scrollIntoView({ block: 'start', behavior: 'smooth' }); if (reduce) finish();
}
let caption = -1;
function tell(h) {
  const q = Math.max(0, Math.min(47, Math.floor(h * 6))); $('#time').textContent = t.am(Math.floor(q / 6), (q % 6) * 10);
  let i = -1; night.log.forEach((e, k) => { if (e.t <= h + 0.02 && h - e.t < 0.9) i = k; }); if (i !== caption || h === 0) { caption = i; const e = night.log[i]; $('#capt').textContent = !e ? (h < 0.6 ? t.cap.bed : '') : e.k === 'steal' || e.k === 'kick' ? t.cap[e.k][e.who] : t.cap[(e.who[0] === 'c' ? 'cat' : 'dog') + e.k] || ''; }
}
function frame(dt) { if (!playing) return; clock += dt; const h = Math.min(M.HOURS, clock / NIGHT * M.HOURS); stage.seek(h); tell(h); if (h >= M.HOURS) finish(true); }
function finish(whole) {
  playing = false; track('finish_night', { how: whole ? 'watched' : 'skipped' }, [whole ? 'watched' : 'skipped']); const v = M.tally(s, night), pc = M.percents(v.map(x => x.share)); result = { v, pc, edge: M.edgeHours(s, night) };
  // the picture stays on the moment the biggest guest had the most
  let best = 0, at = 5, low = 1, lowAt = 5, lowWho = 0; const guest = night.who.map((w, i) => i).filter(i => night.who[i].kind !== 'person'), look = guest.length ? guest : [v.reduce((a, x, i) => x.share > v[a].share ? i : a, 0)];
  for (let h = 0.6; h < M.HOURS - 0.5; h += 0.2) { const sh = M.territory(night.who.map(w => M.capsOf(w, M.sample(night, w, h, 0.2))), ...M.BEDS[s.bed], 3).share, x = look.reduce((a, i) => a + sh[i], 0); if (x > best) { best = x; at = h; } sh.forEach((v, i) => { if (night.who[i].kind === 'person' && v < low) { low = v; lowAt = h; lowWho = i; } }); }
  Object.assign(result, { at, best, low, lowAt, lowWho, top: look.reduce((a, i) => pc[i] > pc[a] ? i : a, look[0]), one: guest.length === 1 }); result.head = verdictLine(night.who, pc, result); stage.quick = true; stage.nd = 0.2; stage.seek(at); stage.hold = true; stage.avg = pc.map(x => x / 100);
  document.body.classList.remove('night'); $('#skip').hidden = true; $('#clock').hidden = true; $('#dock').hidden = true; $('#result').hidden = false; showResult();
}
const clockAt = h => { const q = Math.round(h * 6); return t.am(Math.floor(q / 6), (q % 6) * 10); };
export function verdictLine(who, pc, f) {
  const R = t.res, X = t.the, ad = who.map((w, i) => i).filter(i => who[i].kind === 'person'), gu = who.map((w, i) => i).filter(i => who[i].kind !== 'person');
  if (who.length === 1) return R.solo;
  if (gu.length) { const g = gu.reduce((a, i) => pc[i] > pc[a] ? i : a, gu[0]), low = ad.reduce((a, i) => pc[i] < pc[a] ? i : a, ad[0]); if (pc[g] > pc[low]) return R.more(X[who[g].id], t.obj[who[low].id]); if (s.seed % 3 === 1 && f.one) return R.peak(X[who[g].id], Math.round(f.best * 100), clockAt(f.at)); if (s.seed % 3 === 2) return R.low(X[who[f.lowWho].id], Math.round(f.low * 100), clockAt(f.lowAt)); return pc[g] >= 15 ? R.got(X[who[g].id], pc[g]) : R.felt(X[who[g].id], pc[g]); }
  if (s.seed % 2) return R.low(X[who[f.lowWho].id], Math.round(f.low * 100), clockAt(f.lowAt));
  const m = ad.reduce((a, i) => pc[i] > pc[a] ? i : a, ad[0]); return ad.every(i => Math.abs(pc[i] - pc[m]) <= 2) ? R.draw : R.won(X[who[m].id], pc[m]);
}
function showResult() {
  const w = night.who, { pc, v } = result; result.head = verdictLine(w, pc, result); $('#rh').textContent = result.head; const bar = $('#rbar'), li = $('#rlist'); bar.textContent = ''; li.textContent = '';
  w.forEach((x, i) => { const d = el('div', '', pc[i] >= 6 ? pc[i] + '%' : ''); d.style.cssText = `flex:${pc[i]} 1 0;--c:var(--${x.id})`; bar.append(d); const l = el('li'); l.style.setProperty('--c', `var(--${x.id})`); l.append(el('em'), el('b', '', `${t.who[x.id]} ${pc[i]}%`)); if (x.kind === 'person') l.append(el('span', '', t.turned(night.turns[x.id]))); const eh = result.edge && result.edge[x.id]; if (eh >= 1 / 6 - 1e-6) l.append(el('span', 'edge', t.edgeS(t.dur(eh)))); li.append(l); });
  $('#save').textContent = t.save; $('#rshare').textContent = t.copy; $('#again').textContent = t.again; $('#rback').textContent = t.back; $('#rnote').textContent = t.resnote;
}
function back() { result = null; $('#result').hidden = true; $('#dock').hidden = false; $('#say').hidden = false; s.seed = 0; night = null; stage.stop(); save(); controls(); }

/* ---------- the picture to keep ---------- */
export function card() {
  const S = 1080, c = el('canvas'); c.width = S; c.height = 1350; const g = c.getContext('2d'), f = (w, z) => `${w} ${z}px ${getComputedStyle(document.body).fontFamily}`; g.fillStyle = '#FBF9F5'; g.fillRect(0, 0, S, 1350); g.fillStyle = '#1B2233'; g.textBaseline = 'alphabetic';
  let z = 74, lines; const wrap = z => { g.font = f(760, z); const words = lang === 'zh' ? [...result.head] : result.head.split(' '), o = ['']; for (const w of words) { const x = o[o.length - 1] + (o[o.length - 1] && lang !== 'zh' ? ' ' : '') + w; if (g.measureText(x).width > S - 120 && o[o.length - 1]) o.push(w); else o[o.length - 1] = x; } return o; }; while ((lines = wrap(z)).length > 2) z -= 4; let y = 120; for (const l of lines) { g.fillText(l, 60, y); y += z * 1.12; }
  g.font = f(600, 34); g.fillStyle = '#4A5264'; g.fillText(t.size(t.beds[s.bed], dims(s.bed)), 60, y + 4); y += 24;
  const pic = stage.snap(900), H = 1350 - 250 - y; const k = Math.min(1, H / 900); g.drawImage(pic, (S - 900 * k) / 2, y, 900 * k, 900 * k);
  const by = 1350 - 226, W = S - 120, css = getComputedStyle(document.documentElement); let x = 60; night.who.forEach((w, i) => { const wd = W * result.pc[i] / 100 - 5; g.fillStyle = css.getPropertyValue('--' + w.id); g.beginPath(); g.roundRect(x, by, Math.max(4, wd), 74, 8); g.fill(); g.fillStyle = '#1B2233'; g.textAlign = 'center'; if (result.pc[i] >= 6) { g.font = f(720, 32); g.fillText(result.pc[i] + '%', x + wd / 2, by + 48); } if (wd > 74) { g.font = f(600, 26); g.fillStyle = '#4A5264'; g.fillText(t.who[w.id], x + wd / 2, by + 108); } x += wd + 5; });
  g.textAlign = 'left'; g.font = f(600, 28); g.fillStyle = '#4A5264'; g.fillText('yizhouyu.dev/demo/bed', 60, 1350 - 44); return c;
}
function toast(x) { const e = $('#toast'); e.textContent = x; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on'), 1600); }
async function copy(from) { const q = url(), l = `https://yizhouyu.dev/demo/bed/?${q}&lang=${lang}&utm_source=share&utm_medium=link`; track('copy_link', { scope: from }, [from]); try { await navigator.clipboard.writeText(l); toast(t.copied); } catch (e) { prompt(t.copy, l); } }
async function saveCard() {
  track('save_image', { bed: s.bed }, []); const c = card(), b = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([b], `bed-${s.bed}-${s.seed}.png`, { type: 'image/png' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- language, about ---------- */
let enBelow = '';
function words() {
  t = T[lang]; document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'; document.title = t.title; $('#home').textContent = t.home; $('#aboutb').textContent = t.about; $('#share').textContent = t.copy; $('#lang').textContent = lang === 'zh' ? 'EN' : '中文'; $('#skip').textContent = t.skip; $('#hint').textContent = t.drag;
  $('#aboutt').innerHTML = `<h2>${t.aboutH}</h2>${t.aboutB}`; $('#aboutx').setAttribute('aria-label', lang === 'zh' ? '关闭' : 'Close'); const below = $('#below'); if (!enBelow) enBelow = below.innerHTML; below.innerHTML = enBelow; if (lang === 'zh') zhBelow(below);
  headline(); controls(); if (result) showResult(); if (stage) stage.dirty = 2;
}
function zhBelow(b) { b.querySelectorAll('[data-t]').forEach(e => { e.textContent = t[e.dataset.t]; }); import('./zh-links.js?v=6473fdc5').then(m => { if (lang === 'zh') b.querySelectorAll('.links a').forEach(a => { const n = m.default[a.getAttribute('href').replace('/', '')]; if (n) a.textContent = n; }); }); const q = b.querySelector('.qn'); if (q) q.textContent = t.qnote; }

/* ---------- start ---------- */
words(); started = true;
$('#play').onclick = () => play(s.seed || 0); $('#skip').onclick = () => { if (playing) { clock = NIGHT; finish(false); } }; $('#again').onclick = () => { track('again', {}, []); play(seed()); }; $('#rback').onclick = back; $('#save').onclick = saveCard; $('#rshare').onclick = () => copy('night'); $('#share').onclick = () => copy(s.seed ? 'night' : s.room ? 'room' : s.vs ? 'compare' : 'bed');
$('#cmp').onchange = e => { s.vs = e.target.value; s.room = ''; if (s.vs) track('compare', { from: s.bed, to: s.vs }, [s.bed, s.vs]); update(); }; $('#room').onchange = e => { s.room = e.target.value; s.vs = ''; s.turn = false; if (s.room) track('pick_room', { room: s.room }, [s.room]); update(); };
document.querySelectorAll('#unit button').forEach(b => { b.onclick = () => { s.unit = b.dataset.u; track('switch_unit', { to: s.unit }, [s.unit]); headline(); controls(); save(); if (stage) { stage.dirty = 2; stage.kick(); } }; });
$('#lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; store.set('bed.lang', lang); track('switch_lang', { to: lang }, [lang]); words(); save(); if (stage) { stage.relabel(); stage.kick(); } };
$('#aboutb').onclick = () => { track('open_about', {}, []); $('#about').showModal(); }; $('#aboutx').onclick = () => $('#about').close(); $('#about').onclick = e => { if (e.target === $('#about')) $('#about').close(); };
document.addEventListener('click', e => { if (!e.target.closest('#pop,.ch')) closePop(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(true); if (playing) $('#skip').click(); } });
$('#below').addEventListener('click', e => { const a = e.target.closest('.links a'); if (a) track('open_page', { page: a.getAttribute('href').replace(/\W+/g, '_') }, [a.getAttribute('href').replace(/^.*?([a-z0-9-]+)\/?$/, '$1')]); });
if (s.any) $('#poster').remove();
visit({ lang, entry: s.any ? 'state' : 'plain' });
const boot = () => Promise.all([import('./stage.js?v=6473fdc5'), import('./bodies.js?v=6473fdc5').then(B => B.warm(M.sleepers(s)))]).then(([{ Stage }]) => {
  const phone = () => matchMedia('(max-width:640px)').matches; const ins = () => phone() ? [6, 4, 14, 4] : [16, 10, 8, s.vs && s.side ? Math.min(330, innerWidth * 0.27) : innerWidth > 900 ? 190 : 120]; insets = ins;
  stage = new Stage($('#stage'), { fmt: short, name: id => t.beds[id], fall: (e, short) => short ? t.fallS[e.kind] : t.fall[e.kind](t.the[e.id]), dims: (w, l) => [t.dimW(len(w)), t.dimL(len(l))], inset: ins(), dark: document.documentElement, onFrame: frame, onDrag: () => { $('#hint').style.opacity = 0; track('drag_view', {}, []); } }); window.addEventListener('resize', () => { stage.inset = ins(); closePop(); });
  stage.set(s, true); const p = $('#poster'); stage.warmup().then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (p) { p.classList.add('off'); setTimeout(() => p.remove(), 500); } document.body.classList.add('ready'); }))); if (!qs.has('night')) $('#hint').hidden = false;
  window.__bed = { stage, s, get night() { return night; }, get result() { return result; }, play, card, M };
}).catch(e => { console.warn('3D', e && e.message); $('#capt').textContent = ''; const n = el('p', 'nogl', t.nogl); $('#stage').append(n); $('#play').disabled = true; });
boot();
