const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M12 4.8a7.2 7.2 0 0 1 0 14.4z" fill="currentColor"/></svg>';
import { P, floorY } from "./sim.js?v=86683c72";
import { Game, verdict, MIN, PART, CODE, isBreak } from "./core.js?v=86683c72";
import { T, pickLang } from "./i18n.js?v=86683c72";
import { Sound } from "./sound.js?v=86683c72";
import { aboutHTML } from "./about.js?v=86683c72";
import { start, track, once, first, reached } from "./track.js?v=86683c72";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const ls = { get(k) { try { return localStorage.getItem("elevator." + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("elevator." + k, v); } catch { } } };
const mq = q => matchMedia(q), calm = mq("(prefers-reduced-motion:reduce)").matches, phone = () => innerWidth <= 760, land = () => innerWidth > 540 && innerHeight <= 540 && !phone(), touchy = mq("(hover:none)").matches;
const KEYS = ["cables", "clamps", "watcher", "brake", "motor", "weight", "grip", "cushion"], ROUTES = ["cables", "up", "nocable"];
const BAL = 4, END = 5, STUCK = 6, GAME = 7;
const START = { cables: { floor: 5, people: 1 }, up: { floor: 2, people: 0 }, nocable: { floor: 11, people: 12 } };
let lang = pickLang(), t = T[lang], view, flat = false;
const snd = new Sound(ls.get("sound") !== "off"), cv = $("#gl");
const S = { ch: 1, stage: 0, g: null, found: new Set(), best: (() => { try { const b = JSON.parse(ls.get("best") || "{}"), o = {}; for (const r of ["cables", "up", "nocable"]) if (b && b[r] >= 1 && b[r] <= 20) o[r] = Math.round(b[r]); return o; } catch { return {}; } })(), pending: null, say: [], act: null, lit: {}, litT: {}, halos: [], tag: null, now: 0, slow: 1, jump: true, over: null, knife: null, orbit: null, hand: null, handV: 0, tries: 0, hints: 0, ended: null, ghost: 0, hot: false, guess: 0, up: false, down: false, goal: "cables", done: new Set(), kick: 0, zoom: null, peak: 0 };


// ---------- numbers
const tidy = s => lang === "zh" ? s.replace(/(公里\/小时|米\/秒|厘米|米) (?=[\u4e00-\u9fff])/g, "$1") : s;
const fill = (s, o) => tidy(s.replace(/\{(\w+)\}/g, (_, k) => o[k]));
const dist = m => lang === "zh" ? (m < .995 ? Math.max(1, Math.round(m * 100)) + " 厘米" : m.toFixed(1) + " 米") : (m / .3048 < .95 ? Math.round(m / .0254) + " inches" : (m / .3048).toFixed(1) + " feet");
const spd = v => lang === "zh" ? Math.round(v * 3.6) + " 公里/小时" : Math.round(v * 2.23694) + " mph";
const spd1 = v => lang === "zh" ? (v * 3.6).toFixed(1) + " 公里/小时" : (v * 2.23694).toFixed(1) + " mph";

// ---------- chapters
const setup = { 1: () => new Game({ floor: 6, people: 1 }), 2: () => { const g = new Game({ floor: 8, people: 1 }), s = g.sim; for (let i = 0; i < 6; i++) g.apply("r" + i + "a" + Math.round((s.y + 4.2 + i * .02) * 10), -10, false); s.hand = 0; for (let i = 0; i < 12000; i++) s.step(); s.events.length = 0; s.k = 0; return g; }, 3: () => new Game({ floor: 5, people: 1 }), 4: () => { const g = new Game({ floor: 6, people: 1 }); g.sim.settle(4); g.apply("b", -10, false); g.sim.k = 0; g.sim.events.length = 0; return g; }, 5: () => new Game({ floor: 10, people: 1 }), 6: () => { const g = new Game({ floor: 6, people: 1 }); g.sim.go(8); for (let i = 0; i < 5900; i++) g.sim.step(); g.sim.run = null; for (let i = 0; i < 6000; i++) g.sim.step(); g.sim.k = 0; g.sim.events.length = 0; return g; }, 7: () => new Game(START[S.goal]) };
function go(ch, { game, push = true, save = true } = {}) {
  ch = Math.max(1, Math.min(GAME, ch)); once("open_step", { step: "ch" + ch }, ["ch" + ch], ch); S.ch = ch; S.stage = 0; S.pending = null; S.ended = null; S.tag = null; S.lit = {}; S.hot = false; S.hand = null; S.handV = 0; S.try = null; S.drag = null; S.helped = false; S.tryPk = 0; S.slow = 1; S.kick = 0; S.zoom = null; S.up = S.down = false; S.stageDir = 0; S.lock = null; S.lock2 = null; S.miss = 0; S.alarm = null; S.force = null; S.reply = 0; S.guess = 0; S.tries = 0; S.hints = 0; S.moved = 0; S.slowDone = false; S.pk = 0; S.creep = false; S.live = null; S.guest = false; S.idle = S.now; S.target = null; S.k4 = null; S.pan = 0;
  if (ch === GAME && !game) S.goal = S.goalNext || ROUTES.find(r => !S.best[r]) || "cables"; S.goalNext = null; if (ch === GAME && game) S.goal = S.goal || "cables"; use(game || setup[ch]());   document.body.classList.toggle("hand", ch === 2); document.body.classList.remove("ending");
  S.head = null; S.say = [["s" + ch]]; if (ch === GAME && !game && !ls.get("orbit")) { S.say.push(["orbitTip"]); ls.set("orbit", "1"); } if (ch === 3) { S.lit = { brake: S.now + 1e6 }; S.halos = [{ key: "brake", a: 0, r: 3 }]; S.tag = { name: "brake", key: "brake", t: S.now, keep: 1 }; } words(); hash(push, save); if (snd.on) snd.hush();
}
const BRK = ["brake", "motor", "gov", "govRope", "jawL", "jawR", "buf", "cwBuf"];
function glow() { S.halos = []; for (const k of [...BRK, "ropes"]) S.lit[k] = S.now - 1.2; }
const BIG = new Set((new URLSearchParams(location.search).get("big") || "1,2,3,4,5,7").split(",").map(Number));
function use(g) { view?.setTall?.(S.ch === 3 || S.ch === BAL, BIG.has(S.ch)); if (view) view.co = S.ch === STUCK ? .92 : 1.36; S.g = g; S.run0 = null; S.hitsAt = g.sim.hits.length; g.now = S.now; S.jump = true; S.acc = 0; S.aRest = 0; S.dirty = true; view?.setRiders(g.sim.people); }
// The address bar only shows the step (#7). The game in step 7 is kept in this tab (sessionStorage), so a reload carries on;
// only "Copy link" / "Share" put the whole game into the link (#7~floor~people~actions), and opening such a link shows #7 again.
const ss = { get(k) { try { return sessionStorage.getItem("elevator." + k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem("elevator." + k, v); } catch { } }, del(k) { try { sessionStorage.removeItem("elevator." + k); } catch { } } };
const gameCode = () => S.ch === GAME && S.g.log.length ? GAME + "~" + S.g.hash() : null;
function keep(code = gameCode(), guest = !!S.guest) { if (code) ss.set("game", JSON.stringify({ h: code, guest })); else ss.del("game"); }
function hash(step, save = true) { const h = "#" + S.ch; if (S.ch === GAME && save) keep(); try { const u = location.pathname + location.search + h; if (step && h !== location.hash && location.hash) history.pushState(null, "", u); else if (location.hash !== h) history.replaceState(null, "", u); } catch { } }
const shareURL = () => location.href.split("#")[0] + "#" + (gameCode() || S.ch);
function readHash() {
  S.auto = null;
  let h = ""; try { h = decodeURIComponent(location.hash.slice(1)); } catch { } if (!h) return go(1, { push: false });
  const m = /^([1-7])(?:~(.+))?$/.exec(h); if (!m) return go(1);
  let code = m[2], link = !!code, mine = false, kept = null; try { kept = JSON.parse(ss.get("game") || "null"); } catch { }
  if (link) mine = !!kept && !kept.guest && kept.h === m[1] + "~" + code || ss.get("mine") === "#" + h;   // my own game, sent to myself (ss "mine": links made before 2026-12-31)
  else if (+m[1] === GAME && kept && /^7~/.test(kept.h || "")) { code = kept.h.slice(2); mine = !kept.guest; }
  if (code) { try { const d = Game.parse(code), live = d.log.length > 0, g = Game.replay(d.floor, d.people, d.log, { last: !live }); go(GAME, { game: g, push: false, save: false }); S.guest = live && !mine; if (live) { S.say = mine ? [] : [["replay"]]; S.auto = { at: S.now + 1.2, code: d.log.at(-1)[1], hold: true }; words(); } keep(GAME + "~" + code, S.guest); }
    catch { go(GAME, { push: false }); if (link) { S.say = [["badLink"]]; words(); } } }
  else go(+m[1], { push: false });
}

// ---------- doing things
const allow = k => S.auto ? false : S.ended ? false : S.ch === 1 ? k === "rope" && S.g.sim.n > 0 : S.ch === GAME ? k !== "car" : false;
function act(code, { live } = {}) {
  const g = S.g, s = g.sim; if (S.ended || (S.auto && !live)) return false; S.idle = S.now; if (!live && S.guest) S.guest = false; if (g.log.length > 390) return false;
  const before = { y: s.y, n: s.n, ev: s.events.length, hits: s.hits.length, run: !!s.run, t: s.t }; S.hitsAt = s.hits.length; S.actY = s.y;
  if (!g.apply(code, S.now)) return false; s.quiet = 0; S.dirty = true;
  if (!S.auto) { first("ch" + S.ch); if (isBreak(code)) { const part = code[0] === "r" ? "rope" : PART[code[0]]; once("break_part", { part, step: "ch" + S.ch }, [part], part); } }
  if (code[0] === "p") view.setRiders(s.people);
  S.pending = { code, before, t: S.now }; S.ghost = 1; $("#sc").classList.remove("idle"); snd.play(code[0] === "r" || code[0] === "w" || code[0] === "m" ? "snip" : isBreak(code) ? "break" : "tick");
  if (code[0] === "m" && before.run || code[0] === "f" || /[UD]/.test(code)) snd.play("brake");
  if (s.n === 0) { S.lit = {}; S.halos = []; S.tag = null; } if (code[0] === "r") S.kick = Math.max(S.kick, .5); buzz(isBreak(code) ? 12 : 0); snipAnim(); hash(); tools(); ledger(); if (S.ch === GAME && (isBreak(code) || /[fUDp]/.test(code[0]))) { S.say = code[0] === "r" && s.n > 0 && !S.auto ? [["s7n", s.n]] : []; S.creep = false; S.live = null; story(); }
  if (S.ch === 1 && s.n > 0) { S.say = [["s1n", s.n]]; story(); } return true;
}
const buzz = n => { if (n && navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(n); } catch { } };
function find(list, lit = [], tag = true) {
  let fresh = false; for (const k of list) if (!S.found.has(k) && !S.guest) { S.found.add(k); fresh = true; }
  if (fresh) { ls.set("found", JSON.stringify([...S.found])); snd.play("found"); }
  S.lit = {}; for (const k of lit) S.lit[k] = S.now; S.halos = lit.filter(k => k !== "ropes" && k !== "wheel" && k !== "cw").slice(0, 3).map(k => ({ key: k, a: 0, r: k === "brake" || k === "motor" ? 3 : 1.9 }));
  if (tag && list.length && lit.length) S.tag = { name: list[0], key: lit[0] === "jawL" ? "jawR" : lit[0], t: S.now }; ledger(list);
}
function judge(p) {
  p.before.peak = S.peak; const g = S.g, v = verdict(g, p.code, p.before); S.pending = null; if (!v || v.k === "out") return;
  if (S.ch === 1) { if (v.k === "clamps") { S.drop = v.a; win("q1end", [["w1"], ["take1"]], ["clamps"], ["jawL", "jawR"]); } return; }
  if (S.ch === 3 || S.ch === BAL) return;
  if (S.ch === END) { if (v.k === "gripUp") { if (!S.up) { S.up = true; S.head = "a5"; S.say = [...g5(-1), ["w5"], ["s5b"]]; find(["grip"], ["wheel", "cwBuf"]); } words(); } else if ((v.k === "cushion" || v.k === "soft") && !S.down) land5(); return; }
  S.creep = /^motor/.test(v.k) ? p : false; S.say = [["v", v.k, v.a]]; const nd = nudge(v); if (nd) S.say.push([nd]); find(v.found, v.lit); words();
}
function win(head, say, found, lit) { once("finish_step", { step: "ch" + S.ch }, ["ch" + S.ch], S.ch); S.head = head; S.say = say; S.hot = true; S.done.add(S.ch); snd.play("found"); if (found.length) find(found, lit); words(); }
// in the game: after a try that did not work, one line about what to try next
function nudge(v) {
  const s = S.g.sim, o = s.ok, watch = o.gov && o.govRope, go = S.goal; if (allFound()) return null;   // free play: no telling what to do
  if (go === "cables") return /^(clamp|still)/.test(v.k) ? "n_again" : s.n === 6 && !watch ? "n_cutall" : s.n === 6 && (!o.brake || !o.motor || !o.buf || !o.cwBuf) && o.jawL && o.jawR ? "n_extra" : s.n === 6 && o.jawL && o.jawR ? "n_who" : s.n < 6 && watch && o.jawL && o.jawR ? "n_rest" : !watch ? "n_cutall" : null;
  const creep = Math.abs(s.v) > .2 ? (s.v > 0 ? "n_creepUp" : "n_creepDn") : "n_motor", late = !o.brake && !o.motor;   // brake first: a warning while it creeps; too late: how to do it with no hurry
  if (go === "up") return !o.brake && o.motor ? creep : o.brake && !o.motor ? "n_brake" : late && /^(softUp|cushionTop|rest|clamp|still)/.test(v.k) ? "n_lateUp" : /^(softUp|cushionTop|rest)/.test(v.k) ? "n_low" : o.brake ? "n_wheel" : null;
  return (/^(clamp|still)/.test(v.k) || s.set) && o.gov && o.govRope ? "n_noticed" : !o.brake && o.motor ? creep : o.brake && !o.motor ? "n_brake" : o.brake ? "n_wheel" : late && /^(soft|rest|cushion|clamp|still)/.test(v.k) ? "n_lateDn" : /^(soft|rest)/.test(v.k) ? "n_high" : null;
}
function finish() {
  const g = S.g, way = g.way(), n = g.count(); S.ended = { way, n, v: g.sim.out.v, dir: g.sim.out.dir };
  if (!S.auto && !S.guest) { reached("fall"); track("end_game", { way, n, dir: g.sim.out.dir }, [way, "n" + n]); } S.pending = null; if (!S.guest && !(S.best[way] <= n)) { S.best[way] = n; ls.set("best", JSON.stringify(S.best)); }
  if (g.sim.out.dir === "up") find(["weight"], ["cw"], false); document.body.classList.add("ending"); document.body.classList.remove("over"); words(); hash();
}
function undo() { const g = S.g; if (!g.log.length) return; let cut = g.log.length - 1; const kind = c => /^[fUD]/.test(c) ? "f" : c[0] === "p" ? "p" : ""; while (cut > 0 && kind(g.log[cut][1]) && kind(g.log[cut - 1][1]) === kind(g.log[cut][1])) cut--; const log = g.log.slice(0, cut); S.ended = null; S.pending = null; S.auto = null; document.body.classList.remove("ending"); const n = Game.replay(g.floor, g.people, log); n.settle(); use(n); S.lit = {}; S.tag = null; S.say = [["goal"]]; words(); hash(); }
function nextGoal() { S.goalNext = ROUTES.find(r => !S.best[r]) || "cables"; S.auto = null; go(GAME); }
function reset() { S.auto = null; if (S.ch !== GAME) return go(S.ch); if (S.ended || S.guest) return go(GAME, { game: new Game(START[S.goal]) }); const g = S.g, f = { floor: g.floor, people: S.guest ? 1 : g.sim.people }; for (const [, c] of g.log) if (c[0] === "f") f.floor = +c.slice(1); go(GAME, { game: new Game(f) }); glow(); }
function floorStep(d) { const s = S.g.sim, cur = S.target ?? Math.round((s.y - P.y1) / P.floorH) + 1, f = cur + d; if (f > 12) return act("U") && (S.target = 13, tools()); if (f < 1) return act("D") && (S.target = 0, tools()); if (act("f" + f)) { S.target = f; tools(); } }
function sendTo(f) { if (S.ch === GAME && act("f" + f)) { S.target = f; tools(); } }
async function share() { const u = shareURL(); track(navigator.share && touchy ? "share_native" : "copy_link", { step: "ch" + S.ch }, ["ch" + S.ch]); try { if (navigator.share && touchy) { await navigator.share({ title: t.title, url: u }); return; } } catch (e) { if (e.name === "AbortError") return; } try { await navigator.clipboard.writeText(u); toast(t.copied); } catch { prompt(t.copyFail, u); } }
async function save() { track("save_image", { step: "ch" + S.ch }, ["ch" + S.ch]); const { poster } = await import("./poster.js?v=86683c72"); const c = await poster({ view, S, t, lang, dist, spd, frame: draw1 }); c.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "elevator.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); S.savedBytes = b.size; toast(t.saved); }, "image/png"); }
let toastT; function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), 2400); }

