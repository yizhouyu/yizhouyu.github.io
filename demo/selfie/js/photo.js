// The dog and the cat: a real photo laid on its measured depth (build/photo). No lighting: the photo's own light is the light.
// The depth grid is a PNG (R, G = 16-bit depth, B = coverage); every node goes back through the photo's pinhole camera to the head frame (optics.js),
// as build/photo/pack_photo.py did. The side diagram shows a profile photo of the same kind of animal, placed by its cornea and nose tip.
import { ident } from './optics.js?v=e723c55c';
const VS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec2 uv;uniform mat4 vp,model;out vec2 vuv;out float hx;
void main(){vuv=uv;hx=p.x;gl_Position=vp*model*vec4(p,1.);}`;
const FS = `#version 300 es
precision highp float;in vec2 vuv;in float hx;out vec4 o;uniform sampler2D tx;uniform float expo,side,zyx,ghost,pass,grain,cut;uniform vec3 ink;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 c=texture(tx,vuv);   // premultiplied
 if(pass<.5){if(c.a<cut)discard;c=vec4(c.rgb/c.a,1.);}else if(c.a>=cut||c.a<.004)discard;
 float t=smoothstep(-.25,.6,hx/zyx);c.rgb*=expo*(1.-side*t);   // the page's key light is on the picture's left: the right side a little darker, as on the people
 c.rgb=mix(c.rgb,ink*c.a,ghost);c.rgb+=(h(gl_FragCoord.xy)-.5)*grain*c.a;o=c;}`;
const SVS = `#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec2 uv;uniform mat4 vp;out vec2 vuv;void main(){vuv=uv;gl_Position=vp*vec4(p,1.);}`;
const SFS = `#version 300 es
precision highp float;in vec2 vuv;out vec4 o;uniform sampler2D tx;uniform float expo;void main(){vec4 c=texture(tx,vuv);if(c.a<.004)discard;o=vec4(c.rgb*expo,c.a);}`;
const bitmap = (url, pre) => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: pre ? 'premultiply' : 'none' }));
function pixels(bm) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bm.width, bm.height) : Object.assign(document.createElement('canvas'), { width: bm.width, height: bm.height });
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0); return x.getImageData(0, 0, bm.width, bm.height).data;
}
/** head-frame positions, texture coordinates and the two triangle lists (all nodes; every second node for small pictures) */
export function gridMesh(G, px) {
  const C = G.c, R = G.r, pos = new Float32Array(C * R * 3), uv = new Float32Array(C * R * 2), cov = new Uint8Array(C * R);
  const cr = Math.cos(G.roll), sr = Math.sin(G.roll), [x0, y0, x1, y1] = G.crop;
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const k = j * C + i, q = px[k * 4] * 256 + px[k * 4 + 1], z = G.zlo + q / 65535 * (G.zhi - G.zlo), u = G.u0 + i * G.st, v = G.v0 + j * G.st, Zc = G.D0 - z;
    const x = (u - G.cx) * Zc / G.f - G.ex, y = -((v - G.cy) * Zc / G.f - G.ey);
    pos[k * 3] = x * cr - y * sr; pos[k * 3 + 1] = x * sr + y * cr; pos[k * 3 + 2] = z; uv[k * 2] = (u - x0 + .5) / (x1 - x0); uv[k * 2 + 1] = (v - y0 + .5) / (y1 - y0); cov[k] = px[k * 4 + 2];
  }
  const tris = s => { const out = []; for (let j = 0; j + s < R; j += s) for (let i = 0; i + s < C; i += s) { const a = j * C + i, b = a + s, c = a + s * C, d = c + s; if (cov[a] + cov[b] + cov[c] + cov[d] > 1) out.push(a, c, d, a, d, b); } return new Uint32Array(out); };
  const pts = []; for (let k = 0; k < C * R; k += 7) if (cov[k] > 128 && pos[k * 3 + 1] > -105) pts.push([pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]);
  return { pos, uv, I: tris(1), I2: tris(2), pts };
}
/** the profile photo as a quad on the plane x = 0: its cornea at the eyes' depth (cz), its nose tip on the head's nose tip */
export function sideQuad(h) {
  const S = h.side, d = [S.nose[0] - S.cornea[0], -(S.nose[1] - S.cornea[1])], t = [h.nose[2] - S.cz, h.nose[1]], s = Math.hypot(...t) / Math.hypot(...d), a = Math.atan2(t[1], t[0]) - Math.atan2(d[1], d[0]), c = Math.cos(a) * s, n = Math.sin(a) * s;
  const at = (u, v) => { const p = [u - S.cornea[0], -(v - S.cornea[1])]; return [0, p[0] * n + p[1] * c, S.cz + p[0] * c - p[1] * n]; };
  return new Float32Array([...at(0, 0), 0, 0, ...at(S.w, 0), 1, 0, ...at(S.w, S.h), 1, 1, ...at(0, S.h), 0, 1]);
}
export function installPhoto(GL) {
  const P = GL.prototype;
  P.loadPhoto = async function (name, meta, base) {
    const u = f => base + 'real/' + f;
    const [tex, dep, side] = await Promise.all([bitmap(u(meta.tex), 1), bitmap(u(meta.depth), 0), meta.side ? bitmap(u(meta.side.img), 1) : null]);
    const h = { ...meta, name, photo: true, img: tex, side: meta.side, simg: side, mesh: gridMesh(meta.grid, pixels(dep)) }; h.pts = h.mesh.pts; this.uploadPhoto(h); return h;
  };
  const texture = (g, im) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  P.uploadPhoto = function (h) {
    const g = this.g, M = h.mesh; this.photoP ||= this.prog(VS, FS); this.sideP ||= this.prog(SVS, SFS);
    const buf = (arr, loc, n) => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, arr, g.STATIC_DRAW); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, n, g.FLOAT, false, 0, 0); };
    const vao = I => { const va = g.createVertexArray(); g.bindVertexArray(va); buf(M.pos, 0, 3); buf(M.uv, 1, 2); const e = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW); g.bindVertexArray(null); return va; };
    h.vao = vao(M.I); h.vao2 = vao(M.I2); h.n = M.I.length; h.n2 = M.I2.length; h.ptex = texture(g, h.img);
    if (h.simg) { h.stex = texture(g, h.simg); const q = sideQuad(h), va = h.svao = g.createVertexArray(); g.bindVertexArray(va); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, q, g.STATIC_DRAW);
      g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 20, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 20, 12); g.bindVertexArray(null); }
  };
  /** one photo pet in the current view; seen from the side (the side diagram: an orthographic view along x) it is the profile photo */
  P.drawPhoto = function (h, it, v, L) {
    const g = this.g, dark = L.fill[0] < .15, expo = (dark ? .84 : 1) * (it.expo || 1);
    if (v.ortho) { if (!h.svao) return; const S = this.sideP, u = S.u; g.useProgram(S.p); g.uniformMatrix4fv(u.vp, false, v.vp); g.uniform1f(u.expo, expo); g.uniform1i(u.tx, 0); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, h.stex);
      g.disable(g.CULL_FACE); g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.bindVertexArray(h.svao); g.drawArrays(g.TRIANGLE_FAN, 0, 4); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE); g.bindVertexArray(null); return; }
    const S = this.photoP, u = S.u, model = it.model || ident(); g.useProgram(S.p); g.uniformMatrix4fv(u.vp, false, v.vp); g.uniformMatrix4fv(u.model, false, model);
    g.uniform1f(u.expo, expo); g.uniform1f(u.side, .10); g.uniform1f(u.zyx, h.zy[0]); g.uniform1f(u.ghost, it.ghost || 0); g.uniform3fv(u.ink, it.ink || [0, 0, 0]); g.uniform1f(u.grain, L.grain * .5); g.uniform1f(u.cut, .9); g.uniform1i(u.tx, 0);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, h.ptex);
    // small on screen (the group photo, a guess thumbnail, a picker-sized view): every second node
    const vp0 = g.getParameter(g.VIEWPORT), V_ = v.vp, cw = V_[3] * model[12] + V_[7] * model[13] + V_[11] * model[14] + V_[15], px10 = 100 * Math.hypot(model[4], model[5], model[6]) * Math.abs(V_[5]) / Math.max(1e-6, Math.abs(cw)) * vp0[3] / 2;
    const small = px10 < 90 || vp0[2] * vp0[3] < 300 * 300; g.bindVertexArray(small ? h.vao2 : h.vao); const n = small ? h.n2 : h.n;
    g.disable(g.CULL_FACE); g.uniform1f(u.pass, 0); g.drawElements(g.TRIANGLES, n, g.UNSIGNED_INT, 0);   // the solid fur: depth written
    g.uniform1f(u.pass, 1); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.depthFunc(g.LEQUAL); g.drawElements(g.TRIANGLES, n, g.UNSIGNED_INT, 0);   // the see-through fringe and whiskers over it
    g.depthMask(true); g.depthFunc(g.LESS); g.disable(g.BLEND); g.enable(g.CULL_FACE); g.bindVertexArray(null);
  };
}
