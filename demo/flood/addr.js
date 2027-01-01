// One address search for both pages (/demo/flood/ step 8 and /demo/flood-map/), so the two give the same answer.
// GeoSearch ranks by the street alone ("1 Bay St, Staten Island" comes back as the Bronx's first), so:
// - a borough the reader wrote (its name, a ZIP code, or a neighborhood after the comma) is a must: the answer is in that borough,
//   or the page says it found no such address there;
// - no borough written and the same address is in several boroughs: the reader picks (the page never picks one);
// - the house number and street must be the ones typed, or the page says so and lists the closest.
// At most two requests to the city's address search per look-up; nothing typed is kept, counted or put in the address bar.
import { nstreet, norm, BORO } from './places.js?v=996a0e07';

const NAMES = [[/^(staten island|richmond county|史坦顿岛|斯塔滕岛)$/, 5], [/^(the bronx|bronx|bronx county|布朗克斯)$/, 2], [/^(brooklyn|kings county|布鲁克林)$/, 3], [/^(queens|queens county|皇后区)$/, 4], [/^(manhattan|new york county|曼哈顿)$/, 1]];
const TAIL = /[\s,，]*(staten island|the bronx|bronx|brooklyn|queens|manhattan|史坦顿岛|斯塔滕岛|布朗克斯|布鲁克林|皇后区|曼哈顿)[\s,，]*((ny|nyc|new york)\b[\s,]*)?(\d{5}(-\d{4})?)?[\s,]*(usa|us)?\s*$/i;
// boxes around each borough (lon/lat), used for the second request when the first one had nothing in the borough written
const RECT = { 1: [-74.03, 40.68, -73.90, 40.88], 2: [-73.94, 40.78, -73.74, 40.92], 3: [-74.05, 40.56, -73.83, 40.74], 4: [-73.97, 40.54, -73.69, 40.81], 5: [-74.26, 40.49, -74.05, 40.65] };