// ---------- words on the page
const el = (tag, txt, cls, fn) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; if (fn) e.onclick = fn; return e; };
function line(x) {
  const [k, a, b] = x;
  if (k === "s1n") return [t.s1n[a]]; if (k === "q1end") return [fill(t.s1end, { t: b.toFixed(1) })]; if (k === "v" && /^clamp/.test(a) && b < 0) return [t.v.clampsBack]; if (k === "v") { const w = t.v[k2(a)]; return [typeof w === "function" ? w(a === "clamps" || a === "clamp1" ? dist(b) : /cushion$|soft|motor/.test(a) ? (/motor/.test(a) ? spd1(b) : spd(b)) : b) : w].map(tidy); }
  if (k === "s2try") return [fill(t.s2try, { v: spd1(a), need: spd1(P.vTrip) })]; if (k === "s4down") return [fill(t.s4down, { v: spd(a), d: dist(b) })]; if (k === "s3done") return [fill(t.s3done, { n: a })]; if (k === "s4f") return [fill(t.s4f, { f: a })]; if (k === "w5b") return [fill(t.w5b, { d: dist(a), v: spd(b) })]; if (k === "w4") return [fill(t.w4, { d: Math.abs(kgN(P.Mcar + S.g.sim.people * P.person) - kgN(S.g.sim.Mw)) + (lang === "zh" ? " 公斤" : " lb") })]; if (k === "s7n") return [a === 1 ? t.s7n1 : fill(t.s7n, { n: a })]; if (k === "goal" || k === "s7") return [allFound() ? t.goalFree : t.goals[S.goal]]; return [t[k]];
  function k2(q) { return q; }
}
function story() {
  const e = S.ended, say = $("#say"), act = $("#act"); $("#step").textContent = e ? "" : fill(t.step, { n: S.ch });
  let q = t["q" + S.ch]; if (S.ch === END && S.stageDir < 0) q = t.q5b; if (S.ch === GAME && allFound()) q = t.q7free; else if (S.ch === GAME && t.q7g?.[S.goal]) q = t.q7g[S.goal]; if (S.head) q = fill(t[S.head], { d: dist(S.drop || 1), n: S.g.sim.people }); if (e) q = e.dir === "up" ? t.eUp : t.eDown; if (e && allFound() && !S.guest) q = t.eAll; $("#q").classList.toggle("ans", !!S.head || !!e); $("#q").textContent = q;
  say.replaceChildren(); act.replaceChildren(); $("#coda").replaceChildren();
  if (e) {
    const got = ROUTES.filter(r => S.best[r]), sp = lang === "zh" ? "" : " ", bk = S.g.broken();
    const list = []; if (bk.rope) list.push(lang === "zh" ? `${bk.rope} 根钢缆` : bk.rope === 1 ? "1 cable" : bk.rope + " cables"); for (const k of Object.keys(CODE)) if (bk[k]) list.push(t.parts[k]); const all = got.length === 3 && !S.guest;
    const buf = e.dir === "down" && S.g.sim.ok.buf && S.g.sim.landV > 0, long = fill(t.eUpS, { v: spd(e.v), l: spd(S.g.sim.events.find(q => q.k === "cwbuf")?.v || e.v) });
    // the first view (2026-12-31): what was broken, how fast it came, the doorway, then the buttons; the rest (the report, 1945, the mine paper) waits under "More"
    say.append(el("p", [fill(S.guest ? t.eDidG : t.eDid, { n: t.things(e.n) + (lang === "zh" ? "：" : ": ") + list.join(lang === "zh" ? "、" : ", ") }), e.n <= MIN[e.way] ? (e.way === "up" ? t.eBest : t.eBestW) : fill(t.eMin, { m: MIN[e.way] })].join(sp), "new"), el("p", buf ? fill(t.eBuf, { l: spd(S.g.sim.landV), b: lang === "zh" ? "20 公里/小时" : "12 mph" }) : fill(e.dir === "up" ? t.eUpHit : t.eDownS, { v: spd(e.v) }), "new"), el("p", t.door, "take new"));
    act.append(el("button", S.guest ? t.yourTurn : all ? t.freeGo : t.another, "big", S.guest ? reset : nextGoal), el("button", t.savep, "sub", save), el("button", t.share, "sub", share)); const exact = bk.rope === 6 && bk.govRope && e.n === 7;
    const more = el("details"); more.id = "extra"; more.open = !!S.extra; more.ontoggle = () => { S.extra = more.open; if (more.open) more.scrollIntoView({ block: "nearest", behavior: "smooth" }); edges(); }; more.append(el("summary", t.extra));
    if (e.dir === "up") more.append(el("p", long)); more.append(el("p", (all ? t.fin : t.take2) + sp + t.safe1), el("p", t.safe2, "d"), el("p", t.safe3), el("p", e.way === "cables" ? t.coda + (exact ? t.coda7 : "") + t.coda2 : bk.rope ? t.ahaCut : (got.includes("up") && got.includes("nocable") ? t.aha : t.aha1) + (e.way === "up" ? sp + t.ahaCode : ""), "d"));
    act.append(goals(e), more); $("#story").scrollTop = 0; requestAnimationFrame(edges); return;
  }
  S.say.forEach(x => { for (const p of line(x)) if (p) say.append(el("p", tap(p), "new" + (x[0] === "s1hist" ? " d" : x[0] === "take" ? " take" : ""))); });
  if (S.ch === 1 && !S.head) { const d = el("div"); d.id = "dots"; for (let i = 0; i < 6; i++) d.append(el("i", null, i < 6 - S.g.sim.n ? "cut" : "")); d.role = "button"; d.tabIndex = 0; d.ariaLabel = t.key.rope; d.onclick = () => hitKey("rope"); d.onkeydown = q => { if (q.key === "Enter") hitKey("rope"); }; act.append(d); if (!snd.on && !S.sndAsked) act.append(el("button", t.soundOn, "sub", () => { S.sndAsked = 1; $("#sound").click(); })); }
  if (S.ch === 2) { if (S.hot) act.append(el("button", t.again2, "sub", replay2)); else if (S.tries >= 2 && !S.lock && !S.helped) act.append(el("button", t.s2help, "big", pullForMe)); }
  if (S.ch === 3 && S.stage === 0) act.append(el("button", t.up, "big", () => guess(1)), el("button", t.down, "big", () => guess(-1)));
  if (S.ch === BAL) { const m = bar(t.iron + " " + kg(S.g.sim.Mw)); m.classList.add("bal"); act.append(m); act.append(stepper("p")); }
  if (S.ch === END && !S.hot) { const d = S.up ? -1 : 1, w = S.up ? t.g5dn : t.g5up; for (const [i, txt] of w.entries()) { const b = el("button", txt, "big", () => run(d, i ? -1 : 1)); if (S.busy4()) b.disabled = true; act.append(b); } }
  if (S.ch === STUCK && !S.hot) act.append(el("button", t.wait6, "big", () => stuck(1)), el("button", t.climb6, "big", () => stuck(0)));
  if (S.ch === GAME) { if (!S.pending && (S.g.sim.set && S.g.sim.n === 0 || S.say.some(x => RESET.has(x[0])))) act.append(el("button", t.reset, "big", reset)); act.append(goals(null)); }
  requestAnimationFrame(edges);
}
// a scrolling story fades out at the edge it scrolls under, so no line is shown cut in half (phone: under the picture; 2026-12-31)
function edges() { const m = $("#story"), over = m.scrollHeight - m.clientHeight > 2; m.classList.toggle("fadeT", over && m.scrollTop > 2); m.classList.toggle("fadeB", over && m.scrollTop < m.scrollHeight - m.clientHeight - 2); }
// step 6, forcing the doors: the car drops half a metre and bounces back right after the click, while the words say it moved (it waited 1 s before, and was missed; 2026-12-31)
const JOLT = .3;
S.busy4 = () => S.ch === END && !!(S.pending || S.g.sim.run) && !(S.up && S.stageDir > 0);
// on a touch screen the English says tap, not click; list names start with a capital like "Cables"
const tap = p => touchy && lang === "en" && typeof p === "string" ? p.replace(/\bClick\b/g, "Tap").replace(/\bclick\b/g, "tap") : p, cap = w => lang === "en" && w ? w[0].toUpperCase() + w.slice(1) : w;
// step 2, the gesture: 45 px per second of the finger = 1 m/s of the car, on every screen (2026-12-31; before, 1 m of the picture = 1 m,
// i.e. 96-153 px per m/s, so a normal 260 px drag in 1.3 s did not lock). The lock is still the simulation's own speed (P.vTrip = 3 m/s = 135 px/s)
const HANDPX = 45;
const RESET = new Set(["n_again", "n_noticed", "n_low", "n_high", "n_lateUp", "n_lateDn", "n_room"]);   // every hint that says "Reset" gets the red Reset button
const allFound = () => ROUTES.every(r => S.best[r]);
const kgN = m => Math.round((lang === "zh" ? m : m * 2.2046) / 10) * 10, kg = m => kgN(m) + (lang === "zh" ? " 公斤" : " lb");
function bar(label) { const m = el("div"); m.id = "meter"; m.innerHTML = `<i></i><b></b><u></u><span></span><em>${label}</em>`; return m; }
function goals(e) { const ul = el("ul"); ul.id = "ways"; if (!e) { const c = el("li", tap(fill(t.wayPick, { n: ROUTES.filter(r => S.best[r]).length })), "cap"); c.onclick = () => { S.waysAll = !S.waysAll; ul.classList.toggle("all", S.waysAll); }; ul.append(c); ul.classList.toggle("all", !!S.waysAll); }   /* the rows are a choice, and it says so */ for (const r of ROUTES) { const you = S.best[r], now = e ? r === e.way : r === S.goal, li = el("li", null, (you ? "on" : "") + (now ? " now" : "")); li.append(el("span", (you ? "✓ " : "") + t.way[r]), el("span", (you && !(e && now) ? fill(t.wayYou, { n: you }) + " · " : e && now && S.guest ? fill(t.wayThey, { n: e.n }) + " · " : "") + fill(t.wayMin, { n: MIN[r] }))); if (!e) { li.tabIndex = 0; li.role = "button"; li.onclick = () => { S.goalNext = r; go(GAME); }; li.onkeydown = q => { if (q.key === "Enter") li.onclick(); }; } ul.append(li); } return ul; }
function stuck(ok) { if (ok) { S.alarm = S.now; S.force = null; S.tag = null; S.halos = []; snd.play("alarm"); buzz(40); S.say = [["ring6"]]; story(); $$("#act .big").forEach(b => b.disabled = true); setTimeout(() => { if (S.ch === STUCK && S.alarm != null) { S.reply = 1; win("a6", [["w6"]], [], []); } }, 2200); } else { S.force = S.now; S.say = [["no6"]]; S.tag = { name: "gap6", key: "under", t: S.now + 1, keep: 1 }; S.lit = {}; S.halos = [{ key: "under", a: 0, r: 1.6 }]; S.lit.under = S.now + 1e6; buzz(30); story(); snd.play("break"); } }
function replay2() { S.hot = true; S.head = null; S.lock = S.lock2 = null; S.stage = 0; use(setup[2]()); S.tag = null; S.lit = {}; S.hand = { key: -4.6, auto: 1, y: 0, t: 0 }; S.say = [["re2"]]; story(); }
function stepper(kind) { const d = el("div", null, "st"); d.append(el("span", t.riders), el("button", "−"), el("b", S.g.sim.people), el("button", "+")); const [m, p] = d.querySelectorAll("button"); m.setAttribute("aria-label", t.less); p.setAttribute("aria-label", t.more); m.onclick = () => { act("p" + (S.g.sim.people - 1)); d.querySelector("b").textContent = S.g.sim.people; }; p.onclick = () => { act("p" + (S.g.sim.people + 1)); d.querySelector("b").textContent = S.g.sim.people; }; p.className = "plus"; return d; }
function guess(d) { if (S.stage) return; S.guess = d; S.stage = 1; S.say = [["s3go"]]; S.lit = { brake: S.now + 1e6 }; S.halos = [{ key: "brake", a: 0, r: 3 }]; S.t3 = S.now; words(); }
// ---------- the fall (step 7, all three ways; step 1 too): a readout of speed and distance, a camera on the car, sparks off the rails, a rumble,
// slow motion just before the hit, and a burst at the hit. Only the picture: the simulation runs as it always did.
const runaway = s => (S.ch === GAME || S.ch === 1) && !S.auto && (s.n === 0 || !s.ok.brake && !s.ok.motor) && !s.run && Math.abs(s.v) > 1.2;
const going = s => (S.ch === GAME || S.ch === 1) && !S.auto && (s.n === 0 || !s.ok.brake && !s.ok.motor) && !s.run && !s.set && Math.abs(s.v) > .05;   /* already moving on its own: a part's name would sit on the falling car */
const toHit = s => { const v = Math.abs(s.v) || 1e-3; return s.v < 0 ? (s.y - (s.ok.buf ? P.carLow + P.bufTop : P.carLow)) / v : (P.ceil - P.carTop - s.y) / v; };
function fallFx(d) {
  const s = S.g.sim;
  if (!S.run0 && runaway(s) && !S.ended) S.run0 = { y: S.actY ?? s.y, dir: s.v > 0 ? 1 : -1, pk: 0 };   /* measured from the last cut, as the verdict's drop is */
  if (!S.run0) return; const R = S.run0; R.pk = Math.max(R.pk, Math.abs(s.v));
  if (!R.buf && s.inBuf && s.landV > 0) R.buf = { v: s.landV, d: Math.abs(s.y - R.y) };
  if (s.out && !R.hit) { const cu = s.out.dir === "down" && s.ok.buf && R.buf; R.hit = cu ? { v: R.buf.v, d: R.buf.d, dir: "down", buf: 1 } : { v: s.out.v, d: Math.abs(s.y - R.y), dir: s.out.dir }; const y = view.Yc, top = s.out.dir === "up"; if (view.spark) for (let i = 0; i < 7; i++) view.spark((i % 2 ? 1 : -1) * P_RAIL * (.3 + i * .1), top ? y + 3 : y - .3, .2, 4); }
  if (!s.out && Math.abs(s.v) < .3 && !runaway(s)) { R.stop = (R.stop || 0) + d; if (R.stop > 1.2) S.run0 = null; return; } R.stop = 0;
  if (!s.out && Math.abs(s.v) > 3 && !s.set && view.spark && Math.random() < Math.min(1, Math.abs(s.v) / 14)) view.spark((Math.random() < .5 ? -1 : 1) * P_RAIL, view.Yc + (s.v > 0 ? 2.9 : -.4), .16, 1);
  if (!s.out && !calm) S.kick = Math.max(S.kick, Math.min(.45, Math.abs(s.v) / 30));
}
function fallHud() {
  const e = $("#fall"), R = S.run0, s = S.g.sim, on = !!R && (S.ch === GAME || S.ch === 1) && (R.pk > 2 || !!R.hit) && !S.ended; if (e.hidden === on) e.hidden = !on; if (!on) return;
  const hit = R.hit, v = hit ? hit.v : Math.abs(s.v), dd = hit ? hit.d : Math.abs(s.y - R.y), up = (hit ? hit.dir === "up" : R.dir > 0);
  e.children[0].textContent = !hit && S.slow < .6 ? t.fSlow : ""; e.children[1].textContent = spd(v); e.children[2].textContent = fill(hit ? (up ? t.fHitUp : hit.buf ? t.fHitBuf : t.fHit) : up ? t.fUp : t.fDown, { d: dist(dd) });
  const r = S.rect; e.style.transform = `translate(${Math.round(r.x + r.w - 10)}px,${Math.round(r.y + 10)}px) translate(-100%,0)`; e.classList.toggle("hit", !!hit);
}
// step 5: a guess first (as in step 3), then the run; the answer comes the moment the car rests on the cushion
const g5 = right => S.g5 ? [[S.g5 === right ? "right5" : "wrong5"]] : [];
function land5() { S.down = true; S.pending = null; win("a5b", [...g5(-1), ["w5b", P.bufS, S.g.sim.landV]], ["cushion"], ["buf"]); }
function run(d, guess) { if (S.busy4()) return; S.g5 = guess || 0; S.head = null; S.tag = null; S.lit = {}; use(new Game({ floor: d > 0 ? 11 : 3, people: 1 })); S.say = [["s4f", d > 0 ? 11 : 3]]; S.slipT = 0; S.f4 = 0; act(d > 0 ? "U" : "D"); S.stageDir = d; words(); }
function words() { { const c = $("#dial .cap"); if (c) c.textContent = t.dialT; }
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; document.title = t.title; $("#title").textContent = t.title; $("#home").textContent = t.home; $("#lang").textContent = t.other; $("#lang").setAttribute("aria-label", t.otherL); $("#aboutb").textContent = t.about; $("#sound").textContent = t.sound[snd.on ? 1 : 0]; $("#sound").setAttribute("aria-pressed", snd.on); $("#theme").innerHTML = ICON; $("#theme").setAttribute("aria-label", t.lightDark); $("#theme").title = t.lightDark; cv.setAttribute("aria-label", t.canvas + " " + t.nobody + " " + t.keys);
  document.body.dataset.ch = S.ch; $("#prev").textContent = t.prev; $("#prev").hidden = S.ch === 1; $("#next").textContent = t.next; $("#next").hidden = S.ch === GAME || !(S.hot || S.done.has(S.ch)); $("#next").classList.toggle("hot", S.hot); $("#skip").textContent = S.ch === GAME ? t.toStart : t.skip; $("#skip").hidden = S.hot;
  story(); tools(); ledger(); kb(); layout();
}
function tools() {
  const on = S.ch === GAME && !S.ended && !S.auto, b = $("#tools"), s = S.g.sim; b.hidden = !on; document.body.classList.toggle("tools", on); $("#broke").hidden = true; if (S.ch !== GAME) return;
  $("#stP span").textContent = t.riders; $("#stP b").textContent = s.people; $("#stF span").textContent = t.floor; const f = S.target ?? Math.round((s.y - P.y1) / P.floorH) + 1; $("#stF b").textContent = f > 12 || S.target == null && s.y > 41 ? t.roof : f < 1 || S.target == null && s.y < 1.6 ? t.pit : f;
  const [pm, pp] = $$("#stP button"), [fm, fp] = $$("#stF button"); pm.disabled = s.people <= 0; pp.disabled = s.people >= 12; fm.disabled = fp.disabled = !s.canRun(); pm.setAttribute("aria-label", t.less); pp.setAttribute("aria-label", t.more); fm.setAttribute("aria-label", t.goDown); fp.setAttribute("aria-label", t.goUp);
  const free = allFound(); $("#stP").hidden = $("#stF").hidden = $("#tools i").hidden = $("#tools [data-a=share]").hidden = !free; document.body.classList.toggle("free", free); for (const k of ["undo", "reset", "share"]) $(`#tools [data-a=${k}]`).textContent = t[k]; $("#tools [data-a=undo]").disabled = !S.g.log.length;
}
const PARTS6 = ["rope", "brake", "motor", "gov", "govRope", "jawL", "jawR", "buf", "cwBuf"];
// the list on the right in the game: every part that can be broken. Click a name, or the part itself.
function ledger() {
  const on = S.ch === GAME, ol = $("#ll"), g = S.g; $("#ledger").hidden = !on; if (!on || !g) return; const n = g.count();
  $("#ledgerh span").textContent = t.partsH; $("#ledgerh em").textContent = n && !S.ended ? fill(t.partsN, { n }) : ""; /* after the fall the sentence says how many: not three times on one screen (2027-01-01) */
  if (!ol.children.length) for (const k of PARTS6) { const li = el("li"), b = el("button"); b.dataset.k = k; b.append(el("span"), el("i")); b.onclick = () => { if (phone() && !(k === "rope" && S.g.sim.n > 1)) $("#ledger").classList.remove("open"); hitKey(k); }; b.onmouseenter = b.onfocus = () => { if (!S.ended) { S.lit = { [k === "rope" ? "ropes" : k]: S.now + 1e6 }; S.hov = k; } }; b.onmouseleave = b.onblur = () => { if (S.hov === k) { S.lit = {}; S.hov = null; } }; li.append(b); ol.append(li); }
  for (const li of ol.children) { const b = li.firstChild, k = b.dataset.k, cutN = g.cuts.filter(Boolean).length, gone = k === "rope" ? cutN === 6 && !g.cuts.some(c => c.self) : g.b[k] != null; b.firstChild.textContent = k === "rope" ? t.ropes : cap(t.parts[k]); const self = g.cuts.filter(c => c?.self).length; b.lastChild.textContent = k === "rope" ? (self ? fill(t.snapped, { n: self }) : (6 - cutN) + " / 6") : ""; li.classList.toggle("gone", gone); b.disabled = gone || !!S.ended; }
}
function kb() { const d = $("#kb"); d.replaceChildren(); if (S.ch === 1) for (const k of Object.keys(t.key)) if (allow(k)) d.append(el("button", t.key[k], "", () => hitKey(k))); }

