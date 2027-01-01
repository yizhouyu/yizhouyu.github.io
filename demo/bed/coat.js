// Surfaces of the carved bodies (skin.js): fur, skin and cloth. Everything is computed from the rest-pose position of each point
// (the mesh's own position attribute, before skinning), so patterns and painted lines stay put on the body however it bends.
// Needs only three.js 0.170.
import * as THREE from './vendor/three.module.min.js?v=15ef33d6';

// value noise in 3D, smooth; and the bump of a normal from a height via screen derivatives (as three's bump map does)
const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 bumpN(vec3 surf, vec3 n, float h, float fd){ vec3 sx = dFdx(surf), sy = dFdy(surf), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
// distance from p to the segment a-b
float seg(vec3 p, vec3 a, vec3 b){ vec3 pa = p - a, ba = b - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * t); }
`;

export const MAXINK = 128;
// strokes: [{pts: [[x,y,z]...], r, k}] in rest space; k = which ink colour (0..3). Packed as segments for the shader.
export function packInk(strokes) {
  const a = [], b = [];
  // r: one radius, or one per point (a tapered line); a: optional strength per point, kept in the fraction of the colour index
  for (const s of strokes) for (let i = 0; i + 1 < s.pts.length; i++) {
    const r = Array.isArray(s.r) ? (s.r[i] + s.r[i + 1]) / 2 : s.r, al = s.a ? (s.a[i] + s.a[i + 1]) / 2 : 1;
    a.push(new THREE.Vector4(...s.pts[i], r)); b.push(new THREE.Vector4(...s.pts[i + 1], (s.k || 0) + 4 * (s.ax || 0) + (1 - Math.min(1, al)) * 0.45)); }   // colour + 4 x axis, strength in the fraction
  const n = Math.min(a.length, MAXINK); while (a.length < MAXINK) { a.push(new THREE.Vector4(1e4, 1e4, 1e4, 0)); b.push(new THREE.Vector4(1e4, 1e4, 1e4, 0)); }
  return { a: a.slice(0, MAXINK), b: b.slice(0, MAXINK), n };
}

/* o: { fur: { scale (1/in), streak, bump, len } | null, stripes: { color, freq, warp } | null, ink: packInk(), inkColors: [THREE.Color x4],
        inkAxes: up to 4 x [x,y,z,depth] (a line is measured across its axis, only within depth of it),
        inkCenter: [x,y,z,r] (bounding sphere of the strokes), roughness, sheen, sheenColor, print: { tex, scale } } */
export function surface(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: o.roughness ?? 0.85, metalness: 0, sheen: o.sheen ?? 0, sheenColor: o.sheenColor || new THREE.Color('#ffffff'), sheenRoughness: o.sheenRoughness ?? 0.6, envMapIntensity: o.env ?? 0.6 });
  const fur = o.fur, st = o.stripes, ink = o.ink || packInk([]), pr = o.print;
  const U = {
    uFur: { value: new THREE.Vector4(fur ? fur.scale : 1, fur ? fur.streak : 0, fur ? fur.bump : 0, fur ? fur.along ?? 0.18 : 0) },
    uStripe: { value: new THREE.Vector4(st ? st.freq : 0, st ? st.warp : 0, st ? st.amount ?? 1 : 0, st ? st.width ?? 0.5 : 0) }, uStripeC: { value: new THREE.Color(st ? st.color : '#000') },
    uInkA: { value: ink.a }, uInkB: { value: ink.b }, uInkN: { value: ink.n }, uInkC: { value: (o.inkColors || []).concat([0, 0, 0, 0].map(() => new THREE.Color('#000'))).slice(0, 4) },
    uInkS: { value: new THREE.Vector4(...(o.inkCenter || [0, 0, 0, -1])) }, uInkP: { value: [0, 1, 2, 3].map(i => new THREE.Vector4(...((o.inkAxes || [])[i] || [0, 0, 1, -1]))) },
    uPrint: { value: pr ? pr.tex : null }, uPrintS: { value: pr ? pr.scale : 0 }, uFloor: { value: 0 }, uAO: { value: 0 },
  };
  m.userData.u = U;
  m.customProgramCacheKey = () => 'coat' + (fur ? 1 : 0) + (st ? 1 : 0) + (ink.n ? 1 : 0) + (pr ? 1 : 0) + (o.ao ? 'a' : '');
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 flow; attribute float mark; attribute float mark2; attribute vec3 color2; attribute float rmix; varying vec3 vB; varying vec3 vFl; varying float vMk; varying float vMk2; varying vec3 vBN; varying vec3 vC2; varying float vMx;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvB = position; vFl = flow; vBN = normal; vC2 = color2; vMx = rmix; vMk = mark; vMk2 = mark2;`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}
varying vec3 vB; varying vec3 vFl; varying float vMk; varying float vMk2; varying vec3 vBN; varying vec3 vC2; varying float vMx;
uniform vec4 uFur, uStripe, uInkS; uniform vec4 uInkP[4]; uniform vec3 uStripeC; uniform vec4 uInkA[${MAXINK}], uInkB[${MAXINK}]; uniform int uInkN; uniform vec3 uInkC[4];
${pr ? 'uniform sampler2D uPrint; uniform float uPrintS;' : ''}
float gFur;`);
    // colour: streaks of fur along the flow, stripes, painted lines; fades the fine detail out where it would be smaller than a pixel
    f = f.replace('#include <color_fragment>', `
