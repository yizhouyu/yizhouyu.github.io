// Copied from the bed demo (demos/bed/site), unchanged but for the import path.
// Bones for the drawn bodies, made from the joints of rig.js. The carved meshes (build/bodies) are weighted to these bones in a rest
// pose; on the page the same function turns the joints of any pose into bone frames. Pure numbers, no drawing.
// A bone: origin o, axis y (unit, along the bone), x (unit, across), len. Frames follow the body's own side/back/front vectors.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
function bone(name, o, to, ref, len) {
  const v = sub(to, o), l = len ?? Math.hypot(...v), y = nrm(v); let x = sub(ref, y.map(q => q * dot(ref, y)));
  if (Math.hypot(...x) < 1e-4) x = Math.abs(y[1]) < 0.9 ? cross([0, 1, 0], y) : [1, 0, 0]; x = nrm(x); return { name, o, y, x, len: l };
}
export const PET_BONES = ['sp0', 'sp1', 'sp2', 'sp3', 'sp4', 'neck', 'head', 'fl0', 'fl1', 'fl2', 'fr0', 'fr1', 'fr2', 'hl0', 'hl1', 'hl2', 'hr0', 'hr1', 'hr2', 'tl0', 'tl1', 'tl2', 'tl3', 'tl4'];
export function petBones(j, d) {
  const s = j.spine, o = [];
  for (let i = 0; i < 5; i++) o.push(bone('sp' + i, s[i], s[i + 1], j.side));
  o.push(bone('neck', s[5], j.neck, j.side));
  o.push(bone('head', j.head, add(j.head, j.fd), cross(j.hup, j.fd), d.head));                       // y: where the face points, x: the head's own side
  const nm = ['fl', 'fr', 'hl', 'hr'];
  j.legs.forEach((l, i) => { const dir = nrm(sub(l[2], l[1])), down = Math.abs(dot(dir, j.back)), toes = nrm(add(j.u, dir, (1 - down) * 1.4));
    o.push(bone(nm[i] + 0, l[0], l[1], j.u), bone(nm[i] + 1, l[1], l[2], j.u), bone(nm[i] + 2, l[2], add(l[2], toes), j.side, d.rL * 2)); });
  for (let i = 0; i < 5; i++) o.push(bone('tl' + i, j.tail[i], j.tail[i + 1], j.side));
  return o;
}
// j..: helper bones at the shoulder, elbow, hip and knee that turn half as much as the two bones they join, so the skin there
// keeps its volume when a limb bends (plain linear skinning would pinch it).
export const HUMAN_BONES = ['sp0', 'sp1', 'neck', 'head', 'clL', 'clR', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'snL', 'ftL', 'thR', 'snR', 'ftR', 'jsL', 'jsR', 'jeL', 'jeR', 'jhL', 'jhR', 'jkL', 'jkR'];
const half = (name, o, a, b, ref) => bone(name, o, add(o, nrm(add(nrm(a), nrm(b)))), ref, 1);
// where the toes point: along the body's front when upright; lying down, a relaxed foot tips toward the end of the bed and rolls
// outward (drawing only: the counting capsules end at the ankle)
export function toes(j, l) {
  const dir = nrm(sub(l[2], l[1])), lie = 1 - Math.abs(dir[1]), out = dot(sub(l[0], j.hip), j.side) < 0 ? j.side.map(x => -x) : j.side;
  return nrm(add(add(j.front, dir, 0.6 * lie), out, 0.75 * lie));
}
export function humanBones(j, d, rest = false) {   // rest: the pose the meshes were carved in (feet straight up)
  const mid = lerp(j.hip, j.neck, 0.55), o = [bone('sp0', j.hip, mid, j.side), bone('sp1', mid, j.neck, j.side), bone('neck', j.neck, j.head, j.side)];
  o.push(bone('head', j.head, add(j.head, j.u), cross(j.u, j.face), d.head));                          // y: toward the crown, x: the head's own side
  const shl = add(j.neck, j.u, -d.h * 0.028);
  o.push(bone('clL', shl, j.armL[0], j.u), bone('clR', shl, j.armR[0], j.u));
  for (const [k, a] of [['L', j.armL], ['R', j.armR]]) { const f = nrm(sub(a[2], a[1])); o.push(bone('ua' + k, a[0], a[1], j.front), bone('fa' + k, a[1], a[2], j.front), bone('ha' + k, a[2], add(a[2], f), j.front, d.h * 0.07)); }
  for (const [k, l] of [['L', j.legL], ['R', j.legR]]) o.push(bone('th' + k, l[0], l[1], j.front), bone('sn' + k, l[1], l[2], j.front), bone('ft' + k, l[2], add(l[2], rest ? j.front : toes(j, l)), j.side, d.h * 0.09));
  for (const [k, a] of [['L', j.armL], ['R', j.armR]]) o.push(half('js' + k, a[0], sub(a[0], shl), sub(a[1], a[0]), j.front), half('je' + k, a[1], sub(a[1], a[0]), sub(a[2], a[1]), j.front));
  const down = j.u.map(x => -x);
  for (const [k, l] of [['L', j.legL], ['R', j.legR]]) o.push(half('jh' + k, l[0], down, sub(l[1], l[0]), j.front), half('jk' + k, l[1], sub(l[1], l[0]), sub(l[2], l[1]), j.front));
  return o;
}
