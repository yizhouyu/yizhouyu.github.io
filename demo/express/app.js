// app.js: "Express or local?" — five steps. 1 on the platform, pick a train; 2 ride it; 3 how to tell them apart; 4 other lines and
// hours; 5 any two stations. Timetable, tracks, map and trains are the subway page's (engine.js, gl.js, map.js, cars.js, its data files).
import * as E from "./engine.js?v=f2ea2d2e"; import { makeGL } from "./gl.js?v=f2ea2d2e"; import * as sky from "./sky.js?v=f2ea2d2e"; import { stations } from "./map.js?v=f2ea2d2e";
import * as P from "./pick.js?v=f2ea2d2e"; import { makeExample, makeDrawer, tripPath, when, peopleReady } from "./scene.js?v=f2ea2d2e"; import { T as TT, pickLang } from "./i18n.js?v=f2ea2d2e";
import { makeSound } from "./sound.js?v=f2ea2d2e"; import { start as trackStart, track, first as trackFirst, reached } from "./track.js?v=f2ea2d2e";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const DATA = "/demo/subway/data/";   // the subway page's timetable and map files (one copy, fetched by the same address so both pages share the cache; not versioned there either)
const store = { get: k => { try { return localStorage.getItem("express." + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem("express." + k, v); } catch { } } };
const Q = new URLSearchParams(location.search), HS = () => new URLSearchParams(location.hash.slice(1));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || Q.has("still");
let lang = pickLang(), T = TT[lang];
const S = { step: 1, phase: "platform", pick: null, ex: "ace", day: "day", min: 840, hints: 0, idle: 0, dark: false, s3: 0, tapped: 2 };
window.__x = S; S.jump = v => { TM = v; }; S.now = () => TM; S.X = () => X; S.G = () => G; S.act = (a, v) => act(a, v); S.choose = k => choose(k); S.EX = () => EX; S.F = () => F; S.E = E;   // for the tests

// ---------- theme: ?theme= > this page's choice > the system's
function themeNow() { const q = Q.get("theme"), s = store.get("theme"); return (q || s || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark"; }
S.dark = themeNow(); document.documentElement.dataset.theme = S.dark ? "dark" : "light";

// ---------- data
async function bin(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); if (h[0] !== 31 || h[1] !== 139) return b; return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }
const url = f => DATA + f;
const D = E.unpack(await bin(url("day.bin.gz"))), NET = { day: E.buildNet(D) }, ST = stations(NET.day);
async function net(day) { if (!NET[day]) NET[day] = E.buildNet(E.withDay(D, E.unpack(await bin(url(day + ".bin.gz"))))); return NET[day]; }
const mapReady = (async () => { const img = new Image(); img.src = url("shore.png"); const [c] = await Promise.all([bin(url("city.bin.gz")), img.decode()]); return { city: E.unpack(c), shore: await createImageBitmap(img, { colorSpaceConversion: "none", premultiplyAlpha: "none" }) }; })();
const sid = id => D.stops.findIndex(s => s[0] === id), rn = r => P.routeName(D, r), col = r => "#" + D.routes[r][2], rnT = i => rn(D.patRoute[D.tripPat[i]]);
const cxName = k => ST.cxName[k], stopName = s => D.stops[s][1];
const short = n => n.replace(/-.*$/, "");
// the shortest name a map label needs: "Cathedral Pkwy (110 St)" -> "110 St"
const tiny = n => { const m = n.match(/\((\d+ St)\)/); return m ? m[1] : short(n); };
const chip = (r, c) => `<i class="chip s" style="--c:${c || colOf(r)}"${/^[NQRW]$/.test(r) ? ' data-y="1"' : ""}${String(r).length > 1 ? ' data-w="1"' : ""}>${r}</i>`;
const colOf = name => { const r = D.routes.findIndex(x => P.routeName(D, D.routes.indexOf(x)) === name); return r < 0 ? "#808080" : col(r); };

// ---------- the four examples (the plan's table 2): a platform, the station you want, the two kinds of train
const EX = {
  ace: { stop: "A24", dir: 0, to: "A21", name: "81 St", sub: "Museum of Natural History", tablet: "amnh", group: ["A", "C", "E"] },
  "123": { stop: "132", dir: 1, to: "133", name: "Christopher St", sub: "Stonewall", group: ["1", "2", "3"] },
  "456": { stop: "635", dir: 0, to: "634", name: "23 St", sub: "Baruch College", group: ["4", "5", "6"] },
  nqrw: { stop: "R17", dir: 1, to: "R18", name: "28 St", sub: "", group: ["N", "Q", "R", "W"] } };
for (const e of Object.values(EX)) { e.s = sid(e.stop); e.cx = NET.day.cof[e.s]; e.toCx = NET.day.cof[sid(e.to)]; e.fromName = short(stopName(e.s)).replace(/ St$/, " St"); e.fromFull = stopName(e.s).replace(/-/g, "–"); e.toFull = stopName(sid(e.to)).replace(/-/g, "–"); }

// the moment to show: from minute m on, the first second at which the next two trains on that platform are one that stops at your
// station and one that runs through it; step 1 wants the C first and the A a minute later, the A costing what a weekday afternoon costs
function moment(n, e, m, want) {
  let fallback = null;
  for (let t = m * 60; t < m * 60 + 3600; t += 15) {
    const a = P.pick(n, e.cx, e.toCx, t); if (a.kind !== "ok" || a.stop !== e.s || a.dir !== e.dir) continue;
    const tr = [...a.trains].sort((x, y) => x.dep - y.dep), right = tr.find(c => c.ok && c.direct), wrong = tr.find(c => c.through);
    if (!right) continue; if (!fallback) fallback = { t, a, right, wrong: null };
    if (!wrong) continue;
    const two = tr.slice(0, 2); if (!two.includes(right) || !two.includes(wrong) || Math.max(right.dep, wrong.dep) > 420) continue;
    if (want && !want(right, wrong)) continue;
    return { t, a, right, wrong };
  }
  return fallback;
}

// ---------- page words
function words() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; document.title = T.title;
  $("#home").textContent = T.home; $("#aboutB").textContent = T.about; $("#lang").textContent = T.other; $("#theme").setAttribute("aria-label", T.theme);
  $("#snd").setAttribute("aria-label", sound.on ? T.soundOff : T.soundOn); $("#snd").classList.toggle("off", !sound.on);
  $("#hintB").textContent = T.hint; show(true);
}

// ---------- sound (on unless the reader turned it off here once)
const sound = makeSound(store.get("sound") !== "off");
$("#snd").onclick = () => { sound.set(!sound.on); store.set("sound", sound.on ? "on" : "off"); track("set_sound", { to: sound.on ? "on" : "off" }, [sound.on ? "on" : "off"]); words(); };
addEventListener("pointerdown", () => sound.wake(), { once: true }); addEventListener("keydown", () => sound.wake(), { once: true });

// ---------- the scene
const cv = $("#scene"), g = cv.getContext("2d"); let W = 0, H = 0, dpr = 1, phone = false, side = false;   // side: a phone on its side (wide and short): words in a column on the left, platform and map on the right
let X = null;                                                    // the example being played: { e, n, mo (moment), sp, dr (drawer), t0, day }
let TM = 0, warp = 1;
// ?card=1: no words on the signs and trains (only for making the picture of the works list)
const drawerOf = sp => makeDrawer(sp, { T: { ...T, nextStop: s => (lang === "zh" ? "下一站  " : "Next stop  ") + s, thisStop: s => (lang === "zh" ? "本站  " : "This stop  ") + s }, get dark() { return S.dark; }, bare: Q.has("card") });
async function setExample(id, day, m, want) {
  const e = EX[id], n = await net(day), mo = moment(n, e, m, want); if (!mo) return null;
  const sp = makeExample(n, ST, e, mo.t, mo.right, mo.wrong);
  sp.nextName = mo.wrong ? short(stopName(sp.W.L[sp.W.k + 1].stop)) : "";
  const dr = drawerOf(sp);
  X = { id, e, n, mo, sp, dr, day, m }; S.ex = id; S.day = day; S.min = m; S.pick = null; S.phase = "platform"; S.hints = 0; S.idle = 0; TM = sp.start; warp = 1;
  X.res = result(); return X;
}
// what each choice gives, from pick.js for this very moment
function result() {
  const { mo, sp, n, e } = X, w = mo.wrong, r = mo.right, R = sp.R;
  const o = { right: r, wrong: w };
  if (w) {
    const Wt = sp.W, nx = Wt.L[Wt.k + 1]; o.next = short(stopName(nx.stop)); o.nextFull = stopName(nx.stop);
    // the stations the wrong train runs past: the local's stops between here and the express's next stop
    const Lr = E.tripStops(n, r.trip), i0 = Lr.findIndex(x => x.stop === e.s), i1 = Lr.findIndex((x, i) => i > i0 && n.cof[x.stop] === n.cof[nx.stop]);
    o.passed = i1 > 0 ? i1 - i0 - 1 : null; o.extra = w.extra; o.back = w.back || [];
    o.backRoutes = [...new Set(o.back.map(l => rn(l.route)))];
    const b0 = o.back[0]; o.stairs = b0 && b0.from === nx.stop ? true : false;
  }
  o.kth = R.kd - R.k;
  return o;
}

// ---------- layout
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); phone = W < 1000; side = phone && W > H * 1.3 && H < 600; document.body.classList.toggle("side", side); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px"; mapSize = null; }
addEventListener("resize", () => { resize(); show(true); });
const sceneBox = () => side ? [lay.x0, 0, W - lay.x0, lay.mt] : phone ? [0, 0, W, Math.max(160, lay.mt)] : [0, 0, W, H];
// the phone: the words at the bottom, the map strip just above them, the scene above that (the map takes the top in steps 3 and 5)
const lay = { mt: 0, x0: 0 };
function layout() {
  const c = $("#copy"), root = document.documentElement.style;
  // computer: the small map takes the room the words leave (150-250 px) and stays above the clock; the words scroll only when even that is not enough
  if (!phone) { root.removeProperty("--mt"); root.removeProperty("--mh"); c.style.maxHeight = "";
    if (document.body.classList.contains("bigmap")) { root.removeProperty("--dmh"); return; }
    const top = 76, bot = 92, gap = 20, mh = Math.round(Math.max(150, Math.min(250, H - top - c.scrollHeight - gap - bot)));
    if (root.getPropertyValue("--dmh") !== mh + "px") { root.setProperty("--dmh", mh + "px"); mapSize = null; } c.style.maxHeight = (H - top - bot - mh - gap) + "px"; return; }
  if (side) { const cw = Math.round(Math.min(420, W * .46)), big = document.body.classList.contains("bigmap"), mh = big ? H - 48 : Math.round(Math.max(96, H * .3));
    lay.x0 = cw + 24; lay.mt = big ? H : H - mh; root.setProperty("--cw", cw + "px"); root.setProperty("--mt", (big ? 48 : H - mh) + "px"); root.setProperty("--mh", mh + "px");
    c.style.maxHeight = (H - 48) + "px"; c.style.overflowY = "auto"; mapSize = null; return; }
  const big = document.body.classList.contains("bigmap"); c.style.maxHeight = big ? Math.round(H - 48 - Math.max(150, H * .27)) + "px" : ""; c.style.overflowY = big ? "auto" : "";
  const top = c.getBoundingClientRect().top;
  if (big) { lay.mt = 48; root.setProperty("--mt", "48px"); root.setProperty("--mh", Math.round(top - 48 - 8) + "px"); }
  else { const mh = H < 700 ? 96 : 110; lay.mt = Math.round(top - mh - 22); root.setProperty("--mt", lay.mt + "px"); root.setProperty("--mh", mh + "px"); }
  mapSize = null; }