float bw = fwidth(vMx) * 0.75 + 0.01, rmS = smoothstep(0.5 - bw, 0.5 + bw, vMx), mkS = mix(vMk, vMk2, rmS); diffuseColor.rgb *= mix(vColor, vC2, rmS);
{
  vec3 fl = normalize(vFl + vec3(1e-4)); gFur = 0.0;
  ${fur ? `
  vec3 q = vB * uFur.x; float al = dot(q, fl); vec3 qs = q - fl * al * (1.0 - uFur.w);
  float px = length(fwidth(qs)); float keep = 1.0 - smoothstep(0.35, 1.1, px);
  float n = vn3(qs) * 0.6 + vn3(qs * 2.3 + 7.1) * 0.4; gFur = (n - 0.5) * keep;
  float soft = 1.0 - 0.7 * smoothstep(0.42, 0.68, dot(diffuseColor.rgb, vec3(0.333))); gFur *= soft;   // white fur (a cat's face, a chest) reads soft, not carved
  float big = (vn3(vB * 0.35 + 3.0) - 0.5) * soft;
  diffuseColor.rgb *= 1.0 + gFur * uFur.y + big * 0.3 * uFur.y;` : ''}
  ${st ? `
  { vec3 p = vB; float w = vn3(p * 0.45) * uStripe.y + vn3(p * 1.3 + 4.0) * uStripe.y * 0.35;
    float s = sin((dot(p, fl) * 0.0 + p.z) * uStripe.x + w * 6.2832); float dp = length(fwidth(p.z)) * uStripe.x;
    float band = smoothstep(uStripe.w - 0.22 - dp, uStripe.w + 0.22 + dp, s) * (1.0 - smoothstep(0.8, 2.0, dp));
    diffuseColor.rgb = mix(diffuseColor.rgb, uStripeC, band * mkS * uStripe.z); }` : ''}
  ${pr ? `
  { vec3 w = abs(normalize(vBN)); w = pow(w, vec3(4.0)); w /= w.x + w.y + w.z; vec3 p = vB * uPrintS;
    vec3 c = texture2D(uPrint, p.yz).rgb * w.x + texture2D(uPrint, p.xz).rgb * w.y + texture2D(uPrint, p.xy).rgb * w.z;
    diffuseColor.rgb *= mix(vec3(1.0), c, mkS); }` : ''}
  if (uInkN > 0 && length(vB - uInkS.xyz) < uInkS.w) {
    float aa = length(fwidth(vB)) * 0.9;
    for (int i = 0; i < ${MAXINK}; i++) { if (i >= uInkN) break; vec4 a = uInkA[i], b = uInkB[i];
      int n = int(floor(b.w + 0.001)), c = n - (n / 4) * 4, ai = n / 4; float al = 1.0 - (b.w - float(n)) / 0.45;
      vec4 P = ai == 0 ? uInkP[0] : ai == 1 ? uInkP[1] : ai == 2 ? uInkP[2] : uInkP[3];
      float d;
      if (P.w > 0.0) { vec3 ax = P.xyz; float dz = dot(vB - (a.xyz + b.xyz) * 0.5, ax); if (abs(dz) > P.w) continue;
        d = seg(vB - ax * dot(vB, ax), a.xyz - ax * dot(a.xyz, ax), b.xyz - ax * dot(b.xyz, ax)); }       // seen along the face axis
      else d = seg(vB, a.xyz, b.xyz);
      float rr = max(a.w, aa * 0.8); float k = (1.0 - smoothstep(rr - aa, rr + aa, d)) * min(1.0, a.w / rr);   // thinner than a pixel: wider and fainter, never dotted
      vec3 ic = c == 0 ? uInkC[0] : c == 1 ? uInkC[1] : c == 2 ? uInkC[2] : uInkC[3];
      diffuseColor.rgb = mix(diffuseColor.rgb, ic, k * al * (c == 1 ? 0.85 : 1.0)); }
  }
}`);
    if (fur) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gFur * uFur.z, faceDirection);`);
    // o.ao: the room's light (not the sun) is dimmed within an inch above uFloor, where a pet lies on the bed
    if (o.ao) { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
      f = f.replace('#include <common>', '#include <common>\nvarying float vWY; uniform float uFloor, uAO;').replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ float ao = 1.0 - uAO * (1.0 - smoothstep(0.0, 1.5, vWY - uFloor)); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; }`); }
    sh.fragmentShader = f;
  };
  return m;
}