// ---------- time
const isDark = () => { const d = document.documentElement.dataset.theme; return d ? d === "dark" : mq("(prefers-color-scheme:dark)").matches; };
function pace() {
  const s = S.g.sim; let k = 1; if (S.ch === 3 && S.stage === 2) return 0; if (S.ch === 3 && S.stage === 1.5) return 1.5; if (S.ch === 2 && S.lock && !S.lock2) return performance.now() - S.lock < 2600 ? .004 : .3; if (S.ch === 2 && S.lock2) return .12; if (calm) return 1; if (S.ch === END && S.stageDir < 0 && s.y - P.carLow < P.bufTop && s.v < -.1) return .22; const falling = s.n === 0 && s.v < -.4 && s.hand === null;
  if (S.ch === 1 && falling) k = .22; else if (S.ch === GAME && falling && s.set) k = .3; else if (S.ch === GAME && falling && s.y > P.bufTop + 3 && -s.v < 4) k = .5; if (S.run0 && !s.out && S.ch === GAME && toHit(s) < .45 && Math.abs(s.v) > 4) k = .25; if (s.out) k = S.now - S.outAt < .16 ? .18 : 1; return k;
}
function tick(dt) {
  const g = S.g, s = g.sim; { const q = pace(); if (S.ch === 2 && q < .2) S.slow = q; else S.slow += (q - S.slow) * (1 - Math.exp(-dt * 16)); } const d = dt * S.slow; S.now += d; g.now = S.now;
  if (S.auto && S.now > S.auto.at) { const c = S.auto.code; S.auto = null; const gst = S.guest; act(c, { live: true }); S.guest = gst; tools(); }
  if (S.hand) { const age = performance.now() - S.hand.t; if (S.hand.key) S.handV = S.hand.key; else if (S.hand.flick) { if (age > 190) { S.hand = null; S.handV = 0; } } else if (age > 90) S.handV *= Math.exp(-dt * 18); s.hand = S.handV; if (S.handV > .8 && s.set) s.release(); } else if (S.ch === 2) s.hand = 0;
  let v0 = s.v, steps = 0, ev = s.events.length; if (!g.frozen() && !S.auto?.hold) {   /* hold: a replayed game waits at the step of its last action, so it ends exactly as the game it came from (before 2026-12-31 the sim ran on during the 1.2 s wait, and a link ended a little differently each time) */ S.acc = (S.acc || 0) + d; while (S.acc >= s.dt) { g.step(); S.acc -= s.dt; steps++; if (S.ch === 2 && s.y < 1.95 && s.hand < 0) s.hand = 0; } }
  const T = steps * s.dt; S.aRest = T > 0 ? Math.max(-12, Math.min(45, (s.v - v0) / T)) : 0; if (Math.abs(s.v) > Math.abs(S.peak)) S.peak = s.v; if (!s.run) { if (S.target != null && Math.abs(s.v) < .05) { S.target = null; tools(); } }
  for (const e of s.events.slice(ev)) event(e);
  const gv = s.ok.govRope && !s.tripped ? Math.abs(s.v) : 0; if (s.ok.govRope && !s.set) g.gth -= s.v * T; S.govV = gv; g.govPh += gv * 5.2 * Math.min(T || 0, .05);
  fallFx(d); if (s.set && s.v < -.15) { const y = view.Yc; if (view.spark) { view.spark(-P_RAIL, y - .44, .16, 2); view.spark(P_RAIL, y - .44, .16, 2); } }
  // what happened?
  if (s.out && S.outAt == null) { S.outAt = S.now; S.kick = 2.2; snd.play("crash"); buzz(60); } if (!s.out) S.outAt = null;
  if (s.out && !S.ended && S.now - S.outAt > 1.5) finish();
  if (S.pending && !s.out) { const p = S.pending, age = S.now - p.t, slow = !s.run && Math.abs(s.v) > .05 && Math.abs(S.aRest) < .6 && age > 2.2 && s.n > 0 && !s.ok.brake && s.ok.motor && S.ch === GAME; if ((g.frozen() || slow) && age > .55) judge(p); }
  if (S.ch === 2 && (S.drag || S.try || S.hand?.flick)) S.tryPk = Math.max(S.tryPk || 0, -s.v);
  if (S.ch === 2) { const m = $("#meter"), v = Math.max(0, -s.v); S.pk = Math.max(v, (S.pk || 0) * Math.exp(-dt * .7)); if (m) { m.children[1].style.transform = `scaleX(${Math.min(1, v / 5)})`; m.children[2].style.left = Math.min(100, S.pk / 5 * 100) + "%"; m.children[3].textContent = spd1(v); m.classList.toggle("hot", s.set); } }
  if (S.ch === 3) three(); if (S.ch === BAL) four(); if (S.ch === 2) two();
  if (S.ch === END && S.stageDir < 0 && !S.down && s.y - P.carLow <= P.bufTop + .02 && Math.abs(s.v) < .05) { S.rest5 = (S.rest5 || 0) + d; if (S.rest5 > .3) land5(); } else if (S.ch === END) S.rest5 = 0;
  if (S.ch === END && s.run && !S.up && s.y > 40.6 && Math.abs(s.v) < .25) { S.slipT = (S.slipT || 0) + d; if (S.slipT > 1.1) { S.up = true; S.pending = null; S.head = "a5"; S.say = [...g5(-1), ["w5"], ["s5b"]]; find(["grip"], ["wheel", "cwBuf"]); words(); } }
  if (S.ch === END && s.run && !S.hot && (!S.up || S.stageDir < 0)) { const f = Math.round((s.y - P.y1) / P.floorH) + 1, past = s.y > 40.6 ? "s4r1" : s.y < 1.7 ? "s4r2" : null, key = past || f; if (key !== S.f4) { S.f4 = key; S.say = past ? [[past]] : [["s4f", f]]; story(); } }
  if ((S.ch === 1 || S.ch === GAME) && !S.ended && !S.auto && S.g.sim.hits.length === (S.hitsAt ?? 0)) {   /* after the first hit (a bounce), the words stay put */ let l = null; const av = Math.abs(s.v); if (s.n === 0 && s.v < -.8 && !s.set) l = "lFall"; else if (S.ch === GAME && s.n > 0 && !s.run && av > .2 && !s.ok.brake && !S.creep) l = (s.ok.motor ? (s.v > 0 ? "lUpS" : "lDownS") : s.v > 0 ? "lUp" : "lDown"); if (l && l !== S.live) { S.live = l; S.say = [[l]]; story(); } if (!l) S.live = null; }
  if (S.creep && g.frozen() && !s.out) { const v = verdict(g, "b", S.creep.before), q = v && /^(rest|balance|cushion)/.test(v.k) ? v : null; S.creep = false; if (q) { const on = s.w <= P.bufTop + .02 ? "restTop" : s.y - P.carLow <= P.bufTop + .02 ? "restBottom" : "balance"; S.say = [["v", on]]; if (on !== "balance" && (S.goal === "up" || S.goal === "nocable")) S.say.push(["n_room"]); find(on === "balance" ? ["weight"] : ["cushion"], on === "restTop" ? ["cwBuf"] : on === "restBottom" ? ["buf"] : ["cw"]); words(); } }
  
  S.kick *= Math.exp(-dt * 6); view.shake = calm ? 0 : S.kick; snd.frame(s.v, s.vs, gv, s.set && s.v < -.1);
}
const P_RAIL = .99;
function event(e) {
  if (e.k === "trip") { snd.play("brake"); if (S.ch === 2) { S.lock = performance.now(); S.hand = { key: -3.4, auto: 1, y: 0, t: 0 }; S.lit = { gov: S.now, govRope: S.now + 2.5 }; S.halos = [{ key: "gov", a: 0, r: 2.2 }]; S.tag = { name: "govRope", key: "govRopeTop", t: S.now, keep: 1 }; S.say = [["lock1"]]; story(); } } else if (e.k === "set") { snd.play("clamp"); S.kick = 1; buzz(30); if (S.ch === 2) { S.stage = 2; S.hand = null; S.lock2 = performance.now(); S.lit = { jawL: S.now, jawR: S.now }; S.halos = [{ key: "jawL", a: 0, r: 1.9 }, { key: "jawR", a: 0, r: 1.9 }]; S.tag = { name: "bite", key: "jawR", t: S.now, keep: 1 }; S.say = [["lock2"]]; story(); } else if (S.ch === 1) S.drop0 = S.g.carAll; if (S.ch !== 2) { S.zoom = S.now; } }
  else if (e.k === "cwbuf" && S.ch === END && S.stageDir > 0) { S.tag = { name: "ironDown", key: "cwBuf", t: S.now, keep: 1 }; snd.play("thud"); S.kick = Math.max(S.kick, .6); }
  else if (e.k === "buf" || e.k === "cwbuf") { if (e.v > .6) { snd.play("thud"); S.kick = Math.max(S.kick, Math.min(1, e.v / 3)); } } else if (e.k === "cwhit") { snd.play("thud"); S.kick = Math.max(S.kick, .8); } else if (e.k === "arrive") snd.play("brake"); else if (e.k === "hit" && e.v > .5) snd.play("thud"); else if (e.k === "ropeBreak") { snd.play("snip"); }
}
function three() {
  const s = S.g.sim; if (S.stage === 1 && S.now - S.t3 > .9) { S.stage = 1.5; S.t3 = S.now; act("b"); S.pending = null; S.halos = []; S.lit = {}; S.say = [["s3cut"]]; story(); }
  if (S.stage === 1.5 && s.y > s.w - .15) { S.stage = 2; S.pending = null; win(S.guess > 0 ? "a3right" : "a3wrong", [["w3"]], ["weight"], ["cw"]); }
}
function four() {
  const s = S.g.sim, m = $("#meter"), M = P.Mcar + s.people * P.person, top = P.Mcar + 12 * P.person, f = x => Math.max(0, Math.min(1, (x - P.Mcar * .8) / (top - P.Mcar * .8)));
  if (m) { const band = (2 * P.guideF + P.bearF) / P.g; m.children[1].style.transform = `scaleX(${f(M)})`; m.children[2].style.left = f(s.Mw - band) * 100 + "%"; m.children[2].style.width = (f(s.Mw + band) - f(s.Mw - band)) * 100 + "%"; m.children[4].style.left = f(s.Mw - band) * 100 + "%"; m.children[3].textContent = t.car + " " + kg(M); m.classList.toggle("hot", S.hot); }
  S.pending = null; if (!S.hot && Math.abs(s.v) < .015 && s.quiet > .4 && (s.people === 5 || s.people === 6)) { S.p4 = s.people; win("a4", [["w4"]], ["weight"], ["cw"]); }
  else if (!S.hot) { const k = s.people > 6 ? "s4much" : s.people === 5 || s.people === 6 ? "s4even" : s.people > 1 && s.people < 5 ? "s4few" : "s4"; if (S.k4 !== k) { S.k4 = k; S.say = [[k]]; story(); } } else if (s.people < 5 || s.people > 6) { S.hot = false; S.head = null; S.k4 = null; } else if (S.p4 !== s.people) { S.p4 = s.people; words(); }
}
function two() { const s = S.g.sim; if (S.lock2 && performance.now() - S.lock2 > 2300) { S.lock = S.lock2 = null; win("a2", [["w2"]], ["watcher", "clamps"], ["gov", "jawL", "jawR"]); S.tag = null; } // one try = one drag (or one press of the arrow key): say at once what was missing
  if (S.try && !S.lock && !S.hot && performance.now() - S.try.at > 380) { const q = S.try; S.try = null; S.tries++; if (s.y < floorY(4)) use(setup[2]()); const k = q.down < .04 && q.up < .04 ? "s2tap" : q.up > q.down ? "s2upw" : "s2try"; S.say = [[k, S.tryPk]]; story(); } }
