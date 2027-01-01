// People and children as one carved, skinned mesh each (build/bodies/people.py), plus a hair mesh carried by the head bone.
// Stand-alone: needs three.js 0.170, bones.js and skin.js, coat.js; nothing of the bed. How to use it: PEOPLE.md.
import * as T from './vendor/three.module.min.js?v=fcefc3c3';
import { humanBones } from './bones.js?v=fcefc3c3';
import { fetchBody, pose } from './skin.js?v=fcefc3c3';
import { surface, packInk } from './coat.js?v=fcefc3c3';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BASE = new URL('./bodies/', import.meta.url), VER = new URL(import.meta.url).searchParams.get('v') || '';
export const bodyUrl = name => new URL(name + '.bin' + (VER ? '?v=' + VER : ''), BASE).href;
export const REST_H = { adult: 66, kid: 40 };
export const HAIRS = ['p0', 'p1', 'p2', 'p3', 'k0', 'k1'];
export const SKINS = ['#F1CDB0', '#E7BB98', '#D9A27E', '#BF8661', '#9C6A4A', '#7A5038'];
export const HAIR_COLORS = ['#2B211D', '#4A3426', '#6E4B32', '#A0703F', '#C9A26A', '#8A8580'];
// adult hair styles are cut for one of the two adult heads (male 'adult', female 'adultf'); sex: 'm' | 'f' overrides
export const SEX = { p0: 'm', p1: 'f', p2: 'm', p3: 'f' };
export const load = (kind, hair, sex) => { const k = kind === 'adult' && (sex || SEX[hair]) === 'f' ? 'adultf' : kind; return Promise.all([fetchBody(bodyUrl(k)), hair ? fetchBody(bodyUrl(hair)) : null]); };

