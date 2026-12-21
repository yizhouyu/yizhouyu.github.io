// The one line under the picture on a question page. Used by the page (embed.js) and by build/pages.mjs, so the still text and the live text are the same.
import * as M from './model.js?v=4f22ae6b';
const inch = v => Math.round(v * 2 - 1e-6) / 2 + '″', tall = h => `${Math.floor(h / 12)}′${h % 12}″`, an = r => (/^(8|11)/.test(r) ? 'an ' : 'a ') + r.replace('x', ' × ');
export function caption(s, names, len) {
  const w = M.lanes(s), solo = s.h.length === 1, spare = b => { const v = M.legroom(b, s.h[0]); return v < 0 ? inch(-v) + ' too short' : inch(v) + ' to spare'; };
  if (s.room) { const r = M.room(s.bed, s.room, s.turn); return `${names[s.bed]} in ${an(s.room)} ft room: ` + (r.fits ? `${inch(r.side)} on each side, ${inch(r.foot)} at the foot.` : 'it does not fit this way round.'); }
  if (len) return `At ${tall(s.h[0])}. ${names[s.bed]}: ${spare(s.bed)}.` + (s.vs ? ` ${names[s.vs]}: ${spare(s.vs)}.` : '');
  if (M.PAIRS.includes(s.bed)) return `${names[s.bed]}: ${M.BEDS[s.bed].join(' × ')} in.` + (s.vs ? ` ${names[s.vs]}: ${M.BEDS[s.vs].join(' × ')} in.` : '');
  if (s.vs) return `${names[s.bed]}: ${inch(w.each)}${solo ? ' wide' : ' each'}. ${names[s.vs]}: ${inch(M.lanes(s, s.vs).each)}${solo ? ' wide' : ' each'}.`;
  return `${names[s.bed]}: ${inch(w.each)} ${solo ? 'for one' : 'each'}.`;
}
