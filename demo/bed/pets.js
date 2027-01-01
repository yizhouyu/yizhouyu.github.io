// Cats and dogs as one carved, skinned mesh each (build/bodies/pets.py), posed by the joints of rig.js through bones.js.
// Only the drawing: the count still uses the capsules of rig.js.
import * as T from './vendor/three.module.min.js?v=fcefc3c3';
import { pet } from './rig.js?v=fcefc3c3';
import { petBones } from './bones.js?v=fcefc3c3';
import { fetchBody, skinned, pose } from './skin.js?v=fcefc3c3';
import { surface, packInk } from './coat.js?v=fcefc3c3';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BASE = new URL('./bodies/', import.meta.url), VER = new URL(import.meta.url).searchParams.get('v') || '';
export const petUrl = kind => new URL(kind + '.bin' + (VER ? '?v=' + VER : ''), BASE).href;
export const petKind = w => w.kind === 'cat' ? 'cat' : w.size;

// c0 main, c1 light (belly, chest, muzzle), c2 marks (stripes, saddle, mask), nose, lid line
const COAT = {
  cat:  { c0: '#C8772F', c1: '#F1DFC2', c2: '#8E4A1C', nose: '#C77E78', ink: '#4A2614', stripe: 1, fur: 0.25 },
  cat2: { c0: '#8F959C', c1: '#EEEDEA', c2: '#4A4F57', nose: '#B88A88', ink: '#2E3036', stripe: 1, fur: 0.25 },
  s:    { c0: '#CFA673', c1: '#EBD9BC', c2: '#3A302A', nose: '#2A2220', ink: '#2A2220', mask: 1, fur: 0.2 },
  s2:   { c0: '#5C4C42', c1: '#E6DDD2', c2: '#2A2320', nose: '#221C1A', ink: '#1E1816', fur: 0.2 },
  m:    { c0: '#B9733A', c1: '#F4EEE4', c2: '#2C2522', nose: '#2A2220', ink: '#2A1E18', beagle: 1, fur: 0.3 },
  m2:   { c0: '#C4955A', c1: '#F4EEE4', c2: '#C4955A', nose: '#5A3E30', ink: '#3A2A20', beagle: 1, fur: 0.3 },
  l:    { c0: '#D2A465', c1: '#E6C795', c2: '#B5844A', nose: '#2E2320', ink: '#3A2A1E', fur: 0.25 },
  l2:   { c0: '#2C2725', c1: '#3A3330', c2: '#2C2725', nose: '#161312', ink: '#121010', fur: 0.25 },
  xl:   { c0: '#C99A60', c1: '#D8B27E', c2: '#2E2724', nose: '#1E1A18', ink: '#1E1A18', mask: 1, fur: 0.2 },
  xl2:  { c0: '#56616D', c1: '#66727F', c2: '#3E4852', nose: '#2A2E33', ink: '#22262A', fur: 0.2 },
};
const coatOf = w => (w.kind === 'cat' ? 'cat' : w.size) + (w.id === 'c1' || w.id === 'd1' ? '2' : '');

