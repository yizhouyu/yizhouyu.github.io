// Step 2's plate of rice as rice: a layer with an uneven edge and low lumps, loose grains on top and at the edge, a few
// grains fallen on the plate, and the temperature colors laid on the grains as heating goes on. Only the picture: the
// heating model (step2.js) still treats the food as a disc 1.2 cm thick and 11 cm in radius.
import * as T from './three.module.min.js?v=c871c535';

const TAU = Math.PI * 2;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
// the edge: radius in cm at angle a (plate frame, x and z), never outside the model's 11 cm
export const RE = (() => { seed = 5; const h = []; for (let k = 2; k <= 17; k++) h.push([k, rnd() * TAU, (.5 + rnd()) * .2 / Math.pow(k, .7)]);
  const lobes = [[.5, .45, .16], [1.35, -.55, .12], [2.2, .4, .2], [3.0, -.45, .14], [3.7, .5, .13], [4.6, -.6, .17], [5.3, .35, .12], [5.9, -.4, .1]]; // [angle, cm out (+) or in (-), width in rad]
  const d = (a, b) => { let x = (a - b) % TAU; if (x > Math.PI) x -= TAU; if (x < -Math.PI) x += TAU; return x; };
  return (a) => Math.max(9.2, Math.min(10.9, 10.1 + h.reduce((s, [k, p, A]) => s + A * Math.sin(k * a + p), 0) + lobes.reduce((s, [c, A, w]) => s + A * Math.exp(-((d(a, c) / w) ** 2)), 0))); })();