// ---------- one frame
let last = performance.now(), held = 0;
// ?fixed=30: every frame moves the clock by 1/30 s (used only to record a film of the page frame by frame)
const FIXED = +new URLSearchParams(location.search).get("fixed") || 0;
function frame(now) {
  const dt = FIXED ? 1 / FIXED : Math.min(.1, (now - last) / 1000); last = now; requestAnimationFrame(frame);
  if (document.hidden) return;
  S.idle += dt; hintTick();
  if (X && sceneOn()) tick(dt);
  draw();
}
const sceneOn = () => S.step === 1 || S.step === 2 || (S.step === 4 && X && X.id && S.s4on);
function tick(dt) {
  const sp = X.sp, dr = X.dr;
  if (S.phase === "platform") {
    // the clock: real time while a train moves close by or its doors move, else sped up (the wait shows on the sign and the clock)
    const busy = dr.busy0(TM, phone), target = busy ? 1 : 6; warp += (target - warp) * Math.min(1, dt * 3);
    const stopAt = sp.bothIn + 8; let nt = TM + dt * warp;
    if (!S.pick && nt > stopAt) { nt = Math.max(TM, stopAt); warp = 1; }   // both in, doors open: the moment waits for you
    if (S.pick) { const mot = S.pick === "R" ? sp.motR : sp.motW, q = mot.at(TM); if (q.stop === 1 && q.doors >= 1) { board(); return; } }
    TM = reduce ? (S.pick ? TM : stopAt) : nt; if (reduce && S.pick) board();
    if (S.pick) copyWait();
  } else if (S.phase === "ride") {
    warp = 1; const r = S.pick === "R" ? dr.rideR : dr.rideW; TM += dt; sound.ride(S.pick === "W" ? 1 : 0, X.sp[S.pick === "R" ? "motR" : "motW"].at(TM).v);
    if (TM >= r.t1 || reduce) { TM = S.pick === "W" ? dr.stillW : r.t1; S.phase = "done"; sound.ride(0, 0); doneRide(); }
  } else if (S.phase === "done") { mapRun += dt; }
}
function board() {
  S.phase = "ride"; const r = S.pick === "R" ? X.dr.rideR : X.dr.rideW; TM = r.t0; sound.doors(); show(true);
}

function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); const bg = S.dark ? "#16181d" : "#f2ecde"; g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (X && sceneOn()) { const [x, y, w, h] = sceneBox(); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    if (S.phase === "platform") X.dr.platform(g, w, h, TM, phone); else X.dr.ride(g, w, h, TM, S.pick, phone, dpr, S.phase === "done" || reduce);
    // dark: the same station, dimmed as one picture (the colours keep their relations; the light clock and words stand out on it)
    if (S.dark) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "rgba(10,12,18,.5)"; g.fillRect(0, 0, cv.width, cv.height); const gr = g.createLinearGradient(0, 0, 0, 120 * dpr); gr.addColorStop(0, "rgba(22,24,29,.85)"); gr.addColorStop(1, "rgba(22,24,29,0)"); g.fillStyle = gr; g.fillRect(0, 0, cv.width, 120 * dpr); g.restore(); X.dr.glow(); }
    g.restore();
    const c = $("#clock"), m = Math.floor(TM / 60); if (c._m !== m + S.day + lang + (warp > 1.5)) { c._m = m + S.day + lang + (warp > 1.5); c.innerHTML = T.clock(m, T.day[X.day]) + (warp > 1.5 && S.phase === "platform" ? `<span class="sped">${T.sped(6)}</span>` : ""); }
  }
  drawMap();
  window.__ready = true;
}