// per vertex: base colour, where marks may go, the way the fur lies; from the rest position (pets stand facing -z, back up)
function paint(body, w, C) {
  const { head, geo, region } = body, P = geo.attributes.position, n = P.count, R = head.regions, d = w.d, B = Object.fromEntries(head.bones.map(b => [b.name, b]));
  const col = new Float32Array(n * 3), mk = new Float32Array(n), fl = new Float32Array(n * 3), c = new T.Color(), c0 = new T.Color(C.c0), c1 = new T.Color(C.c1), c2 = new T.Color(C.c2), nose = new T.Color(C.nose);
  const sy = B.sp0.o[1], zt = B.sp0.o[2], zf = B.sp4.o[2] - B.sp4.len, ho = B.head.o, dh = d.head, cat = w.kind === 'cat';
  const col2 = new Float32Array(n * 3), mk2 = new Float32Array(n);
  for (let i = 0; i < n; i++) for (const two of [0, 1]) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = R[(two ? body.region2 : region)[i]], up = (y - sy) / d.rB, along = (zt - z) / (zt - zf);      // along: 0 at the croup, 1 at the withers
    const q = [(x - ho[0]) / dh, (y - ho[1]) / dh, -(z - ho[2]) / dh], onHead = r === 'head' || r === 'muzzle' || r === 'chin' || r === 'nose' || r === 'lid' || r === 'ear';
    let light = 0, mark = 0, dark = 0;
    if (onHead) {
      const muzzle = ss(0.35, 0.6, q[2]) * ss(0.1, -0.15, q[1]), chin = ss(-0.25, -0.45, q[1]) * ss(0.0, 0.3, q[2]);
      light = Math.max(muzzle * (cat ? 0.9 : 0.4), chin * 0.9);
      if (C.mask) dark = ss(0.25, 0.5, q[2]) * ss(0.25, 0.0, q[1]) * 0.95;
      if (C.beagle) { const blaze = ss(0.14, 0.05, Math.abs(q[0])) * ss(0.1, 0.4, q[2]); light = Math.max(light, ss(0.3, 0.55, q[2]) * 0.95, blaze, chin); }
      if (r === 'ear') { dark = Math.max(dark, C.mask ? 0.85 : 0); light = 0; if (!cat && !C.beagle) c.copy(c0).lerp(c2, 0.55); }
    } else if (r === 'tail') {
      mark = 1; if (C.beagle) light = ss(0.7, 0.9, (z - zt) / (d.tail || 12));
    } else {
      const belly = ss(-0.25, -0.75, up), chest = ss(0.75, 0.98, along) * ss(0.1, -0.5, up);
      light = Math.max(belly, chest * (cat ? 1 : 0.7)); mark = ss(-0.45, -0.1, up);
      if (C.beagle) { light = Math.max(belly, chest); dark = ss(-0.05, 0.3, up) * ss(0.02, 0.15, along) * ss(0.92, 0.75, along); }
      if (!cat && !C.beagle) light *= 0.65;
      if (r === 'leg' || r === 'paw') {   // a leg takes the colour of the body where it joins it, so the shoulder has no seam
        const hgt = y / (sy - d.rB * 0.4), top = ss(0.5, 0.9, hgt);
        const ll = cat ? ss(0.18, 0.05, hgt) * 0.55 : C.beagle ? ss(0.75, 0.5, hgt) : ss(0.25, 0.0, hgt) * 0.15, lm = cat ? ss(0.2, 0.4, hgt) : 0;
        light = light * top + ll * (1 - top); mark = mark * top + lm * (1 - top); dark *= top;
      }
    }
    if (!(r === 'ear' && !cat && !C.beagle)) c.copy(c0);
    c.lerp(c1, light); c.lerp(c2, dark);
    if (r === 'nose') c.copy(nose);
    c.toArray(two ? col2 : col, i * 3); (two ? mk2 : mk)[i] = C.stripe ? mark : 0; if (two) continue;
    // fur lies toward the tail and down the sides; down the legs; back over the head; along the tail
    let f = r === 'leg' || r === 'paw' ? [0, -1, 0.15] : r === 'tail' ? [0, 0.1, 1] : onHead ? [q[0] * 0.3, -0.2, 1] : [x / d.rB * 0.5, -Math.max(0, -up) * 0.6, 1];
    const l = Math.hypot(...f); fl.set([f[0] / l, f[1] / l, f[2] / l], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('color2', new T.BufferAttribute(col2, 3)); geo.setAttribute('mark', new T.BufferAttribute(mk, 1)); geo.setAttribute('mark2', new T.BufferAttribute(mk2, 1)); geo.setAttribute('flow', new T.BufferAttribute(fl, 3));
}

export class Pet {
  constructor(w, body) {
    this.w = w; this.g = new T.Group(); const C = COAT[coatOf(w)], cat = w.kind === 'cat';
    const b = { head: body.head, region: body.region, region2: body.region2, geo: body.geo.clone() }; paint(b, w, C);
    const ink = packInk((body.head.ink || []).map(s => ({ ...s, k: s.k || 0 })));
    // (a cat's fur no coarser than a dog's up close: the same grain, a little less bump on its smaller head)
    const m = surface({ fur: { scale: cat ? 2.4 : 2.2, streak: C.fur, bump: cat ? 0.02 : 0.03, along: 0.15 }, stripes: C.stripe ? { color: C.c2, freq: 2.6, warp: 0.4, amount: 0.7, width: 0.35 } : null,
      ink, inkColors: [new T.Color(C.ink), new T.Color(C.nose)], inkCenter: body.head.inkC, inkAxes: body.head.inkAxes, roughness: 0.9, sheen: 0.35, sheenColor: new T.Color(C.c1), sheenRoughness: 0.7, env: 0.5 });
    this.mesh = skinned(b, m); this.g.add(this.mesh); this.kind = petKind(w);
  }
  set(p, br, lift, up = 0) {   // up: the head raised that much (resting on a fold of the blanket); drawing only
    const d = this.w.d, j = pet(p, d); this.j = j; this.g.position.y = lift;
    if (up > 0) { j.head = [j.head[0], j.head[1] + up, j.head[2]]; j.neck = [j.neck[0], j.neck[1] + up * 0.45, j.neck[2]]; }
    const k = 1 + br * 0.04; pose(this.mesh, petBones(j, d), n => n === 'sp3' || n === 'sp4' ? k : 1);
  }
  // breathing: the chest bones a little thicker
  thick(br) { const k = 1 + br * 0.04; return n => n === 'sp3' || n === 'sp4' ? k : 1; }
  // joints already put on the ground by settle.js
  place(j, br) { this.j = j; this.g.position.y = 0; pose(this.mesh, petBones(j, this.w.d), this.thick(br)); }
}
export const loadPet = w => fetchBody(petUrl(petKind(w)));