function pullForMe() { if (S.lock || S.hot) return; S.helped = true; S.say = [["re2"]]; story(); S.hand = { key: -4.6, auto: 1, y: 0, t: 0 }; }
// the speed beside the car in step 2: now, normal, and where it locks
function gauge() {
  const e = $("#gauge"), s = S.g.sim, on = S.ch === 2 && !S.lock && !S.hot && view.Yc != null; if (e.hidden === on) e.hidden = !on; if (!on) return;
  const a = view.project3(-1.92, view.Yc - .2, .42), b = view.project3(-1.92, view.Yc + 2.75, .42), h = Math.max(90, Math.round(a.y - b.y)), v = Math.max(0, -s.v), top = 5;
  if (!e.dataset.lang || e.dataset.lang !== lang) { e.dataset.lang = lang; const [nm, lk] = e.querySelectorAll("s"); nm.style.bottom = P.vRated / top * 100 + "%"; lk.style.bottom = P.vTrip / top * 100 + "%"; const num = v => lang === "zh" ? (v * 3.6).toFixed(1) : (v * 2.23694).toFixed(1); nm.firstChild.textContent = fill(t.s2nm, { v: num(P.vRated) }); lk.firstChild.textContent = fill(t.s2lk, { v: num(P.vTrip) }); e.lw = 0; }
  // the marks hang 27 px left of the bar (and 1 to spare): keep their left edge on the text margin (18 px on a phone; "锁住 10.8" touched the edge, 2026-12-31)
  if (!e.lw) e.lw = Math.max(...[...e.querySelectorAll("s em")].map(q => q.offsetWidth)); const x = Math.max((phone() ? 18 : 56) + 28 + e.lw, Math.round(a.x) - 8);
  e.style.setProperty("--gh", h + "px"); e.style.transform = `translate(${x}px,${Math.round(a.y)}px)`; const tr = e.firstChild; tr.children[0].style.transform = `scaleY(${Math.min(1, v / top)})`; tr.children[1].style.bottom = Math.min(100, (S.pk || 0) / top * 100) + "%"; { const r = spd1(v), i = r.indexOf(" "); if (phone()) { e.lastChild.innerHTML = ""; e.lastChild.append(r.slice(0, i), el("span", r.slice(i + 1))); } else e.lastChild.textContent = r; } e.classList.toggle("hot", v >= P.vTrip * .97);
}