// ---------- the words beside the scene
let hintTimer = 0;
function hintList() { if (S.step === 1 && S.phase === "platform" && !S.pick) return X && X.id === "ace" && X.day === "day" ? T.hints1 : T.hintsN(X ? X.sp.rR : "");
  if (S.step === 4 && S.s4on && S.phase === "platform" && !S.pick) return T.hintsN(X.sp.rR);
  if (S.step === 3) return [T.s3hint]; if (S.step === 4 && !S.s4on) return [T.s4hint]; if (S.step === 5) return [T.s5hint]; return []; }
function hintTick() { const L = hintList(); if (!L.length) return; const lv = Math.min(L.length, Math.floor(S.idle / 7)); if (lv > S.hints) { S.hints = lv; showHint(); } }
function showHint() { const L = hintList(), el = $("#hint"); if (!L.length || !S.hints) { el.hidden = true; return; } el.hidden = false; el.innerHTML = L[Math.min(L.length, S.hints) - 1]; }
$("#hintB").onclick = () => { const L = hintList(); S.hints = Math.min(L.length, S.hints + 1); S.idle = S.hints * 7; showHint(); track("open_hint", { step: S.step, level: S.hints }, [S.step, S.hints]); };
addEventListener("pointerdown", () => { S.idle = Math.min(S.idle, S.hints * 7); }, true);

function copyWait() { const sp = X.sp, mot = S.pick === "R" ? sp.motR : sp.motW, left = mot.stand[1].arr + 4 - TM, el = $("#wait"); const was = el.hidden; if (left > 1) { el.hidden = false; el.textContent = T.waitFor(S.pick === "R" ? sp.rR : sp.rW, T.secs(left)); } else el.hidden = true; if (was !== el.hidden) layout(); }

function show(keep) {
  const c = $("#copy"); document.body.dataset.step = S.step; document.body.classList.toggle("bigmap", S.step === 3 || S.step === 5 || (S.step === 4 && !S.s4on));
  $("#stepN").textContent = T.step(S.step, 5); $("#hintB").hidden = !hintList().length; showHint(); $("#wait").hidden = true;
  const sp = X && X.sp, e = X && X.e;
  let h = "";
  if ((S.step <= 2 || (S.step === 4 && S.s4on)) && S.phase === "platform" && X) {
    const ask = S.step <= 2 ? T.ask1 : sp.W ? T.askN : T.askOne;
    h = `${phone && S.step === 4 ? "" : `<p class="where">${T.where(e.fromFull, T.dirWord(e.dir), e.toFull)}</p>`}<h1>${ask}</h1>${S.step <= 2 && !S.pick ? `<p class="terms">${T.terms}</p>` : ""}<div class="pick">` +
      (sp.W ? [["R", sp.rR, sp.colR, T.local, sp.R.head], ["W", sp.rW, sp.colW, T.express, sp.W.head]] : [["R", sp.rR, sp.colR, T.local, sp.R.head]])
        .sort((a, b) => (a[0] === sp.first ? -1 : 1) - (b[0] === sp.first ? -1 : 1))
        .map(([k, r, cc, kind, hd]) => `<button type="button" data-k="${k}"${S.pick === k ? ' class="on"' : ""}>${chip(r, cc)}<span><strong>${T.take(r)}</strong><small>${T.kindTo(kind, short(hd))}</small></span></button>`).join("") + `</div>`;
    if (S.step === 4 && !sp.W) h += `<p class="res">${T.noWrong(T.clockT(X.m), sp.rR, e.name)}</p>`;
    // waiting for the chosen train: a way past the wait; in step 4 the way on is always there, no ride needed
    if (S.pick) h += `<p class="small"><button type="button" class="lnk" data-a="skipwait">${T.skipWait}</button></p>`;
    if (S.step === 4) h += `<div class="acts"><button type="button" class="btn2" data-a="next">${T.next4}</button></div>`;
  } else if ((S.step === 2 || S.step === 4) && X && (S.phase === "ride" || S.phase === "done")) {
    const o = X.res, R_ = S.pick === "R";
    if (S.phase === "ride") h = `<h1>${T.onBoard(chip(R_ ? sp.rR : sp.rW, R_ ? sp.colR : sp.colW))}</h1><p class="small"><button type="button" class="lnk" data-a="skip">${T.skip}</button></p>`;
    else if (R_) h = `<h1>${T.rightH(chip(sp.rR, sp.colR))}</h1><p class="small">${T.rightP(o.kth, e.name)}</p>`;
    else if (o.extra != null && o.extra < 1) h = `<h1>${T.wrongSlowH(chip(sp.rW, sp.colW), e.name)}</h1><p class="small">${T.wrongSlowP()}</p>`;
    else { const back = o.backRoutes.map(r => chip(r)).join(lang === "zh" ? " 或 " : " or "), m = Math.round(o.extra);
      h = `<h1>${T.skipH(chip(sp.rW, sp.colW), e.name)}</h1><p class="small">${o.stairs ? T.skipP(o.passed, o.next, T.dirWord(1 - e.dir), (lang === "zh" ? "" : (o.backRoutes.length > 1 ? "a " : "the ")) + back, m, chip(sp.rR, sp.colR)) : T.skipP2(o.passed, o.next, back, m)}</p>`; }
    if (S.phase === "done") h += `<div class="acts"><button type="button" class="btn2" data-a="other">${T.tryOther(chip(R_ ? sp.rW || sp.rR : sp.rR))}</button><button type="button" class="btn next" data-a="next">${S.step === 2 ? T.next2 : T.next4}</button></div>`;
  } else if (S.step === 3) {
    h = `<h1>${T.s3h}</h1><ul class="rules">${T.s3.map(([k, t]) => `<li class="r-${k}">${t}</li>`).join("")}</ul><div class="tabs">${T.s3tabs.map((x, i) => `<button type="button" data-a="s3" data-v="${i}"${S.s3 === i ? ' class="on"' : ""}>${x}</button>`).join("")}</div>` +
      `<p class="small now">${s3Now()}</p><p id="tapped" class="small" ${S.tapped < 0 ? "hidden" : ""}></p><div class="acts"><button type="button" class="btn next" data-a="next">${T.next3}</button></div>`;
  } else if (S.step === 4) {
    h = `<h1>${T.s4h}</h1><p class="small">${T.s4p}</p>` + groupsHTML() + `<div class="acts"><button type="button" class="btn next" data-a="next">${T.next4}</button></div>`;
  } else if (S.step === 5) h = step5HTML();
  // on a phone the colour and time pickers fold into one line once picked, so the platform keeps its room
  if (S.step === 4 && S.s4on) h = (phone ? `<p class="s4sum">${EX[S.ex].group.map(r => chip(r)).join("")}<button type="button" class="lnk" data-a="s4change">${T.change}</button></p>` + groupsHTML(true, true) : groupsHTML(true)) + h;
  if (!keep || c._h !== h) { c._h = h; $("#body").innerHTML = h; bind(); }
  if (S.step === 3) tappedText();
  // on a phone the panel keeps the height it had before the choice, so the platform and the map do not jump while you wait
  const hold = phone && !side && S.step <= 2 && S.phase === "platform";
  if (hold && !S.pick) { c.style.minHeight = ""; c._hh = c.offsetHeight; } else if (hold && c._hh) c.style.minHeight = c._hh + "px"; else c.style.minHeight = "";
  layout();
}
function groupsHTML(small, timesOnly) {
  const gs = Object.entries(EX).map(([id, e]) => `<button type="button" data-a="grp" data-v="${id}"${S.ex === id && S.s4on ? ' class="on"' : ""} aria-label="${e.group.join(" ")}">${e.group.map(r => chip(r)).join("")}</button>`).join("");
  const ts = T.times.map(([d, m, lab], i) => `<button type="button" data-a="tm" data-v="${i}"${S.day === d && S.min === m && S.s4on ? ' class="on"' : ""}>${lab}</button>`).join("");
  return (timesOnly ? "" : `<div class="grps${small ? " sm" : ""}">${gs}</div>`) + `<div class="times${small ? " sm" : ""}">${ts}</div>`;
}
function bind() {
  $$("#body .pick button").forEach(b => b.onclick = () => choose(b.dataset.k));
  $$("#body [data-a]").forEach(b => b.onclick = () => act(b.dataset.a, b.dataset.v));
  if (S.step === 5) bind5();
}
function choose(k) {
  if (S.pick) return; S.pick = k; S.hints = 0; S.idle = 0; sound.wake();
  trackFirst("pick_train"); track("pick_train", { ex: X.id, which: k === "R" ? "right" : "wrong" }, [X.id, k === "R" ? "right" : "wrong"]);
  if (S.step === 1) { S.step = 2; } show(); hashSet();
}
async function act(a, v) {
  if (a === "next") { S.step = Math.min(5, S.step + 1); S.s4on = false; S.phase = "platform"; S.pick = null; if (S.step === 3) { S.tapped = 2; } if (S.step === 5) await init5(); show(); hashSet(); track("go_step", { to: S.step }, [S.step]); if (S.step === 5) reached("step5"); return; }
  if (a === "skipwait") { if (S.phase === "platform" && S.pick) { const mot = S.pick === "R" ? X.sp.motR : X.sp.motW; TM = Math.max(TM, mot.stand[1].arr - 3); } return; }
  if (a === "skip") { const r = S.pick === "R" ? X.dr.rideR : X.dr.rideW; TM = r.t1; return; }
  if (a === "other") { const k = S.pick === "R" ? (X.sp.W ? "W" : "R") : "R"; S.phase = "platform"; S.pick = null; TM = X.sp.bothIn + 8; mapRun = 0; show(); choose(k); return; }
  if (a === "s3") { S.s3 = +v; S.tapped = 2; show(); track("s3_time", { v }, [v]); return; }
  if (a === "s4change") { S.s4on = false; S.phase = "platform"; S.pick = null; show(); return; }
  if (a === "grp" || a === "tm") {
    if (a === "grp") S.ex = v; else { const [d, m] = T.times[+v]; S.day = d; S.min = m; }
    S.s4on = true; await setExample(S.ex, S.day, S.min); if (!X) return; S.s4on = true; show(); hashSet(); track("try_group", { ex: S.ex, day: S.day, h: Math.floor(S.min / 60) }, [S.ex, S.day, Math.floor(S.min / 60)]); return; }
  if (a === "again") { location.hash = ""; await setExample("ace", "day", 840, want1); S.step = 1; show(); }
}
function doneRide() { mapRun = 0; show(); if (S.step === 2) reached("step2"); }

