// "Make your own map": a visitor's own map of where they (and one other person) have been.
// The whole map lives in the address, after the # (so it never reaches a server or the analytics), and a draft in this
// browser's storage. Nothing is uploaded, unless the site has short links (site.js shortLinks) and the visitor asks for one:
// see "short links" at the end of this file. No dependencies.
//
//   share link   <this page>/make/#m=1.<world>.<US>.<China>&a=<name>&b=<name>[&p=1]
//                1 is the version; p=1 means one person; a and b are the two names (left out when they are the defaults)
//   each map     its places in the frozen order below, two bits each (0 not been, 1 the first person, 2 the second,
//                3 both), three places to a base64url character, trailing A's (empty places) dropped

// Version 1 of the address: the order of the places, frozen. Never reorder or edit these three lists; a new place
// goes into a new version (V2 = V1 plus the new codes at the end), so that every link made before still opens the same map.
const V1 = {
  w: `
    ABW AFG AGO AIA ALA ALB AND ARE ARG ARM ASM ATG AUS AUT AZE BDI BEL BEN BES BFA
    BGD BGR BHR BHS BIH BLM BLR BLZ BMU BOL BRA BRB BRN BTN BWA CAF CAN CCK CHE CHL
    CHN CIV CMR COD COG COK COL COM CPV CRI CUB CUW CXR CYM CYP CZE DEU DJI DMA DNK
    DOM DZA ECU EGY ERI ESH ESP EST ETH FIN FJI FLK FRA FRO FSM GAB GBR GEO GGY GHA
    GIB GIN GLP GMB GNB GNQ GRC GRD GRL GTM GUF GUM GUY HND HRV HTI HUN IDN IMN IND
    IOT IRL IRN IRQ ISL ISR ITA JAM JEY JOR JPN KAZ KEN KGZ KHM KIR KNA KOR KWT LAO
    LBN LBR LBY LCA LIE LKA LSO LTU LUX LVA MAF MAR MCO MDA MDG MDV MEX MHL MKD MLI
    MLT MMR MNE MNG MNP MOZ MRT MSR MTQ MUS MWI MYS MYT NAM NCL NER NFK NGA NIC NIU
    NLD NOR NPL NRU NZL OMN PAK PAN PCN PER PHL PLW PNG POL PRK PRT PRY PSE PYF QAT
    REU ROU RUS RWA SAU SDN SEN SGP SHN SJM SLB SLE SLV SMR SOM SPM SRB SSD STP SUR
    SVK SVN SWE SWZ SXM SYC SYR TCA TCD TGO THA TJK TKL TKM TLS TON TTO TUN TUR TUV
    TZA UGA UKR URY USA UZB VAT VCT VEN VGB VNM VUT WLF WSM XKX YEM ZAF ZMB ZWE`,
  u: `
    PRI US-AK US-AL US-AR US-AZ US-CA US-CO US-CT US-DC US-DE US-FL US-GA US-HI US-IA US-ID US-IL US-IN US-KS US-KY US-LA
    US-MA US-MD US-ME US-MI US-MN US-MO US-MS US-MT US-NC US-ND US-NE US-NH US-NJ US-NM US-NV US-NY US-OH US-OK US-OR US-PA
    US-RI US-SC US-SD US-TN US-TX US-UT US-VA US-VT US-WA US-WI US-WV US-WY VIR`,
  c: `
    CN-AH CN-BJ CN-CQ CN-FJ CN-GD CN-GS CN-GX CN-GZ CN-HA CN-HB CN-HE CN-HI CN-HK CN-HL CN-HN CN-JL CN-JS CN-JX CN-LN CN-MO
    CN-NM CN-NX CN-QH CN-SC CN-SD CN-SH CN-SN CN-SX CN-TJ CN-TW CN-XJ CN-XZ CN-YN CN-ZJ`,
};
export const LISTS = { 1: Object.fromEntries(Object.entries(V1).map(([k, s]) => [k, s.trim().split(/\s+/)])) };
export const VERSION = 1;
export const NAME_MAX = 12;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function pack(list, marks, mask = 3) {
  let s = '';
  for (let i = 0; i < list.length; i += 3) {
    let v = 0;
    for (let j = 0; j < 3; j++) v = v << 2 | ((marks.get(list[i + j]) || 0) & mask);
    s += B64[v];
  }
  return s.replace(/A+$/, '');
}
export function unpack(list, s, marks) {
  for (let i = 0; i < s.length && i * 3 < list.length; i++) {
    const v = B64.indexOf(s[i]);
    if (v < 0) continue;
    for (let j = 0; j < 3; j++) { const id = list[i * 3 + j], b = v >> (4 - 2 * j) & 3; if (id && b) marks.set(id, b); }
  }
  return marks;
}

