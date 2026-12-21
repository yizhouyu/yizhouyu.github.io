// Which side of a plane gets the sun: great-circle route, steady speed, real sun position. Pure functions, no page.
import { sunPos } from '../sun.js?v=23657199';
const R = Math.PI / 180, KM = 6371.0088;
const vec = (la, lo) => [Math.cos(la * R) * Math.cos(lo * R), Math.cos(la * R) * Math.sin(lo * R), Math.sin(la * R)];
export const distance = (a, b) => { const p = vec(...a), q = vec(...b); const c = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; return KM * Math.atan2(Math.hypot(...c), p[0] * q[0] + p[1] * q[1] + p[2] * q[2]); };
export const bearing = (a, b) => { const f = a[0] * R, g = b[0] * R, d = (b[1] - a[1]) * R; return (Math.atan2(Math.sin(d) * Math.cos(g), Math.cos(f) * Math.sin(g) - Math.sin(f) * Math.cos(g) * Math.cos(d)) / R + 360) % 360; };
export function pointAt(a, b, f) { const p = vec(...a), q = vec(...b), w = distance(a, b) / KM, s = Math.sin(w); if (s < 1e-9) return [a[0], a[1]]; const u = Math.sin((1 - f) * w) / s, v = Math.sin(f * w) / s, x = u * p[0] + v * q[0], y = u * p[1] + v * q[1], z = u * p[2] + v * q[2]; return [Math.atan2(z, Math.hypot(x, y)) / R, Math.atan2(y, x) / R]; }
export const guessMinutes = km => Math.round((km / 860 * 60 + 30) / 5) * 5; // gate to gate is longer; this is wheels up to touchdown
export const GRAZE = 15; // the sun has to stand at least this many degrees off the plane of the window to shine into it
// wall clock in a time zone -> UTC milliseconds
export function toUtc(y, m, d, hh, mm, tz) { const want = Date.UTC(y, m - 1, d, hh, mm); let t = want; for (let i = 0; i < 3; i++) { const o = wall(t, tz); t += want - Date.UTC(o.y, o.m - 1, o.d, o.hh, o.mm); } return t; }
// places that stopped changing their clocks in autumn 2026 (time zone database 2026f); browsers from before that do not know it yet
const NEW = { 'America/Vancouver': 'Etc/GMT+7', 'America/Edmonton': 'Etc/GMT+6', 'America/Inuvik': 'Etc/GMT+6', 'Africa/Casablanca': 'Etc/GMT', 'Africa/El_Aaiun': 'Etc/GMT' };
const since = tz => tz.startsWith('Africa') ? Date.UTC(2026, 8, 20, 1) : Date.UTC(2026, 10, 1, 8);
const F = {}; export function wall(ms, tz) { if (NEW[tz] && ms >= since(tz)) tz = NEW[tz]; const f = F[tz] || (F[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })), o = {}; for (const p of f.formatToParts(ms)) o[p.type] = +p.value; return { y: o.year, m: o.month, d: o.day, hh: o.hour, mm: o.minute }; }
// one moment: heading, sun, and the side it shines in: 'L', 'R', 'N' (up, but over the roof, nose or tail), 'D' (below the horizon)
export function moment(a, b, t0, min, i) {
  const f = min ? i / min : 0, p = pointAt(a, b, f), e = .0005, hd = f < 1 - 2 * e ? bearing(p, pointAt(a, b, f + e)) : bearing(pointAt(a, b, f - e), p), s = sunPos(t0 + i * 6e4, p[0], p[1]);
  const up = Math.min(1, i / 20, (min - i) / 25), h = 11000 * Math.max(0, up), dip = .0293 * Math.sqrt(h), rel = (s.az - hd + 540) % 360 - 180;
  const inn = Math.asin(Math.cos(s.app * R) * Math.sin(rel * R)) / R; // angle between the sun and the plane that cuts the aircraft in half
  return { i, lat: p[0], lon: p[1], hd, az: s.az, alt: s.app, rel, dip, side: s.app < -dip - .27 ? 'D' : inn <= -GRAZE ? 'L' : inn >= GRAZE ? 'R' : 'N' };
}
export function flight(a, b, t0, min) {
  const P = []; for (let i = 0; i <= min; i++) P.push(moment(a, b, t0, min, i));
  const n = { L: 0, R: 0, N: 0, D: 0 }; for (let i = 0; i < min; i++) n[P[i].side]++;
  const runs = []; for (const p of P) { const r = runs[runs.length - 1]; if (r && r.side === p.side) r.to = p.i; else runs.push({ side: p.side, from: p.i, to: p.i }); }
  const ev = []; for (let i = 1; i <= min; i++) { const x = P[i - 1].side === 'D', y = P[i].side === 'D'; if (x !== y) ev.push({ what: y ? 'sunset' : 'sunrise', i, side: P[i].rel < 0 ? 'L' : 'R', rel: P[i].rel }); }
  const d = n.L - n.R, up = n.L + n.R; // which side to sit on to stay out of the sun
  const shade = up < 10 ? '-' : Math.abs(d) <= Math.max(10, .1 * up) ? '=' : d > 0 ? 'R' : 'L';
  return { points: P, n, runs, ev, shade, km: distance(a, b) };
}
