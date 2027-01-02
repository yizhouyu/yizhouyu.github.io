import { Chapter } from "./chapter.js?v=04944aba";
import { el, ease, clamp } from "./util.js?v=04944aba";
import { text, line, squares, GREEN } from "./draw.js?v=04944aba";
import { INK, PAPER, QUIET } from "./damage.js?v=04944aba";
import { play } from "./sound.js?v=04944aba";
import { encode, maskBit } from "./core.js?v=04944aba";
import { sheetOf, ADDRESS, INKS, FADE, ORDER as KORDER } from "./kinds.js?v=04944aba";
const enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true });
// order inside a 2-wide column going up: right then left, biggest first
const SPOT = [[1, 3], [0, 3], [1, 2], [0, 2], [1, 1], [0, 1], [1, 0], [0, 0]];
// step "where": the whole code on the left, the chosen letter's squares drawn big on the right
const B = .66, BX = .025, BY = .17, BQ = 1, ZX = .845;
// "Read it yourself": 1 what every square is for (the four kinds) · 2 every 8 message squares are one letter, where they are · 3 change A into C · (then path.js)
export class Letter extends Chapter {
  constructor(S) { super(S, "letter", ["parts", "where", "c"], 0); this.noTicks = true; this.fit = 180; this.text = ADDRESS; this.lv = "H"; } // fit: the smallest sheet on a short phone (29 squares of 6 px)
  begin() {
    this.missed = false; this.cur = null; this.S.over.style.cursor = "pointer";
    if (this.name === "parts" || this.name === "where") { if (!this.sh || this.sh.e.text !== this.text || this.sh.e.level !== this.lv) this.sh = sheetOf(this.text, this.lv); this.pick = -1; this.hov = -1; this.sel = 0; this.moved = false; return; }
    this.bytes = this.name === "c" ? [65] : this.name === "small" ? [67] : this.own ? [...enc.encode(this.own)] : [65]; this.vis = this.bytes.map(b => bitsOf(b)); this.aim = this.name === "c" ? "C" : this.name === "small" ? "c" : "";
  }
  read(q) {
    const w = q?.get?.("w"); if (w) { try { this.own = [...decodeURIComponent(w)][0]; } catch { } }
    const t = q?.get?.("t"), l = (q?.get?.("l") || "H").toUpperCase(); this.lv = "LMQH".includes(l) && l.length === 1 ? l : "H"; this.text = ADDRESS;
    if (t) { try { const d = decodeURIComponent(t).slice(0, 120); if (d && encode(d, this.lv, { byte: true })) this.text = d; } catch { } }
  }
  extra() { return (this.name === "own" && this.own ? "&w=" + encodeURIComponent(this.own) : "") + (this.text !== ADDRESS ? "&t=" + encodeURIComponent(this.text) : "") + (this.lv !== "H" ? "&l=" + this.lv : ""); }
  get char() { try { const s = dec.decode(new Uint8Array(this.bytes)); return /[\p{C}]/u.test(s) ? "" : s; } catch { return ""; } }
  get wait() { return this.name === "c" ? (this.missed ? 1200 : 8000) : 2600; }
  get kind() { return this.hov >= 0 ? this.hov : this.pick; }
  /* ---- where things are on the sheet ---- */
  cellPos(k, f = [.5, .5]) { const n = this.sh.n, u = 1 / (n + 2 * (this.name === "where" ? BQ : QUIET)), q = this.name === "where" ? BQ : QUIET, x = ((k % n) + q + f[0]) * u, y = (Math.floor(k / n) + q + f[1]) * u; return this.name === "where" ? [BX + x * B, BY + y * B] : [x, y]; }
  cellAt(p) { const n = this.sh.n; let x = p[0], y = p[1], q = QUIET; if (this.name === "where") { x = (x - BX) / B; y = (y - BY) / B; q = BQ; } const i = Math.floor(x * (n + 2 * q)) - q, j = Math.floor(y * (n + 2 * q)) - q; return i >= 0 && j >= 0 && i < n && j < n ? j * n + i : -1; }
  near(p) { // the letter under a finger: the message square hit, else the closest one within a square and a half (they are small on a phone)
    const k = this.cellAt(p); if (k >= 0 && this.sh.of(k) >= 0) return this.sh.of(k); const n = this.sh.n, u = B / (n + 2 * BQ); let best = -1, bd = 1.5 * u;
    this.sh.letters.forEach((l, i) => l.cells.forEach(c => { const q = this.cellPos(c), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = i; } })); return best;
  }
  zoom() { // the chosen letter's squares, drawn big: one box per group of touching squares (a letter can come in two halves)
    const n = this.sh.n, cells = this.sh.letters[this.sel].cells, set = new Set(cells), seen = new Set(), groups = [];
    for (const c0 of cells) { if (seen.has(c0)) continue; const g = [], st = [c0]; seen.add(c0); while (st.length) { const c = st.pop(); g.push(c); for (const d of [c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1]) if (d >= 0 && set.has(d) && !seen.has(d)) { seen.add(d); st.push(d); } }
      const xs = g.map(k => k % n), ys = g.map(k => Math.floor(k / n)), x0 = Math.min(...xs), y0 = Math.min(...ys); groups.push({ x0, y0, w: Math.max(...xs) + 1 - x0, h: Math.max(...ys) + 1 - y0 }); }
    groups.sort((a, b) => a.y0 - b.y0 || b.x0 - a.x0); const gap = .05, W = Math.max(...groups.map(g => g.w)), H = groups.reduce((s, g) => s + g.h, 0), z = Math.min(.26 / W, (.42 - gap * (groups.length - 1)) / H, .105), tall = H * z + gap * (groups.length - 1);
    const ys = cells.map(k => this.cellPos(k)[1]), cy = (Math.min(...ys) + Math.max(...ys)) / 2; let y = clamp(cy - tall / 2, .06, .94 - tall - .22); const top = y;
    for (const g of groups) { g.zx = ZX - g.w * z / 2; g.zy = y; y += g.h * z + gap; }
    return { groups, z, top, bottom: top + tall, cells: set };
  }
  ghost() {
    if (this.ok.has(this.step)) return null;
    if (this.name === "parts") { if (this.pick >= 0) return null; /* the ring is explained only by the first sentence; once a kind is shown it would be a ring nobody mentions (2027-01-01) */ const k = this.sh.letters[Math.min(3, this.sh.letters.length - 1)].cells[2], p = this.cellPos(k); return [p, p]; }
    if (this.name === "where") { const L = this.sh.letters, k = L[Math.min(L.length - 1, Math.floor(L.length / 2))].cells[3], p = this.cellPos(k); return [p, p]; }
    const { u, x0, y0 } = this.geo(), p = [x0 + 1.5 * u, y0 + .5 * u]; return [p, p];
  }
  pass() { super.pass(); this.field?.classList.remove("later"); }
  words() { document.body.dataset.step = this.name; super.words(); }
  leave() { delete document.body.dataset.step; }
  controls() {
    const t = this.T;
    if (this.name === "parts") {
      const c = this.sh.counts, N = this.sh.n ** 2;
      this.keys = KORDER.map(k => el("button", { type: "button", class: "kind", "data-k": k, "aria-pressed": "false", style: `--d:${INKS[k][0]};--l:${INKS[k][1]}`, onclick: () => this.choose(k), onpointerenter: e => { if (e.pointerType === "mouse") { this.hov = k; this.show(); } }, onpointerleave: () => { if (this.hov >= 0) { this.hov = -1; this.show(); } } }, el("i", { "aria-hidden": "true" }), el("span", {}, t.kindName[k]), el("b", {}, String(c[k]))));
      return [el("div", { class: "kinds", role: "group", "aria-label": t.kindsLabel }, ...this.keys)];
    }
    if (this.name === "where") {
      this.row = el("div", { class: "msg pickrow", role: "group", "aria-label": t.lettersLabel }, ...this.sh.letters.map((l, i) => el("button", { type: "button", "aria-pressed": String(i === this.sel), onclick: () => this.choose(i) }, l.ch)));
      if (this.sh.letters.length > 24) this.row.classList.add("long");
      return [this.row];
    }
    const i = el("input", { id: "own", type: "text", maxlength: 4, autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": t.typeOne, placeholder: t.typeOne, oninput: e => { const ch = [...e.target.value].pop(); if (!ch) return; e.target.value = ch; this.own = ch; this.bytes = [...enc.encode(ch)].slice(0, 4); this.vis = this.bytes.map(() => Array(8).fill(0)); this.talk(); this.S.paint(); this.S.save(); play.dot(); } });
    i.value = this.own || ""; this.field = el("div", { class: "field" }, el("label", { for: "own" }, t.tryOwn), i); this.field.classList.toggle("later", !this.ok.has(this.step)); return [this.field];
  }
  choose(k) { // parts: a kind; where: a letter
    if (this.name === "parts") { this.pick = this.pick === k && this.ok.has(this.step) ? -1 : k; this.hov = -1; play.dot(); if (!this.ok.has(this.step) && k === 1) this.pass(); else this.talk(); this.show(); return; } // the question is "which hold the message": the tick comes with the message squares
    if (this.name === "where") { if (k === this.sel) return; this.sel = k; this.moved = true; play.dot(); if (!this.ok.has(this.step)) this.pass(); else this.talk(); this.show(); }
  }
  show() {
    if (this.name === "parts") { const s = this.kind; this.keys?.forEach(b => { const k = +b.dataset.k; b.setAttribute("aria-pressed", String(k === this.pick)); b.classList.toggle("dim", s >= 0 && k !== s); }); this.talk(); }
    if (this.name === "where") this.row?.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === this.sel)));
    this.S.paint(); this.S.mark();
  }
  geo() { const k = this.bytes.length, u = k === 1 ? .142 : k === 2 ? .1 : k === 3 ? .082 : .062, gap = u * .7, w = k * 2 * u + (k - 1) * gap, x0 = k === 1 ? .12 : .5 - w / 2, y0 = k === 1 ? .16 : .52; return { k, u, gap, x0, y0 }; }
  draw(c) {
    if (this.name === "parts") { const e = this.sh.e, K = this.sh.kinds, s = this.kind; squares(c, this.sh.n, (i, j, k) => { const d = e.modules[k] ? 0 : 1; return { color: s >= 0 && K[k] !== s ? FADE[d] : INKS[K[k]][d] }; }); return; }
    if (this.name === "where") {
      const e = this.sh.e, K = this.sh.kinds, Z = this.zoom(), n = this.sh.n;
      const rd = k => (K[k] ? e.modules[k] ^ (maskBit(e.mask, k % n, Math.floor(k / n)) ? 1 : 0) : e.modules[k]) ? 0 : 1; // as a phone reads it: the swap pattern undone
      c.save(); c.translate(BX, BY); c.scale(B, B); squares(c, n, (i, j, k) => { const d = rd(k); return Z.cells.has(k) ? { color: d ? "#ffffff" : INK } : K[k] === 1 ? { color: INKS[1][d] } : { color: FADE[d] }; }, BQ); c.restore();
      for (const g of Z.groups) for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const k = (g.y0 + j) * n + g.x0 + i, d = rd(k); c.fillStyle = Z.cells.has(k) ? (d ? "#ffffff" : INK) : K[k] === 1 ? INKS[1][d] : FADE[d]; c.fillRect(g.zx + i * Z.z, g.zy + j * Z.z, Z.z + .0006, Z.z + .0006); }
      const L = this.sh.letters[this.sel]; text(c, L.ch, ZX, Z.bottom + .12, .17, { weight: 300 }); return;
    }
    const { k, u, gap, x0, y0 } = this.geo(), ch = this.char;
    for (let b = 0; b < k; b++) SPOT.forEach(([i, j], q) => {
      const x = x0 + b * (2 * u + gap) + i * u, y = y0 + j * u, v = this.vis[b][q], w = 128 >> q, p = u * .035; c.strokeStyle = "rgba(22,24,23,.3)"; c.lineWidth = .0016; c.strokeRect(x + p, y + p, u - 2 * p, u - 2 * p);
      if (v > .01) { c.fillStyle = INK; const s = (u - 2 * p) * v; c.fillRect(x + u / 2 - s / 2, y + u / 2 - s / 2, s, s); }
    });
    const g = ch || "–"; if (k === 1) text(c, g, .7, .45, .44, { weight: 300 }); else text(c, g, .5, .27, .34, { weight: 300 });
  }
  sum(b) { const on = SPOT.map((_, q) => 128 >> q).filter(w => b & w); return on.length ? on.join(" + ") + (on.length > 1 ? " = " + b : "") : "0"; }
  tick(dt) { if (this.name !== "c" || !this.vis) return false; let mv = false; this.bytes.forEach((b, i) => bitsOf(b).forEach((t, q) => { const d = t - this.vis[i][q]; if (Math.abs(d) > .004) { this.vis[i][q] += d * Math.min(1, dt / 70); mv = true; } else if (d) { this.vis[i][q] = t; mv = true; } })); return mv; }
  hit(p) { const { k, u, gap, x0, y0 } = this.geo(); for (let b = 0; b < k; b++) for (let q = 0; q < 8; q++) { const x = x0 + b * (2 * u + gap) + SPOT[q][0] * u, y = y0 + SPOT[q][1] * u; if (p[0] >= x && p[0] < x + u && p[1] >= y && p[1] < y + u) return [b, q]; } return null; }
  toggle(b, q) { this.bytes[b] ^= 128 >> q; play.dot(); if (this.char !== this.aim) this.missed = true; this.S.paint(); if (!this.ok.has(this.step) && this.char === this.aim) { this.pass(); } else if (this.ok.has(this.step)) { this.own = this.char || this.own; const i = document.getElementById("own"); if (i && this.char) i.value = this.char; this.talk(); this.S.save(); } else this.talk(); }
  down(p) {
    if (this.name === "parts") { const k = this.cellAt(p); if (k >= 0) this.choose(this.sh.kinds[k]); return; }
    if (this.name === "where") { const i = this.near(p); if (i >= 0) this.choose(i); return; }
    const h = this.hit(p); if (h) this.toggle(...h);
  }
  hover(p, e) {
    if (this.name === "parts") { const k = p ? this.cellAt(p) : -1, v = k >= 0 && e?.pointerType === "mouse" ? this.sh.kinds[k] : -1; this.S.over.style.cursor = k >= 0 ? "pointer" : "default"; if (v !== this.hov) { this.hov = v; this.show(); } return; }
    if (this.name === "where") { this.S.over.style.cursor = p && this.near(p) >= 0 ? "pointer" : "default"; return; }
    this.S.over.style.cursor = p && this.hit(p) ? "pointer" : "default";
  }
  marks(c) {
    if (this.name === "parts") return;
    if (this.name === "where") {
      const n = this.sh.n, Z = this.zoom(), u = B / (n + 2 * BQ), w = Math.max(2.5 / this.S.size, .004), set = Z.cells; c.strokeStyle = GREEN; c.lineWidth = w; c.lineCap = "square"; c.beginPath();
      for (const k of set) { const [x, y] = this.cellPos(k, [0, 0]), i = k % n, j = Math.floor(k / n); if (j === 0 || !set.has(k - n)) { c.moveTo(x, y); c.lineTo(x + u, y); } if (!set.has(k + n)) { c.moveTo(x, y + u); c.lineTo(x + u, y + u); } if (i === 0 || !set.has(k - 1)) { c.moveTo(x, y); c.lineTo(x, y + u); } if (i === n - 1 || !set.has(k + 1)) { c.moveTo(x + u, y); c.lineTo(x + u, y + u); } }
      c.stroke(); c.lineCap = "butt";
      for (const g of Z.groups) { const a = this.cellPos(g.y0 * n + g.x0, [0, 0]), bx = a[0] + g.w * u, zw = g.w * Z.z, zh = g.h * Z.z; c.strokeStyle = GREEN; c.lineWidth = w; c.strokeRect(g.zx, g.zy, zw, zh);
        c.globalAlpha = .55; c.lineWidth = w * .6; c.beginPath(); c.moveTo(bx, a[1]); c.lineTo(g.zx, g.zy); c.moveTo(bx, a[1] + g.h * u); c.lineTo(g.zx, g.zy + zh); c.stroke(); c.globalAlpha = 1;
        c.strokeStyle = "rgba(22,24,23,.22)"; c.lineWidth = w * .5; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (set.has((g.y0 + j) * n + g.x0 + i)) c.strokeRect(g.zx + i * Z.z, g.zy + j * Z.z, Z.z, Z.z); 
        const e = this.sh.e, L = this.sh.letters[this.sel].cells; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const k = (g.y0 + j) * n + g.x0 + i, q = L.indexOf(k); if (q < 0 || L.length > 8) continue; const on = e.modules[k] ^ (maskBit(e.mask, k % n, Math.floor(k / n)) ? 1 : 0); text(c, String(128 >> q), g.zx + (i + .5) * Z.z, g.zy + (j + .5) * Z.z, Z.z * .3, { color: on ? "#f7f7f3" : "#6b716e", weight: 400 }); } }
      return;
    }
    const { k, u, gap, x0, y0 } = this.geo();
    if (k < 3) for (let b = 0; b < k; b++) SPOT.forEach(([i, j], q) => text(c, String(128 >> q), x0 + b * (2 * u + gap) + (i + .5) * u, y0 + (j + .5) * u, u * .2, { color: this.vis[b][q] > .5 ? "#f7f7f3" : "#6b716e", weight: 400 }));
    const sum = k === 1 ? this.sum(this.bytes[0]) : this.bytes.join("  ·  ");
    const fs = k === 1 ? Math.min(.036, .9 / (sum.length * .56)) : .04; text(c, sum, .5, .89, fs, { weight: 400, color: "#3a3f3c" });
    if (this.aim && k === 1 && this.ok.has(this.step) === false) text(c, "→ " + this.aim, .7, .72, .05, { color: "#00714a", weight: 400 });
    if (this.cur != null) { const [i, j] = SPOT[this.cur]; c.strokeStyle = GREEN; c.lineWidth = .004; c.strokeRect(x0 + i * u, y0 + j * u, u, u); }
  }
  key(k) {
    const step = k === "ArrowRight" || k === "ArrowDown" ? 1 : k === "ArrowLeft" || k === "ArrowUp" ? -1 : 0;
    if (this.name === "parts") { if (!step) return false; const i = KORDER.indexOf(this.pick); this.choose(KORDER[(i + step + 4 + (i < 0 && step < 0 ? 1 : 0)) % 4]); return true; }
    if (this.name === "where") { if (!step) return false; const L = this.sh.letters.length; this.choose((this.sel + step + L) % L); return true; }
    if (/^Arrow/.test(k)) { this.cur = ((this.cur ?? -1) + (k === "ArrowRight" || k === "ArrowDown" ? 1 : 7)) % 8; this.S.mark(); return true; } if ((k === " " || k === "Enter") && this.cur != null && document.activeElement?.tagName !== "BUTTON") { this.toggle(0, this.cur); return true; } return false;
  }
  sentence() {
    const t = this.T;
    if (this.name === "parts") return this.partSay(this.kind);
    if (this.name === "where") return this.whereText(this.sel, this.ok.has(this.step));
    if (this.ok.has(this.step)) { if (!this.own && this.char === "C") return t.done.c; const ch = this.char; return ch ? (this.bytes.length > 1 ? t.many(ch, this.bytes.length) : t.one(ch, this.bytes[0])) : t.none; }
    if (!this.ok.has(this.step) && this.char !== (this.name === "c" ? "A" : "C")) return t.now(this.char || "–") + " " + t.do[this.name]; return null;
  }
  // every sentence the step can show, for the room the phone keeps for the longest one
  worst() {
    const t = this.T; if (this.name === "parts") return [-1, 0, 1, 2, 3].map(s => this.partSay(s)); if (this.name === "where") return this.sh.letters.flatMap((_, i) => [this.whereText(i, false), this.whereText(i, true)]);
    return [t.do.c, t.done.c, t.now("C") + " " + t.do.c, t.one("é", 233), t.many("中", 3), t.none];
  }
  partSay(s) { const t = this.T; if (s < 0) return t.do.parts + `<small>${t.total(this.sh.n ** 2, this.sh.n)}</small>`; { const e = this.sh.e, c = this.sh.counts, L = this.sh.letters, ascii = L.every(l => l.cells.length === 8); return t.kindSay[s]({ n: c[s], N: e.n * e.n, text: e.text, letters: L.length, ascii, bytes: enc.encode(e.text).length, head: 4 + (e.version < 10 ? 8 : 16), small: e.version > 1, own: e.text !== ADDRESS, level: e.level, pct: Math.round(c[s] / (e.n * e.n) * 100) }); }
  }
  whereText(i, done) { const t = this.T, L = this.sh.letters, l = L[i], keep = this.sel; this.sel = i; const g = this.zoom().groups.length; this.sel = keep; return t.whereSay(l.ch, i, L.length, l.cells.length, done, g, L.every(x => x.cells.length === 8)); }
}
const bitsOf = b => SPOT.map((_, q) => b & (128 >> q) ? 1 : 0);
