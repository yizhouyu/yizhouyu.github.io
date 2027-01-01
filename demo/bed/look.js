// How things look: light, cloth, wood, fur, skin, hair. Pure appearance: nothing here changes a number or a position.
// Every texture is drawn by this file at load time (no image files, no outside models), so the page stays small and owes no licence.
import * as T from './vendor/three.module.min.js?v=e301c947';

export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, f) => a + (b - a) * f, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- quality: phones and slow machines get fewer fur layers and smaller shadows ---------- */
export const Q = (() => {
  let lo = false; try { const q = new URLSearchParams(location.search).get('q'); lo = q === 'lo' || (q !== 'hi' && ((navigator.hardwareConcurrency || 8) <= 4 || matchMedia('(max-width:640px)').matches)); } catch (e) { }
  return { lo, shells: lo ? 6 : 12, shadow: lo ? 1024 : 2048 };
})();

/* ---------- signed distances, for heads, paws and hands ---------- */
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const S = {
  smin(a, b, k) { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return mix(b, a, h) - k * h * (1 - h); },
  smax(a, b, k) { return -S.smin(-a, -b, k); },
  ell(p, c, r) { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = len3(x, y, z), k1 = len3(x / r[0], y / r[1], z / r[2]); return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1; },
  sph(p, c, r) { return len3(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r; },
  cap(p, a, b, r) { const pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], h = clamp((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2), 0, 1); return len3(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - (Array.isArray(r) ? mix(r[0], r[1], h) : r); },
  box(p, c, h, r) { const q = [Math.abs(p[0] - c[0]) - h[0] + r, Math.abs(p[1] - c[1]) - h[1] + r, Math.abs(p[2] - c[2]) - h[2] + r]; return len3(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0) - r; },
};
// a closed surface around `c` that follows sdf: every direction of a sphere is pushed out to where the shape ends; normals from the gradient
export function wrap(sdf, { c = [0, 0, 0], R = 2.6, w = 56, h = 40, attrs } = {}) {
  const g = new T.SphereGeometry(1, w, h), P = g.attributes.position, N = g.attributes.normal, p = [0, 0, 0], e = 0.004;
  const f = (x, y, z) => { p[0] = x; p[1] = y; p[2] = z; return sdf(p); };
  for (let i = 0; i < P.count; i++) {
    const dx = P.getX(i), dy = P.getY(i), dz = P.getZ(i); let a = 0, b = R;
    for (let k = 1; k <= 48; k++) { const t = R * (1 - k / 48); if (f(c[0] + dx * t, c[1] + dy * t, c[2] + dz * t) < 0) { a = t; b = t + R / 48; break; } }
    for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (f(c[0] + dx * m, c[1] + dy * m, c[2] + dz * m) < 0) a = m; else b = m; }
    const x = c[0] + dx * a, y = c[1] + dy * a, z = c[2] + dz * a; P.setXYZ(i, x, y, z);
    const nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), l = len3(nx, ny, nz) || 1; N.setXYZ(i, nx / l, ny / l, nz / l);
  }
  if (attrs) attrs(g); return g;
}