// ---------- picture
function state() {
  const g = S.g, s = g.sim, lit = {}; for (const k in S.lit) { const a = S.now - S.lit[k]; lit[k] = a < 0 ? .55 + .35 * Math.sin(S.now * 4) : Math.max(0, Math.min(1, ((S.ch < GAME && S.hot ? 1e9 : 4.5) - a) / 1.2)); }
  for (const h of S.halos) h.a += ((lit[h.key] || 0) - h.a) * .15;
  return { now: S.now, cuts: g.cuts, b: g.b, lit, halos: S.halos, brakeOpen: s.run ? 1 : 0, govV: s.tripped && s.ok.gov && s.ok.govRope ? P.vTrip * 1.06 : S.govV || 0, govPh: g.govPh, gth: g.gth, gap: S.force != null ? Math.min(1, (S.now - S.force) / .7) : 0, jolt: S.force != null && S.now - S.force > JOLT ? -.5 * Math.exp(-(S.now - S.force - JOLT) * 1.4) * Math.cos((S.now - S.force - JOLT) * 7) : 0, wreck: s.out && S.outAt != null ? Math.min(1, (S.now - S.outAt) * 5) : 0, light: S.alarm != null && S.now - S.alarm < 6 ? .55 + .65 * (Math.sin((S.now - S.alarm) * 7) > 0) : s.out && S.now - (S.outAt ?? S.now) > .05 ? (Math.random() < .12 ? .7 : .3) : 1, acc: S.aRest || 0, trem: S.kick, cwAll: g.cwAll, carAll: g.carAll, govCutY: g.govCutY, jump: S.jump, fall: S.run0 ? 1 : 0, busy: S.hand != null || !!S.drag };
}
let st;
function draw1(dt = 0) { st = state(); view.update(S.g.sim, st, dt); S.jump = false; }
let last = 0, ema = 16, dpr = 1, slowN = 0;
function loop(ts) {
  requestAnimationFrame(loop); if (document.hidden || REC) { last = ts; return; } const raw = ts - last; last = ts; const dt = Math.min(.05, Math.max(0, raw / 1000)); if (raw < 200) ema += (raw - ema) * .05;
  if (!flat && ema > 26 && ++slowN > 45) { slowN = 0; if (dpr > 1.01) { dpr = Math.max(1, dpr * .75); layout(); } else if (view.r.shadowMap.enabled && !S.noShadow && ema > 34) { S.noShadow = true; view.cheap(); } } else if (ema < 22) slowN = 0;
  one(dt);
}
function one(dt, show = true) { tick(dt); frame(); draw1(dt * Math.min(1, S.slow + .05)); view.look(dt, S.jumpCam); S.jumpCam = false; if (show) view.render(); dial(); tag(); cursor(); }
/* Recording a video frame by frame (?rec=60, or __el.rec(60)): the screen no longer drives the page; each __el.step() is one frame of 1/60 s of the page's own clock, drawn once.
   step(n) runs n frames and draws the last; __el.rec(0) gives the clock back to the screen. No slow-machine fallbacks while recording. */