// ---------- the map (the subway page's drawing): before the choice only where you are and where you go; after it the train's way
const mc = $("#map"), oc = $("#over"), og = oc.getContext("2d"); let G = null, mapSize = null, mapRun = 0;
const GS = { night: 0, warp: 0, discN: 0, ghostN: 0, reachA: 0, homesA: 0, pickA: 0, allA: .5, routeN: 0, trainN: 0 };
mapReady.then(({ city, shore }) => { try { NJ = outside(city); G = makeGL(mc, NET.day, city, shore); const f0 = G.frame; G.frame = s => { FR = 1; f0(s); }; } catch (e) { G = null; console.warn("no WebGL", e); $("#mapbox").classList.add("nogl"); } });
const XY = D.stopXY;
/* the land outside the city (New Jersey, Westchester, Nassau) has no streets or lines on the map, and the county shapes reach the middle of the
   Hudson: a trip on the West Side would open with a third of the map blank. inNJ(x, y): is that point on that land (its triangles in a 1 km grid) */
let NJ = null;
function outside(city) { const K = 2 * city.ext / 65535, e = city.ext, V = city.otherV, I = city.otherI, C = 1000, grid = new Map();
  for (let t = 0; t < I.length; t += 3) { const q = [0, 1, 2].map(k => [V[2 * I[t + k]] * K - e, V[2 * I[t + k] + 1] * K - e]), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    for (let gx = Math.floor(Math.min(...xs) / C); gx <= Math.floor(Math.max(...xs) / C); gx++) for (let gy = Math.floor(Math.min(...ys) / C); gy <= Math.floor(Math.max(...ys) / C); gy++) { const k = gx * 100003 + gy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); } }
  return (x, y) => { const L = grid.get(Math.floor(x / C) * 100003 + Math.floor(y / C)); if (!L) return false;
    for (const [a, b, c] of L) { const d1 = (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]), d2 = (x - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (y - c[1]), d3 = (x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1]);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true; } return false; }; }
/* step 5: how many pixels of that blank land the map shows at its left edge (fewest over three rows), so the view can move east by as much */
function blankLeft(mw, mh, limit) { if (!NJ) return 0; let s = 1e9;
  for (const f of [.2, .5, .8]) { let x = 0; for (; x < limit; x += 6) { const p = G.unproject(x, mh * f); if (!p || !NJ(p[0], p[1])) break; } s = Math.min(s, x); }
  return s; }