// A name is plain text: no control or invisible formatting characters (which could reverse the text around it),
// one line, at most NAME_MAX characters. It is only ever put on the page as text, never as markup.
export function clean(s) {
  s = String(s == null ? '' : s).normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, NAME_MAX).join('').trim();
}

export const blank = () => ({ duo: true, a: '', b: '', marks: new Map() });

export function encode(st) {
  const L = LISTS[VERSION], mask = st.duo ? 3 : 1;
  const m = [VERSION, pack(L.w, st.marks, mask), pack(L.u, st.marks, mask), pack(L.c, st.marks, mask)].join('.').replace(/\.+$/, '');
  let h = 'm=' + m;
  if (!st.duo) h += '&p=1';
  if (st.a) h += '&a=' + encodeURIComponent(st.a);
  if (st.b && st.duo) h += '&b=' + encodeURIComponent(st.b);
  return h;
}
// the part of an address after # -> a map, or null when it holds none
export function decode(hash) {
  let q;
  try { q = new URLSearchParams(String(hash || '').replace(/^#/, '')); } catch (e) { return null; }
  const m = q.get('m');
  if (m == null) return null;
  const st = blank(), [ver, ...parts] = m.split('.'), L = LISTS[ver];
  if (L) ['w', 'u', 'c'].forEach((k, i) => unpack(L[k], parts[i] || '', st.marks));
  st.duo = q.get('p') !== '1';
  if (!st.duo) for (const [id, b] of st.marks) if (b & 1) st.marks.set(id, 1); else st.marks.delete(id);
  st.a = clean(q.get('a'));
  st.b = st.duo ? clean(q.get('b')) : '';
  return st;
}

/* ---------- the draft in this browser ---------- */
const KEY = 'been.mine', PREV = 'been.mine.prev';
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } };
function parse(s) {
  try {
    const o = JSON.parse(s), st = blank();
    if (!o || typeof o !== 'object') return null;
    st.duo = o.duo !== false; st.a = clean(o.a); st.b = clean(o.b);
    for (const [id, b] of Object.entries(o.marks || {})) if (/^[A-Z]{3}$|^(US|CN)-[A-Z]{2}$/.test(id) && [1, 2, 3].includes(b)) st.marks.set(id, b);
    return st;
  } catch (e) { return null; }
}
const json = st => JSON.stringify({ duo: st.duo, a: st.a, b: st.b, marks: Object.fromEntries(st.marks) });
export const loadDraft = () => parse(get(KEY)) || blank();
export const saveDraft = st => set(KEY, json(st));
// No draft in this browser yet: the maker opens with its first question (one person or two). Starting over forgets the draft.
export const hasDraft = () => get(KEY) != null;
export const dropDraft = () => set(KEY, null);
export const hasPrev = () => !!get(PREV);
// "Edit this one" (link: none), or a private edit link opened here (link: that short link): the map becomes the draft, with the
// short link that goes with it (none: "Get your link" makes a new one, so somebody else's map never lands on a link of yours).
// The draft it replaces is kept once, with its own short link, to be put back with one tap (until the first change).
export function adopt(st, link = null) {
  const old = get(KEY), o = parse(old), had = loadLink(), moveLink = !!had && (!link || had.id !== link.id);
  set(PREV, moveLink || (o && o.marks.size && json(o) !== json(st)) ? (old || json(blank())) : null);
  set(PREV_LINK, moveLink ? get(LINK) : null);
  saveDraft(st); if (moveLink || link) saveLink(link);
}
export function restorePrev() {
  const p = get(PREV);
  if (p) { set(KEY, p); set(PREV, null); set(LINK, get(PREV_LINK)); set(PREV_LINK, null); }
  return loadDraft();
}
export const dropPrev = () => { set(PREV, null); set(PREV_LINK, null); };

// The link to share: the small page at make/ carries a link preview of its own, then opens this page with the map.
export const shareUrl = st => location.origin + location.pathname.replace(/[^/]*$/, '') + 'make/#' + encode(st);
// The page where anybody starts a map of their own: the same address for everyone, with nobody's map in it.
export const makeUrl = (loc = location) => loc.origin + loc.pathname.replace(/[^/]*$/, '') + 'make/';

// What "Post on X" puts in the post: one short line, a blank line, "Make yours:" and the address to start a map (never the map itself:
// that link is far too long to click, and the picture shows the map), then "by @handle" when the site has its own X account.
// `line` is the line in the language of the page, with its blank line (i18n.js xLine); `handle` the site's own X account, or none.
//   intent  X's compose box, all of it in the text (no via=: the credit is "by @handle", after the address, written here)
//   share   the same words for a phone's share sheet, which sends them with the picture
export function xPost(line, url, handle) {
  const by = handle ? String(handle).replace(/^@/, '') : '', text = line + ' ' + url + (by ? ' by @' + by : '');
  return { text, url, intent: 'https://x.com/intent/post?text=' + encodeURIComponent(text), share: text };
}

// One place to hear about what visitors do with this feature (the action's name only: never a place or a name).
// Whoever counts visits listens for this event; with nobody listening it does nothing.
export function track(name) {
  try { window.dispatchEvent(new CustomEvent('been:track', { detail: { name } })); } catch (e) { }
}

/* ---------- finding a place by what is typed ---------- */
// One way of matching, for the search box over the map and for the list in the maker. Nothing here touches the page.
// A place is { id, names: [Chinese, English], codes: [...], aliases: [...] }; `aliases` are the other names people use
// (data/aliases.json: 加州, UK, USA, Holland). A typed text is compared the way a person reads it: upper or lower case
// does not matter, accents are ignored (Turkiye, Curacao), "&" is "and", full stops are dropped, and hyphens, apostrophes and commas are spaces.
export function fold(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[（）.]/g, '').replace(/&/g, ' and ').replace(/['’‘`´\-–—_/,()·]/g, ' ').replace(/\s+/g, ' ').trim();
}
const CJK = /[㐀-鿿]/;
// How well one folded text `v` answers the folded query `q`: 0 the same, 1 starts with it, 2 a word of it starts with it
// (Chinese: it holds the query), 3 holds it somewhere inside (three letters or more, so "us" does not find Russia), 9 no.
// An alias is only read from its start (so "加州" does not find 阿拉斯加州, whose alias holds it): `inside` is for names.
function tier(q, v, inside) {
  if (!v) return 9;
  if (v === q) return 0;
  if (v.startsWith(q)) return 1;
  if (CJK.test(q)) return inside && v.includes(q) ? 2 : 9;
  if ((' ' + v).includes(' ' + q)) return 2;
  return inside && q.length >= 3 && v.includes(q) ? 3 : 9;
}
// every place that answers the query, best first: same, starts with, a word starts with, inside; a name before an alias before
// a code of the same rank; the shorter text that matched before the longer one. A code (CA, USA, SC) must be typed whole.
export function findPlaces(query, places) {
  const q = fold(query);
  if (!q) return [];
  const out = [];
  for (const p of places) {
    let best = 9, kind = 0, len = 0;
    const take = (t, k, v) => { if (t < best || (t === best && (k < kind || (k === kind && v.length < len)))) { best = t; kind = k; len = v.length; } };
    for (const n of p.names) { const v = fold(n); take(tier(q, v, true), 0, v); }
    for (const a of p.aliases || []) { const v = fold(a); take(tier(q, v, false), 1, v); }
    for (const c of p.codes || []) if (c && fold(c) === q) take(0, 2, q);
    if (best < 9) out.push({ id: p.id, rank: best, kind, len });
  }
  return out.sort((a, b) => a.rank - b.rank || a.kind - b.kind || a.len - b.len || (a.id < b.id ? -1 : 1));
}

/* ---------- the picture to post ---------- */
// 1200 x 630 (drawn at twice that): the map on the left, on the right the title, the number, the key and the address.
function wrap(ctx, text, w, max) {
  if (text.includes('\n')) return text.split('\n').flatMap(p => wrap(ctx, p, w, max)).slice(0, max); // (only lines of our own carry a break: a name is one line)
  const out = []; let line = '';
  const words = text.split(/([㐀-鿿　-〿＀-￯]|\s+)/).filter(Boolean); // a Chinese character or a whole word at a time
  for (const c of words) {
    if (line && ctx.measureText(line + c).width > w) { out.push(line.trim()); line = c.trimStart(); } else line += c;
  }
  if (line.trim()) out.push(line.trim());
  if (out.length > 1 && out.length <= max && /^[㐀-鿿]$/.test(out[out.length - 1])) { // never one Chinese character alone on the last line
    const prev = Array.from(out[out.length - 2]); out[out.length - 1] = prev.pop() + out[out.length - 1]; out[out.length - 2] = prev.join('');
  }
  if (out.length > max) { out.length = max; let l = out[max - 1]; while (l && ctx.measureText(l + '…').width > w) l = Array.from(l).slice(0, -1).join(''); out[max - 1] = l + '…'; }
  return out;
}
// o: { map (a canvas of the map, 760 x 630 at scale 2), th (colours), font, disp, kicker, title, sub, num, unit, key: [{ col, text }], url }
export function picture(o) {
  const S = 2, W = 1200, H = 630, c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const x = c.getContext('2d');
  x.scale(S, S);
  x.fillStyle = o.th.bg; x.fillRect(0, 0, W, H);
  x.drawImage(o.map, 0, 0, 760, H);
  x.fillStyle = o.th.line; x.fillRect(760, 0, 1, H);
  const L = 800, w = 360, disp = (wt, px) => { x.font = `${wt} ${px}px ${o.disp}`; if ('fontStretch' in x) x.fontStretch = 'expanded'; };
  const sys = (wt, px) => { x.font = `${wt} ${px}px ${o.font}`; if ('fontStretch' in x) x.fontStretch = 'normal'; };
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  // measure the block first, so that it sits in the middle of the panel
  const blocks = [];
  if (o.kicker) blocks.push({ h: 34, draw: y => { disp(700, 20); x.fillStyle = o.th.muted; x.fillText(o.kicker, L, y + 20); } });
  sys(600, 40); const tl = wrap(x, o.title, w, 3);
  blocks.push({ h: tl.length * 50 + 6, draw: y => { sys(600, 40); x.fillStyle = o.th.ink; tl.forEach((l, i) => x.fillText(l, L, y + 40 + i * 50)); } });
  if (o.sub) { disp(900, 26); const sl = wrap(x, o.sub, w, 2); blocks.push({ h: sl.length * 32 + 4, draw: y => { disp(900, 26); x.fillStyle = o.th.ink; sl.forEach((l, i) => x.fillText(l, L, y + 26 + i * 32)); } }); }
  if (o.num != null) {
    disp(900, 120); const nw = x.measureText(String(o.num)).width; sys(700, 22);
    const beside = nw + 12 + x.measureText(o.unit).width <= w;
    blocks.push({ h: 24 + 104 + (beside ? 0 : 32), draw: y => {
      disp(900, 120); x.fillStyle = o.th.accent; x.fillText(String(o.num), L - 4, y + 24 + 100);
      sys(700, 22); x.fillStyle = o.th.ink; if (beside) x.fillText(o.unit, L + nw + 8, y + 24 + 100); else x.fillText(o.unit, L, y + 24 + 132);
    } });
  }
  if (o.key.length) blocks.push({ h: 24 + o.key.length * 38, draw: y => {
    sys(400, 22);
    o.key.forEach((k, i) => {
      const yy = y + 24 + i * 38;
      x.fillStyle = k.col; x.beginPath(); x.roundRect ? x.roundRect(L, yy + 2, 22, 22, 3) : x.rect(L, yy + 2, 22, 22); x.fill();
      x.fillStyle = o.th.ink; x.fillText(wrap(x, k.text, w - 34, 1)[0], L + 34, yy + 21);
    });
  } });
  const total = blocks.reduce((a, b) => a + b.h, 0), top = Math.max(40, (H - 70 - total) / 2 + 10);
  let y = top;
  for (const b of blocks) { b.draw(y); y += b.h; }
  if (o.url) { sys(500, 20); x.fillStyle = o.th.muted; x.fillText(o.url, L, H - 40); }
  return c;
}
// a picture (a canvas, or a PNG already made) saved as a file
export function download(pic, name) {
  return new Promise(res => {
    const save = b => {
      const a = document.createElement('a'), u = URL.createObjectURL(b);
      a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000); res();
    };
    if (pic instanceof Blob) save(pic); else pic.toBlob(save, 'image/png');
  });
}

/* ---------- short links (only when site.js has shortLinks: { endpoint }) ---------- */
// A short link (<site>/m/<id>) is the one thing that sends a map to a server, and only when the visitor presses "Get your link".
// The server (in the author's site: workers/trip-links of his homepage repository) answers with the address and a secret token.
// The token stays in this browser: with it, later changes update the same link, and "Delete" removes it. One link per draft.
//   POST   <endpoint>/       form: state (the same text as the long link), view, lang, image (the 1200 x 630 PNG)
//                            (with the slash: a server route like <site>/m/* does not match <site>/m itself)
//   PUT    <endpoint>/<id>   the same form, with  Authorization: Bearer <token>
//   DELETE <endpoint>/<id>   with  Authorization: Bearer <token>
const LINK = 'been.link', PREV_LINK = 'been.link.prev';
export function loadLink() {
  try {
    const o = JSON.parse(get(LINK));
    return o && /^[0-9A-Za-z]{8}$/.test(o.id) && typeof o.token === 'string' && /^https?:\/\//.test(o.url) ? { id: o.id, token: o.token, url: o.url } : null;
  } catch (e) { return null; }
}
export const saveLink = l => set(LINK, l ? JSON.stringify({ id: l.id, token: l.token, url: l.url }) : null);

// The page of a short link: the server puts the map into it as <meta name="trip-map" content="m=…" data-id="…" data-view="…">
export function linkedMap(doc = document) {
  const m = doc.querySelector('meta[name="trip-map"]');
  const st = m && decode('#' + m.getAttribute('content'));
  return st ? { st, id: m.dataset.id || '', view: m.dataset.view || '', lang: m.dataset.lang || '' } : null;
}

// The private edit link: the short link with its token after # (<site>/m/<id>#k=<token>). The part after # never reaches a server.
// Opened in any browser, it hands that browser the token (the page checks it first), so the map can be changed or deleted there too.
// The link to share never carries it.
export const editUrl = link => link.url + '#k=' + link.token;
// On a short link's page: the token in the address, if any -> the token or null. The #k= part is taken out of the address at once
// (so it is not left in the history, a bookmark or a screenshot of the address bar).
export function takeKey(loc = location, hist = history) {
  if (!/^#k=/.test(loc.hash)) return null;
  const m = loc.hash.match(/^#k=([0-9A-Za-z_-]{20,128})$/);
  try { hist.replaceState(hist.state, '', loc.pathname + loc.search); } catch (e) { }
  return m ? m[1] : null;
}

// Make (no link yet) or update (link given) the short link of a map -> { ok, status, data: the server's answer }
export async function sendLink(endpoint, link, { st, view, lang, png }) {
  const f = new FormData();
  f.set('state', encode(st)); f.set('view', view); f.set('lang', lang);
  if (png) f.set('image', png, 'map.png');
  const res = await fetch(link ? endpoint + '/' + link.id : endpoint + '/', { method: link ? 'PUT' : 'POST', body: f, headers: link ? { Authorization: 'Bearer ' + link.token } : {} });
  let data = null; try { data = await res.json(); } catch (e) { }
  return { ok: res.ok, status: res.status, data };
}
// Remove it -> true once it is gone (also when it was gone already)
export async function dropLink(endpoint, link) {
  const res = await fetch(endpoint + '/' + link.id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + link.token } });
  return res.ok || res.status === 404 || res.status === 410;
}
// The answers that mean this browser can no longer change the link (removed, or the token is not right any more)
export const linkGone = status => [401, 403, 404, 410].includes(status);