// per vertex colours of the body: skin with a little warmth on cheeks, nose and ears, lips; shirt, trousers, cuffs
function paint(body, o) {
  const { head, geo, region } = body, P = geo.attributes.position, n = P.count, R = head.regions, hb = head.bones.find(b => b.name === 'head');
  const hx = new T.Vector3(...hb.x), hy = new T.Vector3(...hb.y), hz = new T.Vector3().crossVectors(hx, hy), ho = new T.Vector3(...hb.o), dh = hb.len;
  const col = new Float32Array(n * 3), mk = new Float32Array(n), fl = new Float32Array(n * 3), c = new T.Color(), v = new T.Vector3();
  const skin = new T.Color(o.skin), warm = new T.Color(o.skin).lerp(new T.Color('#E0615A'), 0.32), lip = new T.Color(o.skin).lerp(new T.Color('#B8544E'), 0.42), lid = new T.Color(o.skin).multiplyScalar(0.93);
  const shirt = new T.Color(o.print ? '#FFFFFF' : o.shirt), pants = new T.Color(o.print && o.printPants ? '#FFFFFF' : o.pants || o.shirt), cuff = new T.Color(o.cuff || o.shirt), sole = new T.Color(o.skin).lerp(new T.Color('#F3D9C8'), 0.4);
  const col2 = new Float32Array(n * 3), mk2 = new Float32Array(n);
  for (let i = 0; i < n; i++) for (const two of [0, 1]) {
    const r = R[(two ? body.region2 : region)[i]]; v.set(P.getX(i), P.getY(i), P.getZ(i)).sub(ho); const x = v.dot(hx) / dh, y = v.dot(hy) / dh, z = v.dot(hz) / dh;
    if (r === 'shirt') c.copy(shirt); else if (r === 'pants') c.copy(pants); else if (r === 'cuff') c.copy(cuff);
    else if (r === 'lip') c.copy(lip);
    else {
      c.copy(r === 'lid' ? lid : r === 'sole' ? sole : skin);
      if (Math.abs(y) < 1.3 && Math.abs(x) < 1.2) {
        const cheek = Math.exp(-(((Math.abs(x) - 0.38) / 0.16) ** 2 + ((y + 0.3) / 0.14) ** 2)) * ss(0.3, 0.55, z), nose = Math.exp(-((x / 0.08) ** 2 + ((y + 0.3) / 0.1) ** 2)) * ss(0.6, 0.8, z);
        const ear = ss(0.62, 0.72, Math.abs(x)) * ss(0.35, 0.1, Math.abs(y + 0.08)) * ss(0.4, 0.2, Math.abs(z + 0.04));
        c.lerp(warm, Math.min(1, cheek * (o.kid ? 0.6 : 0.62) + nose * (o.kid ? 0.3 : 0.5) + ear * (o.kid ? 0.3 : 0.5)));
        if (!o.kid) {   // lids a touch darker and warmer, the forehead a touch lighter: skin is never one flat colour
          const lid = Math.exp(-(((Math.abs(x) - 0.28) / 0.12) ** 2 + ((y - 0.0) / 0.075) ** 2)) * ss(0.4, 0.55, z), brow = ss(0.25, 0.55, y) * ss(0.3, 0.6, z) * ss(0.95, 0.7, y);
          c.lerp(warm, lid * 0.22); c.multiplyScalar(1 - lid * 0.05); c.lerp(new T.Color('#FFF3EA'), brow * 0.08);
        }
        if (!o.kid) {   // lips of the adult heads: a soft-edged colour on the carved lips, darker toward the line between them
          const ly = head.kind === 'adultf' ? -0.556 : -0.588, e = Math.hypot(x / 0.185, (y - ly - 0.004) / 0.082), lp = ss(1.18, 0.78, e) * ss(0.7, 0.8, z);
          if (lp > 0) c.lerp(lip, lp * (0.8 + 0.2 * ss(0.5, 0.0, Math.abs(y - ly) / 0.06)));
        }
      }
    }
    c.toArray(two ? col2 : col, i * 3); (two ? mk2 : mk)[i] = (r === 'shirt' || (r === 'pants' && o.printPants)) ? 1 : 0;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('color2', new T.BufferAttribute(col2, 3)); geo.setAttribute('mark', new T.BufferAttribute(mk, 1)); geo.setAttribute('mark2', new T.BufferAttribute(mk2, 1)); geo.setAttribute('flow', new T.BufferAttribute(fl, 3));
}

/* new Person(body, hair, { kid, h, skin, hair: colour, shirt, pants, cuff, print: texture, printScale, wide })
   body, hair: what load() gave. h: height in inches (the mesh is scaled from REST_H). wide: >1 for a broader build.
   .g is the group to add to a scene; .pose(j, d) puts it in the pose of joints j (rig.js person(), or any joints of the same shape). */
export class Person {
  constructor(body, hairBody, o = {}) {
    this.o = o; this.g = new T.Group();
    const b = { head: body.head, region: body.region, region2: body.region2, geo: body.geo.clone() }; paint(b, o);
    const hairC = new T.Color(o.hair || HAIR_COLORS[0]);
    const ink = packInk(body.head.ink || []), lash = new T.Color(o.hair || '#2B211D').lerp(new T.Color('#1A1412'), 0.78);
    const m = surface({ ink, inkColors: [lash, lash, new T.Color(hairC).lerp(new T.Color(o.skin), 0.18), new T.Color(o.skin).lerp(new T.Color('#7A3A34'), 0.5)], inkCenter: body.head.inkC, inkAxes: body.head.inkAxes,
      print: o.print ? { tex: o.print, scale: o.printScale || 1 / 4 } : null, roughness: 0.74, sheen: 0.25, sheenColor: new T.Color('#FFFFFF'), sheenRoughness: 0.75, env: 0.55,
      fur: { scale: 1.6, streak: 0.0, bump: 0.012, along: 1 } });
    const mesh = this.mesh = new T.SkinnedMesh(b.geo, m), bones = [], inv = [];
    for (const r of body.head.bones) { const n = new T.Bone(); n.name = r.name; n.matrixAutoUpdate = false; frame(r, n.matrix); bones.push(n); inv.push(n.matrix.clone().invert()); }
    mesh.add(...bones); mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.rest = body.head.bones; mesh.userData.byName = Object.fromEntries(body.head.bones.map((r, i) => [r.name, i]));
    this.g.add(mesh);
    if (hairBody) {
      const hg = hairBody.geo.clone(), hn = hg.attributes.position.count, hc = new Float32Array(hn * 3), fl = new Float32Array(hn * 3), mk = new Float32Array(hn), P = hg.attributes.position;
      // hair lies back from the forehead over the crown
      const hb = hairBody.head.bones.find(r => r.name === 'head'), ho = new T.Vector3(...hb.o), hx = new T.Vector3(...hb.x), hy = new T.Vector3(...hb.y), hz = new T.Vector3().crossVectors(hx, hy), from = ho.clone().addScaledVector(hy, hb.len * 0.5).addScaledVector(hz, hb.len * 1.1), f = new T.Vector3();
      for (let i = 0; i < hn; i++) { hairC.toArray(hc, i * 3); f.set(P.getX(i), P.getY(i), P.getZ(i)).sub(from).normalize(); fl.set([f.x, f.y, f.z], i * 3); }
      hg.setAttribute('color', new T.BufferAttribute(hc, 3)); hg.setAttribute('color2', new T.BufferAttribute(hc, 3)); hg.setAttribute('flow', new T.BufferAttribute(fl, 3)); hg.setAttribute('mark', new T.BufferAttribute(mk, 1)); hg.setAttribute('mark2', new T.BufferAttribute(mk, 1));
      const hm = surface({ fur: { scale: 1.7, streak: 0.16, bump: 0.025, along: 0.05 }, roughness: 0.55, sheen: 0.9, sheenColor: new T.Color(hairC).lerp(new T.Color('#FFFFFF'), 0.35), sheenRoughness: 0.35, env: 0.7 });
      const hi = mesh.userData.byName.head, si = hg.attributes.skinIndex; for (let i = 0; i < hn; i++) si.setXYZW(i, hi, 0, 0, 0);
      this.hair = new T.SkinnedMesh(hg, hm); this.hair.bind(mesh.skeleton, new T.Matrix4()); this.hair.frustumCulled = false; this.hair.castShadow = this.hair.receiveShadow = true; this.g.add(this.hair);
    }
  }
  pose(j, d) {
    const k = d.h / REST_H[this.o.kid ? 'kid' : 'adult'], wide = this.o.wide || 1, br = this.breath || 0;
    pose(this.mesh, humanBones(j, d), n => (n === 'sp0' || n === 'sp1' ? wide * (1 + br * 0.025) : 1) * k);
  }
}
function frame(f, out) {
  const X = new T.Vector3(...f.x), Y = new T.Vector3(...f.y), Z = new T.Vector3().crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
  return out.set(X.x, Y.x, Z.x, f.o[0], X.y, Y.y, Z.y, f.o[1], X.z, Y.z, Z.z, f.o[2], 0, 0, 0, 1);
}

// Joints for an upright body (for pages where people stand): feet on the floor at y = 0, facing +z, at x, z.
// o: { arms: degrees the arms are raised forward-up from hanging (0 hanging, 90 straight ahead, 170 overhead),
//      spread: degrees out to the side, elbow: degrees the elbows bend, squat: 0..1 (1 = deep squat), turn: degrees about the vertical }
// d is bodyDims(h) of rig.js. The result has the same shape as rig.js person(), so Person.pose(j, d) takes it.
export function standing(d, o = {}) {
  const r = (o.turn || 0) * Math.PI / 180, F = [Math.sin(r), 0, Math.cos(r)], S = [Math.cos(r), 0, -Math.sin(r)], U = [0, 1, 0];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix3 = (a, ka, b, kb) => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
  const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, D = Math.PI / 180, sq = Math.min(1, Math.max(0, o.squat || 0));
  const base = [o.x || 0, 0, o.z || 0];
  // legs: thigh tilts forward and the shin back as the body goes down; hips go back to keep the balance
  const th = sq * 100 * D, sn = sq * 95 * D, hipY = d.th * Math.cos(th) + d.sn * Math.cos(sn - 0) + d.h * 0.04;
  const hip = add(add(base, U, hipY), F, -sq * d.th * 0.45);
  const lean = sq * 35 * D, up = nrm(mix3(U, Math.cos(lean), F, Math.sin(lean)));
  const neck = add(hip, up, d.spine), head = add(neck, up, d.neck), shl = add(neck, up, -d.h * 0.028);
  const leg = sg => { const r0 = add(hip, S, sg * d.hip), knee = add(r0, nrm(mix3(U, -Math.cos(th), F, Math.sin(th))), d.th), ank = add(knee, nrm(mix3(U, -Math.cos(sn), F, -Math.sin(sn) * 0.35)), d.sn); ank[1] = Math.max(ank[1], d.h * 0.04); return [r0, knee, ank]; };
  const arm = sg => { const a = (o.arms || 0) * D, sp = (o.spread ?? 8) * D, e = (o.elbow ?? 10) * D, sh = add(shl, S, sg * d.sh);
    const dir = nrm(add(mix3(up, -Math.cos(a), F, Math.sin(a)), S, sg * Math.sin(sp))), el = add(sh, dir, d.ua);
    const fdir = nrm(add(dir, mix3(F, Math.sin(e), up, Math.sin(e) * 0.3), 1)), wr = add(el, fdir, d.fa); return [sh, el, wr]; };
  return { hip, neck, head, u: up, front: F, side: S, face: F, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) };
}