function mapBox() { return $("#mapbox").getBoundingClientRect(); }
function drawMap() {
  if (!G) return; const r = mapBox(); if (r.width < 10 || r.height < 10) return;
  // a resize clears the map: the same frame must draw it again, or the map shows empty (black) for a frame; S.blankN counts such frames (tests)
  let resized = false; if (!mapSize || mapSize[0] !== r.width || mapSize[1] !== r.height || mapSize[2] !== dpr) { mapSize = [r.width, r.height, dpr]; G.resize(r.width, r.height, dpr); oc.width = Math.round(r.width * dpr); oc.height = Math.round(r.height * dpr); resized = true; }
  FR = 0; try { drawMap2(r); } finally { if (resized && !FR) { S.blankN = (S.blankN || 0) + 1; G.frame(GS); } }
}
let FR = 0;
function drawMap2(r) {
  const mw = r.width, mh = r.height; GS.pal = S.dark ? sky.NIGHTP : sky.DAYP; GS.night = S.dark ? 1 : 0;
  og.setTransform(dpr, 0, 0, dpr, 0, 0); og.clearRect(0, 0, mw, mh); LQ = []; OB = []; RW = []; TQ = []; RT = [];
  if (S.step === 3) map3(mw, mh); else if (S.step === 5) map5(mw, mh); else if (X) mapLine(mw, mh); else return;
  placeLabels(mw, mh); for (const f of TQ) f(); north(mw, mh);
  S.mapBX = { w: mw, h: mh, ob: OB.map(o => ({ ...o })), northHit: NH, route: RT.map(p => [p[0], p[1], ...G.project(p[0], p[1])]) };   // for the tests: every dot, name and the north badge on the small map, in map pixels
}
// what is on the small map this frame: dots and names (OB), names still to place (LQ), the route drawn (RW, map metres), train squares (TQ)
let LQ = [], OB = [], RW = [], TQ = [], NH = 0, RT = [];   // RT: the points of the route drawn this frame (map metres), for the tests
const meets = (a, b, pad = 1) => a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;
// names go where they were asked for when that place is free, else to the nearest free place above or below (important names first);
// a small name with no free place is left out rather than drawn over another
function placeLabels(mw, mh) {
  const R0 = phone ? 17 : 19, R1 = phone ? 36 : 42;
  const order = LQ.map((l, i) => [l, i]).sort((a, b) => (b[0].big - a[0].big) || a[1] - b[1]);
  for (const [l] of order) {
    const p = Pj(l.s), fs = l.big ? (phone ? 13 : 15) : phone ? 11.5 : 13; og.font = `${l.big ? 700 : 400} ${fs}px OST, Georgia, serif`; const tw = og.measureText(l.txt).width;
    const base = (l.row ? R1 : R0) + l.dy, offs = [base, ...[R0, -R0, R1, -R1, R1 + R0, -(R1 + R0)].filter(o => Math.abs(o - base) > 2)], als = [l.al, ...["center", "left", "right"].filter(a => a !== l.al)];
    const box = (o, al) => { let x = al === "right" ? p[0] + 8 - tw : al === "left" ? p[0] - 8 : p[0] - tw / 2; x = Math.max(4, Math.min(mw - tw - 4, x)); const y = p[1] + o; return { x0: x - 4, y0: y - fs * .62, x1: x + tw + 4, y1: y + fs * .62, x, y }; };
    let pick = null;
    for (const o of offs) { for (const al of als) { const b = box(o, al); if (b.y0 < 2 || b.y1 > mh - 2) continue; if (!OB.some(q => meets(b, q, q.k === "dot" ? -1 : 1))) { pick = { b, o }; break; } } if (pick) break; }
    if (!pick) { if (!l.big) continue; pick = { b: box(base, l.al), o: base }; }
    const { b, o } = pick, y = b.y;
    if (Math.abs(o) > R0 + 4) { og.strokeStyle = S.dark ? "rgba(233,228,216,.5)" : "rgba(25,27,38,.55)"; og.lineWidth = 1; og.beginPath(); og.moveTo(p[0], p[1] + Math.sign(o) * 8); og.lineTo(p[0], y - Math.sign(o) * fs * .6); og.stroke(); }
    og.textAlign = "left"; og.textBaseline = "middle"; og.fillStyle = PAPER(); og.beginPath(); og.roundRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 3); og.fill();
    og.fillStyle = l.big ? INK() : SOFT(); og.fillText(l.txt, b.x, y);
    OB.push({ k: "label", t: l.txt, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
  }
}
// which way is north: the map turns so your line runs across it (steps 1-4) and stands north-up in step 5
function north(mw, mh) { const c = G.cam, a = G.project(c.x, c.y), b = G.project(c.x, c.y + 2000); let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy); if (!(l > 0)) return; dx /= l; dy /= l;
  const r = phone ? 10 : 11, nb = (x, y) => [{ x0: x - r - 3, y0: y - r - 3, x1: x + r + 3, y1: y + r + 3 }, { x0: x + dx * (r + 9) - 6, y0: y + dy * (r + 9) - 7, x1: x + dx * (r + 9) + 6, y1: y + dy * (r + 9) + 7 }];
  // the corner that covers no dot, name or the drawn line: top right first
  const pts = []; for (const [a, b] of RW) { const p = G.project(a[0], a[1]), q = G.project(b[0], b[1]), n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6)); for (let i = 0; i <= n; i++) pts.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); }
  // the badge with its N, as offsets from its centre, so it sits wholly inside the map 4 px from the edges
  const gx = dx * (r + 9), gy = dy * (r + 9), e0 = Math.min(-r - 3, gx - 6), e1 = Math.max(r + 3, gx + 6), f0 = Math.min(-r - 3, gy - 7), f1 = Math.max(r + 3, gy + 7);
  const L_ = 4 - e0, R_ = mw - 4 - e1, T_ = 4 - f0, B_ = mh - 4 - f1, xs = []; for (let x = R_; x >= L_; x -= 8) xs.push(x);
  const cands = [[R_, T_], [L_, T_], [R_, B_], [L_, B_], ...xs.map(x => [x, T_]), ...xs.map(x => [x, B_])].map(([x, y]) => { const bs = nb(x, y); let hit = 0; for (const b of bs) { if (b.x0 < 0 || b.y0 < 0 || b.x1 > mw || b.y1 > mh) hit += 5; hit += OB.filter(o => meets(b, o, 1)).length * 3; hit += pts.filter(([px, py]) => px > b.x0 - 3 && px < b.x1 + 3 && py > b.y0 - 3 && py < b.y1 + 3).length; } return { x, y, hit, bs }; });
  const best = cands.find(c => !c.hit) || cands.reduce((a, c) => c.hit < a.hit ? c : a), x = best.x, y = best.y; NH = best.hit; for (const b of best.bs) OB.push({ k: "north", ...b }); og.save(); og.fillStyle = PAPER(); og.globalAlpha = .9; og.beginPath(); og.arc(x, y, r + 3, 0, 7); og.fill(); og.globalAlpha = 1;
  // an arrow pointing north across the badge, the N at its head
  og.translate(x, y); og.rotate(Math.atan2(dy, dx) + Math.PI / 2); og.strokeStyle = INK(); og.fillStyle = INK(); og.lineWidth = 1.5;
  og.beginPath(); og.moveTo(0, r * .75); og.lineTo(0, -r * .1); og.stroke(); og.beginPath(); og.moveTo(0, -r * .5); og.lineTo(-r * .32, -r * .02); og.lineTo(r * .32, -r * .02); og.closePath(); og.fill();
  og.rotate(-(Math.atan2(dy, dx) + Math.PI / 2)); og.font = `700 ${phone ? 10 : 11}px OST, Georgia, serif`; og.textAlign = "center"; og.textBaseline = "middle"; og.fillText("N", dx * (r + 9), dy * (r + 9)); og.restore(); }
const INK = () => S.dark ? "#e9e4d8" : "#191b26", PAPER = () => S.dark ? "#16181d" : "#f2ecde", SOFT = () => S.dark ? "#a8a396" : "#5d5b58";
function setDots(keep) { const slot = G.cam.slot; for (let s = 0; s < NET.day.nS; s++) { const j = 4 * s, one = D.complexes[NET.day.cof[s]][1][0] === s; G.dotA[j] = XY[2 * s] + ST.stopOff[2 * s] * slot; G.dotA[j + 1] = XY[2 * s + 1] + ST.stopOff[2 * s + 1] * slot; G.dotA[j + 2] = !one || keep.has(s) ? 0 : 2.2; G.dotA[j + 3] = 2; } }
const Pj = s => G.project(XY[2 * s] + ST.stopOff[2 * s] * G.cam.slot, XY[2 * s + 1] + ST.stopOff[2 * s + 1] * G.cam.slot);
function route(pts, rgb, w = 1.6, into = true) { if (into) G.rtP.reset(); RT.push(...pts); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; RW.push([a, b]); G.rtP.push(a[0], a[1], b[0], b[1], 0, 0, 0, 0, ...rgb, 255, w, 1, 0); } GS.routeN = G.rtP.n; }
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function label(s, txt, big, row, al = "center", dy = 0) { LQ.push({ s, txt, big: !!big, row, al, dy }); }
function dot(s, kind, c) { const p = Pj(s), rr = kind === "skip" ? 5 : kind === "ring" ? 9 : 8; OB.push({ k: "dot", s, x0: p[0] - rr, y0: p[1] - rr, x1: p[0] + rr, y1: p[1] + rr }); og.beginPath();
  if (kind === "stop") { og.arc(p[0], p[1], 6.5, 0, 7); og.fillStyle = INK(); og.fill(); og.lineWidth = 2; og.strokeStyle = PAPER(); og.stroke(); }
  else if (kind === "you") { og.arc(p[0], p[1], 7, 0, 7); og.fillStyle = PAPER(); og.fill(); og.lineWidth = 2.6; og.strokeStyle = INK(); og.stroke(); }
  else if (kind === "skip") { og.save(); og.translate(p[0], p[1]); og.strokeStyle = PAPER(); og.lineWidth = 2; og.beginPath(); og.moveTo(0, -4.5); og.lineTo(0, 4.5); og.stroke(); og.restore(); }
  else if (kind === "ring") { og.arc(p[0], p[1], 7.5, 0, 7); og.fillStyle = PAPER(); og.fill(); og.lineWidth = 2.6; og.strokeStyle = INK(); og.stroke(); }
  else if (kind === "blk") { og.arc(p[0], p[1], 5.5, 0, 7); og.fillStyle = INK(); og.fill(); og.lineWidth = 1.6; og.strokeStyle = PAPER(); og.stroke(); }
  else { og.arc(p[0], p[1], 4.4, 0, 7); og.fillStyle = PAPER(); og.fill(); og.lineWidth = 1.8; og.strokeStyle = INK(); og.stroke(); } }
