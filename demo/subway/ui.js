import { track, once, first, reached } from "./track.js?v=b24052d3";
// Words and controls: the question, the five chapters, the panels.
import { initMore } from "./more.js?v=b24052d3";
export function initUI(A, core) {
  const { $, S, E, D, net } = A, side = $("#side"), z = () => A.t(), esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const ui = A.ui = {}; const L = {}; ui.L = L; const SHORT = matchMedia("(max-height:519px)");                   // L = what has been done in the lesson
  const name = k => A.tag(k);
  // ---------- the question
  ui.ask = () => {
    const q = S.pick ? z().askHome("\u0001") : z().ask("\u0001", "\u0002"), n = z().mins(S.lim), fixed = !!S.game; document.title = z().title(S.lim);
    $("#ask").innerHTML = esc(q).replace("\u0001", `<span role="button" tabindex="0" class="nw lim${fixed ? " fixed" : ""}" data-a="lim" aria-haspopup="dialog" aria-expanded="${!!lim.open}" aria-label="${z().askMins(S.lim)}${fixed ? ". " + z().limFixed : ""}"${fixed ? ` aria-disabled="true" title="${z().limFixed}"` : ""}>${n}${fixed ? "" : SPIN}</span>${lim.note ? `<small class="limnote">${lim.note}</small>` : ""}`).replace("\u0002", `<span role="button" tabindex="0" data-a="find" aria-label="${esc(z().askSt(A.cxName[S.cx]))}">${A.tag(S.cx)}</span>`);
    document.body.classList.toggle("nohead", S.step === 2 && S.dest >= 0 || S.step > 3 || (S.tool === "sta" && S.step === 0 && !S.game && !S.follow) || !!S.follow?.legs || (S.route && !S.step)); document.body.classList.toggle("nostrip", S.step > 0 && S.step < 6); document.body.classList.toggle("pick", !!S.pick); document.body.classList.toggle("topside", (S.pick || S.step === 2 && S.dest >= 0 || S.step >= 5) && !S.game);; $("#ask").hidden = S.hide; document.body.classList.toggle("long", A.cxName[S.cx].length > 20);
  };
  // ---------- the minutes: any whole number from 5 to 90, typed, dragged or picked; the map follows while it changes
  const SPIN = `<svg class="spin" viewBox="0 0 10 18" aria-hidden="true"><path d="M1.8 7 5 3.6 8.2 7M1.8 11 5 14.4 8.2 11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const PRESETS = [15, 20, 30, 45, 60], lim = ui.lim = { open: false, was: 30, note: "", noteT: 0, raf: 0, want: 0 };
  // a typed text -> [minutes or null, note]; empty or not a number keeps the minutes as they are
  ui.parseLim = s => { s = String(s ?? "").trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(",", "."); const t = z().lim; if (!s) return [null, ""]; if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return [null, t.nan]; const v = +s, r = Math.round(v); if (r < A.LO) return [A.LO, t.lo]; if (r > A.HI) return [A.HI, t.hi]; return [r, r !== v ? t.round(r) : ""]; };
  const apply = () => {                                           // once a frame at most: the answer, the strip, the words, the frame
    lim.raf = 0; const v = lim.want; if (v === S.lim && !lim.stale) return; const now = performance.now(); if (lim.busy && now - (lim.last || 0) < 45) { lim.raf = requestAnimationFrame(apply); return; } lim.last = now;   // held slider: about 20 new answers a second, the frames in between stay smooth
    S.lim = v; if (lim.busy) lim.stale = true; else { lim.stale = false; if (S.step === 3) { L.g3 = 0; L.sh = ui.sharp(); S.m = L.sh.at; } if (S.step === 6) { L.sh = ui.sharp(); S.m = L.sh.at + 1; } } A.pokeStrip(); core.solve(); ui.ask(); A.numbers(); if (!lim.busy) ui.render(); if (!A.moved) A.recentre(); A.saveURL(); popSync();   // while the slider is held only the map, the number and the question follow; the panel after
  };
  ui.setLim = (v, now) => { lim.want = Math.max(A.LO, Math.min(A.HI, Math.round(v))); if (now) { cancelAnimationFrame(lim.raf); apply(); } else if (!lim.raf) lim.raf = requestAnimationFrame(apply); };
  const showNote = s => { lim.note = s; clearTimeout(lim.noteT); if (s) { $("#live").textContent = s; lim.noteT = setTimeout(() => { lim.note = ""; ui.ask(); }, 3500); } ui.ask(); };
  let pop = null;
  const popSync = () => { if (!pop) return; const i = pop.querySelector("input[type=text]"), r = pop.querySelector("input[type=range]"); if (document.activeElement !== i) i.value = S.lim; r.value = S.lim; r.setAttribute("aria-valuetext", z().mins(S.lim)); for (const b of pop.querySelectorAll("[data-p]")) { const on = +b.dataset.p === S.lim; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); } popPlace(); };
  // under the question and the answer, so that the number of stations stays in sight while the minutes change
  const popPlace = () => { const b = $("#ask .lim"); if (!pop || !b) return; const r = b.getBoundingClientRect(), w = pop.offsetWidth, ph = A.phone(), pad = ph ? 10 : 18, ans = $("#ans"), y = Math.max(r.bottom, $("#ask").getBoundingClientRect().bottom, ans.hidden || !ans.offsetParent ? 0 : ans.getBoundingClientRect().bottom); pop.style.left = Math.max(pad, Math.min(innerWidth - w - pad, ph ? pad : $("#ask").getBoundingClientRect().left - 1)) + "px"; pop.style.top = y + (ph ? 8 : 14) + "px"; };
  ui.limOpen = () => {
    if (S.game || lim.open) return; const t = z().lim; lim.open = true; lim.was = S.lim; showNote("");
    pop = document.createElement("div"); pop.id = "limpop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", t.name);
    pop.innerHTML = `<div class="lr"><button type="button" data-d="-1" aria-label="${t.less}">−</button><label><input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" spellcheck="false" maxlength="5" aria-label="${t.field}" value="${S.lim}"><span>${t.unit}</span></label><button type="button" data-d="1" aria-label="${t.more}">+</button></div><input type="range" min="${A.LO}" max="${A.HI}" step="1" value="${S.lim}" aria-label="${t.name}"><div class="lp">${PRESETS.map(p => `<button type="button" data-p="${p}">${p}</button>`).join("")}</div><p class="ln" aria-live="polite"></p>`;
    document.body.append(pop); ui.ask(); popSync();
    const i = pop.querySelector("input[type=text]"), r = pop.querySelector("input[type=range]"), ln = pop.querySelector(".ln");
    i.addEventListener("input", () => { const [v, note] = ui.parseLim(i.value); ln.textContent = i.value.trim() ? note : ""; if (v !== null && !note) ui.setLim(v); });
    i.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); ui.limClose(true); } else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); ui.setLim(S.lim + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : 1), true); i.value = S.lim; i.select(); } });
    r.addEventListener("input", () => { ln.textContent = ""; ui.setLim(+r.value); });
    r.addEventListener("pointerdown", () => { lim.busy = true; }); for (const q of ["pointerup", "pointercancel", "change"]) r.addEventListener(q, () => { if (lim.busy) { lim.busy = false; if (lim.stale) ui.setLim(S.lim, true); A.numbers(); A.poke(); } });   // while the slider is held: names stay put, the strip fills more slowly, as when the clock is dragged
    pop.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ln.textContent = ""; if (b.dataset.d) ui.setLim(S.lim + +b.dataset.d * (e.shiftKey ? 5 : 1), true); if (b.dataset.p) ui.setLim(+b.dataset.p, true); i.value = S.lim; });
    pop.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); ui.setLim(lim.was, true); ui.limClose(false); } });
    pop.addEventListener("focusout", e => { if (lim.open && e.relatedTarget && !pop.contains(e.relatedTarget) && !e.relatedTarget.closest?.(".lim")) ui.limClose(true, true); });
    if (!matchMedia("(pointer:coarse)").matches) { i.focus({ preventScroll: true }); i.select(); }
  };
  // done: the typed text counts (with a word beside the number when it had to be changed); back = where the focus goes
  ui.limClose = (take, away) => {
    if (!lim.open) return; const i = pop.querySelector("input[type=text]"); let note = "";
    if (take) { const [v, n] = ui.parseLim(i.value); note = n; if (v !== null) ui.setLim(v, true); }
    const st = lim.busy && lim.stale; lim.open = lim.busy = false; cancelAnimationFrame(lim.raf); if (lim.raf || st) apply(); pop.remove(); pop = null; showNote(note); if (!away) $("#ask .lim")?.focus({ preventScroll: true });
    if (S.lim !== lim.was) A.startReveal();
  };
  document.addEventListener("pointerdown", e => { if (lim.open && !pop.contains(e.target) && !e.target.closest?.("#ask .lim")) ui.limClose(true, true); }, true);
  addEventListener("resize", () => popPlace());
  // ---------- fixed words
  ui.words = () => {
    document.documentElement.lang = A.lang === "zh" ? "zh-Hans" : "en"; $("#lang").textContent = z().other; $("#lang").lang = A.lang === "zh" ? "en" : "zh-Hans"; $("#home").textContent = z().home; $("#aboutB").textContent = z().about; $("#map").setAttribute("aria-label", z().map); $("#strip").setAttribute("aria-label", z().strip); $("#back1").setAttribute("aria-label", z().back1); $("#fwd1").setAttribute("aria-label", z().fwd1); theme(); ui.ask(); A.numbers(); ui.render(); A.pokeStrip();
  };
  const theme = () => { const b = $("#theme"); b.title = z().lightDark; b.setAttribute("aria-label", z().lightDark); b.dataset.m = S.theme; };
  $("#lang").onclick = () => { A.lang = A.lang === "en" ? "zh" : "en"; track("switch_lang", { to: A.lang }, [A.lang]); A.store.set("lang", A.lang); const u = new URL(location.href); if (u.searchParams.has("lang")) { u.searchParams.set("lang", A.lang); try { history.replaceState(null, "", u); } catch { } } ui.words(); if (!$("#modal").hidden) ui.reopen?.(); };
  $("#theme").onclick = () => { S.theme = { auto: A.isDark ? "light" : "dark", light: A.isDark ? "light" : "auto", dark: "auto" }[S.theme]; if (S.theme === "auto") A.store.set("theme", ""); theme(); ui.toast(z().theme[S.theme]); A.saveURL(); A.pokeStrip(); };
  $("#aboutB").onclick = () => { track("open_about", { step: "s" + (S.step || 0) }, ["s" + (S.step || 0)]); ui.about(); };
  let tt = 0; ui.toast = s => { const t = $("#toast"); t.textContent = s; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 1800); };
  // ---------- tools
  ui.tools = () => {
    const t = z().tools, b = (a, x, on) => `<button type="button" data-a="${a}" class="${on ? "on" : ""}" ${on !== undefined ? `aria-pressed="${!!on}"` : ""}>${x}</button>`, freeP = S.step === 0 && !S.game && !S.follow;
    $("#tools").innerHTML = freeP ? b("min", t.min, S.view === "min") + b("chg", t.chg, S.tool === "chg" || S.ch < 9) + b("to", t.to, S.tool === "to") + b("sta", t.sta, S.tool === "sta") + b("game", t.game) + b("keep", t.keep) + `<button type="button" data-a="play" class="playb" aria-label="${S.playing ? t.pause : t.play}" title="${S.playing ? t.pause : t.play}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${S.playing ? '<path d="M4 2.5v11M12 2.5v11" stroke="currentColor" stroke-width="2"/>' : '<path d="M3.5 2v12l10-6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'}</svg></button>` : "";
    let ly = $("#layers"); if (!ly) { ly = document.createElement("div"); ly.id = "layers"; ly.setAttribute("role", "group"); document.body.append(ly); } ly.hidden = !!S.follow || S.hide || !!S.game || S.step === 6; const lt = z().layers; ly.setAttribute("aria-label", lt.name); ly.hidden = ly.hidden || S.route || S.pick; ly.innerHTML = (S.view === "map" && !S.hide && !S.homes ? `<span id="cap">${S.trains ? lt.capTr : lt.cap(S.lim)}</span>` : "") + `<button type="button" data-a="lay" data-v="open" aria-expanded="${!!L.lay}">${lt.name}</button>` + [["homes", lt.homes], ["trains", lt.trains], ["all", lt.all]].map(([k, x]) => `<button type="button" data-a="lay" data-v="${k}" aria-pressed="${S[k]}" class="${S[k] ? "on" : ""}" ${L.lay || S[k] ? "" : "hidden"}>${x}</button>`).join("");
    // which day's timetable: free play only (the lesson and the challenge are weekdays); made here so an old cached index.html gets it too
    // on a short screen (a phone on its side) the bottom row is full: the switch sits in the middle of the top bar instead
    let dy = $("#days"); if (!dy) { dy = document.createElement("div"); dy.id = "days"; dy.setAttribute("role", "group"); SHORT.addEventListener("change", () => ui.tools()); }
    if (SHORT.matches ? dy.parentNode !== $("nav") : dy.previousElementSibling !== $("#clockbox")) (SHORT.matches ? $("#home") : $("#clockbox")).after(dy); const wt = z().week, want = L.weekWant || A.week;
    dy.hidden = !freeP; dy.setAttribute("aria-label", wt.name); dy.classList.toggle("nums", !!A.short); dy.innerHTML = ["wk", "sat", "sun"].map(w => `<button type="button" data-a="week" data-v="${w}" aria-pressed="${want === w}" class="${want === w ? "on" : ""}${L.weekWant === w && !A.weekLoaded(w) ? " wait" : ""}">${A.short ? `<span>${wt[w]}</span><b>${A.dayCount(w) ?? ""}</b>` : wt[w]}</button>`).join("");
    let r = $("#recentre"); if (!r) { r = document.createElement("button"); r.id = "recentre"; r.type = "button"; r.dataset.a = "recentre"; document.body.append(r); } r.textContent = t.recentre; r.hidden = !A.moved || !!S.follow || S.step === 6;
    document.body.classList.toggle("free", freeP); document.body.classList.toggle("busy", !!S.follow || S.hide); document.body.classList.toggle("lesson", S.step > 0 && S.step < 6); document.body.classList.toggle("ending", S.step === 6); document.body.classList.toggle("rtph", A.phone() && !!S.route && !S.follow && !S.step && !S.game);   // a phone with a route picked: the hours fold away so the map shows the whole way
  };
  // ---------- side: one thing at a time
  let lastSide = "";
  const put = html => {
    html = html.replace(/([ap]\.m)\.\./g, "$1.");
    if (html !== lastSide) { const f = document.activeElement, was = side.contains(f) ? f.dataset.a + "|" + (f.dataset.v || "") : "", oldN = lastSide; lastSide = html; side.innerHTML = html ? `<div class="slip" tabindex="-1">${html}</div>` : ""; if (was) { const [a, v] = was.split("|"); (side.querySelector(`[data-a="${a}"]${v ? `[data-v="${v}"]` : ""}:not(:disabled)`) || side.firstElementChild)?.focus({ preventScroll: true }); } if (!S.follow?.legs) { const b = side.querySelector(".big,.bd"); $("#live").textContent = b ? b.textContent : ""; } }
    ui.tools(); A.fitLeft(); A.poke(); if (!A.moved && !S.follow && !S.game) { const f = core.frameFor(); A.look(S.view === "min" ? f : { ox: f.ox, oy: f.oy, mpp: f.mpp, x: f.x, y: f.y }); }
  };
  // the question and the panel share one column: when the window is low, the question gives way
  A.fitLeft = () => { const c = document.body.classList; side.style.top = c.contains("pick") && !A.phone() ? $("#ask").getBoundingClientRect().bottom + 34 + "px" : ""; c.remove("t1", "t2", "t3"); if (c.contains("nohead") || c.contains("topside") || A.phone()) return; const slip = side.firstElementChild; if (!slip) return; for (const k of ["t1", "t2", "t3"]) { const a = $("#ans").offsetParent && !$("#ans").hidden ? $("#ans") : $("#ask"); if (slip.getBoundingClientRect().top - a.getBoundingClientRect().bottom >= 14) return; c.add(k); } };
  ui.put = put;
  // Next exists only once something has happened
  const bar = (n, next) => `<div class="nav5"><span class="of">${z().of5(n)}</span><button type="button" data-a="skip">${z().skip}</button>${next ? `<button type="button" data-a="next" class="main">${n === 5 ? z().done : z().next}</button>` : ""}</div>`;
  ui.render = () => {
    ui.scene(); ui.ask(); if (S.follow?.panel) return put(S.follow.panel()); if (S.game) return put(ui.gamePanel()); if (S.step === 6) return put(ui.endPanel()); if (S.step) return put(steps[S.step]()); if (S.tool === "sta") return put(ui.station()); if (S.tool === "to") return put(ui.goTo()); if (S.tool === "chg") return put(ui.changes()); if (S.view === "min") return put(`<p class="bd">${z().minok}</p><div class="row"><button type="button" data-a="min">${z().minback}</button></div>`); if (A.cxName[S.cx] && A.count <= 21 && net.D.routes[A.cxRoutes[S.cx][0]][0] === "SI") return put(`<p class="sm">${z().sir}</p>`); put(A.G?.flat ? `<p class="sm">${z().nogl}</p>` : "");
  };
  // ---------- helpers on the timetable
  const departures = (cx, m, n = 30) => { const C = net.C, o = [], t0 = Math.floor(m) * 60; let k = net.first[Math.floor(m) % 1440], add = 0; for (let i = 0; i < C.n; i++, k++) { if (k >= C.n) { k = 0; add += 86400; } const d = C.dep[k] + add - t0; if (d >= n * 60) break; if (net.cof[C.from[k]] === cx) o.push([d, D.patRoute[D.tripPat[C.trip[k]]]]); } return o; };
  ui.departures = departures;
  const ticks = (label, d) => `<div class="tk"><span>${label}</span><svg viewBox="0 0 300 22" preserveAspectRatio="none" aria-hidden="true"><path d="M0 21.5H300" stroke="currentColor" stroke-opacity=".4" vector-effect="non-scaling-stroke"/>${d.map(([s, r]) => `<path d="M${(s / 6 + .5).toFixed(1)} 2V21" stroke="${A.isDark || !/FCCC0A|F6BC26|A7A9AC|7C858C|FFCC/i.test(D.routes[r][2]) ? "#" + D.routes[r][2] : "#" + D.routes[r][2]}" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join("")}</svg><b>${d.length}</b></div>`;
  const toDay = (m = 510) => animTime(m);
  function animTime(to) { if (A.calm) { A.setTime(to); return; } const from = S.m, d = ((to - from + 720 + 1440) % 1440) - 720, t0 = performance.now(); L.anim = now => { const u = Math.min(1, (now - t0) / 1100), q = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; S.m = (from + d * q + 1440) % 1440; A.pokeStrip(); if (u >= 1) { S.m = to; L.anim = null; A.setTime(to); } return true; }; }
  ui.animTime = animTime;
  const tick0 = A.tick; A.tick = (dt, now) => { let r = false; if (L.anim) r = L.anim(now) || r; if (S.follow?.tick) r = S.follow.tick(dt, now) || r; return r || tick0?.(dt, now); };
  // ---------- five chapters
  const MAN = ["times", "park", "grand", "wall", "china", "colu"];   // the six in Manhattan: on a phone their names stand in one column on the river
  const PLACES = [["127", "times"], ["125", "park"], ["631", "grand"], ["419", "wall"], ["Q01", "china"], ["L08", "will"], ["D24", "barc"], ["414", "yank"], ["117", "colu"], ["701", "flus"], ["D43", "coney"], ["G06", "jfk"]].map(([id, k]) => [A.byId(id), k, MAN.includes(k)]).filter(x => x[0] >= 0);
  // of twelve places everyone knows: how many within the limit, and the nearest that is not
  ui.PLACES = PLACES; ui.places = () => { const far = E.INF, r = PLACES.map(([k, w, m]) => ({ k, name: z().places[w], a: A.arrCx(k), m })), yes = r.filter(x => x.a <= S.lim * 60), no = r.filter(x => x.a > S.lim * 60).sort((p, q) => p.a - q.a); return { n: yes.length, of: r.length, yes, no, all: r }; };
  // type a name: a real box on the desktop, a full page on the phone
  const box = () => A.phone() ? `<button type="button" class="fbox" data-a="find">${z().typeName}</button>` : `<input class="fbox" type="search" autocomplete="off" spellcheck="false" aria-label="${z().typeName}" placeholder="${z().typeName}"><ul class="list flist"></ul>`;
  side.addEventListener("input", e => { if (!e.target.classList.contains("fbox")) return; const q = e.target.value.trim(), l = side.querySelector(".flist"); l.innerHTML = q ? items(q, 4) : ""; A.fitLeft(); A.poke(); });
  side.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.target.classList.contains("fbox") && e.target.tagName === "INPUT") { e.preventDefault(); e.stopPropagation(); side.querySelector(".flist button")?.click(); } });
  const opt = (a, list) => `<div class="choice">${list.map(([v, t]) => `<button type="button" data-a="${a}" data-v="${v}">${t}</button>`).join("")}</div>`;
  const legsBar = l => { let wait = 0, chg = 0, ride = 0, t = 0; const segs = []; l.forEach((q, i) => { let w = q.dep - t; if (i) { const c = Math.min(w, changeTime(l[i - 1].to, q.from)); if (c) segs.push(["c", c]); chg += c; w -= c; } if (w) segs.push(["w", w]); wait += w; segs.push(["r", q.arr - q.dep, q.route]); ride += q.arr - q.dep; t = q.arr; }); return { wait, chg, ride, t, html: `<div class="segs" role="img" aria-label="${z().legMin(mm(wait), mm(chg), mm(ride))}">${segs.map(([k, s, r]) => `<span class="${k}" style="flex:${s};${r !== undefined ? `--c:#${D.routes[r][2]};--k:${/FCCC0A|F6BC26|A7A9AC|7C858C|6CBE45|799534/i.test(D.routes[r][2]) ? "#14151c" : "#fff"}` : ""}">${k === "r" && s / t > .08 ? `<i>${A.routeName(r)}</i>` : k === "w" && s / t > .22 ? `<i>${z().toWait}</i>` : ""}</span>`).join("")}</div>` }; };
  const mm = s => { const v = s > 600 ? Math.round(s / 60) : Math.round(s / 30) / 2; return A.lang === "zh" ? v + "" : v % 1 ? (v > 1 ? Math.floor(v) : "") + "½" : v + ""; };
  const tripMin = (a, b, m) => { E.reach(net, Rx, a, Math.floor(m) * 60, 3 * 3600); return A.arrCx(b, Rx.arr); }, Rx = E.newReach(net);
  ui.tripMin = tripMin; const work = () => S.dest >= 0 ? S.dest : S.cx === A.byId("631") ? A.byId("R20") : A.byId("631");
  const clk = m => z().time(m);
  // step 3: the sharpest minute of this station's night, and which train is missed
  // the minute of the night (0 to 5 a.m.) that costs most: in places everyone knows, and where none is lost, in stations
  // step 3's minute: the sharpest one-minute loss at hours people travel (weekday 7-10 a.m., 5-8 p.m., 9 p.m.-midnight), not 4:44 a.m.
  const SHARP = [[420, 600], [1020, 1200], [1260, 1439]];
  ui.sharp = () => { const pc = {}, sc = {}; for (const [a, b] of SHARP) for (let m = a; m <= b; m++) { E.reach(net, Rx, S.cx, m * 60, S.lim * 60, { countOnly: true }); sc[m] = Rx.count; let n = 0; for (const [k] of PLACES) if (A.arrCx(k, Rx.arr) <= S.lim * 60) n++; pc[m] = n; } let at = SHARP[0][0], best = -1; for (const [a, b] of SHARP) for (let m = a; m < b; m++) { const d = Math.max(0, pc[m] - pc[m + 1]) * 1000 + (sc[m] - sc[m + 1]); if (d > best) { best = d; at = m; } } const u = pc[at] > pc[at + 1], v = u ? pc : sc; return { at, a: v[at], b: v[at + 1], places: u, miss: E.missed(net, S.cx, at) }; };
  ui.showPlaces = () => (S.step === 1 && !S.pick) || (S.step === 3 && !!L.sh?.places);
  // step 5: mean minutes from a to b over an hour
  const meanTrip = (a, b, h) => { let t = 0; for (let m = h * 60; m < h * 60 + 60; m += 5) t += tripMin(a, b, m) / 12; return t / 60; };
  ui.homes2 = () => { const key = [S.cx, S.alt, work()].join(); if (L.h2key !== key) { L.h2key = key; const w = work(); L.h2 = { A: [meanTrip(S.cx, w, 8), meanTrip(w, S.cx, 0)], B: [meanTrip(S.alt, w, 8), meanTrip(w, S.alt, 0)] }; } return L.h2; };
  const n0 = x => Math.round(x);
  const steps = {
    1: () => { if (!L.s1) return `<p class="big">${z().s1}</p>${box()}${bar(1, false)}`; const p = ui.places(), first = p.no[0]; return `<p class="big s">${first ? z().s1no(first.name, first.a < E.INF ? Math.ceil(first.a / 60) : 0) : z().s1all}</p><p class="sm">${z().s1key(S.lim)}</p>${bar(1, true)}`; },
    2: () => {
      if (S.dest < 0) return `<p class="big">${z().w1}</p>${box()}${bar(2, false)}`;
      const l = A.legs; if (!l || !l.length) return `<p class="big s">${z().toNone}</p><p class="sm">${z().sir}</p><div class="row"><button type="button" data-a="again2">${z().other1}</button></div>${bar(2, false)}`;
      const b = legsBar(l), t = Math.ceil(b.t / 60), rd = Math.min(t, n0(b.ride / 60)); if (!L.g2) { const o = [[1, 1.4, 1.9], [.65, 1, 1.45], [.45, .7, 1]][(S.cx + S.dest) % 3].map(f => Math.max(2, Math.round(t * f))); return `<p class="sm">${z().toFrom(name(S.cx), name(S.dest))}</p><p class="big s">${z().w2(clk(510))}</p>${opt("g2", o.map(x => [x, z().inMin(x)]))}${bar(2, false)}`; }
      return `<p class="sm">${z().toFrom(name(S.cx), name(S.dest))}</p><p class="res"><b>${t}</b><span>${z().w3(L.g2 - t, clk(510 + t))}</span></p>${b.html}<p class="bd">${z().w4(rd, t - rd, t - rd > t * .22)}</p>${bar(2, true)}`;
    },
    3: () => {
      const x = L.sh; if (!x) return ""; const o = x.a - x.b; if (!L.g3) { const mid = Math.round((x.a + x.b) / 2), op = [...new Set([x.a, mid, x.b])].sort((p, q) => S.cx % 2 ? p - q : q - p); return `<p class="big s">${z().m1(clk(x.at), x.a, x.places)}</p><p class="bd">${z().m2}</p>${opt("g3", op.map(v => [v, v]))}${bar(3, false)}`; }
      const w = work(), t0 = tripMin(S.cx, w, x.at), t1 = tripMin(S.cx, w, x.at + 1), mn = v => Math.ceil(v / 60); return `<p class="big">${z().m4(x.a, x.b)}</p>${w !== S.cx && t1 < 3 * 3600 && mn(t1) > mn(t0) ? `<p class="res"><b>${mn(t0)} → ${mn(t1)}</b><span>${z().m6(name(w))}</span></p>` : ""}<p class="bd">${x.miss ? z().m5(A.letters([x.miss.r]), clk(x.at), clk(x.miss.next / 60)) : ""}</p><div class="choice"><button type="button" data-a="late" data-v="0" aria-pressed="${S.m === x.at}" class="${S.m === x.at ? "on" : ""}">${clk(x.at)}</button><button type="button" data-a="late" data-v="1" aria-pressed="${S.m !== x.at}" class="${S.m === x.at + 1 ? "on" : ""}">${clk(x.at + 1)}</button></div>${bar(3, true)}`;
    },
    4: () => ui.racePanel() + bar(4, !!L.s4),
    5: () => {
      if (S.alt < 0) return `<p class="big">${z().h1}</p><p class="sm">${z().h1b(name(S.cx), name(work()))}</p>${box()}${bar(5, false)}`;
      const h = ui.homes2(), big = x => x < 180 ? n0(x) : "—"; if (!isFinite(h.A[1] + h.B[1]) || h.B[1] > 180 || h.A[1] > 180) return `<p class="big s">${z().toNone}</p><p class="sm">${z().sir}</p><div class="row"><button type="button" data-a="again5">${z().other1}</button></div>${bar(5, true)}`;
      if (!L.g5) return `<p class="big s">${z().h2(name(work()))}</p>${opt("g5", [["A", name(S.cx)], ["B", name(S.alt)]])}${bar(5, false)}`;
      return `<p class="big s">${z().h3(h, name(S.cx), name(S.alt), L.g5)}</p><table class="two"><tr><th></th><th>${z().hDay}</th><th>${z().hNight}</th></tr><tr><td>${name(S.cx)}</td><td>${big(h.A[0])}</td><td>${big(h.A[1])}</td></tr><tr><td>${name(S.alt)}</td><td>${big(h.B[0])}</td><td>${big(h.B[1])}</td></tr></table><p class="bd">${z().h4(Math.abs(n0(h.A[0]) - n0(h.B[0])), Math.abs(n0(h.A[1]) - n0(h.B[1])))}</p><div class="row again"><button type="button" data-a="again5">${z().other1}</button></div>${bar(5, true)}`;
    },
  };
  ui.chgRow = () => `<div class="choice" role="group">${[0, 1, 2, 9].map((k, i) => `<button type="button" data-a="ch" data-v="${k}" aria-pressed="${S.ch === k}" class="${S.ch === k ? "on" : ""}">${z().chg[i]}</button>`).join("")}</div>`;
  ui.changes = () => `<p class="big s">${z().s3res({ 0: 0, 1: 1, 2: 2, 9: 3 }[S.ch], A.countAt(S.cx, S.m))}</p>${ui.chgRow()}<p class="sm">${(() => { const c = [0, 1].map(k => A.countAt(S.cx, S.m, S.lim, k)); return z().s3sum(c[0], c[1], A.countAt(S.cx, S.m, S.lim, 9) - c[1]); })()}</p>`;
  // which of the three pictures: the reach, one route, or the race
  ui.scene = () => { const pk = S.step === 1 && !L.s1; if (S.pick !== pk) { S.pick = pk; A.moved = false; A.poke(); } const r = (S.step === 2 && S.dest >= 0) || S.step === 5 || (S.step === 0 && !S.game && S.tool === "to" && S.dest >= 0) || (!!S.game && S.game.phase === "show" && false); S.route = r; S.focus = r ? [...new Set([S.step === 5 ? work() : S.dest, S.step === 5 ? S.alt : -1, ...(A.legs || []).slice(1).map(l => net.cof[l.from])].filter(k => k >= 0 && k !== S.cx))] : S.game?.phase === "show" ? [...new Set([S.game.pick, S.game.b])].filter(k => k >= 0 && k !== S.cx) : null; A.ghostAt = S.step === 3 && L.g3 && L.sh && S.m === L.sh.at + 1 ? L.sh.at : null; };
  const routes5 = () => { const w = work(), night = S.alt >= 0, m = night ? 30 : 510; S.m = m; A.legs = A.legs2 = null; E.reachRounds(net, A.Q, night ? w : S.cx, m * 60, 3 * 3600); if (w !== S.cx) A.legs = E.pathTo(net, A.Q, night ? S.cx : w); if (night) A.legs2 = E.pathTo(net, A.Q, S.alt); for (const l of A.legs || []) l.side = .85; for (const l of A.legs2 || []) l.side = -.85; A.pokeStrip(); };
  ui.goStep = n => {
    if (n && A.week !== "wk") { L.weekWant = null; A.setWeek("wk"); }   // the lesson is told on a weekday (synchronous: no file to fetch)
    once("open_step", { step: "s" + n }, ["s" + n], n); if (n === 6) reached("end");
    stopFollow(); S.tool = ""; A.legs2 = null; S.playing = false; S.hide = false; S.game = null; S.step = n; S.ch = 9; S.view = "map"; L.anim = null; if (n && n < 6) { S.homes = S.trains = S.all = false; } if (n === 6) A.store.set("done", "1"); if (n === 0 || n === 1) { S.dest = -1; S.alt = -1; A.legs = null; }
    if (n === 1 || n === 2) S.m = 510; if (n === 2) { L.g2 = 0; ui.route(); } if (n === 3) { L.g3 = 0; L.sh = ui.sharp(); S.m = L.sh.at; } if (n === 4) { L.night = false; ui.raceSetup(8 * 60 + 31); } if (n === 5) { L.g5 = 0; S.m = 510; routes5(); } if (n === 6) { L.sh = ui.sharp(); S.m = L.sh.at + 1; A.legs = null; }
    A.moved = false; core.solve(); ui.render(); if (n !== 4) A.recentre(); A.numbers(); ui.render(); if (n !== 4) A.recentre(); A.saveURL(); A.pokeStrip();
  };
  ui.startChanged = () => { if (S.step === 1 && !L.s1) { L.s1 = true; A.startReveal(); } L.sh = null; if (S.step === 3) { L.g3 = 0; L.sh = ui.sharp(); S.m = L.sh.at; A.pokeStrip(); } if (S.step === 2) { L.g2 = 0; ui.route(); } if (S.step === 5) routes5(); core.solve(); core.numbers(); if (S.step !== 5) ui.route(); ui.render(); };
  ui.timeChanged = end => { if (S.step === 0) { if (S.tool === "to") ui.route(); if (S.tool && (end || S.tool !== "sta")) ui.render(); } else if (S.step === 3 && L.g3 && end) ui.render(); };
  // a station was named (tapped or typed): what does that mean here?  true = handled
  ui.named = k => {
    if (S.step === 2 && S.dest < 0) { if (k !== S.cx) { S.dest = k; L.g2 = 0; ui.route(); ui.render(); A.moved = false; A.recentre(); A.saveURL(); } return true; }
    if (S.step === 5) { if (S.alt < 0 && k !== S.cx) { S.alt = k; L.g5 = 0; routes5(); ui.render(); A.moved = false; A.recentre(); A.saveURL(); } return true; }
    if (S.step === 0 && !S.game && S.tool === "to") { if (k !== S.cx) { S.dest = k; ui.route(); ui.render(); A.moved = false; A.recentre(); A.saveURL(); } return true; }
    return S.step === 2 || S.step === 3;
  };
  ui.tapStation = k => { first("s" + (S.step || 0)); once("pick_station", { step: "s" + (S.step || 0) }, ["s" + (S.step || 0)], S.step || 0); /* never which station */ if (S.follow && !S.follow.race) return true; if (S.game) { ui.gameTap(k); return true; } if (S.step === 4 || S.step === 6) return true; return ui.named(k); };
  // ---------- the race
  const stop = id => D.stops.findIndex(s => s[0] === id);
  function raceData(m) {
    const a = stop("635"), b = stop("626"), o = []; for (let i = 0; i < net.nT; i++) { const st = E.tripStops(net, i), x = st.findIndex(s => s.stop === a), y = st.findIndex(s => s.stop === b); if (x < 0 || y <= x) continue; let d = st[x].dep; if (d >= 86400 && m < 600) d -= 86400; o.push({ trip: i, dep: d, x: st[x].dep, ride: st[y].arr - st[x].dep, stops: y - x, r: D.patRoute[D.tripPat[i]], from: a, to: b }); } o.sort((p, q) => p.dep - q.dep);
    return o.filter(t => t.dep >= m * 60);
  }
  ui.raceData = raceData;
  ui.raceSetup = m => {
    const all = raceData(m), loc = all.find(t => t.stops > 6), exp = all.find(t => t.dep >= loc.dep && t.stops < 6); L.rc = { m, loc, exp, pick: 0, done: false }; S.m = m; A.moved = false;
    const names = E.tripStops(net, loc.trip).map(s => s.stop); const i = names.indexOf(loc.from), j = names.indexOf(loc.to);
    S.follow = { race: { trips: [loc, exp].map((t, i) => ({ trip: t.trip, x0: t.x, clock0: t.dep, x1: t.x + t.ride, side: i ? -1.15 : 1.15 })), legs: [{ ...loc, w: .8, side: 1.15, bare: true }, { ...exp, w: .8, side: -1.15, bare: true }] }, names: names.slice(i, j + 1).map(s => [net.cof[s], D.stops[s][1], D.stops[s][0]]), panel: null, tick: null };
    S.follow.race.cars = A.raceLanes?.([exp, loc]); viaLocal(S.follow.race); S.follow.panel = () => steps[4](); raceCam(); A.pokeStrip();
  };
  // both lines of the race on the map follow the local's track (one tunnel): no kink, both start at the same station
  const viaLocal = r => { const c = r.cars, v = c && (c.find(l => l.local) || c[0]).path; if (v) for (const l of r.legs) l.via = v; };
  const raceCam = () => { const f = A.raceFree?.() || A.free(), w = f[2] - f[0], h = f[3] - f[1], XY = D.stopXY, r = L.rc, x = (XY[2 * r.loc.from] + XY[2 * r.loc.to]) / 2, y = (XY[2 * r.loc.from + 1] + XY[2 * r.loc.to + 1]) / 2; A.look({ x, y, mpp: Math.max(8, 6700 / Math.min(h * .9, w * (A.carsBox?.() ? 5 : 1.6))), yaw: -.506, pitch: 0, ox: (A.carsBox?.() && A.phone() ? f[0] + (f[2] - f[0]) * .3 : (f[0] + f[2]) / 2) - innerWidth / 2, oy: (f[1] + f[3]) / 2 - innerHeight / 2 }); };
  ui.racePanel = () => {
    const r = L.rc, n = t => A.routeName(t.r); if (!r) return ""; const btn = (t, k) => `<button type="button" data-a="race" data-v="${k}" class="${r.pick === k ? "on" : ""}" ${r.pick ? "disabled" : ""}>${A.letters([t.r])} ${k === 1 ? z().s4local : z().s4exp}</button>`;
    let h = `<p class="sm">${z().s4(z().time(L.night ? 210 : r.m))}</p>`;
    if (L.night) { const four = ui.raceNightData().four; return h + `<p class="bd">${z().s4nresB({ n: four.stops, ride: four.ride, day: r.exp.ride })}</p><div class="row"><button type="button" data-a="raceAgain">${z().again}</button></div>`; }
    if (r.done) { const a = r.loc, b = r.exp, win = (a.dep + a.ride) - (b.dep + b.ride), o = { loc: n(a), exp: n(b), wait: b.dep - a.dep, win, ne: b.stops, nl: a.stops, per: Math.round((a.ride - b.ride) / (a.stops - b.stops) / 5) * 5 }; return h + `<p class="bd">${z().s4you(r.pick === 2)}${z().s4res(o)}</p><div class="row"><button type="button" data-a="raceNight">${z().s4night}</button><button type="button" data-a="raceAgain">${z().again}</button></div>`; }
    return h + (r.pick ? `<p class="big s">${z().s4now(r.now || 0, n(r.pick === 1 ? r.loc : r.exp), n(r.exp), n(r.loc), D.stops[r.exp.to][1])}</p>` : `<p class="big s">${z().s4q(n(r.loc), n(r.exp), r.exp.dep - r.loc.dep)}</p>`) + `<div class="choice">${btn(r.loc, 1)}${btn(r.exp, 2)}</div>` + (r.pick ? `<div class="row"><button type="button" data-a="raceSkip">${z().s4skip}</button></div>` : "");
  };
  // while the race runs: 0 the express has not left, 1 it is behind the local, 2 it has passed it, 3 it is in (only ever forward:
  // at Grand Central both stand at one platform and the fronts swap back and forth)
  const raceNow = () => { const r = L.rc, sec = S.m * 60, c = S.follow?.race?.cars; if (sec < r.exp.dep) return 0; if (sec >= r.exp.dep + r.exp.ride) return 3; if (!c) return 1;
    const go = l => { const d = l.stops.find(q => q.mode === "dep"); return l.mot.at(sec - l.t.dep + l.t.x).s - d.c; }, e = c.find(l => l.express), o = c.find(l => l.local); return e && o && go(e) > go(o) ? 2 : 1;
  };
  // the clock in the race: a minute in 0.63 s, slowed to a minute in 6 s where it matters (the express pulling out, both trains at
  // Grand Central, the end: lane.weigh) and a little at the local's other stops; about 12.5 s in all (tests/race.mjs)
  let rate = 95; const raceRate = dt => { const c = S.follow?.race?.cars, sec = S.m * 60, busy = c ? Math.max(0, ...c.map(l => l.mot.busy(sec - l.t.dep + l.t.x, l.weigh))) : 0; rate += ((95 - 85 * busy) - rate) * Math.min(1, dt / 220); A.raceRate = rate; return rate / 60; };
  const raceGo = k => { const r = L.rc; r.pick = k; r.now = 0; L.skip = false; S.m = r.loc.dep / 60; const end = Math.max(r.loc.dep + r.loc.ride, r.exp.dep + r.exp.ride) / 60; S.follow.tick = dt => { S.m += dt / 1000 * raceRate(dt); const q = Math.max(r.now, raceNow()); if (q !== r.now && S.m < end) { r.now = q; ui.render(); } if (S.m >= end || A.calm || L.skip) { S.m = end; S.follow.tick = null; r.done = true; L.s4 = true; ui.render(); } A.pokeStrip(); return true; }; ui.render(); };
  // a tap on the trains (or the button) during a race: straight to the end
  ui.raceSkip = () => { if (S.follow?.tick) { L.skip = true; A.poke(); } };
  // after the day's timetable changed (A.setWeek): the same station, hour and tools, worked out again
  ui.weekChanged = () => { if (S.dest >= 0 && S.tool === "to") ui.route(); else if (S.dest < 0) A.legs = null; core.solve(); ui.render(); A.numbers(); A.pokeStrip(); A.saveURL(); };
  ui.raceNightData = () => { const all = raceData(210), four = all.find(t => A.routeName(t.r) === "4"), six = all.find(t => A.routeName(t.r) === "6"); return { four, six }; };
  // ---------- go to
  ui.route = () => { if (S.dest < 0) { A.legs = null; return; } const m = Math.floor(S.m); E.reachRounds(net, A.Q, S.cx, m * 60, 3 * 3600); const cap = S.ch > 4 ? A.Q.K - 1 : S.ch; A.legs = E.pathTo(net, A.Q, S.dest, cap); if (A.legs) for (const l of A.legs) l.m0 = m; };
  ui.goTo = () => {
    if (S.dest < 0) return `<p class="big">${z().toPick}</p><button type="button" class="x" data-a="to" aria-label="${z().close}">×</button>`; const l = A.legs; if (!l || !l.length) return `<p class="big s">${z().toFrom(name(S.cx), name(S.dest))}</p><p class="bd">${z().toNone}</p>${[S.cx, S.dest].some(k => D.routes[A.cxRoutes[k][0]][0] === "SI") ? `<p class="sm">${z().sir}</p>` : ""}<button type="button" class="x" data-a="to" aria-label="${z().close}">×</button>`;
    const { wait, chg, ride, t, html } = legsBar(l);
    const tm = Math.ceil(t / 60), rd = n0(ride / 60), ch = Math.min(tm - rd, n0(chg / 60)); return `<button type="button" class="x" data-a="to" aria-label="${z().close}">×</button><p class="big s">${z().toFrom(name(S.cx), name(S.dest))}</p><p class="bd">${z().toMin(tm, z().time((S.m | 0) + tm))}</p>${html}<p class="sm">${z().legMin(tm - rd - ch + "", ch + "", rd + "")}</p><ol class="legs">${l.map(q => `<li>${A.letters([q.route])}<span>${esc(D.stops[q.from][1])} → ${esc(D.stops[q.to][1])}</span><em>${z().time((S.m | 0) + q.dep / 60)}</em></li>`).join("")}</ol><div class="row"><button type="button" class="main" data-a="ridealong">${z().ridealong}</button><button type="button" data-a="swap">${z().swap}</button></div>`;
  };
  const changeTime = (a, b) => { if (a === b) return D.self[a]; for (const [x, s] of net.tx[a]) if (x === b) return s; return 180; };
  // ---------- riding
  function stopFollow() { if (!S.follow) return; S.follow = null; A.recentre(); A.poke(); ui.tools(); }
  ui.stopFollow = stopFollow;
  ui.ride = (legs, m0, to) => {
    const f = S.follow = { legs, trip: -1, tau: 0, m0, end: legs[legs.length - 1].arr, keepReach: false, txt: "", state: {}, view0: S.view, born: performance.now() };
    if (S.view === "min") S.view = "map";   // the ride is drawn on the real map (north up): on the minutes drawing a line folds back on itself
    for (const l of legs) { l.side ||= 0; const c = (m0 * 60 + l.dep) % 86400; l.x = net.t0[l.trip] <= c && c <= net.t1[l.trip] ? c : c + 86400; l.st = E.tripStops(net, l.trip); l.i = l.st.findIndex(s => s.stop === l.from && Math.abs(s.dep - l.x) < 40); if (l.i < 0) l.i = l.st.findIndex(s => s.stop === l.from); l.j = l.st.findIndex((s, q) => q > l.i && s.stop === l.to); }
    // between two trains: on foot from the platform you left to the one you board (changeTime), then waiting there
    f.walks = legs.slice(1).map((l, i) => ({ a: legs[i].to, b: l.from, t0: legs[i].arr, c: Math.max(0, Math.min(l.dep - legs[i].arr, changeTime(legs[i].to, l.from))) }));
    for (const w of f.walks) w.in = net.cof[w.a] === net.cof[w.b];
    f.clk = () => f.tau >= f.end ? (m0 + f.tm) % 1440 : (m0 + f.tau / 60) % 1440;   // there: the minute the route panel gave ("there at"), which rounds up   // the same station (one complex): no need to go out
    f.tm = Math.ceil(legsBar(legs).t / 60); f.fromName = A.cxName[S.cx];
    // one speed for the whole trip, a round number of minutes a second: about 20 s for a 22-minute trip, never more than 40 s
    { const mn = f.end / 60; let k = Math.max(.5, Math.round(mn / Math.max(15, Math.min(40, 10 + .5 * mn)) * 2) / 2); while (mn / k > 40) k += .5; while (k > .5 && mn / (k - .5) <= 25 && mn / k < 15) k -= .5; f.spd = k; }
    const XY = D.stopXY, geo = l => l.st.slice(l.i, l.j + 1).map(q => [XY[2 * q.stop], XY[2 * q.stop + 1]]); f.geo = geo; f.pts = legs.flatMap(geo);   // real places, whatever the drawing is doing
    const upd = () => {
      const l = f.legs.find(q => f.tau < q.arr) || f.legs[f.legs.length - 1], s = f.state; s.leg = l;
      if (f.tau >= f.end) { s.mode = "end"; s.stop = l.to; f.trip = -1; const XY = D.stopXY; s.x = XY[2 * l.to]; s.y = XY[2 * l.to + 1]; }
      else if (f.tau < l.dep) { const li = f.legs.indexOf(l), w = li > 0 ? f.walks[li - 1] : null; s.mode = li ? "change" : "wait"; s.stop = l.from; s.in = l.dep - f.tau; f.trip = -1; s.ox = s.oy = 0; s.walk = w; s.wu = w && w.c > 0 && w.a !== w.b ? Math.min(1, (f.tau - w.t0) / w.c) : 1; s.walking = s.wu < 1; if (s.walking) s.in = w.c * (1 - s.wu);
        const XY = D.stopXY, a0 = w ? w.a : l.from; s.x = XY[2 * a0] + (XY[2 * l.from] - XY[2 * a0]) * s.wu; s.y = XY[2 * a0 + 1] + (XY[2 * l.from + 1] - XY[2 * a0 + 1]) * s.wu;
        const x = l.x - (l.dep - f.tau); s.appr = x >= net.t0[l.trip] ? { trip: l.trip, x } : null; }   // the train you wait for, on its way in
      else { const x = l.x + f.tau - l.dep; f.trip = l.trip; const p = A.trainSeg(l.trip, x, null, 170, 1, 1); s.appr = null; s.walk = null; s.walking = false; if (p) { s.x = p[0]; s.y = p[1]; s.ox = p[2]; s.oy = p[3]; const st = p[4]; s.u = st.u; if (st.at) { s.mode = "at"; s.stop = l.st[st.k].stop; s.next = l.st[Math.min(st.k + 1, l.j)]; } else { s.mode = "run"; s.next = l.st[st.k + 1]; s.stop = s.next.stop; s.in = st.next - x; } s.k = st.k; } }
    };
    // the camera: the whole trip first (and at the end), then with the train, a little ahead of it, at one zoom; closer for a walk between platforms
    f.cam = () => { const s = f.state, ph = A.phone(), l = s.leg; if (performance.now() - f.born < (A.calm ? 0 : 2400) && !f.seek || s.mode === "end" || f.whole) return A.fitPts(f.pts, 0, 0);
      if (s.mode === "change" && s.walking) { const XY = D.stopXY, w = s.walk; return A.fitPts([[XY[2 * w.a], XY[2 * w.a + 1]], [XY[2 * w.b], XY[2 * w.b + 1]]], 0, ph ? 1.6 : 1.2); }
      const k = s.mode === "run" || s.mode === "at" ? s.k - l.i : 0, ah = f.geo(l).slice(k + 1, k + 3), li = f.legs.indexOf(l), wk = f.walks[li];
      if ((s.mode === "run" || s.mode === "at") && wk && wk.a !== wk.b && k + 2 >= l.j - l.i) { const XY = D.stopXY, a = [XY[2 * wk.a], XY[2 * wk.a + 1]], b = [XY[2 * wk.b], XY[2 * wk.b + 1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); return A.fitPts([[s.x, s.y], a, b], 0, Math.min(ph ? 7.5 : 5.5, Math.max(1.2, d / (ph ? 90 : 170)))); } if (s.appr && s.in <= 300) { const a = A.trainSeg(s.appr.trip, s.appr.x, null, 170, 1, 1); if (a) ah.push([a[0], a[1]]); } return A.fitPts([[s.x, s.y], ...ah], 0, ph ? 7.5 : 5.5, [s.x, s.y]); };
    f.tick = dt => { if (f.pause) { A.look(f.cam()); return false; } const sp = f.spd * 60; f.tau = Math.min(f.end, f.tau + dt / 1000 * sp * (f.rate || 1)); S.m = f.clk(); upd(); A.look(f.cam()); A.pokeStrip(); const p = f.panel(); if (p !== f.txt) { f.txt = p; put(p); } return f.tau < f.end; };
    f.panel = () => { const s = f.state, l = s.leg, h = esc(D.heads[D.patHead[D.tripPat[l.trip]]]), st = l.st, from = Math.max(l.i, (s.mode === "run" || s.mode === "at" ? s.k : l.i)); const T = z(), n = Math.ceil((s.in || 0) / 60 - .01), plat = s.mode === "wait" || s.mode === "change"; const word = plat ? (s.walking ? T.walkFor(A.letters([l.route]), Math.max(1, n)) : T.waitHere(n)) : s.mode === "at" ? T.at : s.mode === "end" ? T.arrived : s.stop === l.to ? T.last : T.nextStop; const list = s.mode === "end" ? "" : `<ol class="stops">${st.slice(from + (s.mode === "run" ? 2 : 1), l.j + 1).slice(0, A.phone() ? 2 : 7).map(q => `<li><span>${esc(D.stops[q.stop][1])}</span><em>${T.time(Math.floor((q.arr % 86400) / 60))}</em></li>`).join("")}</ol>`; return `<p class="bd">${s.mode === "end" ? T.tripFrom(f.tm, esc(f.fromName)) : `${A.letters([l.route])} ${T.to(h)}`}</p><p class="sm">${word === T.last && s.mode === "run" ? T.nextStop : word}${s.in && s.mode !== "end" && !plat ? ` · ${T.arrIn(n)}` : ""}</p><p class="big">${esc(D.stops[s.stop][1])}</p>${list}${(() => { const li = f.legs.indexOf(l), w = f.walks[li]; return w && w.a !== w.b && s.mode !== "end" && s.mode !== "change" ? `<p class="sm note">${T.chgNote(esc(D.stops[w.a][1]), A.letters([f.legs[li + 1].route]), esc(D.stops[w.b][1]), w.in)}</p>` : ""; })()}<div class="row">${s.mode === "end" ? `<button type="button" class="main" data-a="off">${T.endStart}</button>` : s.mode === "wait" || s.mode === "change" ? "" : `<button type="button" class="main" data-a="off">${T.off}</button>`}<button type="button" data-a="rideEnd">${T.toMap}</button></div>`; };
    f.seekTo = t => { f.seek = true; f.tau = Math.max(0, Math.min(f.end, t)); S.m = f.clk(); upd(); A.look(f.cam()); A.pokeStrip(); const p = f.panel(); if (p !== f.txt) { f.txt = p; put(p); } A.poke(); };   // tests and recordings: one moment of the ride
    S.playing = false; upd(); $("#you").hidden = true; ui.render(); f.txt = f.panel(); put(f.txt); A.look(f.cam());
  };
  // ---------- one station's day
  const pcache = {}; const pulse = cx => pcache[A.week + cx] ||= E.pulse(net, cx);   // per day: a weekend timetable has its own trains
  ui.station = () => {
    const p = pulse(S.cx), T = z(), mx = Math.max(...p.hours), bh = p.hours.indexOf(mx), nx = E.nextDepartures(net, S.cx, Math.floor(S.m) * 60, A.phone() ? 6 : 4), h0 = Math.floor(S.m / 60) % 24; const byName = new Map(); for (const l of p.lines) { const n = A.routeName(l.r); if (!byName.has(n) || byName.get(n).n < l.n) byName.set(n, l); }
    const lines = [...byName.values()].filter(l => l.n >= 4).sort((a, b) => a.r - b.r), nt = lines.filter(l => l.allNight), dy = lines.filter(l => !l.allNight);
    return `<button type="button" class="x" data-a="sta" aria-label="${T.close}">×</button><p class="big">${name(S.cx)}</p><p class="bd">${T.pulse(p.total, T.week?.on?.[A.week])}</p><svg class="hrs" viewBox="0 0 240 64" preserveAspectRatio="none" role="img" aria-label="${T.byHour}: ${[...p.hours].join(", ")}">${[...p.hours].map((n, i) => `<rect x="${i * 10 + 1.5}" y="${62 - n / mx * 58}" width="7" height="${Math.max(.8, n / mx * 58)}" fill="currentColor" fill-opacity="${i === h0 ? 1 : .38}"/>`).join("")}<path d="M0 62.5H240" stroke="currentColor" stroke-opacity=".5" vector-effect="non-scaling-stroke"/></svg><div class="hl"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div><p class="sm">${T.busiest(T.time(bh * 60), T.time(bh * 60 + 60), mx)}<br>${p.worst ? T.gap(A.letters([p.worst.r]), T.dur(p.worst.gap), T.time(p.worst.at / 60)) : ""}</p><p class="sm">${nt.length ? `${T.night} ${A.letters(nt.map(l => l.r))}<br>` : ""}${dy.length ? T.dayOnly : ""}</p>${dy.length ? `<ul class="dy">${dy.map(l => `<li>${A.letters([l.r])}<em>${T.firstLast(T.time(l.first / 60), T.time(l.last / 60))}</em></li>`).join("")}</ul>` : ""}<h3>${T.nextT}</h3><ul class="deps">${nx.map((d, i) => `<li><button type="button" data-a="dep" data-v="${i}">${A.letters([d.route])}<span>${T.to(esc(d.head))}</span><em>${T.inMin(Math.round(d.in / 60))}</em></button></li>`).join("")}</ul>`;
  };
  // ---------- find
  ui.modal = (html, cls, re) => { const m = $("#modal"); m.className = cls || ""; m.innerHTML = `<div class="in"><button type="button" class="x" data-a="close" aria-label="${z().close}">${z().close}</button>${html}</div>`; m.hidden = false; ui.reopen = re; ui.back ??= document.activeElement; (m.querySelector("input") || m.querySelector("button.main:not(:disabled)") || m.querySelector(".x"))?.focus({ preventScroll: true }); m.scrollTop = 0; };
  ui.close = () => { $("#modal").hidden = true; $("#modal").innerHTML = ""; ui.reopen = null; if (ui.back?.isConnected) ui.back.focus({ preventScroll: true }); ui.back = null; };
  const order = [...Array(net.nC).keys()].sort((a, b) => A.weight[b] - A.weight[a]); const items = (q, n = 60) => { const s = q.trim().toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean); const r = order.filter(k => { const n = (A.cxName[k] + " " + D.complexes[k][1].map(x => D.stops[x][1]).join(" ")).toLowerCase().replace(/[^a-z0-9 ]/g, " "); return s.every(w => n.split(/\s+/).some(p => p.startsWith(w))); }); return r.slice(0, n).map(k => `<li><button type="button" data-a="pick" data-v="${k}"><span>${name(k)}</span><span>${A.letters(A.cxRoutes[k])}</span></button></li>`).join("") || `<li class="sm">${z().none}</li>`; };
  ui.find = () => {
    ui.modal(`<h2>${S.step === 2 ? z().w1 : S.step === 5 ? z().h1 : S.step === 1 ? z().s1 : z().find}</h2><input type="search" autocomplete="off" spellcheck="false" aria-label="${z().typeName}" placeholder="${z().typeName}"><ul class="list">${items("")}</ul>`, "find", ui.find); const i = $("#modal input"); i.addEventListener("input", () => { $("#modal .list").innerHTML = items(i.value); }); i.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); $("#modal .list button")?.click(); } });
  };
  ui.about = () => ui.modal(`<h2>${z().aboutH}</h2>${(A.short ? [z().aboutTyp(S.lim), ...z().aboutP(S.lim)] : z().aboutP(S.lim)).map(p => `<p>${p}</p>`).join("")}<h3>${z().aboutQ}</h3><p>${z().aboutA}</p><p class="also">${z().also}</p><div class="row"><button type="button" data-a="lesson">${z().tools.lesson}</button></div><div class="src">${z().src}</div>`, "about", ui.about);
  // ---------- clicks
  const act = {
    lay: v => { if (v === 'open') L.lay = !L.lay; else { S[v] = !S[v]; if (v === 'homes') { A.refit(); if (A.moved) A.look({ pitch: S.homes ? .62 : 0 }); } } ui.tools(); document.querySelector(`#layers [data-v="${v}"]`)?.focus({ preventScroll: true }); A.saveURL(); A.poke(); },
    best: v => A.setTime(+v, true),
    lim: () => { if (S.game) return ui.toast(z().limFixed); lim.open ? ui.limClose(true) : ui.limOpen(); },
    find: () => { if (!S.game && !(S.follow)) ui.find(); }, close: () => ui.close(), recentre: () => { if (S.follow?.race) return raceCam(); A.recentre(); },
    pick: v => { ui.close(); const k = +v; if (!ui.named(k)) { A.moved = false; A.setStart(k, false, true); } },
    next: () => ui.goStep(S.step >= 5 ? 6 : S.step + 1), g2: v => { L.g2 = +v; ui.render(); }, g3: v => { L.g3 = +v || 1; S.playing = false; A.setTime(L.sh.at + 1, true); ui.render(); core.solve(); A.numbers(); }, late: v => { A.setTime(L.sh.at + +v, true); ui.scene(); core.solve(); A.numbers(); }, g5: v => { L.g5 = v; ui.render(); }, again2: () => { S.dest = -1; L.g2 = 0; A.legs = null; ui.render(); A.recentre(); }, again5: () => { S.alt = -1; L.g5 = 0; routes5(); ui.render(); A.recentre(); }, prev: () => ui.goStep(S.step - 1), skip: () => ui.goStep(0), lesson: () => { ui.close(); for (const k of ["s1", "s4", "night", "g2", "g3", "g5"]) L[k] = 0; ui.goStep(1); }, free: () => ui.goStep(0),
    ch: v => { S.ch = +v; L.s3 = true; L.seen = (L.seen || new Set()).add(v); L.s3n = L.seen.size; A.pokeStrip(); core.solve(); A.numbers(); ui.route(); ui.render(); A.saveURL(); },
    min: () => { S.view = S.view === "min" ? "map" : "min"; A.moved = false; A.recentre(); ui.render(); A.recentre(); A.saveURL(); },
    chg: () => { S.tool = S.tool === "chg" ? "" : "chg"; if (!S.tool && S.ch < 9) { S.ch = 9; A.pokeStrip(); } S.dest = -1; A.legs = null; ui.render(); A.saveURL(); }, sta: () => { S.tool = S.tool === "sta" ? "" : "sta"; S.dest = -1; A.legs = null; ui.render(); },
    to: () => { S.tool = S.tool === "to" ? "" : "to"; if (!S.tool) { S.dest = -1; A.legs = null; } ui.render(); A.saveURL(); }, play: () => { S.playing = !S.playing; ui.tools(); A.poke(); }, game: () => ui.gameOpen(), keep: () => ui.keep(),
    cmp: () => { A.moved = false; A.setStart(A.cmpB, false, true); }, race: v => raceGo(+v), raceSkip: () => ui.raceSkip(), typ: () => A.toTypical(),
    week: async v => { if ((L.weekWant || A.week) === v) return; L.weekWant = v; ui.tools(); const ok = await A.setWeek(v); if (L.weekWant !== v) return; L.weekWant = null; if (!ok) ui.toast(z().week.failed(z().week[v])); ui.tools(); }, raceAgain: () => { L.night = false; ui.raceSetup(511); ui.render(); raceCam(); }, raceNight: () => { const { four, six } = ui.raceNightData(); L.night = true; const trips = [four, six].filter(Boolean).sort((a, b) => a.dep - b.dep); const f = S.follow; const sd = t => t === four ? -1.15 : 1.15; f.race.trips = trips.map(t => ({ trip: t.trip, x0: t.x, clock0: t.dep, x1: t.x + t.ride, side: sd(t) })); f.race.legs = trips.map(t => ({ ...t, w: .8, side: sd(t), bare: true })); f.race.cars = A.raceLanes?.([four, six].filter(Boolean)); viaLocal(f.race); S.m = trips[0].dep / 60; L.skip = false; const end = trips[0].dep / 60 + trips[0].ride / 60 + .5; f.tick = dt => { S.m += dt / 1000 * raceRate(dt); if (S.m >= end || A.calm || L.skip) { S.m = end; f.tick = null; } A.pokeStrip(); return true; }; ui.render(); },
    ridealong: () => { ui.ride(A.legs.map(l => ({ ...l })), Math.floor(S.m)); }, swap: () => { const a = S.cx; const d = S.dest; S.cx = d; S.dest = a; core.solve(); ui.route(); ui.ask(); A.moved = false; A.recentre(); ui.render(); A.saveURL(); A.pokeStrip(); },
    dep: v => { const d = E.nextDepartures(net, S.cx, Math.floor(S.m) * 60, 6)[+v]; const p = D.tripPat[d.trip], last = D.patStops[D.patOff[p + 1] - 1]; const st = E.tripStops(net, d.trip), i = d.pos; ui.ride([{ trip: d.trip, from: d.stop, to: last, dep: d.in, arr: d.in + st[st.length - 1].arr - st[i].dep, route: d.route }], Math.floor(S.m)); },
    off: () => { const f = S.follow, s = f.state, v0 = (S.view = f.view0 || S.view), st = s.mode === "run" ? s.next : null, m = f.m0 + (f.tau + (st ? s.in : 0)) / 60; S.follow = null; S.tool = ""; S.dest = -1; A.legs = null; S.m = Math.ceil(m) % 1440; A.moved = false; A.setStart(net.cof[s.stop], false, true); A.recentre(); ui.render(); },
    rideEnd: () => { const f = S.follow; S.m = Math.floor(f.m0); S.view = f.view0 || S.view; stopFollow(); ui.render(); A.recentre(); A.pokeStrip(); },
  };
  ui.act = act;
  // counted: only the name of the button (copy, keep, game…), never its value (a station, a time)
  const NAMED = { copy: "copy_link", share: "share_native", savePng: "save_image", gShare: "share_score", gGo: "play_game", gToday: "play_game", gNew: "play_game" };
  document.addEventListener("click", e => { const b = e.target.closest?.("[data-a]"); if (!b) return; const a = b.dataset.a; if (act[a] || ui.act[a]) { if (NAMED[a]) track(NAMED[a], { step: "s" + (S.step || 0) }, ["s" + (S.step || 0)]); else once("use_tool", { tool: a }, [a], a); first("s" + (S.step || 0)); } act[b.dataset.a]?.(b.dataset.v, b); });
  document.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute?.("role") === "button") { e.preventDefault(); e.target.click(); return; }
    if (e.target.classList?.contains("lim") && !S.game && /^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(e.key)) { e.preventDefault(); const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; const was = S.lim; ui.setLim(S.lim + d, true); if (S.lim === was) showNote(d > 0 ? z().lim.hi : z().lim.lo); $("#ask .lim")?.focus({ preventScroll: true }); return; }
    if (e.key === "Escape") { if (lim.open) return ui.limClose(false); if (!$("#modal").hidden) return ui.close(); if (S.follow && !S.follow.race) return act.rideEnd(); if (S.tool) { S.tool = ""; S.dest = -1; A.legs = null; ui.render(); A.saveURL(); } return; }
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "Tab" && !$("#modal").hidden) { const f = [...$("#modal").querySelectorAll("button,input,a")], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; } if (!$("#modal").hidden) return;
    if (e.key === "/") { e.preventDefault(); ui.find(); } else if (e.key === " " && S.step === 0 && !S.game && !S.follow && e.target.tagName !== "BUTTON") { e.preventDefault(); act.play(); } else if (e.key === "m" && (S.step === 0 || S.step === 5) && !S.game && !S.follow) act.min(); else if (e.key === "0") { A.moved = false; A.recentre(); }
  });
  // ---------- the ride on the map: the stops of the way (behind you faint), the train on its line, the walk between platforms, the names kept off the lines
  const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return u >= 0 && u <= 1 && v >= 0 && v <= 1; };
  const segHit = (r, x1, y1, x2, y2) => { if (Math.max(x1, x2) < r[0] || Math.min(x1, x2) > r[2] || Math.max(y1, y2) < r[1] || Math.min(y1, y2) > r[3]) return false; const inn = (x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; return inn(x1, y1) || inn(x2, y2) || cross(x1, y1, x2, y2, r[0], r[1], r[2], r[1]) || cross(x1, y1, x2, y2, r[2], r[1], r[2], r[3]) || cross(x1, y1, x2, y2, r[0], r[3], r[2], r[3]) || cross(x1, y1, x2, y2, r[0], r[1], r[0], r[3]); };
  const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const legRGB = l => { const p = D.tripPat[l.trip]; let h = -1; for (let k = D.patOff[p]; k < D.patOff[p + 1] - 1; k++) if (D.patStops[k] === l.from) { h = D.patHops[k]; break; } const c = h >= 0 ? A.G.rgb?.[D.hopCol[h >> 1]] : null; return c || [25, 27, 38]; };
  ui.legRGB = legRGB;
  function bullet(g, x, y, l, r, alpha, ink, bg) {   // the train: a round route sign on its line
    const c = legRGB(l), t = A.routeName(l.route), lum = (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255; g.save(); g.globalAlpha = alpha;
    g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.fillStyle = bg; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = `rgb(${c})`; g.fill(); g.lineWidth = 1.6; g.strokeStyle = ink; g.stroke();
    g.fillStyle = lum > .62 ? ink : "#fff"; g.font = `bold ${Math.round(r * 1.15)}px Helvetica,Arial,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y + .5); g.restore(); }
  function rideOver(g, ink, pal, FONT) {
    const f = S.follow, s = f.state, G = A.G; if (!s.leg || A.warp > .02) return; const sl = G.cam.slot || 0, P = (x, y, ox = 0, oy = 0) => { const q = G.project(x + ox * sl, y + oy * sl); return [q[0], q[1]]; }, view = A.mapRect(), [x0, y0, x1, y1] = view, T = z(), ph = A.phone(), fs = ph ? 14 : 15, css = c => `rgb(${c.map(v => v * 255 | 0)})`, land = css(pal.land), bg = css(pal.bg);
    // the map fades out under the panel (#vig, wide screens): every mark here fades with it, and none is drawn on the panel's words or the clock
    const rc = e => { const el = document.querySelector(e); if (!el || el.hidden || getComputedStyle(el).display === "none") return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; }, vr = rc("#vig"), hide = [rc("#side"), rc("#dock")].filter(Boolean);
    const vk = (x, y, m = 8) => { for (const r of hide) if (x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m) return 0; if (!vr) return 1; const a = vr.left + 320, b = vr.right; return x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); };
    A.rideVeil = vk;
    const cur = f.legs.indexOf(s.leg), rel = s.mode === "run" || s.mode === "at" ? s.k - s.leg.i : -1, stops = [], segs = [];
    f.legs.forEach((l, li) => { A.legPts(l, (a, b) => { const p = P(a[0], a[1], a[2], a[3]), q = P(b[0], b[1], b[2], b[3]); segs.push(p[0], p[1], q[0], q[1]); });
      const q = A.legStops(l); q.forEach((v, i) => stops.push({ s: v[4], k: net.cof[v[4]], p: P(v[0], v[1], v[2], v[3]), li, i, first: i === 0, last: i === q.length - 1, done: s.mode !== "end" && (li < cur || li === cur && (s.mode === "run" ? i <= rel : s.mode === "at" ? i < rel : false)) })); });
    const nextOf = () => s.mode === "end" ? stops[stops.length - 1] : s.mode === "run" ? stops.find(q => q.li === cur && q.i === rel + 1) : s.mode === "at" ? stops.find(q => q.li === cur && q.i === rel) : stops.find(q => q.li === cur && q.i === 0), nx = nextOf();
    const boxes = []; for (const id of ["#layers", "#recentre"]) { const e = document.querySelector(id); if (e && !e.hidden) { const r = e.getBoundingClientRect(); if (r.width) boxes.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]); } }
    // the walks between two platforms: dotted, on foot
    const walks = f.walks.map((w, i) => w.a === w.b ? null : { w, i, a: stops.find(q => q.li === i && q.last), b: stops.find(q => q.li === i + 1 && q.first) }).filter(Boolean);
    // a walk bends out to the side with less of the way on it, so it never lies on the train's line
    const segD = (x, y) => { let m = 1e9; for (let i = 0; i < segs.length; i += 4) { const ax = segs[i], ay = segs[i + 1], dx = segs[i + 2] - ax, dy = segs[i + 3] - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); m = Math.min(m, Math.hypot(ax + dx * t - x, ay + dy * t - y)); } return m; };
    for (const w of walks) { const [ax, ay] = w.a.p, [bx, by] = w.b.p, L = Math.hypot(bx - ax, by - ay) || 1, nx0 = -(by - ay) / L, ny0 = (bx - ax) / L, bu = Math.max(10, Math.min(22, L * .45)), mx = (ax + bx) / 2, my = (ay + by) / 2;
      const sd = [1, -1].map(k => [k, segD(mx + nx0 * bu * k, my + ny0 * bu * k)]).sort((p, q) => q[1] - p[1])[0][0]; w.apex = [mx + nx0 * bu * sd, my + ny0 * bu * sd]; w.ctl = [mx + 2 * nx0 * bu * sd, my + 2 * ny0 * bu * sd]; }
    for (const w of walks) segs.push(w.a.p[0], w.a.p[1], w.apex[0], w.apex[1], w.apex[0], w.apex[1], w.b.p[0], w.b.p[1]);   // names keep off the walk too
    g.save(); g.lineCap = "round"; for (const w of walks) { const done = s.mode !== "end" && (cur > w.i + 1 || cur === w.i + 1 && s.mode !== "change"); g.globalAlpha = (done ? .35 : 1) * Math.min(vk(...w.a.p), vk(...w.apex), vk(...w.b.p)); if (g.globalAlpha < .02) continue; g.setLineDash([.1, 5]); g.lineWidth = 3.2; g.strokeStyle = ink; g.beginPath(); g.moveTo(...w.a.p); g.quadraticCurveTo(w.ctl[0], w.ctl[1], w.b.p[0], w.b.p[1]); g.stroke(); } g.setLineDash([]); g.restore();
    A.rideWalks = walks.map(w => ({ a: w.a.p, b: w.b.p, apex: w.apex }));
    // the stops: small rings; the ends of each train bigger; the next one a thick ring
    const dots = []; g.save(); for (const q of stops) { const fut = s.mode !== "end" && (q.li > cur || q.li === cur && q.first && s.mode === "change" && s.walking), big = (q.first || q.last) && !fut, r = q === nx ? 6.5 : big ? 5 : fut ? 4 : 3.2; q.fut = fut; dots.push([q.p[0] - r - 2, q.p[1] - r - 2, q.p[0] + r + 2, q.p[1] + r + 2]); q.a = (q.done ? .4 : 1) * vk(q.p[0], q.p[1], r + 2); if (q.a < .02) continue; g.globalAlpha = q.a; g.beginPath(); g.arc(q.p[0], q.p[1], r, 0, 7); g.fillStyle = css(pal.dotFill); g.fill(); g.lineWidth = q === nx ? 3 : big ? 2 : fut ? 2.2 : 1.4; g.strokeStyle = fut ? `rgb(${legRGB(f.legs[q.li])})` : ink; g.stroke(); } g.restore();
    A.rideDots = stops.map(q => ({ s: q.s, li: q.li, i: q.i, fut: q.fut, next: q === nx, p: q.p, a: q.a || 0, r: q === nx ? 6.5 : 5 }));
    // the train, the one you wait for, or you on foot / on the platform
    const mark = [], marks = A.rideMarks = []; if (s.mode === "run" || s.mode === "at") { const p = P(s.x, s.y, s.ox, s.oy), r = ph ? 10 : 11, al = vk(p[0], p[1], r + 3); bullet(g, p[0], p[1], s.leg, r, al, ink, bg); marks.push({ kind: "train", p, r: r + 2.5, a: al, track: A.dbgTrain ? A.trackPx(s.leg.trip, s.leg.x + f.tau - s.leg.dep, P) : null }); mark.push([p[0] - r - 4, p[1] - r - 4, p[0] + r + 4, p[1] + r + 4]); }
    else if (s.mode !== "end") { if (s.appr) { const a = A.trainSeg(s.appr.trip, s.appr.x, null, 170, 1, 1); if (a) { const p = P(a[0], a[1], a[2], a[3]); if (p[0] > x0 - 20 && p[0] < x1 + 20 && p[1] > y0 - 20 && p[1] < y1 + 20) { const al = .5 * vk(p[0], p[1], 11); bullet(g, p[0], p[1], s.leg, ph ? 7 : 8, al, ink, bg); marks.push({ kind: "appr", p, r: (ph ? 7 : 8) + 2.5, a: al, track: A.dbgTrain ? A.trackPx(s.appr.trip, s.appr.x, P) : null }); mark.push([p[0] - 14, p[1] - 14, p[0] + 14, p[1] + 14]); } } }
      let p = P(s.x, s.y); if (s.walking) { const w = walks.find(q => q.i === cur - 1); if (w) { const t = s.wu, u = 1 - t; p = [u * u * w.a.p[0] + 2 * u * t * w.ctl[0] + t * t * w.b.p[0], u * u * w.a.p[1] + 2 * u * t * w.ctl[1] + t * t * w.b.p[1]]; } }   // on foot: on the drawn walk
      A.rideYou = p; g.save(); g.globalAlpha = vk(p[0], p[1], 13); marks.push({ kind: "you", p, r: 13, a: g.globalAlpha }); if (!s.walking) { const k = g.globalAlpha; g.globalAlpha = .55; g.lineWidth = 1.5; g.strokeStyle = ink; g.globalAlpha = .55 * k; g.beginPath(); g.arc(p[0], p[1], 12, 0, 7); g.stroke(); g.globalAlpha = k; } g.beginPath(); g.arc(p[0], p[1], 6, 0, 7); g.fillStyle = bg; g.fill(); g.beginPath(); g.arc(p[0], p[1], 4.4, 0, 7); g.fillStyle = ink; g.fill(); g.restore(); mark.push([p[0] - 14, p[1] - 14, p[0] + 14, p[1] + 14]); }
    // the names: the next stop first, then the end, the walk, where you got on, the rest; never over the way, a dot, the train or each other
    const nm = q => D.stops[q.s][1], items = [], seen = new Set(), add = (key, text, p, pri, o = {}) => { if (seen.has(key)) return; seen.add(key); items.push({ key, text, p, pri, ...o }); };
    if (nx) add("k" + nx.k, nm(nx), nx.p, 0, { bold: true, r: 8 });
    if (nx && s.mode !== "end") { const n2 = stops[stops.indexOf(nx) + 1]; if (n2 && n2.li === nx.li) add("k" + n2.k, nm(n2), n2.p, .5, { r: 6 }); const c0 = s.mode === "run" ? stops.find(q => q.li === cur && q.i === rel) : null; if (c0) add("k" + c0.k, nm(c0), c0.p, .7, { r: 6, faint: true }); }
    const end = stops[stops.length - 1]; add("k" + end.k, nm(end), end.p, 1, { r: 7 });
    const whole = f.whole || s.mode === "end" || performance.now() - f.born < (A.calm ? 0 : 2400) && !f.seek;
    for (const w of walks) { if (!whole && (cur > w.i + 1 || cur === w.i + 1 && s.mode !== "change")) continue; add("w" + w.i, T.walkLbl(nm(w.a), nm(w.b), Math.max(1, Math.round(w.w.c / 60)), w.w.in, ph), w.apex, s.mode === "change" && cur === w.i + 1 ? .2 : 1.5, { r: 6, walk: true }); seen.add("k" + w.a.k); seen.add("k" + w.b.k); }   // the walk you are on: named first
    add("k" + stops[0].k, nm(stops[0]), stops[0].p, 2, { r: 7, faint: stops[0].done });
    for (const q of stops) if (q.first || q.last) add("k" + q.k, nm(q), q.p, 2.5, { r: 7, faint: q.done });
    for (const q of stops) add("k" + q.k, nm(q), q.p, q.done ? 5 + q.li + q.i * .01 : 3 + q.li + q.i * .01, { r: 5, faint: q.done });
    items.sort((a, b) => a.pri - b.pri);
    const soft = A.labels.lines(view), placed = [], lastL = f.lab ||= new Map(), A8 = [0, Math.PI, -Math.PI / 2, Math.PI / 2, -Math.PI / 4, Math.PI / 4, -3 * Math.PI / 4, 3 * Math.PI / 4];
    g.save(); g.lineJoin = "round"; g.textAlign = "left"; g.textBaseline = "alphabetic";
    for (const it of items) { g.font = `${it.bold ? "bold " : ""}${fs}px ${FONT()}`; const ln = it.text.split("\n"), tw = Math.max(...ln.map(t => g.measureText(t).width)), h = (fs + 3) * ln.length; let best = null, bc = 1e9;
      // the walk's name, if it finds no room off the way, may cross it
      for (let pass = 0; pass < (it.walk ? 2 : 1) && !best; pass++) for (let ring = 0; ring < (pass ? 5 : 3); ring++) for (let ai = 0; ai < 8; ai++) { const an = A8[ai], c = Math.cos(an), sn = Math.sin(an), d = it.r + 4 + ring * 18, px = it.p[0] + c * d, py = it.p[1] + sn * d, bx0 = c > .35 ? px : c < -.35 ? px - tw : px - tw / 2, bx = pass ? Math.max(x0 + 6, Math.min(x1 - 6 - tw, bx0)) : bx0, by = sn > .35 ? py : sn < -.35 ? py - h : py - h / 2, b = [bx - 2, by - 1, bx + tw + 2, by + h + 1];
        if (b[0] < x0 + 4 || b[2] > x1 - 4 || b[1] < y0 + 4 || b[3] > y1 - 4) continue; if (placed.some(q => overlap(q.b, b)) || boxes.some(q => overlap(q, b)) || mark.some(q => overlap(q, b)) || dots.some(q => overlap(q, b))) continue;
        let hard = false; if (!pass) for (let i = 0; i < segs.length && !hard; i += 4) hard = segHit(b, segs[i], segs[i + 1], segs[i + 2], segs[i + 3]); if (hard) continue;
        let n = 0; for (let i = 0; i < soft.length; i += 4) if (segHit(b, soft[i], soft[i + 1], soft[i + 2], soft[i + 3])) n++; if (n && it.pri >= 3) continue;   // a plain stop: only where it touches no line at all
        const cost = n * 1.2 + ai * .15 + ring * 2 - (lastL.get(it.key) === ring * 8 + ai ? 1.5 : 0); if (cost < bc) { bc = cost; best = { b, ring, ai, tx: bx, ty: by + fs - 1, px, py }; } }
      if (!best) { if (it.pri >= 3) continue; else continue; } placed.push({ ...it, ...best }); lastL.set(it.key, best.ring * 8 + best.ai); }
    for (const q of placed) { g.globalAlpha = q.faint ? .5 : 1; if (q.ring) { g.strokeStyle = ink; g.lineWidth = .9; g.beginPath(); const c = Math.cos(A8[q.ai]), sn = Math.sin(A8[q.ai]); g.moveTo(q.p[0] + c * (q.r + 1), q.p[1] + sn * (q.r + 1)); g.lineTo(q.px, q.py); g.stroke(); }
      g.font = `${q.bold ? "bold " : ""}${fs}px ${FONT()}`; g.strokeStyle = land; g.lineWidth = 4; g.fillStyle = ink; q.text.split("\n").forEach((t, i) => { g.strokeText(t, q.tx, q.ty + i * (fs + 3)); g.fillText(t, q.tx, q.ty + i * (fs + 3)); }); }
    g.restore(); A.rideDbg = { stops: stops.length, segs: segs.length / 4, items: items.length, p0: stops[0]?.p, nx: nx?.p, view, soft: soft.length / 4, mark, dots: dots.length }; A.ridePlaced = placed.map(q => ({ key: q.key, text: q.text, b: q.b }));
  }
  // ---------- small things drawn over the map
  ui.over = (g, ink, pal, FONT) => {
    if (S.follow?.race && A.legStops) { const sl = A.G.cam.slot; for (const l of S.follow.race.legs) for (const q of A.legStops(l)) { const c = A.G.project(q[0] + q[2] * sl, q[1] + q[3] * sl); g.beginPath(); g.arc(c[0], c[1], 3.6, 0, 7); g.fillStyle = `rgb(${pal.dotFill.map(v => v * 255 | 0)})`; g.fill(); g.lineWidth = 1.6; g.strokeStyle = ink; g.stroke(); } for (const r of S.follow.race.trips) { const p = A.trainSeg(r.trip, A.raceX(r, S.m * 60), null, 170, 1, 1, r.side); if (!p) continue; const sl = A.G.cam.slot, q = A.G.project(p[0] + p[2] * sl, p[1] + p[3] * sl), n = A.routeName(D.patRoute[D.tripPat[r.trip]]); g.font = `bold 21px ${FONT()}`; g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = `rgb(${pal.land.map(v => v * 255 | 0)})`; g.lineWidth = 5; g.fillStyle = ink; const x = q[0] + (r.side > 0 ? 18 : -18); g.strokeText(n, x, q[1] + 6); g.fillText(n, x, q[1] + 6); g.fillStyle = "#" + D.routes[D.patRoute[D.tripPat[r.trip]]][2]; g.fillRect(x - 7, q[1] + 10, 14, 3); } g.textAlign = "left"; }
    if (S.follow?.legs && !S.follow.race) rideOver(g, ink, pal, FONT);
    ui.moreOver?.(g, ink, pal, FONT);
  };
  ui.start = (restored) => { ui.words(); if (S.seed) { ui.gameOpen(S.seed); return; } if (S.step) { const n = S.step, d = S.dest, e = S.alt, m = S.m; if (n > 1) L.s1 = true; ui.goStep(n); if (n > 1 && d >= 0) { S.dest = d; S.alt = e; if (n === 2) ui.route(); if (n === 5) routes5(); ui.render(); A.recentre(true); } else if (n === 1 && restored) { L.s1 = false; S.m = m; ui.render(); } return; } if (S.dest >= 0) { S.tool = "to"; core.solve(); ui.route(); } ui.render(); A.recentre(true); };
  initMore(A, core, ui);
}