let REC = +(location.search.match(/[?&]rec=(\d+)/)?.[1] || 0);
function rec(fps = 60) { REC = Math.max(0, +fps || 0); return REC; }
function step(n = 1) { const dt = 1 / (REC || 60); for (let i = 0; i < n; i++) one(dt, i === n - 1); return { now: S.now, y: S.g.sim.y, v: S.g.sim.v, out: !!S.g.sim.out, ended: !!S.ended }; }
/* ready(way, n): step 7 set up for one of the three falls with n riders (none = the step's own number), once the people are in; fall(way, n): the same, then the cuts, a few frames apart as a hand would make them (0.12 s for the cables, 1.2 s otherwise) */
const WAYS = { cables: ["g", "r0", "r1", "r2", "r3", "r4", "r5"], up: ["b", "m"], nocable: ["g", "b", "m"] };
async function ready(way = "cables", n) { if (!WAYS[way]) return false; S.goalNext = way; go(GAME); if (n != null) act("p" + n);
  for (let i = 0; i < 400 && !(view.ready?.() ?? true); i++) { if (REC) step(1); await new Promise(r => setTimeout(r, 25)); }   /* the people first: they never come in during a fall */
  if (REC) step(30); return true; }
async function fall(way = "cables", n, gap) { if (!await ready(way, n)) return false; const seq = WAYS[way], k = Math.round((gap ?? (way === "cables" ? .12 : 1.2)) * (REC || 60)); for (const c of seq) { if (REC) step(k); act(/^r\d$/.test(c) ? c + "a" + Math.round((S.g.sim.y + 4.1) * 10) : c); } return true; }   /* a cut 4.1 m above the car floor, as the keys 1-6 make it */
// camera frames
function frame() {
  const H = view.H || 12, m = view.m0 || 2, Hm = 4.7, s = S.g.sim; let b = { x0: -2.35, x1: 3.15, y0: -.5, y1: H + .1 };
  const narrow = phone() || land(); if (!narrow && (S.ch <= BAL || S.ch === STUCK || S.ch === END && !S.up && S.stageDir >= 0)) b.y0 = m - .45;   /* step 5 up to the roof: the pit plays no part, so the car is drawn bigger (the down run frames the pit below) */ if (narrow) { b = { x0: -2.2, x1: 2.95, y0: -.5, y1: H + .1 }; if (S.ch === 1 || S.ch === 2) b.y0 = m - .25; if (S.ch === 3 || S.ch === BAL || S.ch === STUCK) b.y0 = m - .25; if (S.ch === END && S.stageDir < 0) b.y1 = m + Hm + .1; }
  // chapters 1-6 frame the car and crop the pit: the "more below" chip (or the mouse wheel) widens the frame to the whole tower, as in chapter 5
  const crop = !S.ended && b.y0 > 0; if (crop && S.pan) b.y0 = -.5; const b0 = b;
  if (S.ch === 2 && S.lock) { const yc = view.Yc ?? 5; b = S.lock2 ? (narrow ? { x0: -1.8, x1: 2.1, y0: yc - 1.1, y1: yc + 2.4 } : { x0: -2.6, x1: 2.9, y0: yc - 1.3, y1: yc + 2.4 }) : (narrow ? { x0: -2.3, x1: 1.2, y0: view.t0 + 1.2, y1: view.t0 + 4.1 } : { x0: -2.35, x1: 1.75, y0: view.t0 + .7, y1: view.t0 + 4.6 }); }
  document.body.classList.toggle("close2", S.ch === 2 && !!S.lock);
  if (S.ch === END && S.stageDir < 0 && s.y < 4.2) b = narrow ? { x0: -1.8, x1: 2.2, y0: -.4, y1: 3.4 } : { x0: -2.0, x1: 2.6, y0: -.5, y1: 5.6 };
  if (S.zoom != null && s.n === 0 && !s.out) { const a = S.now - S.zoom, yc = view.Yc ?? 5; document.body.classList.toggle("close", S.ch === 1 && a < .34); if (S.ch === 1 && a < .34) b = narrow ? { x0: -.1, x1: 2.1, y0: yc - 1.15, y1: yc + .95 } : { x0: -.6, x1: 2.6, y0: yc - 1.25, y1: yc + .95 }; else if (a < (S.ch === 1 ? 1.7 : 1.4)) { b = narrow ? { x0: -1.95, x1: 2.3, y0: (view.Yc ?? 5) - 1.5, y1: (view.Yc ?? 5) + 3.2 } : { x0: -2.7, x1: 3.1, y0: (view.Yc ?? 5) - 2.6, y1: (view.Yc ?? 5) + 4 }; } else S.zoom = null; } else document.body.classList.remove("close");
  if (S.run0 && !s.out && S.ch === GAME && !S.ended) { const yc = view.Yc ?? 5; b = narrow ? { x0: -2.3, x1: 2.7, y0: yc - 2.4, y1: yc + 5.2 } : { x0: -3, x1: 3.6, y0: yc - 2.8, y1: yc + 5.6 }; }
  if (s.out && S.outAt != null && (S.now - S.outAt < 1.4 || narrow && S.ended)) {   /* the phone keeps the close-up of the crash under the ending */ const up = s.out.dir === "up", y = view.Yc ?? 2; b = { x0: narrow ? -2.3 : -3, x1: narrow ? 2.6 : 3.7, y0: up ? y - 1 : -.5, y1: up ? y + 6.5 : 5.2 }; }
  view.boxT = b; more(crop && b === b0);
}
// the pit is cropped in chapters 1-6: the mouse wheel still scrolls down to it, but no button over the picture says so (it hid the pit; 2026-12-31)
function more(on) { S.canMore = on; }
function pan(on) { if (!S.canMore || !!S.pan === on) return false; S.pan = on ? 1 : 0; return true; }
function layout() {
  document.body.style.setProperty("--th", ($("#tools").hidden ? 0 : $("#tools").offsetHeight) + "px"); if (!view) return; const W = innerWidth, H = innerHeight; let r; const top = phone() ? (S.ledHid ? 52 : 88) : 0;
  if (phone()) { const st = $("#story").getBoundingClientRect(); r = { x: 6, y: top, w: W - 12, h: Math.max(160, st.top - top - 6) }; } else if (land()) r = S.ended ? { x: W * .52, y: 40, w: W * .46, h: H - 46 } : { x: W * .38, y: 40, w: W * .36, h: H - 46 }; else { const sw = $("#story").getBoundingClientRect().right + 24, rw = W - $("#side").getBoundingClientRect().left + 24; r = { x: sw, y: 50, w: W - sw - rw, h: H - 66 }; }
  view.resize(W, H, dpr, r); S.rect = r;
}
// the floor dial over the list
const ang = y => Math.PI * (1 - Math.max(-.09, Math.min(1.09, (y - P.y1) / (11 * P.floorH))));
function makeDial() { const d = $("#dial"); let h = `<path d="M-84 0A84 84 0 0 1 84 0"/><path d="M-100 0H100"/>`; for (let f = 1; f <= 12; f++) { const a = ang(floorY(f)), c = Math.cos(a), s = -Math.sin(a); h += `<path d="M${c * 84} ${s * 84}L${c * 78} ${s * 78}"/><text class="n" data-f="${f}" x="${c * 94}" y="${s * 94 - (f === 1 || f === 12 ? 5 : 0)}">${f}</text>`; } h += `<path class="hand" d="M0 0L0-74"/><circle class="hub" r="4"/><text class="cap" x="0" y="15">${t.dialT}</text>`; d.innerHTML = h; /* what the dial is: the car's floor, like an old lobby indicator (2027-01-01) */ d.querySelectorAll(".n").forEach(n => n.onclick = () => sendTo(+n.dataset.f)); }
function dial() { const a = ang(S.g.sim.y); $("#dial .hand").setAttribute("transform", `rotate(${90 - a * 180 / Math.PI})`); }
// name of what saved you, with a leader line
function tag() {
  const e = $("#tag"), g = S.tag; if (!g || S.now < g.t || (S.run0 || going(S.g.sim)) && !g.keep || !g.keep && S.now - g.t > (S.hot ? 1e9 : 6) || S.ended) { e.classList.remove("on"); return; }
  const v = view.anchor(g.key, S.g.sim, st), p = view.project(v), r = S.rect; const cwOut = g.key === "cw" && view.lo != null && !(S.g.sim.w + 1.4 > view.lo && S.g.sim.w + 1.4 < view.hi || S.g.sim.w + 1.4 < view.lo && S.g.sim.w < 3.4); if (cwOut || !(p.y > r.y + 4 && p.y < r.y + r.h - 4 && p.x > r.x && p.x < r.x + r.w)) { e.classList.remove("on"); return; } const w = Math.min(innerWidth - 90, r.x + r.w - 10); const right = p.x < r.x + r.w * .5 || !phone(); const tx = phone() ? Math.max(12, Math.min(innerWidth - 150, p.x + 40)) : p.x + 90, ty = Math.max(r.y + 14, Math.min(r.y + r.h - 20, p.y - 46)), dx = tx - p.x, dy = ty - p.y, L = Math.hypot(dx, dy);
  const nr = S.g.sim.n; e.querySelector("span").textContent = g.name === "cables" && nr < 6 ? (lang === "zh" ? nr + " 根钢缆" : nr === 1 ? "1 cable" : nr + " cables") : t.names[g.name] || t[g.name] || t.parts[g.name]; e.querySelector("span").style.transform = `translate(${tx}px,${ty - 14}px)`; e.querySelector("i").style.cssText = `width:${L}px;transform:translate(${p.x}px,${p.y}px) rotate(${Math.atan2(dy, dx)}rad)`; e.classList.add("on");
}