function square(p, r, c, sz) { og.beginPath(); og.roundRect(p[0] - sz / 2, p[1] - sz / 2, sz, sz, sz * .2); og.fillStyle = c; og.fill(); og.lineWidth = 2; og.strokeStyle = PAPER(); og.stroke(); og.fillStyle = /^[NQRW]$/.test(r) ? "#111" : "#fff"; og.font = `700 ${Math.round(sz * .72)}px OST, Georgia, serif`; og.textAlign = "center"; og.textBaseline = "middle"; og.fillText(r, p[0], p[1] + 1); }
// the example's stretch, left to right in the direction of travel
function frameLine(mw, mh, pa, pe, oy) { const vx = pe[0] - pa[0], vy = pe[1] - pa[1], dist = Math.hypot(vx, vy), yaw = Math.atan2(vy, vx);
  G.setCam({ x: (pa[0] + pe[0]) / 2, y: (pa[1] + pe[1]) / 2, mpp: dist / (mw - (phone ? 96 : 110)), yaw, pitch: 0, ox: 0, oy }); }
function mapLine(mw, mh) {
  const { sp, e } = X, o = X.res, s0 = e.s, sD = sp.R.L[sp.R.kd].stop, nxS = sp.W ? sp.W.L[sp.W.k + 1].stop : sD;
  const after = S.phase !== "platform", wrongWay = after && S.pick === "W";
  frameLine(mw, mh, [XY[2 * s0], XY[2 * s0 + 1]], [XY[2 * nxS], XY[2 * nxS + 1]], -mh * (phone ? .12 : .1));
  const locals = sp.R.L.slice(sp.R.k + 1).map(x => x.stop).filter((s, i, a) => i < 12), line = new Set([s0, sD, nxS, ...locals]);
  setDots(line);
  { const seq = [s0]; for (const s of locals) { seq.push(s); if (NET.day.cof[s] === NET.day.cof[nxS] || (s === sD && nxS === sD)) break; } for (let i = 1; i < seq.length; i++) RW.push([[XY[2 * seq[i - 1]], XY[2 * seq[i - 1] + 1]], [XY[2 * seq[i]], XY[2 * seq[i] + 1]]]); }   // the line you ride, for the north badge to keep off
  GS.routeN = 0; GS.trainN = 0;
  if (after) { const tr = wrongWay ? sp.W : sp.R, a = tr.k, b = wrongWay ? tr.k + 1 : sp.R.kd; route(tripPath(X.n.D, tr.trip, a, b), hexRGB(wrongWay ? sp.colW : sp.colR), 1.6); }
  G.frame(GS);
  // the two names side by side when there is room, else your stop one line lower
  const lowD = () => { og.font = `700 ${phone ? 13 : 15}px OST, Georgia, serif`; const gap = Math.abs(Pj(sD)[0] - Pj(s0)[0]); return gap < og.measureText(`${short(stopName(s0))} · ${T.youHere}`).width / 2 + og.measureText(`${e.name} · ${T.yourStop}`).width / 2 + 16 ? (phone ? 17 : 19) : 0; };
  if (!after) { dot(sD, "you"); dot(s0, "stop"); const dy = lowD(); label(s0, `${short(stopName(s0))} · ${T.youHere}`, true, 1, "right"); if (dy) label(sD, `${e.name} · ${T.yourStop}`, true, 0, Pj(sD)[0] > Pj(s0)[0] ? "left" : "right", -(phone ? 34 : 38)); else label(sD, `${e.name} · ${T.yourStop}`, true, 1, "left"); return; }
  if (!wrongWay) { const L = sp.R.L; for (let q = sp.R.k + 1; q < sp.R.kd; q++) { dot(L[q].stop, "stn"); label(L[q].stop, short(stopName(L[q].stop)), false, 0); } dot(sD, "you"); dot(s0, "stop");
    label(s0, short(stopName(s0)), true, 1, "right"); label(sD, `${e.name} · ${T.yourStop}`, true, 1, "left"); trainMark(sp.motR, sp.R, sp.rR, sp.colR); return; }
  const passed = locals.filter(s => NET.day.cof[s] !== NET.day.cof[nxS]).slice(0, Math.max(0, (o.passed || 0)));
  for (const s of passed) dot(s, s === sD ? "you" : "skip"); dot(s0, "stop"); dot(nxS, "stop");
  if (passed.length <= 8) passed.forEach(s => { if (s !== sD) { const nm = stopName(s), num = nm.match(/\b(\d+) St\b/); label(s, num ? num[1] : short(nm), false, 0); } });
  label(s0, short(stopName(s0)), true, 1, "right"); label(sD, `${e.name} · ${T.yourStop}`, true, 1); label(nxS, `${o.next} · ${T.firstStop}`, true, 1, "right", 12);
  trainMark(sp.motW, sp.W, sp.rW, sp.colW);
}
function trainMark(mot, tr, r, c) { if (S.phase !== "ride" && S.phase !== "done") return; const m = mot.at(TM), q = X.sp.path.at(Math.min(m.s, X.sp.path.len)), p = G.project(q[0], q[1]); TQ.push(() => square(p, r, c, phone ? 17 : 19)); }

