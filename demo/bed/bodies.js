// The bed's side of the carved bodies: which body, hair and colours each sleeper gets, loading them after the first picture,
// and telling the stage when they have arrived (until then the older drawing of figures.js stands in).
import * as T from './vendor/three.module.min.js?v=e301c947';
import { person } from './rig.js?v=e301c947';
import { Pet, loadPet, petKind } from './pets.js?v=e301c947';
import { Person, load as loadPerson } from './people.js?v=e301c947';
import { print } from './look.js?v=e301c947';

// the sleepers of the page: p0 short hair, p1 long hair, p2 curls, k0 and k1 children; pyjama prints as before
export const LOOK = {
  p0: { hair: 'p0', skin: '#EAC3A2', hc: '#3B2A20', print: 'stripe' },
  p1: { hair: 'p1', skin: '#D9A27E', hc: '#2A1E18', print: 'check' },
  p2: { hair: 'p2', skin: '#B57C55', hc: '#1E1714', print: 'dots' },
  k0: { hair: 'k0', skin: '#F0CCAE', hc: '#6B4A30', print: 'stars' },
  k1: { hair: 'k1', skin: '#D9A882', hc: '#2E221B', print: 'dots' },
};
const human = w => w.kind === 'person' || w.kind === 'kid';
const keyOf = w => human(w) ? (w.kind === 'kid' ? 'kid' : 'adult') + '/' + (LOOK[w.id] || LOOK.p0).hair : 'pet/' + petKind(w);
const got = new Map(), wanted = new Map(), heard = new Set(); let off = false;
try { off = new URLSearchParams(location.search).get('bodies') === '0'; } catch (e) { }
function want(w) {
  const k = keyOf(w); if (wanted.has(k)) return;
  const pr = human(w) ? loadPerson(w.kind === 'kid' ? 'kid' : 'adult', (LOOK[w.id] || LOOK.p0).hair) : loadPet(w);
  wanted.set(k, pr.then(b => { got.set(k, b); for (const f of heard) f(k); }, e => console.warn('body', k, e.message)));
}
// the carved body for this sleeper, or null while it is still on its way (asking starts the download)
export function carved(w) { if (off) return null; const k = keyOf(w); if (got.has(k)) return got.get(k); want(w); return null; }
export const onCarved = f => heard.add(f);
export const pending = () => Promise.all([...wanted.values()]);
export const isCarved = F => F instanceof Pet || F instanceof Folk;
// ask for every sleeper's body at once and wait for them, at most ms: the page then draws the carved bodies from its first picture
// (no stand-ins built and thrown away); past ms, or on a failed download, the stand-ins draw until they arrive
export function warm(who, ms = 3000) { for (const w of who) carved(w); return Promise.race([pending(), new Promise(r => setTimeout(r, ms))]); }

// a person on the bed: the same joints as the count (rig.js person), drawn by people.js
export class Folk {
  constructor(w, color, b) {
    this.w = w; const L = LOOK[w.id] || LOOK.p0, kid = w.kind === 'kid';
    const tex = print(L.print, color); tex.colorSpace = T.SRGBColorSpace;
    this.P = new Person(b[0], b[1], { kid, skin: L.skin, hair: L.hc, shirt: color, cuff: new T.Color(color).multiplyScalar(0.8).getStyle(), print: tex, printScale: 1 / 4, printPants: true, wide: w.id === 'p1' ? 1.04 : 1 });
    this.g = this.P.g; this.mesh = this.P.mesh;
  }
  set(p, br) { const d = this.w.d, j = person(p, d); this.j = j; this.g.position.y = p.lift ? p.lift * 2.5 : 0; this.P.breath = br; this.P.pose(j, d); }
}
export { Pet };