const clean = s => s.replace(/[（(][^）)]*[)）]/g, m => ', ' + m.slice(1, -1)).replace(/\s*(#|\b(apt|apartment|unit|fl|floor|ste|suite)\b\.?)\s*[\w-]+\s*(?=,|$)/ig, '').trim();
// the borough the reader wrote, or 0: a borough name at the end or after a comma, a NYC ZIP code, or a neighborhood after the comma
export function boroOf(q, P) {
  const s = clean(q), parts = s.split(/\s*[,，]\s*/).slice(1).map(x => x.trim()).filter(Boolean), key = x => norm(x).replace(/\b(ny|nyc|usa|us)\b|\b1[01]\d{3}\b/g, ' ').replace(/\s+/g, ' ').trim();
  const m = TAIL.exec(s); if (m) { const k = norm(m[1]); for (const [re, b] of NAMES) if (re.test(k)) return b; }
  for (const x of parts) { const k = key(x); for (const [re, b] of NAMES) if (re.test(k)) return b; }
  const z = /\b(1[01]\d{3})(-\d{4})?\b/.exec(parts.join(' ')) || (!parts.length && /\s(1[01]\d{3})\s*$/.exec(s));
  if (z && P) { const p = P.p.find(p => p.kind === 'z' && (p.en === z[1] || (p.al || []).includes(z[1]))); if (p && p.b) return p.b; }
  if (P) for (const x of parts) { const k = key(x).replace(/\bnew york\b/g, '').trim(); if (k.length < 3) continue; const bs = new Set(P.keys.filter(([n, pl]) => pl.kind === 'n' && n === k).map(([, pl]) => pl.b)); if (bs.size === 1) return [...bs][0]; }
  if (parts.length && key(parts[0]) === 'new york') return 1; // "New York, NY" is how the post office writes Manhattan
  return 0;
}
// suggestions while typing: once a borough is written, only that borough's streets and places ("40-10 Main St, Queens" lists no other Main St)
export const inBoro = (q, P, list) => { const b = boroOf(q, P); return b ? list.filter(x => !x.b || x.b === b) : list; };
// the house number and the street the reader typed
export function parts(q) {
  const s = clean(q).replace(TAIL, ''), first = s.split(/\s*[,，]\s*/)[0], m = /^\s*(\d+[a-z]?(?:-\d+[a-z]?)?)\s+(.+)$/i.exec(first);
  return m ? { num: m[1].toUpperCase(), st: nstreet(m[2]) } : { num: '', st: nstreet(first) };
}
const exactOf = (want, b) => x => x.num === want.num && x.st === want.st && (!b || x.b === b);
const one = x => x.num + ' ' + x.st + ' ' + x.b;

// -> { kind: 'one', x } | { kind: 'pick', list } | { kind: 'notin', b, list } | { kind: 'inexact', list } | { kind: 'none' }
export async function findAddress(lk, q) {
  const b = boroOf(q, lk.P), want = parts(q), ex = exactOf(want, b);
  const get = async (t, o) => { try { return await lk.address(t, o); } catch { return []; } };
  // with no borough, ", NY" makes the search read it as an address and return it in every borough that has it ("1 Bay St" alone gives Staten Island only)
  const r1 = await get(b || /\b(ny|nyc|new york)\b|\d{5}\s*$/i.test(q) ? q : q + ', NY', { size: 10 });
  if (b) {
    let hit = r1.find(ex); if (hit) return { kind: 'one', x: hit };
    const r2 = (await get(q, { size: 10, rect: RECT[b] })).filter(x => x.b === b);
    hit = r2.find(ex); if (hit) return { kind: 'one', x: hit };
    const here = dedup([...r1.filter(x => x.b === b), ...r2]), away = dedup(r1.filter(exactOf(want, 0)));
    if (here.length || away.length) return { kind: 'notin', b, list: [...away.slice(0, 3), ...here].slice(0, 6) };
    return { kind: 'none' };
  }
  const same = dedup(r1.filter(exactOf(want, 0)));
  if (same.length === 1) return { kind: 'one', x: same[0] };
  if (same.length > 1) return { kind: 'pick', list: same };
  return r1.length ? { kind: 'inexact', list: dedup(r1).slice(0, 5) } : { kind: 'none' };
}
function dedup(l) { const s = new Set(); return l.filter(x => { const k = one(x); if (s.has(k)) return false; s.add(k); return true; }); }

// not in New York City: a place or a state written after the comma, or a town the places list does not know
const OUT = /\b(hoboken|jersey city|newark|yonkers|weehawken|union city|bayonne|fort lee|new rochelle|mount vernon|great neck|hempstead|nassau|long beach|white plains|stamford|boston|philadelphia|los angeles|chicago|london|beijing|shanghai|new jersey|nj|ct|ma|pa|ca)\b|霍博肯|泽西|新泽西|纽瓦克|扬克斯|波士顿|芝加哥|北京|上海|长滩市/i;
const STATE = /,[^,]*?\b(al|ak|az|ar|ca|co|ct|de|dc|d\.c|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|pr|washington|district of columbia)\.?\s*(\d{5}(-\d{4})?)?(,?\s*(usa|us|united states))?\s*$/i;
export const outside = (q, r) => { const tail = q.split(',').slice(1).join(','); return !!((r.outside && !(r[0] && r[0].score < 1)) || OUT.test(tail) || STATE.test(q) || (OUT.test(q) && !(r[0] && r[0].score < .4))); };

export const WORDS = {
  en: {
    pick: (q, l) => `There is a ${q} in ${list(l.map(x => BORO.en[x.b]), 'and')}. Which one?`,
    notin: (q, b) => `No ${q} found in ${BORO.en[b]}. The closest the city’s address search has:`,
    inexact: q => `No exact match for “${q}”. The closest the city’s address search has:`
  },
  zh: {
    pick: (q, l) => `${l.map(x => BORO.zh[x.b]).join('、')}都有 ${q}，是哪一个？`,
    notin: (q, b) => `${BORO.zh[b]}没有找到 ${q}。市政府地址搜索里最接近的：`,
    inexact: q => `没找到和「${q}」完全一样的地址。市政府地址搜索里最接近的：`
  }
};
const list = (a, and) => a.length < 3 ? a.join(` ${and} `) : a.slice(0, -1).join(', ') + `, ${and} ` + a[a.length - 1];
// the address without the borough, for the messages ("1 Bay St")
export const short = q => clean(q).replace(TAIL, '').split(/\s*[,，]\s*/)[0].trim() || q.trim();