// ---------- step 3: one screen of rules on the map: the 8 Av line from 59 St to 125 St; rings where every train stops, dots where only the local does
let s3 = null;
function prep3() { const n = NET.day, e = EX.ace, stretch = []; const a = P.pick(n, e.cx, e.toCx, 14 * 3600), L = E.tripStops(n, a.right[0].trip), i0 = L.findIndex(x => x.stop === e.s);
  for (let q = i0; q < L.length && stretch.length < 9; q++) stretch.push(L[q].stop);
  // which trains stop at each station in one hour (weekday 2 p.m. or 3 a.m.), among the lines that leave 59 St uptown then
  const at = h => { const seen = new Map(); const t0 = h * 3600; for (const c of P.platformTrains(n, e.s, e.dir, t0, 3600)) { const Ls = E.tripStops(n, c.trip), i = Ls.findIndex(x => x.stop === e.s); const stops = new Set(Ls.slice(i).map(x => n.cof[x.stop])); const r = rn(c.route); if (!seen.has(r)) seen.set(r, stops); } return seen; };
  s3 = { stretch, hours: [at(14), at(3)] }; }
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { if (!s3) prep3(); });   // ready before step 3 is reached
function map3(mw, mh) {
  if (!s3) prep3();   // worked out in this same frame, so the map is drawn now (returning here left one frame empty: black)
  const st = s3.stretch, a = st[0], b = st[st.length - 1], hs = s3.hours[S.s3], n = NET.day;
  frameLine(mw, mh, [XY[2 * a], XY[2 * a + 1]], [XY[2 * b], XY[2 * b + 1]], 0);
  setDots(new Set(st)); GS.trainN = 0; for (let i = 1; i < st.length; i++) RW.push([[XY[2 * st[i - 1]], XY[2 * st[i - 1] + 1]], [XY[2 * st[i]], XY[2 * st[i] + 1]]]);
  // the line itself in its colours: blue for the Eighth Avenue trains, orange beside it for the Sixth Avenue ones (only when they run)
  const rsNow = [...hs.keys()], cols = [...new Set(rsNow.map(colOf))], pts = st.map(s => [XY[2 * s], XY[2 * s + 1]]), mpp = G.cam.mpp || 1;
  G.rtP.reset(); cols.forEach((c, i) => { const off = (i - (cols.length - 1) / 2) * G.cam.slot * 1.15; const q = pts.map((p, j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - dy / l * off, p[1] + dx / l * off]; }); route(q, hexRGB(c), 1.05, false); });
  G.frame(GS);
  S.rings = st.map(s => { const stop = [], thru = []; for (const [r, set] of hs) (set.has(n.cof[s]) ? stop : thru).push(r); return { s, stop, thru, ring: thru.length === 0 }; }); if (S._rk !== S.s3 + ":" + S.tapped) { S._rk = S.s3 + ":" + S.tapped; tappedText(); const nw = $("#body p.now"); if (nw) nw.innerHTML = s3Now(); }
  S.rings.forEach((x, i) => { dot(x.s, x.ring ? "ring" : "blk"); if (S.tapped === i) { const p = Pj(x.s); og.beginPath(); og.arc(p[0], p[1], 13, 0, 7); og.strokeStyle = "#e8b82a"; og.lineWidth = 3; og.stroke(); }
    label(x.s, tiny(stopName(x.s)), S.tapped === i, i % 2, "center"); });
  // the routes that run there now, in their squares, above the line
  const p0 = Pj(a), rs = [...hs.keys()]; rs.forEach((r, i) => square([p0[0] + 12 + i * (phone ? 24 : 28), p0[1] - (phone ? 34 : 44)], r, colOf(r), phone ? 20 : 24));
}
// the sentence under the 2 p.m. / 3 a.m. tabs; at 3 a.m. it names the lines of 2 p.m. that do not run then (from the timetable)
const s3Now = () => S.s3 ? T.s3night(s3 ? [...s3.hours[0].keys()].filter(r => !s3.hours[1].has(r)).map(r => chip(r)) : []) : T.s3now(T.clockT(840), T.day.day);
function tappedText() { const el = $("#tapped"); if (!el) return; if (S.tapped < 0 || !S.rings) { el.hidden = true; return; } const x = S.rings[S.tapped]; el.hidden = false; el.innerHTML = T.stopsHere(tiny(stopName(x.s)), x.stop.map(r => chip(r)), x.thru.map(r => chip(r))); }
oc.addEventListener("pointerdown", ev => { if (S.step !== 3 || !S.rings) return; const r = oc.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let best = -1, bd = 30;
  S.rings.forEach((q, i) => { const p = Pj(q.s), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } }); if (best >= 0) { S.tapped = best; tappedText(); sound.tick(); track("tap_station", { kind: S.rings[best].ring ? "ring" : "dot" }, [S.rings[best].ring ? "ring" : "dot"]); } });

// ---------- step 5: any two stations
const F = { from: null, to: null, day: "day", min: 0, res: null };
const names = D.complexes.map((c, k) => ({ k, name: cxName(k), low: cxName(k).toLowerCase().replace(/[–-]/g, " "), lines: [...new Set(ST.cxRoutes[k].map(r => ST.routeName(r)))] }));
async function init5() { if (F.init) return; F.init = true; const now = P.nyNow(); F.day = now.day; F.min = now.m; F.from = EX.ace.cx; F.to = EX.ace.toCx; await solve5(); }
const lineChips = k => [...new Set(ST.cxRoutes[k].map(r => ST.routeName(r)))].map(r => chip(r)).join("");
function step5HTML() {
  const dayB = ["day", "sat", "sun"].map(d => `<button type="button" data-a5="day" data-v="${d}"${F.day === d ? ' class="on"' : ""}>${T.dayB[d]}</button>`).join("");
  const hh = String(Math.floor(F.min / 60)).padStart(2, "0"), mm = String(F.min % 60).padStart(2, "0");
  return `<h1>${T.s5h}</h1><p class="small">${T.s5p}</p><div class="form">
    <label class="st"><span>${T.from}</span><input id="fFrom" autocomplete="off" spellcheck="false" placeholder="${T.placeholder}" value="${F.from != null ? cxName(F.from) : ""}"><i class="lines">${F.from != null ? lineChips(F.from) : ""}</i></label>
    <label class="st"><span>${T.to}</span><input id="fTo" autocomplete="off" spellcheck="false" placeholder="${T.placeholder}" value="${F.to != null ? cxName(F.to) : ""}"><i class="lines">${F.to != null ? lineChips(F.to) : ""}</i></label>
    <ul id="sugg" role="listbox" hidden></ul>
    <div class="when"><div class="days">${dayB}</div><input id="fTime" type="time" value="${hh}:${mm}" step="60" aria-label="${T.timeL}"><button type="button" data-a5="now" class="btn2">${T.nowB}</button></div></div>
    <div id="res5" aria-live="polite">${res5HTML()}</div>${F.res && F.res.kind === "ok" ? `<p class="note">${T.pkNote}</p>` : ""}<div class="acts"><button type="button" class="btn2" data-a="again">${T.again}</button><a class="lnk" href="/demo/subway/?lang=${lang}">${T.toSubway}</a></div>`;
}
function res5HTML() {
  const a = F.res; if (!a) return "";
  const wl = P.words(a, { ...P.STR[lang], pkNone: T.none }, cxName, s => short(stopName(s)), r => chip(rn(r)));
  let h = `<p class="ans">${wl[0]}</p>` + wl.slice(1).map(x => `<p class="small">${x}</p>`).join("");
  if (a.kind === "ok" && a.trains.length) h += `<p class="cap">${T.trainsH}</p><ul class="trains">` + a.trains.slice(0, 6).map(c => `<li class="${c.ok ? "ok" : "no"}">${chip(rn(c.route))}<span class="hd">${short(c.head)}</span><span class="w">${T.min(Math.max(0, Math.round(c.dep / 60)))}</span><span class="v">${c.ok ? "✓ " + (!a.changes && !c.direct ? T.okVia(chip(rn(a.legs[0].route)), c.off >= 0 ? short(D.stops[c.off][1]) : "") : T.ok) : c.arr >= E.INF ? T.never : T.late(Math.round(c.extra))}</span></li>`).join("") + `</ul>`;
  return h;
}
async function solve5() { if (F.from == null || F.to == null) { F.res = null; return; } const n = await net(F.day); F.res = P.pick(n, F.from, F.to, F.min * 60); F.net = n; }
function bind5() {
  const sug = $("#sugg"); let target = null, items = [], sel = -1;
  const list = (inp, which) => { const q = inp.value.trim().toLowerCase().replace(/[–-]/g, " "); target = which; sel = -1; if (!q) { sug.hidden = true; return; }
    const w = q.split(/\s+/); items = names.filter(x => w.every(p => x.low.includes(p))).sort((a, b) => (a.low.startsWith(q) ? 0 : 1) - (b.low.startsWith(q) ? 0 : 1) || a.name.length - b.name.length).slice(0, 8);
    sug.innerHTML = items.length ? items.map((x, i) => `<li role="option" data-i="${i}">${x.name} <i class="lines">${x.lines.map(r => chip(r)).join("")}</i></li>`).join("") : `<li class="none">${T.noMatch}</li>`;
    const r = inp.getBoundingClientRect(), pr = $("#copy").getBoundingClientRect(); sug.style.top = (r.bottom - pr.top + $("#copy").scrollTop) + "px"; sug.hidden = false;
    $$("#sugg li[data-i]").forEach(li => li.onpointerdown = ev => { ev.preventDefault(); pickSt(items[+li.dataset.i]); }); };
  const pickSt = async x => { if (!x) return; F[target] = x.k; sug.hidden = true; await solve5(); track("check_trip", { day: F.day }, [F.day]); show(); $(target === "from" ? "#fTo" : "#fTime")?.focus(); hashSet(); };
  for (const [id, which] of [["#fFrom", "from"], ["#fTo", "to"]]) { const inp = $(id); inp.oninput = () => list(inp, which); inp.onfocus = () => { inp.select(); };
    inp.onkeydown = ev => { if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); sel = Math.max(0, Math.min(items.length - 1, sel + (ev.key === "ArrowDown" ? 1 : -1))); $$("#sugg li").forEach((li, i) => li.classList.toggle("sel", i === sel)); }
      if (ev.key === "Enter") { ev.preventDefault(); pickSt(items[Math.max(0, sel)]); } if (ev.key === "Escape") sug.hidden = true; };
    inp.onblur = () => setTimeout(() => { sug.hidden = true; }, 150); }
  $$("[data-a5]").forEach(b => b.onclick = async () => { if (b.dataset.a5 === "day") F.day = b.dataset.v; else { const now = P.nyNow(); F.day = now.day; F.min = now.m; } await solve5(); show(); hashSet(); });
  const ti = $("#fTime"); ti.onchange = async () => { const [h, m] = ti.value.split(":").map(Number); if (isFinite(h) && isFinite(m)) { F.min = h * 60 + m; await solve5(); show(); hashSet(); } };
}
let M5K = "", M5S = 0;   // step 5: the last trip and map size, and how far east its view moved (px)
function map5(mw, mh) {
  const a = F.res; if (!a || a.kind !== "ok") { if (F.from != null) { const s = D.complexes[F.from][1][0]; G.setCam({ x: XY[2 * s], y: XY[2 * s + 1], mpp: 40, yaw: -0.506, pitch: 0, ox: 0, oy: 0 }); setDots(new Set()); GS.routeN = 0; G.frame(GS); } return; }
  const L = a.legs, s0 = L[0].from, s1 = L[L.length - 1].to; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const pts = [];
  G.rtP.reset(); for (const l of L) { const Ls = E.tripStops(F.net, l.trip), i = Ls.findIndex(x => x.stop === l.from), j = Ls.findIndex((x, q) => q > i && x.stop === l.to); const pp = tripPath(F.net.D, l.trip, i, j); /* that day's timetable: trip numbers differ between days */ route(pp, hexRGB(col(l.route)), 1.6, false); pts.push(...pp); }
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const yaw = -0.506, cw = Math.cos(yaw), sw = Math.sin(yaw); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, y] of pts) { const u = x * cw + y * sw, v = -x * sw + y * cw; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const mpp = Math.max(8, (u1 - u0) / (mw - 90), (v1 - v0) / (mh - 110)), cu = (u0 + u1) / 2, cvv = (v0 + v1) / 2;
  G.setCam({ x: cu * cw - cvv * sw, y: cu * sw + cvv * cw, mpp, yaw, pitch: 0, ox: 0, oy: 0 });
  { const k = `${mw}x${mh}:${pts.length}:${pts[0]}:${pts[pts.length - 1]}`; if (k !== M5K) { M5K = k; let rx = 1e9; for (const [x, y] of pts) rx = Math.min(rx, G.project(x, y)[0]);
      const sh = Math.max(0, Math.min(blankLeft(mw, mh, mw / 2) - 20, rx - 70)); M5S = sh; }   /* keep the route 70 px (its names) inside */
    if (M5S > 0) { const c = G.unproject(mw / 2 + M5S, mh / 2); if (c) G.setCam({ x: c[0], y: c[1], mpp, yaw, pitch: 0, ox: 0, oy: 0 }); } }
  setDots(new Set(L.flatMap(l => [l.from, l.to]))); G.frame(GS);
  dot(s0, "stop"); dot(s1, "you"); for (const l of L.slice(1)) dot(l.from, "stn");
  label(s0, short(stopName(s0)), true, 0); label(s1, short(stopName(s1)), true, 0); for (const l of L.slice(1)) label(l.from, short(stopName(l.from)), false, 0);
}

