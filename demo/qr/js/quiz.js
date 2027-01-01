import { el, vib } from "./util.js?v=5a9f3ed6";
import { encode } from "./core.js?v=5a9f3ed6";
import { decodeImage, threshold } from "./decode.js?v=5a9f3ed6";
import { Print, rng, coffeeShapes } from "./damage.js?v=5a9f3ed6";
import { bracket, GREEN } from "./draw.js?v=5a9f3ed6";
import { Level } from "./level.js?v=5a9f3ed6";
import { play } from "./sound.js?v=5a9f3ed6";
import { T as DICT } from "./i18n.js?v=5a9f3ed6";
import { once } from "./track.js?v=5a9f3ed6";
/* Six places you meet a code (the last one, a mail asking you to scan, after FTC 2023-12-06 and FBI IC3 2022-01-18). Every picture is drawn, then given to the page's own reader as it is. */
const K = "#161817", TAU = Math.PI * 2;
function code(c, e, s, { quiet = 4, paper = "#f7f7f3", ink = K, over = null, mod = null } = {}) { // a printed code centred at 0,0; s = width of the code without margin
  const u = s / e.n, q = quiet * u; if (paper) { c.fillStyle = paper; c.fillRect(-s / 2 - q, -s / 2 - q, s + 2 * q, s + 2 * q); } c.fillStyle = ink; for (let k = 0; k < e.n * e.n; k++) if (e.modules[k]) c.fillRect(-s / 2 + k % e.n * u, -s / 2 + Math.floor(k / e.n) * u, u * 1.03, u * 1.03); over?.(u);
}
const place = (c, x, y, a, f) => { c.save(); c.translate(x, y); c.rotate(a); f(); c.restore(); };
function shadow(c, w, h, d = .012, a = .3) { for (let i = 5; i > 0; i--) { c.fillStyle = `rgba(0,0,0,${a / 5})`; c.fillRect(-w / 2 + d - i * .003, -h / 2 + d * 1.4 - i * .003, w + i * .006, h + i * .006); } }
function wood(c, base, dark, seed) { c.fillStyle = base; c.fillRect(0, 0, 1, 1); const R = rng(seed); for (let p = 0; p < 5; p++) { const y = p / 5; c.fillStyle = `rgba(0,0,0,${R() * .1})`; c.fillRect(0, y, 1, .2); c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(0, y, 1, .003); for (let i = 0; i < 26; i++) { const yy = y + R() * .2, a = .03 + R() * .09; c.strokeStyle = R() < .6 ? `rgba(${dark},${a})` : `rgba(255,235,205,${a * .6})`; c.lineWidth = .001 + R() * .003; c.beginPath(); c.moveTo(0, yy); const k = R() * .012; c.bezierCurveTo(.3, yy + k, .6, yy - k, 1, yy + k * .6); c.stroke(); } } }
export const SCENES = [
  { id: "coffee", want: true, draw(c, e) { wood(c, "#7b5a3c", "40,22,8", 5); place(c, .5, .5, -.09, () => { shadow(c, .8, .8); code(c, e, .58, { quiet: 4.6 }); }); c.save(); c.globalCompositeOperation = "multiply"; for (const [o, al] of [[{ seed: 41, x: .58, y: .62, r: .1 }, 1], [{ seed: 9, x: .44, y: .52, r: .075 }, .9]]) { const S = coffeeShapes(o); c.globalAlpha = al; for (const s of S) { c.beginPath(); s.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = "#dcbd93"; c.fill(); c.strokeStyle = "rgba(90,48,16,.5)"; c.lineWidth = .004; c.stroke(); } } c.restore(); place(c, .93, .07, 0, () => { c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(.012, .02, .125, 0, TAU); c.fill(); c.fillStyle = "#e9e6df"; c.beginPath(); c.arc(0, 0, .125, 0, TAU); c.fill(); c.fillStyle = "#cfcac0"; c.beginPath(); c.arc(0, 0, .106, 0, TAU); c.fill(); c.fillStyle = "#3a2112"; c.beginPath(); c.arc(0, 0, .094, 0, TAU); c.fill(); c.strokeStyle = "rgba(255,220,180,.25)"; c.lineWidth = .006; c.beginPath(); c.arc(0, 0, .07, 3.4, 4.6); c.stroke(); }); } },
  { id: "crop", want: false, draw(c, e) { const g = c.createLinearGradient(0, 0, 1, 1); g.addColorStop(0, "#22303a"); g.addColorStop(1, "#141c22"); c.fillStyle = g; c.fillRect(0, 0, 1, 1); c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = .003; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(1.05, -.05, .25 + i * .13, 0, TAU); c.stroke(); } place(c, .5, .5, 0, () => code(c, e, .62, { quiet: 0 })); } },
  { id: "logo", want: true, draw(c, e) { c.fillStyle = "#b9c4bd"; c.fillRect(0, 0, 1, 1); c.fillStyle = "#aab6ae"; c.fillRect(0, .78, 1, .22); place(c, .5, .47, .03, () => { shadow(c, .82, .82, .016); code(c, e, .62, { quiet: 4, over: () => { c.fillStyle = "#f7f7f3"; c.beginPath(); c.arc(0, 0, .1, 0, TAU); c.fill(); c.fillStyle = "#8c2f26"; c.beginPath(); c.arc(0, 0, .086, 0, TAU); c.fill(); c.strokeStyle = "#f7f7f3"; c.lineWidth = .007; c.lineCap = "round"; c.beginPath(); c.arc(0, -.006, .043, .12, Math.PI - .12); c.stroke(); c.beginPath(); c.moveTo(-.052, 0); c.lineTo(.052, 0); c.stroke(); for (const d of [-.022, 0, .022]) { c.beginPath(); c.moveTo(d, -.016); c.quadraticCurveTo(d + .012, -.032, d, -.05); c.stroke(); } } }); }); } },
  { id: "glare", want: false, draw(c, e) { wood(c, "#5c4433", "20,10,4", 12); place(c, .5, .52, .05, () => { shadow(c, .84, .84); code(c, e, .6, { quiet: 4.6, paper: "#efece2" }); c.save(); c.beginPath(); c.rect(-.41, -.41, .82, .82); c.clip(); c.rotate(-.5); const g = c.createRadialGradient(.11, -.36, 0, .11, -.36, .27); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.62, "rgba(255,255,255,.99)"); g.addColorStop(.8, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = .004; c.strokeRect(-.405, -.405, .81, .81); }); } },
  { id: "turn", want: true, draw(c, e) { c.fillStyle = "#8d9490"; c.fillRect(0, 0, 1, 1); const R = rng(3); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${R() < .5 ? "0,0,0" : "255,255,255"},${R() * .05})`; c.fillRect(R(), R(), .004, .004); } c.save(); c.translate(.5, .5); c.transform(1, .1, -.16, .86, 0, 0); c.rotate(2.75); shadow(c, .76, .76, -.02); code(c, e, .56, { quiet: 4 }); c.restore(); } },
  { id: "email", want: true, hold: true, text: "https://example.com/verify", draw(c, e, m, o = {}) { // o.near: a phone, so come closer to the mail // a laptop screen with a mail open, photographed; a phone held up to scan it
    const R = rng(21), k = o.near ? 1.3 : 1, sans = "Host, NotoQR, 'PingFang SC', 'Noto Sans SC', sans-serif", tx = (s, x, y, z, w = 400, col = "#2b2f36", max = 0) => { c.save(); c.font = `${w} 1px ${sans}`; c.translate(x, y); c.scale(z, z); c.fillStyle = col; let t = s; if (max) while (t.length > 1 && c.measureText(t).width * z > max) t = t.slice(0, -2) + "…"; c.fillText(t, 0, 0); c.restore(); };
    const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    if (o.near) { c.save(); c.translate(.5, .5); c.scale(1.45, 1.45); c.translate(-.57, -.385); }
    { const g = c.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, "#3b3833"); g.addColorStop(.7, "#26241f"); g.addColorStop(1, "#1c1a17"); c.fillStyle = g; c.fillRect(0, 0, 1, 1); }
    c.save(); c.beginPath(); c.rect(0, .83, 1, .17); c.clip(); wood(c, "#6e5038", "36,20,8", 8); c.restore();
    c.save(); c.translate(.5, .43); c.rotate(-.025); c.transform(1, .012, -.03, 1, 0, 0);
    { const g = c.createLinearGradient(0, .36, 0, .43); g.addColorStop(0, "#c7cacd"); g.addColorStop(1, "#8f9397"); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.moveTo(-.5, .41); c.lineTo(.5, .41); c.lineTo(.56, .47); c.lineTo(-.56, .47); c.fill(); c.fillStyle = g; c.beginPath(); c.moveTo(-.47, .37); c.lineTo(.47, .37); c.lineTo(.53, .43); c.lineTo(-.53, .43); c.closePath(); c.fill(); }
    c.fillStyle = "#121314"; rr(-.47, -.42, .94, .8, .025); c.fill(); c.fillStyle = "#0a0a0b"; c.beginPath(); c.arc(0, -.405, .005, 0, TAU); c.fill();
    const X0 = -.44, Y0 = -.39, SW = .88, SH = .74; c.save(); rr(X0, Y0, SW, SH, .006); c.clip(); c.fillStyle = "#f3f4f6"; c.fillRect(X0, Y0, SW, SH);
    c.fillStyle = "#e2e4e8"; c.fillRect(X0, Y0, SW, .04); for (const [k, col] of [[0, "#c9ccd1"], [1, "#c9ccd1"], [2, "#c9ccd1"]]) { c.fillStyle = col; c.beginPath(); c.arc(X0 + .02 + k * .018, Y0 + .02, .0055, 0, TAU); c.fill(); }
    tx(m.app, X0 + .38, Y0 + .027, .018, 500, "#6a707a");
    c.fillStyle = "#e9ebef"; c.fillRect(X0, Y0 + .04, .2, SH - .04); c.fillStyle = "#d5dae3"; c.fillRect(X0, Y0 + .1, .2, .075);
    for (let k = 0; k < 7; k++) { const y = Y0 + .06 + k * .075; c.fillStyle = k === 0 ? "#57606c" : "#a3a9b2"; c.fillRect(X0 + .02, y + .012, .09 + R() * .05, .009); c.fillStyle = "#bfc4cb"; c.fillRect(X0 + .02, y + .033, .12 + R() * .04, .007); c.fillRect(X0 + .02, y + .048, .08 + R() * .06, .007); }
    const PX = X0 + .22; c.fillStyle = "#fff"; c.fillRect(PX, Y0 + .04, SW - .22, SH - .04);
    c.fillStyle = "#5b6b4e"; c.beginPath(); c.arc(PX + .045, Y0 + .085, .021, 0, TAU); c.fill(); tx("P", PX + .037, Y0 + .093, .025, 700, "#fff");
    tx(m.from, PX + .075, Y0 + .08, .019, 600, "#22262c", .44); tx(m.addr, PX + .075, Y0 + .102, .015 * k, 400, "#7b818b", .44); tx(m.when, PX + .55, Y0 + .08, .014, 400, "#8a9099");
    tx(m.subj, PX + .03, Y0 + .155, o.near ? .027 : .024, 700, "#14171b", .6); tx(m.l1, PX + .03, Y0 + .19 + .005 * k, .0165 * k, 400, "#3a3f47", .6); tx(m.l2, PX + .03, Y0 + .2 + .018 * k, .0165 * k, 400, "#3a3f47", .6);
    place(c, PX + .19, Y0 + .4, 0, () => code(c, e, .25, { quiet: 2.2, paper: "#fff", ink: "#101215" })); tx(m.cta, PX + .345, Y0 + .38, .02, 600, "#14171b", .26); tx(m.cta2, PX + .345, Y0 + .405, .0155 * k, 400, "#5b616b", .26);
    for (let k = 0; k < 3; k++) { c.fillStyle = "#e3e6ea"; c.fillRect(PX + .03, Y0 + .6 + k * .022, .5 - k * .12, .008); }
    { const g = c.createLinearGradient(X0, Y0, X0 + SW, Y0 + SH); g.addColorStop(0, "rgba(255,255,255,.07)"); g.addColorStop(.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.08)"); c.fillStyle = g; c.fillRect(X0, Y0, SW, SH); }
    c.restore(); c.restore(); if (o.near) c.restore();
    c.save(); if (o.near) { c.translate(.89, .95); c.scale(.82, .82); } else c.translate(.84, .8); c.rotate(-.2);
    c.fillStyle = "rgba(0,0,0,.35)"; rr(-.12, -.21, .25, .45, .035); c.fill();
    c.fillStyle = "#b98a6c"; c.beginPath(); c.ellipse(.09, .16, .09, .16, -.15, 0, TAU); c.fill();
    c.fillStyle = "#202224"; rr(-.13, -.23, .24, .46, .032); c.fill(); c.strokeStyle = "#55595e"; c.lineWidth = .003; c.stroke();
    c.save(); rr(-.118, -.218, .216, .436, .025); c.clip(); { const g = c.createLinearGradient(0, -.22, 0, .22); g.addColorStop(0, "#d9dde2"); g.addColorStop(1, "#aeb4bb"); c.fillStyle = g; c.fillRect(-.12, -.22, .22, .44); }
    c.filter = "blur(.9px)"; c.fillStyle = "#f4f5f7"; c.fillRect(-.11, -.16, .2, .26); c.fillStyle = "#c4c9d0"; for (let k = 0; k < 5; k++) c.fillRect(-.1, -.15 + k * .02, .08 + (k % 2) * .05, .006); c.filter = "none"; { const k = c.getTransform(), px = Math.hypot(k.a, k.b); c.filter = `blur(${(px * .0022).toFixed(2)}px)`; place(c, -.025, .005, .02, () => code(c, e, .085, { quiet: 1, paper: "#f4f5f7", ink: "#2c3036" })); c.filter = "none"; c.fillStyle = "rgba(244,245,247,.25)"; c.fillRect(-.07, -.04, .09, .09); }
    c.strokeStyle = "#f2c230"; c.lineWidth = .004; for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = -.025 + sx * .05, y = .005 + sy * .05; c.beginPath(); c.moveTo(x, y - sy * .018); c.lineTo(x, y); c.lineTo(x - sx * .018, y); c.stroke(); }
    c.fillStyle = "#fff"; c.beginPath(); c.arc(-.01, .17, .022, 0, TAU); c.fill(); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = .003; c.beginPath(); c.arc(-.01, .17, .028, 0, TAU); c.stroke(); c.restore();
    { c.save(); c.translate(-.13, .09); c.rotate(.5); const g = c.createLinearGradient(-.03, 0, .03, 0); g.addColorStop(0, "#a8775b"); g.addColorStop(.6, "#c99a7c"); g.addColorStop(1, "#b5866a"); c.fillStyle = "rgba(0,0,0,.25)"; rr(-.024, -.085, .056, .2, .028); c.fill(); c.fillStyle = g; rr(-.028, -.09, .056, .2, .028); c.fill(); c.fillStyle = "rgba(255,235,220,.5)"; rr(-.017, -.083, .034, .045, .016); c.fill(); c.restore(); }
    c.restore();
    { const g = c.createRadialGradient(.5, .45, .3, .5, .5, .8); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.35)"); c.fillStyle = g; c.fillRect(0, 0, 1, 1); }
    for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${R() < .5 ? "0,0,0" : "255,255,255"},${R() * .04})`; c.fillRect(R(), R(), .003, .003); } } },
];
export function sceneImage(i, text, W = 420, canvas = document.createElement("canvas"), lang = "en", near = false) { canvas.width = canvas.height = W; const c = canvas.getContext("2d", { willReadFrequently: true }); c.setTransform(W, 0, 0, W, 0, 0); SCENES[i].draw(c, encode(SCENES[i].text || text, "H", { byte: true }), DICT[lang].quiz.mail, { near }); const d = c.getImageData(0, 0, W, W).data, g = new Uint8Array(W * W); for (let k = 0, j = 0; k < g.length; k++, j += 4) g[k] = d[j] * .299 + d[j + 1] * .587 + d[j + 2] * .114; return [g, W, canvas]; }
export class Quiz extends Level {
  constructor(S) { super(S, "quiz"); }
  start() { this.i = 0; this.right = 0; this.answers = []; this.open(0); this.S.over.style.cursor = "default"; }
  open(i) { this.i = i; this.guess = null; this.told = false; this.r = null; this.near = innerWidth < 600; const tx = SCENES[i].text || this.S.T.ruin.def; const [g, W] = sceneImage(i, tx, 420, undefined, this.S.lang, this.near); const r = decodeImage(g, W, W); this.verdict = r.stage === "ok" && r.text === tx; this.res = r; this.W = W; this.S.paint(); this.S.mark(); }
  words() { if (this.e0 !== this.S.T.ruin.def) { this.e0 = this.S.T.ruin.def; if (this.guess === null) this.open(this.i); } super.words(); }
  draw(c) { SCENES[this.i].draw(c, encode(SCENES[this.i].text || this.S.T.ruin.def, "H", { byte: true }), this.T.mail, { near: this.near }); }
  marks(c) {
    const t = performance.now() - (this.at || 0); if (this.guess === null) return; if (t < 900) { const y = (t / 900); c.fillStyle = "rgba(0,200,130,.9)"; c.fillRect(0, y - .002, 1, .004); const g = c.createLinearGradient(0, y - .14, 0, y); g.addColorStop(0, "rgba(0,200,130,0)"); g.addColorStop(1, "rgba(0,200,130,.28)"); c.fillStyle = g; c.fillRect(0, y - .14, 1, .14); return; }
    if (this.verdict && this.res.three) { const s = this.res.three, u = Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y) / 18 / this.W, a = Math.atan2(s[1].y - s[0].y, s[1].x - s[0].x); s.forEach(f => bracket(c, (f.x + .5) / this.W, (f.y + .5) / this.W, u * 4.7, "#12d18c", .005, a)); } else if (!this.verdict) (this.res.finders || []).slice(0, 3).filter(f => f.k > 2).forEach(f => bracket(c, (f.x + .5) / this.W, (f.y + .5) / this.W, f.u * 4.7 / this.W, "#12d18c", .004));
  }
  tick(dt, now) { if (this.guess !== null && !this.told && now - this.at > 900) { this.told = true; const ok = this.guess === this.good, id = SCENES[this.i].id; once("answer_quiz", { scene: id, ok: ok ? "right" : "wrong" }, [id, ok ? "right" : "wrong"], id); if (ok) { this.right++; play.alive(); } else { play.dead(); vib(40); } this.build(); this.talk(); this.S.mark(); } if (this.guess !== null && !this.told) this.S.mark(); return false; }
  get good() { return SCENES[this.i].hold ? false : this.verdict; }
  answer(g) { if (this.guess !== null) return; this.guess = g; this.at = performance.now(); this.told = false; play.print(); this.S.mark(); this.build(); this.talk(); }
  controls() { this.box = el("div", {}); this.build(); return [this.box]; }
  build() {
    if (!this.box) return; const t = this.T, pay = SCENES[this.i].hold; this.box.className = "pick"; if (this.guess === null) this.box.replaceChildren(el("button", { type: "button", class: "choice", onclick: () => this.answer(true) }, pay ? t.pay : t.yes), el("button", { type: "button", class: "choice", onclick: () => this.answer(false) }, pay ? t.hold : t.no));
    else if (pay && this.told) this.box.replaceChildren(); else this.box.replaceChildren(el("p", { class: "mine" + (this.told && this.guess === this.good ? " ok" : "") }, !this.told ? t.trying : this.guess === this.good ? t.right : t.wrong));
  }
  sentence() { const t = this.T, s = t.scenes[SCENES[this.i].id]; if (!(this.guess !== null && this.told)) return s[0]; return SCENES[this.i].hold ? `<b>${this.guess === this.good ? t.rightPay : t.wrongPay}</b> ${s[1]}` : s[1]; }
  head() { const t = this.T, p = SCENES[this.i].hold; return this.guess === null || !this.told ? (p ? t.goalPay : t.goal) : p ? t.trap : this.verdict ? t.reads : t.fails; }
  talk() {
    const S = this.S, t = this.T, last = this.i === SCENES.length - 1; S.say(this.sentence(), { title: this.head(), kick: `${t.kick}  ${this.i + 1} / ${SCENES.length}`, won: this.told && this.good, dead: this.told && this.guess !== null && !this.good });
    if (this.guess === null || !this.told) S.next(""); else if (!last) S.next(t.next, () => { this.open(this.i + 1); this.build(); this.talk(); }, true); else { if (!this.won) { this.won = true; S.finish("quiz"); S.modes.end.score = [this.right, SCENES.length]; } S.next(S.T.next, () => S.go(S.after("quiz")), true); S.say(this.sentence() + `<small>${t.total(this.right, SCENES.length)}</small>`, { title: this.head(), kick: `${t.kick}  ${this.i + 1} / ${SCENES.length}`, won: this.good, dead: !this.good }); }
  }
  key(k) { if (k === "y" || k === "1") { this.answer(true); return true; } if (k === "n" || k === "2") { this.answer(false); return true; } return false; }
}