// ---------- scissors and hands
let mouse = null, snapT = 0;
const inTower = (x, y) => { const r = S.rect, a = view.project3(-1.9, 0, .4).x, b = view.project3(2.25, 0, .4).x, b2 = view.project3(3, 0, -1).x; return x > a - 14 && x < (y < view.project3(0, view.t0 + 1.2, 0).y ? b2 : b) + 14; };
function segD(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, q = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0; return [Math.hypot(p.x - a.x - dx * q, p.y - a.y - dy * q), q]; }
function near(x, y, pad = 0) { let best = null; for (const q of view.targets(S.g.sim, st)) { if (!allow(q.key)) continue; let d = 1e9, u = 0; if (q.pts.length === 1) d = Math.hypot(x - q.pts[0].x, y - q.pts[0].y); for (let i = 1; i < q.pts.length; i++) { const [e, w] = segD({ x, y }, q.pts[i - 1], q.pts[i]); if (e < d) { d = e; u = w; } } const s = d + (q.weak || 0) * 8; if (d < q.r + pad && (!best || s < best.s)) best = { ...q, d, u, s }; } return best; }
const codeOf = q => q.key === "rope" ? "r" + q.i + (q.side === "cw" ? "b" : "a") + Math.round((q.ya + (q.yb - q.ya) * q.u) * 10) : q.key === "govRope" ? "w" + Math.round((S.g.sim.y + 2.6) * 10) : CODE[q.key];
// the ring drawn around the cables in step 1 is a target too: a click anywhere in it (or on the scissors beside it) cuts the next cable
const inHalo = (x, y) => S.ch === 1 && (S.haloAt && Math.hypot(x - S.haloAt.x, y - S.haloAt.y) < 84 || S.roofAt && x > S.roofAt.x0 && x < S.roofAt.x1 && y > S.roofAt.y0 && y < S.roofAt.y1) || !!ringAt(x, y)
// step 1: the car and the cables just over it, on screen; a click there cuts a cable as long as one is left (the ring sits on the car until the last cable, then moves onto it: the 6th click on the same spot was "not here"; 2026-12-31)
function roofBox() { const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; for (const x of [-1.05, 1.05]) for (const y of [.3, 4.4]) for (const z of [-.75, .75]) { const q = view.project3(x, view.Yc + y, z); b.x0 = Math.min(b.x0, q.x - 10); b.x1 = Math.max(b.x1, q.x + 10); b.y0 = Math.min(b.y0, q.y - 10); b.y1 = Math.max(b.y1, q.y + 10); } return b; };
// step 7: anywhere inside a red ring counts (the ring of the cables cuts the next one), as the whole halo does in step 1
const ringAt = (x, y) => { if (S.ch !== GAME || $("#rings").hidden) return null; let best = null, bd = 19; for (const [k, q] of S.rings || []) { const d = Math.hypot(x - q.x, y - q.y); if (d < bd && allow(k)) { bd = d; best = k; } } return best; };
function cutAt(x, y) { const r = ringAt(x, y); if (r) { hitKey(r); return true; } const q = near(x, y, touchy ? 8 : 5); if (q) { act(codeOf(q)); return true; } if (inHalo(x, y)) { hitKey("rope"); return true; } return false; }
function hitKey(k) { if (!allow(k)) return; if (k === "rope") { const i = S.g.cuts.findIndex(q => !q); if (i >= 0) act("r" + i + "a" + Math.round((S.g.sim.y + 4.1) * 10)); } else act(k === "govRope" ? "w" + Math.round((S.g.sim.y + 2.6) * 10) : CODE[k]); }
function swipe(a, b) { const X = (p, q, r, s) => { const d = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x); if (!d) return null; const u = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / d, w = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / d; return u >= 0 && u <= 1 && w >= 0 && w <= 1 ? w : null; };
  for (const q of view.targets(S.g.sim, st)) { if ((q.key !== "rope" && q.key !== "govRope" && q.key !== "motor") || q.weak || !allow(q.key)) continue; for (let i = 1; i < q.pts.length; i++) { const w = X(a, b, q.pts[i - 1], q.pts[i]); if (w != null) { if (act(codeOf({ ...q, u: w }))) { S.knife.n++; if (S.ch === 1) { S.knife.done = true; return; } } break; } } } }
function bind() {
  cv.addEventListener("pointerdown", e => { if (e.button) return; cv.setPointerCapture(e.pointerId); const x = e.clientX, y = e.clientY; mouse = { x, y, touch: e.pointerType !== "mouse" }; document.body.classList.add("down"); if (S.auto) { S.auto.at = 0; return; }
    if (S.ch === 2 && inTower(x, y) && !S.lock) { S.hand = { y, t: performance.now() }; S.handV = 0; if (!S.hot) { S.drag = { up: 0, down: 0 }; S.try = null; S.tryPk = 0; } return; }
    if (S.ch === 2 && !S.lock && !S.hot && !S.ended) { S.say = [["s2where"]]; story(); const g = $("#grab"); g.classList.remove("pulse"); void g.offsetWidth; g.classList.add("pulse"); return; }
    if ((inTower(x, y) || inHalo(x, y)) && !S.ended) { S.knife = { x, y, x0: x, y0: y, n: 0, hit: near(x, y, touchy ? 8 : 5) }; } else S.orbit = { x, y, yaw: view.yawT, pitch: view.pitchT }; });
  cv.addEventListener("pointermove", e => { const x = e.clientX, y = e.clientY; mouse = { x, y, touch: e.pointerType !== "mouse" };
    if (S.hand) { const now = performance.now(), dt = Math.max(8, now - S.hand.t) / 1000, dy = -(y - S.hand.y) / HANDPX; S.hand.y = y; S.hand.t = now; let v = dy / dt; if (S.drag) { if (dy > 0) S.drag.up += dy; else S.drag.down -= dy; } S.handV = S.handV * .25 + Math.max(-9, Math.min(9, v)) * .75; S.hand.peak = Math.max(S.hand.peak || 0, -S.handV); S.moved = (S.moved || 0) + Math.max(0, -dy); if (S.g.sim.set && v > .8) { S.g.sim.release(); } }
    else if (S.knife && !S.knife.done) { const k = S.knife; if (k.moved || Math.hypot(x - k.x0, y - k.y0) > 7) { const L = Math.hypot(x - k.x, y - k.y) || 1, bx = (x - k.x) / L * 5, by = (y - k.y) / L * 5; swipe({ x: k.x - bx, y: k.y - by }, { x, y }); k.moved = true; k.x = x; k.y = y; } }
    else if (S.orbit) { view.yawT = Math.max(-.5, Math.min(.95, S.orbit.yaw - (x - S.orbit.x) * .004)); view.pitchT = Math.max(-.05, Math.min(.5, S.orbit.pitch + (y - S.orbit.y) * .003)); } });
  const upf = e => { const k = S.knife; if (k && S.ch === 1 && !k.done && !k.n && !k.moved && S.g.sim.n > 0 && !near(e.clientX, e.clientY, touchy ? 8 : 5) && !inHalo(e.clientX, e.clientY)) { S.say = [["s1miss"]]; story(); } if (k && !k.done && !k.n && (!k.moved || Math.hypot(e.clientX - k.x0, e.clientY - k.y0) < 14)) cutAt(e.clientX, e.clientY); S.knife = S.orbit = null; if (S.drag && S.ch === 2 && !S.lock) S.try = { at: performance.now(), ...S.drag }; S.drag = null; if (S.hand && !S.hand.key) { if (S.handV < -1.5 && performance.now() - S.hand.t < 120) { S.hand = { flick: 1, t: performance.now(), y: 0 }; } else { S.hand = null; S.handV = 0; } } document.body.classList.remove("down"); if (e.pointerType !== "mouse") mouse = null; };
  cv.addEventListener("pointerup", upf); cv.addEventListener("pointercancel", () => { S.knife = S.orbit = S.hand = S.drag = null; S.handV = 0; mouse = null; document.body.classList.remove("down"); }); cv.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !e.buttons) mouse = null; });
  cv.addEventListener("wheel", e => { if (Math.abs(e.deltaY) > 2) pan(e.deltaY > 0); }, { passive: true });
  $("#story").addEventListener("scroll", edges, { passive: true }); addEventListener("resize", edges);
  cv.addEventListener("dblclick", e => { if (!inTower(e.clientX, e.clientY)) { view.yawT = .4; view.pitchT = .105; } });
  $("#next").onclick = () => go(S.ch + 1); $("#prev").onclick = () => go(S.ch - 1); $("#skip").onclick = () => go(S.ch === GAME ? 1 : GAME);
  $("#tools").onclick = e => { const a = e.target.closest("button")?.dataset.a; if (!a) return; if (a === "p-") act("p" + (S.g.sim.people - 1)); else if (a === "p+") act("p" + (S.g.sim.people + 1)); else if (a === "f-") floorStep(-1); else if (a === "f+") floorStep(1); else if (a === "undo") undo(); else if (a === "reset") reset(); else if (a === "share") share(); };
  let rp; $("#tools").addEventListener("pointerdown", e => { const q = e.target.closest(".st button"); if (!q) return; clearTimeout(rp); const again = () => { if (q.disabled) return; q.click(); rp = setTimeout(again, 110); }; rp = setTimeout(again, 420); }); for (const k of ["pointerup", "pointercancel", "pointerleave"]) addEventListener(k, () => clearTimeout(rp));
  $("#lang").onclick = () => { lang = lang === "en" ? "zh" : "en"; track("switch_lang", { to: lang }, [lang]); t = T[lang]; ls.set("lang", lang); const u = new URL(location.href); if (u.searchParams.has("lang")) { u.searchParams.set("lang", lang); try { history.replaceState(null, "", u); } catch { } } words(); if ($("#about").open) about(); };
  $("#theme").onclick = () => { document.documentElement.dataset.theme = isDark() ? "light" : "dark"; ls.set("theme", document.documentElement.dataset.theme); theme(); words(); }; mq("(prefers-color-scheme:dark)").addEventListener?.("change", () => { theme(); words(); });
  $("#sound").onclick = () => { snd.toggle(!snd.on); ls.set("sound", snd.on ? "on" : "off"); words(); if (snd.on) snd.play("tick"); }; $("#aboutb").onclick = () => { track("open_about"); about(); }; $("#ledgerh").onclick = () => { { const o = $("#ledger").classList.toggle("open"); $("#ledgerh").setAttribute("aria-expanded", o); } };
  $$("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-x]")) d.close(); }));
  addEventListener("resize", () => { layout(); S.jumpCam = true; }); addEventListener("orientationchange", () => setTimeout(layout, 200)); addEventListener("hashchange", readHash); document.addEventListener("visibilitychange", () => { if (document.hidden) snd.hush(); });
  new ResizeObserver(() => layout()).observe($("#story"));
  addEventListener("keydown", e => { if (e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]") || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key, s = S.g.sim;
    if (/^[1-6]$/.test(k)) { const i = +k - 1; if (allow("rope") && !S.g.cuts[i]) act("r" + i + "a" + Math.round((s.y + 4.1) * 10)); } else { const m = { b: "brake", m: "motor", g: "gov", t: "govRope", l: "jawL", r: "jawR", c: "buf", v: "cwBuf" }[k.toLowerCase()];
      if (m) hitKey(m); else if (k === "u" || k === "U") undo(); else if (k === "n" || k === "N") $("#next").hidden || go(S.ch + 1); else if (k === "ArrowUp" || k === "ArrowDown") { const d = k === "ArrowUp" ? 1 : -1; e.preventDefault(); if (S.ch === GAME) floorStep(d); else if (S.ch === END) run(d); else if (S.ch === 2) { if (d < 0 && !S.lock && !S.hot && !S.drag) { S.drag = { up: 0, down: 1 }; S.try = null; S.tryPk = 0; } S.hand = { y: 0, t: 0, key: d > 0 ? 2 : e.repeat ? Math.max(-4.5, Math.min(-1, S.hand?.key || 0) - .45) : -1 }; if (d > 0 && s.set) s.release(); S.moved = (S.moved || 0) + .2; } else if (S.ch === 3 && S.stage === 0) guess(d); }
      else if (k === "ArrowLeft" || k === "ArrowRight") { if (e.target === cv || e.target === document.body) view.yawT = Math.max(-.5, Math.min(.95, view.yawT + (k === "ArrowLeft" ? .1 : -.1))); } else if ((k === "+" || k === "=" || k === "-") && (S.ch === GAME || S.ch === BAL)) { act("p" + (s.people + (k === "-" ? -1 : 1))); words(); } } });
  addEventListener("keyup", () => { if (S.hand?.key && !S.hand.auto) { S.hand = null; S.handV = 0; if (S.drag && S.ch === 2 && !S.lock) S.try = { at: performance.now(), ...S.drag }; S.drag = null; } });
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); $("#q").textContent = t.lost; $("#say").replaceChildren(); $("#act").replaceChildren(el("button", t.reload, "go", () => location.reload())); });
}
function snipAnim() { const s = $("#sc"); s.classList.add("snap"); clearTimeout(snapT); snapT = setTimeout(() => s.classList.remove("snap"), 170); }
function six() {
  const on = S.ch === STUCK, lv = $("#lv"); lv.hidden = !on; $("#bell").hidden = !(on && S.alarm != null); $("#bub").hidden = !(on && S.reply); if (!on) return; const s = S.g.sim, f = Math.floor((s.y - P.y1) / P.floorH) + 1;
  [f, f + 1].forEach((q, i) => { const p = view.project3(-2.2, view.Y(floorY(q)) + .02, .3); lv.children[i].textContent = fill(t.held, { f: q }); lv.children[i].style.transform = `translate(${p.x}px,${p.y}px) translate(-100%,-100%)`; });
  const p = view.project3(.62, (view.Yc || 5) + 1.4, .7); $("#bell").style.left = p.x + "px"; $("#bell").style.top = p.y + "px"; const b = view.project3(2.3, view.Y(floorY(f + 1)) + .1, .3); $("#bub").textContent = t.bub6; $("#bub").style.transform = `translate(${Math.min(b.x, innerWidth - ($("#bub").offsetWidth || 150) - 12)}px,${b.y - 46}px)`;
  if (S.force != null && !S.jolted && S.now - S.force > JOLT) { S.jolted = 1; S.kick = 1.4; snd.play("thud"); } if (S.force == null) S.jolted = 0;
}
// the car's floor: the same rule as the words ("Floor 11"), the dial and the numbers on the walls
const floorOf = y => Math.max(1, Math.min(P.floors, Math.round((y - P.y1) / P.floorH) + 1));
function flr() {
  if (S.ch === GAME && !S.ended) { const s = S.g.sim; if (!s.run && S.target != null && Math.abs(s.y - floorY(Math.max(1, Math.min(P.floors, S.target)))) > .3) S.target = null; const f = Math.round((s.y - P.y1) / P.floorH) + 1, b = $("#stF b"), v = S.target != null ? (S.target > 12 ? t.roof : S.target < 1 ? t.pit : String(S.target)) : s.y > 41 ? t.roof : s.y < 1.6 ? t.pit : String(f); if (b && b.textContent !== v) b.textContent = v; }   // the floor in the tools follows the car
  const e = $("#fl"), s = S.g.sim, on = S.ch !== STUCK && !S.ended && view.Yc != null; if (e.hidden === on) e.hidden = !on; if (!on) return;
  const f = floorOf(s.y), top = s.y > floorY(P.floors) + .6, bot = s.y < floorY(1) - .6, cap = top ? fill(t.pastTop, { d: dist(s.y - floorY(P.floors)) }) : bot ? t.pastBottom : f === P.floors ? t.topF : f === 1 ? t.botF : "", dir = s.v > .15 ? "▲" : s.v < -.15 ? "▼" : "";
  if (e.dataset.k !== f + dir + cap) { e.dataset.k = f + dir + cap; e.children[0].textContent = f; e.children[1].textContent = dir; e.children[2].textContent = cap; }
  e.classList.toggle("pass", Math.abs(s.v) > .15); const right = S.ch === 2, p = view.project3(right ? 2.22 : -1.9, view.Yc + 1.25, .42), W = e.offsetWidth, H = e.offsetHeight, r = S.rect || { y: 0, h: innerHeight };   // the whole plate stays on screen, beside the car's height
  const x = Math.max(6, Math.min(innerWidth - W - 6, right ? p.x + 8 : p.x - 8 - W)), y = Math.max(r.y + 4, Math.min(r.y + r.h - H - 4, p.y - H / 2)); e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}