// low lumps on top, in cm (spooned out, then pressed flat)
const CL = (() => { seed = 9; const o = []; for (let i = 0; i < 14; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 8.6; o.push([r * Math.cos(a), r * Math.sin(a), .3 + rnd() * .2, 1.1 + rnd() * 1.1]); } return o; })();
const clumps = (x, z) => CL.reduce((s, [cx, cz, A, w]) => s + A * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (w * w)), 0) - .22;
const bump = (x, z) => clumps(x, z) + .09 * Math.sin(.9 * x + .3 * z + 1) + .07 * Math.sin(-.5 * x + 1.1 * z + 2) + .05 * Math.sin(1.7 * x - 1.3 * z) + .035 * Math.sin(2.9 * x + 2.3 * z + .5);
const Y0 = .6, TH = 1.2, SH = .8, GS = 6 * 1.45, GK = 1.45; // GS: cm per texture tile; GK: grain size against the bowl's rice // bottom, thickness, width of the rounded shoulder
export function surf(a, s) { // s 0..1 from the middle to the edge: point on the layer
  const re = RE(a), c = Math.cos(a), si = Math.sin(a), s0 = .86;
  if (s <= s0) { const r = s / s0 * (re - SH), x = r * c, z = r * si; return [x, Y0 + TH + bump(x, z), z]; }
  const u = (s - s0) / (1 - s0), f = u * Math.PI / 2, r = re - SH + SH * Math.sin(f), x = r * c, z = r * si, k = Math.cos(f);
  return [x, Y0 + (TH + bump(x, z)) * Math.pow(k, .8), z];
}
function layerGeo() {
  const NS = 220, NR = 40, pos = [], uv = [], idx = [];
  const col = [], shade = (p, s) => { const d = p[1] - (Y0 + TH); const v = Math.max(.72, Math.min(1, .93 + d * 1.1 - Math.max(0, s - .8) * .9)); col.push(v, v * .985, v * .96); };
  pos.push(...surf(0, 0)); uv.push(0, 0); shade(surf(0, 0), 0);
  for (let i = 1; i <= NR; i++) for (let j = 0; j < NS; j++) { const p = surf(j / NS * TAU, i / NR); pos.push(...p); uv.push(p[0] / GS, p[2] / GS); shade(p, i / NR); }
  const v = (i, j) => (i === 0 ? 0 : 1 + (i - 1) * NS + (j % NS));
  for (let j = 0; j < NS; j++) idx.push(0, v(1, j + 1), v(1, j));
  for (let i = 1; i < NR; i++) for (let j = 0; j < NS; j++) { const a = v(i, j), b = v(i, j + 1), c = v(i + 1, j), d = v(i + 1, j + 1); idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// plate surface height at radius r (makePlate's profile, R = 13)
const PK = 13 / 7.5, plateY = (r) => { const P = [[0, .55], [5 * PK, .55], [6.6 * PK, 1.05], [7.5 * PK, 1.35]]; for (let i = 1; i < P.length; i++) if (r <= P[i][0]) { const t = (r - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] + t * (P[i][1] - P[i - 1][1]); } return 1.35; };

// the temperature colors on the rice: the grain's own light and shade (its lit brightness over that of a lit grain top)
// times the color of the scale, not tone-mapped, so a grain top shows the scale's color exactly; k fades it in
export const U = { heat: { value: null }, k: { value: 0 }, ref: { value: .95 }, s: { value: .92 }, g: { value: 1 } }; // s: how much of the scale color goes on (the rest stays white rice); ref: brightness of the lit white rice, so the shading is about 1 on average
function heatify(m, inst) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHeat = U.heat; sh.uniforms.uK = U.k; sh.uniforms.uRef = U.ref;
    sh.vertexShader = 'varying vec2 vHuv;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 hp = vec4(transformed, 1.0);
      ${inst ? 'hp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);' : ''}
      vHuv = vec2(.5 + hp.x * 10.0 / 220.0, .5 + hp.z * 10.0 / 220.0);`);
    sh.uniforms.uS = U.s; sh.uniforms.uG = U.g;
    sh.fragmentShader = 'uniform sampler2D uHeat; uniform float uK; uniform float uRef; uniform float uS; uniform float uG; varying vec2 vHuv;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', `
      vec2 hd = vHuv - .5; float hr = length(hd); if (hr > .47) hd *= .47 / hr;
      vec3 hc = texture2D(uHeat, .5 + hd).rgb;
      vec3 tm = gl_FragColor.rgb;
      #if defined( TONE_MAPPING )
      tm = toneMapping(tm);
      #endif
      // the white rice's own light and shade (a lit grain brighter, the gaps darker), as a factor about 1 on average
      float shd = pow(clamp(dot(tm, vec3(.2126, .7152, .0722)) / uRef, .2, 1.6), uG);
      vec3 col = min(hc * shd, vec3(1.0));
      gl_FragColor.rgb = mix(tm, col, uS * uK); // the rest of the white shows through`);
  };
  m.customProgramCacheKey = () => 'heat' + (inst ? 'i' : '');
  return m;
}
// a glaze pattern on the plate's rim, at three uneven places (so a turn shows)
function motifTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const leaf = (x, y, r, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#5f8a4e'; g.beginPath(); g.ellipse(0, 0, r, r * .38, 0, 0, TAU); g.fill(); g.restore(); };
  const flower = (x, y, r, col) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.fillStyle = col; g.beginPath(); g.arc(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .5, 0, TAU); g.fill(); } g.fillStyle = '#e9b84a'; g.beginPath(); g.arc(x, y, r * .3, 0, TAU); g.fill(); };
  leaf(70, 70, 34, -.5); leaf(186, 62, 30, .6); leaf(128, 96, 26, 0); flower(104, 58, 30, '#d4545a'); flower(160, 70, 24, '#e27d8a'); flower(58, 48, 14, '#e27d8a');
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function riceTex() {
  const W = 1024, grains = []; seed = 11; for (let i = 0; i < 700; i++) grains.push([rnd() * W, rnd() * W, 38 + rnd() * 12, 14 + rnd() * 4, rnd() * Math.PI, .92 + rnd() * .08]); // as the bowl's rice (props.js), each grain its own brightness
  const deep = []; for (let i = 0; i < 90; i++) deep.push([rnd() * W, rnd() * W, 6 + rnd() * 10]);
  const make = (bump) => { const c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
    g.fillStyle = bump ? '#202020' : '#dcd4c6'; g.fillRect(0, 0, W, W); // warm light grey between grains
    for (const [x, y, r] of deep) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, bump ? '#000' : 'rgba(150,136,112,.75)'); gr.addColorStop(1, bump ? 'rgba(0,0,0,0)' : 'rgba(150,136,112,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // a few deep gaps: only these are dark
    for (const [x, y, a, b, r, l] of grains) for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) { const X = x + dx, Y = y + dy; if (X < -60 || X > W + 60 || Y < -60 || Y > W + 60) continue;
      g.save(); g.translate(X, Y); g.rotate(r); const gr = g.createRadialGradient(-a * .2, -b * .35, 1, 0, 0, a), q = (v) => Math.round(v * l);
      if (bump) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(.6, '#bdbdbd'); gr.addColorStop(1, '#3a3a3a'); } else { gr.addColorStop(0, `rgb(${q(255)},${q(254)},${q(250)})`); gr.addColorStop(.55, `rgb(${q(247)},${q(243)},${q(234)})`); gr.addColorStop(1, `rgb(${q(226)},${q(218)},${q(203)})`); }
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, TAU); g.fill(); if (!bump) { g.strokeStyle = 'rgba(160,146,120,.22)'; g.lineWidth = 1.4; g.stroke(); } g.restore(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (!bump) t.colorSpace = T.SRGBColorSpace; return t; };
  return { map: make(false), bump: make(true) };
}
export let grainImg = null;
export function build(M, plate) {
  const rt = riceTex(), top = rt.map, bmp = rt.bump; grainImg = top.image;
  const layer = new T.Mesh(layerGeo(), heatify(new T.MeshStandardMaterial({ map: top, bumpMap: bmp, bumpScale: 3, roughness: .55, vertexColors: true, color: 0xfbf6ea }), false)); layer.castShadow = layer.receiveShadow = true; plate.add(layer);
  // loose grains: on top (half sunk), along the edge (they make it uneven), and a few fallen on the plate
  seed = 21; const list = [];
  const grain = (p, yaw, pitch, s = 1) => list.push([p, yaw, pitch, s]);
  for (let n = 0; n < 1300; n++) { const a = rnd() * TAU, s = Math.sqrt(rnd()) * .86, p = surf(a, s); p[1] -= .04; grain(p, rnd() * TAU, (rnd() - .5) * .5, .9 + rnd() * .2); }
  for (let n = 0; n < 520; n++) { const a = rnd() * TAU, s = .86 + rnd() * .14, p = surf(a, s); const o = .05 + rnd() * .12; p[0] += Math.cos(a) * o; p[2] += Math.sin(a) * o; grain(p, rnd() * TAU, (rnd() - .5) * 1.6, .9 + rnd() * .2); }
  // (no grains fallen on the plate: colored by heat they read as crumbs)
  const gm = heatify(new T.MeshStandardMaterial({ color: 0xf6f0e2, roughness: .42 }), true);
  const grains = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6), gm, list.length); const o = new T.Object3D();
  list.forEach(([p, yaw, pitch, s], i) => { o.position.set(...p); o.rotation.set(0, yaw, pitch, 'YXZ'); o.scale.set(.31 * s * GK, .11 * GK, .12 * GK); o.updateMatrix(); grains.setMatrixAt(i, o.matrix); });
  grains.receiveShadow = true; plate.add(grains);
  { const NS = 220, pos = [], al = [], idx = []; for (let j = 0; j < NS; j++) { const a = j / NS * TAU, re = RE(a); for (const [dr, A] of [[-.3, .3], [.25, .16], [1.1, 0]]) { const r = re + dr; pos.push(r * Math.cos(a), plateY(r) + .015, r * Math.sin(a)); al.push(A); } }
    for (let j = 0; j < NS; j++) for (let k = 0; k < 2; k++) { const a = j * 3 + k, b = ((j + 1) % NS) * 3 + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new T.Float32BufferAttribute(al, 1)); g.setIndex(idx);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute float a; varying float va; void main(){ va = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float va; void main(){ gl_FragColor = vec4(.25, .2, .12, va); }' });
    const sh = new T.Mesh(g, m); sh.renderOrder = 2; plate.add(sh); }
  // a pea and a bit of scallion on the rice: easy to follow when the plate turns (the heating model does not see them)
  { const pea = new T.Mesh(new T.SphereGeometry(.42, 20, 14), new T.MeshStandardMaterial({ color: 0x6fa33c, roughness: .35 })); const a = 2.0, r = 6.8, p = surf(a, r / (RE(a) - SH) * .86); pea.position.set(p[0], p[1] + .3, p[2]); pea.castShadow = true; plate.add(pea);
    const sc = new T.Mesh(new T.CylinderGeometry(.2, .2, 1.1, 16, 1, false), new T.MeshStandardMaterial({ color: 0x8cc05a, roughness: .45 })); const b = 5.1, q = surf(b, 4.2 / (RE(b) - SH) * .86); sc.position.set(q[0], q[1] + .12, q[2]); sc.rotation.set(0, .7, Math.PI / 2); sc.castShadow = true; plate.add(sc); } // a short piece of scallion lying on its side (a ring read as an icon)
  // the rim pattern
  const mt = motifTex(), mm = new T.MeshStandardMaterial({ map: mt, transparent: true, alphaTest: .4, roughness: .25, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const a of [.35, 2.45, 4.15]) { const r = 12.05, rho = new T.Vector3(Math.cos(a), 0, Math.sin(a)), t = new T.Vector3(-Math.sin(a), 0, Math.cos(a)), n = new T.Vector3(0, 1, 0).addScaledVector(rho, -.19).normalize(), y = new T.Vector3().crossVectors(n, t);
    const d = new T.Mesh(new T.PlaneGeometry(3.2, 1.6), mm); d.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(t, y, n)); d.position.set(r * Math.cos(a), plateY(r) + .03, r * Math.sin(a)); plate.add(d); }
  return { layer, grains };
}
// the small "stopped" / "turning" maps: the heat map on rice grains, cut to the rice's edge, on a white plate
export function mapImage(heat, grainImg) {
  const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), k = W / 26; // 26 cm across: the plate
  const X = (x) => W / 2 + x * k, Y = (z) => W / 2 - z * k; // the food frame's y is -z (as the 3-D layer samples it)
  g.fillStyle = '#f7f5f0'; g.beginPath(); g.arc(W / 2, W / 2, 13 * k - 1, 0, TAU); g.fill(); g.strokeStyle = '#c9c4ba'; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = '#4f6a86'; g.lineWidth = 1; g.beginPath(); g.arc(W / 2, W / 2, 12.2 * k, 0, TAU); g.stroke();
  g.save(); g.beginPath(); for (let j = 0; j <= 180; j++) { const a = j / 180 * TAU, r = RE(a) + .15; const x = X(r * Math.cos(a)), y = Y(r * Math.sin(a)); j ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.clip();
  const s = 22 * k; g.drawImage(heat, W / 2 - s / 2, W / 2 - s / 2, s, s); // the heat canvas covers 22 cm
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = .45; const tile = GS * k; for (let y = 0; y < W; y += tile) for (let x = 0; x < W; x += tile) g.drawImage(grainImg, x, y, tile, tile);
  g.restore(); return c.toDataURL('image/png');
}