// ---------- the address: #s=<step>&g=<example>&d=<day>&m=<minute>, step 5: &f=&t= (station ids)
function hashSet() { const p = new URLSearchParams(); if (S.step > 1) p.set("s", S.step); if (S.step === 4 && S.s4on) { p.set("g", S.ex); p.set("d", S.day); p.set("m", S.min); }
  if (S.step === 5 && F.from != null && F.to != null) { p.set("f", D.stops[D.complexes[F.from][1][0]][0]); p.set("t", D.stops[D.complexes[F.to][1][0]][0]); p.set("d", F.day); p.set("m", F.min); }
  const h = p.toString(); history.replaceState(null, "", location.pathname + location.search + (h ? "#" + h : "")); }

// ---------- nav
$("#lang").onclick = () => { lang = lang === "zh" ? "en" : "zh"; T = TT[lang]; try { localStorage.setItem("demo.lang", lang); } catch { } const u = new URL(location.href); if (u.searchParams.has("lang")) { u.searchParams.set("lang", lang); history.replaceState(null, "", u); } track("switch_lang", { to: lang }, [lang]); X && (X.dr = drawerOf(X.sp)); aboutFill(); words(); };
$("#theme").onclick = () => { S.dark = !S.dark; store.set("theme", S.dark ? "dark" : "light"); document.documentElement.dataset.theme = S.dark ? "dark" : "light"; X && (X.dr = drawerOf(X.sp)); track("set_theme", { to: S.dark ? "dark" : "light" }, [S.dark ? "dark" : "light"]); };
const dlg = $("#about");
function aboutFill() { dlg.innerHTML = `<div class="in"><h2>${T.aboutH}</h2>${T.aboutP.map(p => `<p>${p}</p>`).join("")}<button type="button" class="btn" id="aboutX">${T.close}</button></div>`; $("#aboutX").onclick = () => dlg.close(); }
$("#aboutB").onclick = () => { aboutFill(); dlg.showModal(); track("open_about"); };
dlg.addEventListener("click", ev => { if (ev.target === dlg) dlg.close(); });

// ---------- start
const want1 = (r, w) => rn(r.route) === "C" && rn(w.route) === "A" && r.dep < w.dep && r.dep >= 45 && r.dep <= 80 && w.dep - r.dep >= 45 && w.dep - r.dep <= 80 && Math.abs(w.extra - 19) <= 1;
resize();
{ const h = HS(), s = +h.get("s") || 1;
  await setExample("ace", "day", 840, want1);
  if (s === 4 && h.get("g") && EX[h.get("g")]) { S.step = 4; S.s4on = true; await setExample(h.get("g"), ["day", "sat", "sun"].includes(h.get("d")) ? h.get("d") : "day", Math.max(0, Math.min(1439, +h.get("m") || 840))); }
  else if (s === 5) { S.step = 5; const f = h.get("f"), t = h.get("t"); await init5(); if (f && sid(f) >= 0) F.from = NET.day.cof[sid(f)]; if (t && sid(t) >= 0) F.to = NET.day.cof[sid(t)]; if (["day", "sat", "sun"].includes(h.get("d"))) F.day = h.get("d"); if (h.has("m")) F.min = Math.max(0, Math.min(1439, +h.get("m") || 0)); await solve5(); }
  else if (s >= 2 && s <= 4) S.step = s === 2 ? 1 : s; }
words(); trackStart("express", { lang });
document.body.classList.add("ready");
await Promise.race([peopleReady, new Promise(r => setTimeout(r, 1500))]);   // the people in the first picture (46 kB), not swapped in later
requestAnimationFrame(frame);