function marks() { six(); flr(); fallHud();
  const box = $("#rings"), on = S.ch === GAME && !S.ended && !S.auto && !S.g.sim.run && !S.run0; box.hidden = !on; const gb = $("#grab"), gOn = S.ch === 2 && !S.hot && !S.lock && !S.drag && !S.hand?.key; if (gb.hidden === gOn) gb.hidden = !gOn;
  if (gOn) { if (gb.dataset.lang !== lang) { gb.dataset.lang = lang; gb.children[3].textContent = t.s2grab; gb.children[4].textContent = touchy ? "" : t.s2keys; } const q = view.project3(.58, (view.Yc || 5) + 1.5, .72); gb.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; } gauge();
  const h = $("#halo1"), live = S.ch === 1 && S.g.sim.n > 0, idle = live && (S.g.sim.n === 6 || S.g.sim.n === 1); h.hidden = !idle; S.haloAt = S.roofAt = null; if (live) { const j = S.g.cuts.findIndex(c => !c), y = (view.hitchY(S.g.sim) + view.hi) / 2, rx = view.ropeX(j < 0 ? 0 : j, y, S.g.sim), q = S.g.sim.n === 1 ? view.project3(rx[0], view.Y(y), rx[1]) : view.project3(0, (view.m0 || 2) + 4.05, 0); S.haloAt = q; S.roofAt = roofBox(); if (idle) { h.style.left = q.x - 52 + "px"; h.style.top = q.y - 52 + "px"; } }
  if (!on) return; const seen = new Set(), list = []; for (const q of view.targets(S.g.sim, st)) { if (q.weak || q.key === "car" || seen.has(q.key) && q.key !== "rope") continue; if (q.key === "rope" && (seen.has("rope") || q.side !== "car")) continue; seen.add(q.key); const a = q.pts[0], b = q.pts[q.pts.length - 1], mid = q.pts.length === 3 ? q.pts[1] : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; list.push([q.key, q.key === "rope" ? view.project3(0, view.Y(view.hitchY ? view.hitchY(S.g.sim) : S.g.sim.y + 3.1) + .45, 0) : mid]); }
  S.rings = list; while (box.children.length < list.length) box.append(el("i")); [...box.children].forEach((c, i) => { const q = list[i]; c.hidden = !q; if (q) { c.style.transform = `translate(${q[1].x}px,${q[1].y}px)`; c.className = S.hov === q[0] ? "on" : ""; } });
  const hv = $("#hov"), q = mouse && !mouse.touch && !S.knife && near(mouse.x, mouse.y); hv.hidden = !q; if (q) { hv.textContent = q.key === "rope" ? t.ropes1 : t.parts[q.key]; hv.style.transform = `translate(${mouse.x + 44}px,${mouse.y - 12}px)`; }
}
function cursor() { marks();
  const s = $("#sc"), idle = S.ch === 1 && (!S.ghost && S.g.sim.n === 6 || S.g.sim.n === 1 && S.now - S.idle > .9); let x, y, on = false, hit = false, over = false;
  if (idle && (!mouse || mouse.touch)) { const j1 = S.g.cuts.findIndex(c => !c), yy = (view.hitchY(S.g.sim) + view.hi) / 2, q = S.g.sim.n === 1 ? view.project3(view.ropeX(j1, yy, S.g.sim)[0], view.Y(yy), 0) : view.project3(.1, (view.m0 || 2) + 4.25, .1); x = q.x + 46; y = q.y; on = true; s.classList.add("idle"); }
  else { s.classList.remove("idle"); if (mouse && S.ch !== 2 && !S.ended && (!mouse.touch || S.knife)) { const cut = (S.ch === 1 && S.g.sim.n > 0) || S.ch === GAME ; if (cut && inTower(mouse.x, mouse.y) && !S.orbit) { on = over = true; x = mouse.x + 17; y = mouse.y + (mouse.touch ? -46 : 0); hit = !!near(mouse.x, mouse.y, mouse.touch ? 8 : 0); } } }
  s.classList.toggle("on", on); s.classList.toggle("hit", hit); document.body.classList.toggle("over", over && !mouse.touch); document.body.classList.toggle("orbit", !!mouse && !over && !S.hand && S.ch !== 2); if (on) s.style.transform = `translate(${x}px,${y}px)`;
}
function about() { $("#aboutt").innerHTML = aboutHTML(lang, t); const d = $("#about"); if (!d.open) d.showModal(); d.scrollTop = 0; }
function theme() { const dk = isDark(); view?.setTheme(dk); $("meta[name=theme-color]").content = dk ? "#0d1411" : "#d3dacb"; S.dirty = true; }

// ---------- start
async function boot() {
  makeDial(); const force = new URLSearchParams(location.search).has("flat"); let gl = false; if (!force) try { const c = document.createElement("canvas"); gl = !!c.getContext("webgl2"); } catch { }
  try { await Promise.race([document.fonts.load("40px Goudy"), new Promise(r => setTimeout(r, 1200))]); } catch { }
  const small = Math.min(screen.width, screen.height) < 600; dpr = Math.min(devicePixelRatio || 1, small ? 2 : 2);
  if (gl) try { const { View } = await import("./scene.js?v=86683c72"); view = new View(cv, { small, calm }); } catch (e) { console.info("3D off:", e.message); view = null; }
  if (!view) { const { Flat } = await import("./flat.js?v=86683c72"); view = new Flat(cv, { calm }); flat = true; S.flat = true; }
  start("elevator", { lang }); theme(); readHash(); bind(); layout(); draw1(0); frame(); draw1(0); frame(); view.look(0, true); view.render(); document.body.classList.remove("boot"); if (flat) toast(t.noGL); requestAnimationFrame(ts => { last = ts; loop(ts); });
  window.__el = { S, snd, view, act, go, rec, step, ready, fall, undo, reset, hitKey, guess, run, save, share, shareURL, pullForMe, Game, near, allow, flat, stats: () => ({ ema, dpr, calls: view.r?.info.render.calls, tri: view.r?.info.render.triangles }) };
}
boot();