/* ---------- drawn textures ---------- */
const canvas = (n, m = n) => { const c = document.createElement('canvas'); c.width = n; c.height = m; return c; };
function noise2(seed) { const r = []; let s = seed * 9301 + 49297; for (let i = 0; i < 512; i++) { s = (s * 9301 + 49297) % 233280; r.push(s / 233280); } const H = (x, y) => r[((x & 255) + ((y & 255) * 57 & 255) * 1) & 511 ^ 0] * 0.5 + r[((x * 31 + y * 17) & 511)] * 0.5;
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = H(xi, yi), b = H(xi + 1, yi), c = H(xi, yi + 1), d = H(xi + 1, yi + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return mix(mix(a, b, su), mix(c, d, su), sv); }; }
// height field (n x n, tiling) -> normal map
function normalTex(n, height, strength = 2, rep = 1) {
  const H = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = height(x / n, y / n);
  const c = canvas(n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const hx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], hy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]; let nx = -hx * strength, ny = hy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); const o = (y * n + x) * 4; d[o] = (nx / l * 0.5 + 0.5) * 255; d[o + 1] = (ny / l * 0.5 + 0.5) * 255; d[o + 2] = (nz / l * 0.5 + 0.5) * 255; d[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t;
}
function colorTex(n, m, paint, srgb = true) { const c = canvas(n, m), g = c.getContext('2d'); paint(g, n, m); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
const memo = f => { let v; return () => v || (v = f()); };

const nz = noise2(7), nz2 = noise2(19);
// fine cotton weave + a few soft creases; one tile = 4 inches
// (no thread-scale weave: finer than a pixel at every distance the page shows, it only made moire)
export const weave = memo(() => normalTex(256, (u, v) => nz(u * 6, v * 6) * 0.9 + nz2(u * 14 + 3, v * 3) * 0.35, 3.2));
// a duvet: stitched channels every 9 inches across, puffy between; one tile = 18 inches
export const quilt = memo(() => normalTex(256, (u, v) => { const ch = Math.abs(Math.sin(v * Math.PI * 2)); return Math.pow(ch, 0.45) * 0.55 + nz(u * 5, v * 5) * 0.25; }, 7));
// mattress top: diamond quilting; one tile = 10 inches
export const diamonds = memo(() => normalTex(256, (u, v) => { const a = Math.abs(Math.sin((u + v) * Math.PI * 2)), b = Math.abs(Math.sin((u - v) * Math.PI * 2)); return Math.pow(Math.min(a, b), 0.35) * 0.5 + nz(u * 16, v * 16) * 0.05; }, 6));
// headboard: upholstered channels, one tile = 7 inches
export const channels = memo(() => normalTex(128, (u) => Math.pow(Math.abs(Math.sin(u * Math.PI)), 0.4) * 0.6 + nz(u * 40, 0) * 0.02, 5));
// linen look for the headboard
export const linen = memo(() => colorTex(256, 256, (g, n) => { g.fillStyle = '#C9BBA7'; g.fillRect(0, 0, n, n); for (let i = 0; i < 2600; i++) { const x = Math.random() * n, y = Math.random() * n, h = Math.random() < 0.5; g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,250,240' : '120,100,80'},${0.05 + Math.random() * 0.06})`; g.fillRect(x, y, h ? 6 + Math.random() * 18 : 1, h ? 1 : 6 + Math.random() * 18); } }));
// oak: long grain with a few darker lines; u across the board, v along it
export const oak = memo(() => colorTex(512, 512, (g, n) => { const im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, ring = Math.sin((u * 26 + nz(u * 4, v * 1.2) * 3.2) * Math.PI) * 0.5 + 0.5, fl = nz2(u * 90, v * 3) * 0.5, k = 0.82 + ring * 0.1 + fl * 0.1 - Math.pow(ring, 9) * 0.12, o = (y * n + x) * 4; d[o] = 196 * k; d[o + 1] = 152 * k; d[o + 2] = 108 * k; d[o + 3] = 255; }
  g.putImageData(im, 0, 0); }));
export const oakN = memo(() => normalTex(256, (u, v) => nz2(u * 90, v * 3) * 0.3 + Math.sin((u * 26 + nz(u * 4, v * 1.2) * 3.2) * Math.PI) * 0.05, 1.5));
// a wool rug with a border
export const rugTex = memo(() => colorTex(512, 512, (g, n) => { const im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, e = Math.min(u, v, 1 - u, 1 - v), band = e > 0.035 && e < 0.06 ? 0.86 : 1, k = (0.94 + nz(u * 140, v * 140) * 0.08 + nz2(u * 9, v * 9) * 0.04) * band, o = (y * n + x) * 4; d[o] = 236 * k; d[o + 1] = 228 * k; d[o + 2] = 214 * k; d[o + 3] = 255; }
  g.putImageData(im, 0, 0); }));
export const rugN = memo(() => normalTex(256, (u, v) => nz(u * 160, v * 160) * 0.6 + nz2(u * 40, v * 40) * 0.3, 2.5));
// floor boards, about 5 inches wide, in a 120 inch tile; and a round fade so the floor melts into the page
export const floor = memo(() => colorTex(1024, 1024, (g, n) => { const im = g.createImageData(n, n), d = im.data, bw = n / 24;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const b = Math.floor(x / bw), off = ((b * 7919) % 13) / 13, u = (x % bw) / bw, v = (y / n + off) % 1, end = Math.floor((y / n + off) * 3) , tone = 0.9 + (((b * 31 + end * 17) % 11) / 11) * 0.12, gr = Math.sin((u * 3 + nz(b * 3 + u, v * 6) * 2.5) * Math.PI * 2) * 0.03 + nz2(u * 8 + b * 5, v * 40) * 0.05, seam = u < 0.025 || (v * 3) % 1 < 0.004 ? 0.82 : 1, k = (tone + gr) * seam, o = (y * n + x) * 4; d[o] = 214 * k; d[o + 1] = 186 * k; d[o + 2] = 152 * k; d[o + 3] = 255; }
  g.putImageData(im, 0, 0); }));
export const fade = memo(() => { const t = colorTex(256, 256, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#fff'); r.addColorStop(0.85, '#555'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, n, n); }, false); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; });
// a round soft shadow, for contact under the bed
export const blob = memo(() => { const t = colorTex(128, 128, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); }, false); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; });
// pyjama prints, tinted by the sleeper's colour: one tile = 3 inches
export function print(kind, base) {
  const c = new T.Color(base), hex = '#' + c.getHexString(), lt = '#' + c.clone().lerp(new T.Color('#FFFFFF'), 0.55).getHexString(), dk = '#' + c.clone().multiplyScalar(0.72).getHexString();
  return colorTex(128, 128, (g, n) => { g.fillStyle = hex; g.fillRect(0, 0, n, n);
    if (kind === 'stripe') { g.fillStyle = lt; for (let i = 0; i < 4; i++) g.fillRect(i * n / 4, 0, n / 14, n); g.fillStyle = dk; for (let i = 0; i < 4; i++) g.fillRect(i * n / 4 + n / 10, 0, 2, n); }
    else if (kind === 'check') { g.globalAlpha = 0.28; g.fillStyle = dk; g.fillRect(0, 0, n / 3, n); g.fillRect(0, 0, n, n / 3); g.globalAlpha = 0.5; g.fillStyle = lt; g.fillRect(n * 0.62, 0, 3, n); g.fillRect(0, n * 0.62, n, 3); }
    else if (kind === 'dots') { g.fillStyle = lt; for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.arc(x * n, y * n, n * 0.06, 0, 7); g.fill(); } }
    else if (kind === 'stars') { g.fillStyle = '#FFF6D8'; for (const [x, y, s] of [[0.25, 0.3, 1], [0.72, 0.7, 0.8], [0.8, 0.18, 0.55]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? 0.045 : 0.11) * n * s; g.lineTo(x * n + Math.cos(a) * r, y * n + Math.sin(a) * r); } g.fill(); } }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.035)`; g.fillRect(Math.random() * n, Math.random() * n, 2, 2); } });
}

/* ---------- light from all around: a soft room, rendered once into an environment map ---------- */
export function environment(renderer) {
  const sc = new T.Scene(), box = new T.BoxGeometry(1, 1, 1), room = new T.Mesh(box, new T.MeshBasicMaterial({ color: '#BFB6AA', side: T.BackSide })); room.scale.set(40, 22, 40); room.position.y = 9; sc.add(room);
  const lamp = (x, y, z, sx, sy, sz, k, col = '#FFFFFF') => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); sc.add(m); };
  lamp(-19.8, 10, 4, 0.1, 9, 14, 6, '#FFF3E2'); lamp(0, 19.8, 0, 16, 0.1, 16, 3.2); lamp(19.8, 9, -4, 0.1, 6, 8, 1.6, '#EAF0FF'); lamp(0, 7, 19.8, 12, 6, 0.1, 1.4); lamp(0, -1.9, 0, 40, 0.1, 40, 0.5, '#D8C6B0');
  const pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.03); pm.dispose(); box.dispose(); return rt.texture;
}

/* ---------- fur: the surface itself (streaked, with a soft sheen), plus thin layers further out where strands end at random heights ---------- */
// attributes every furry mesh carries: furp (x across the hair, y along it, inches), coat (light, accent, along, around), comb (the way the hair lies)
const FURV = `
#ifdef FUR
attribute vec3 furp; attribute vec4 coat; attribute vec3 comb; varying vec3 vFP; varying vec4 vCoat; varying float vFH; uniform float uLen, uShells, uComb;
#endif
`;
const FURF = `
#ifdef FUR
varying vec3 vFP; varying vec4 vCoat; varying float vFH; uniform vec3 uC0, uC1, uC2; uniform float uDen, uStripe, uRoot, uTip, uStreak;
float fh1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fvn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(fh1(i), fh1(i + vec2(1.0, 0.0)), u.x), mix(fh1(i + vec2(0.0, 1.0)), fh1(i + 1.0), u.x), u.y); }
#endif
`;
export function furMaterial(o, shell) {
  const m = new T.MeshPhysicalMaterial({ roughness: o.rough ?? 0.78, metalness: 0, envMapIntensity: 0.5, sheen: o.sheen ?? 0.45, sheenRoughness: 0.55, sheenColor: new T.Color(o.c1).lerp(new T.Color('#FFFFFF'), 0.3).multiplyScalar(0.6) });
  if (shell) m.alphaToCoverage = true;
  const u = { uC0: { value: new T.Color(o.c0) }, uC1: { value: new T.Color(o.c1) }, uC2: { value: new T.Color(o.c2 || o.c0) }, uDen: { value: o.den || 6 }, uStripe: { value: o.stripe || 0 }, uRoot: { value: o.root ?? 0.9 }, uTip: { value: o.tip ?? 1.0 },
    uLen: { value: o.len || 0.3 }, uShells: { value: Q.shells }, uComb: { value: o.combK ?? 1.6 }, uStreak: { value: o.streak ?? 0.32 } };
  m.defines = { FUR: '' }; if (shell) m.defines.SHELL = '';
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = FURV + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vFP = furp; vCoat = coat; vFH = 0.0;
      #ifdef SHELL
        vFH = (float(gl_InstanceID) + 1.0) / uShells;
        float sc = 1.0 / length(modelMatrix[0].xyz);
        vec3 gdir = normalize((vec4(0.0, -1.0, 0.0, 0.0) * modelMatrix).xyz);
        transformed += (objectNormal * vFH + (comb * uComb + gdir * 0.4) * vFH * vFH) * uLen * sc;
      #endif`);
    sh.fragmentShader = FURF + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 cc = mix(uC0, uC1, clamp(vCoat.x, 0.0, 1.0)); float ac = clamp(vCoat.y, 0.0, 1.0);
      if (uStripe > 0.0) { float w = sin(vCoat.z * uStripe + sin(vCoat.w * 2.1 + vCoat.z * 0.7) * 1.4 + (fvn(vFP.xy * 0.8) - 0.5) * 2.2); ac *= smoothstep(0.0, 0.7, w); }
      cc = mix(cc, uC2, ac);
      vec2 q = vec2(vFP.x * uDen, vFP.y * uDen * 0.18);
      float sk = fvn(q) * 0.65 + fvn(q * 2.3 + 7.0) * 0.35;
      cc *= 1.0 - uStreak * 0.5 + uStreak * sk;
      #ifdef SHELL
        vec2 c2 = vec2(vFP.x, vFP.y * 0.3) * uDen * 1.3; float nn = fvn(c2) * 0.6 + fvn(c2 * 2.7 + 3.1) * 0.4;
        float a = smoothstep(vFH - 0.2, vFH + 0.12, nn * 1.1); if (a < 0.03) discard; diffuseColor.a = a; cc *= 0.94 + 0.12 * nn;
      #endif
      diffuseColor.rgb = cc * mix(uRoot, uTip, vFH);`);
  };
  m.customProgramCacheKey = () => 'fur2' + (shell ? 's' : 'b'); m.fur = u; return m;
}
// a furry mesh: a base surface plus instanced layers sharing its geometry
export function furry(geo, o, parent) {
  const base = new T.Mesh(geo, furMaterial(o, false)); base.castShadow = true; base.receiveShadow = true; base.frustumCulled = false; parent.add(base);
  const n = Math.round(Q.shells * Math.min(1, (o.len || 0.3) / 0.3 + 0.25));
  if (n > 1 && (o.len || 0.3) > 0.04) { const mt = furMaterial(o, true); mt.fur.uShells.value = n; const sh = new T.InstancedMesh(geo, mt, n); sh.frustumCulled = false; sh.receiveShadow = true; sh.castShadow = false; for (let i = 0; i < n; i++) sh.setMatrixAt(i, new T.Matrix4()); parent.add(sh); base.shell = sh; }
  return base;
}

/* ---------- skin, cloth, hair ---------- */
export const skin = memo(() => ({}));
export function skinMat(col) { return new T.MeshPhysicalMaterial({ color: col, roughness: 0.62, metalness: 0, sheen: 0.5, sheenColor: new T.Color(col).lerp(new T.Color('#FF6A4A'), 0.4), sheenRoughness: 0.6, envMapIntensity: 0.5 }); }
export function clothMat(map, o = {}) { const n = weave(); return new T.MeshPhysicalMaterial({ map, color: o.color || '#FFFFFF', normalMap: n, normalScale: new T.Vector2(o.ns ?? 0.55, o.ns ?? 0.55), roughness: o.rough ?? 0.9, sheen: o.sheen ?? 0.6, sheenColor: new T.Color('#FFFFFF'), sheenRoughness: 0.75, envMapIntensity: 0.6, side: o.side || T.FrontSide, vertexColors: !!o.vc }); }
