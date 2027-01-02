// The stir step's rice as single grains, and the tablespoon that turns it over. Display only: heat.js never sees any of it (app.js applies the real stir).
// The rice is cut into small lumps (a 3-D Voronoi, cells about 0.9 cm) and single grains at their borders. A stir by itself turns eight lumps over with the tip of
// the spoon; a dragging finger turns one over each time it has moved 2.4 cm. So the cold rice from the bottom comes up, then the lumps settle and the colours blend.
// Colours: before the stir every grain shows the field where it lies (uTemp). From the stir on it shows the temperature it carried in (uT0, at its home), mixed towards
// the stir's result as the model computes it (mean + k × difference) once it has landed, plus whatever the model adds later where it landed (uTemp − uRef).
// Lit as white rice; the temperature gives only the hue (out = mix(white lit, scale colour × lum(white lit) / ref, .92)), so a patch averages to the scale colour.
// Drawn with the page's own WebGL2 into a float buffer (colour, distance); render.js lays it into the picture, so the lid and the waves still go over it.
import { lut, T0, T1 } from "./glaze.js?v=b57bb275"; import * as snd from "./sound.js?v=b57bb275";
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => (u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// vectors [x, y, z], quaternions [x, y, z, w]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1)), vmix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const qax = (a, t) => { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; }, qmul = (a, b) => [a[3] * b[0] + b[3] * a[0] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] + b[3] * a[1] + a[2] * b[0] - a[0] * b[2], a[3] * b[2] + b[3] * a[2] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const u = [q[0], q[1], q[2]], c1 = add(cross(u, v), mul(v, q[3])); return add(v, mul(cross(u, c1), 2)); };
const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };
function qslerp1(b, w) { let d = b[3], s = 1; if (d < 0) { d = -d; s = -1; } if (d > .9995) { const q = [b[0] * w * s, b[1] * w * s, b[2] * w * s, 1 - w + b[3] * w * s], l = Math.hypot(...q); return q.map((x) => x / l); } const th = Math.acos(d), k0 = Math.sin((1 - w) * th) / Math.sin(th), k1 = Math.sin(w * th) / Math.sin(th) * s; return [b[0] * k1, b[1] * k1, b[2] * k1, k0 + b[3] * k1]; }
const Z = [0, 0, 1], L = norm([-.52, -.42, .95]);
// ---------------------------------------------------------------- a tablespoon, to scale (cm): oval bowl 5.0 × 3.4, 0.6 deep, steel 1.1 mm; the handle narrows to a neck, widens to 2 cm
// Local frame: origin at the inside bottom of the bowl, +x towards the tip, +z out of the hollow; the handle runs to −x and bends up 14° past the neck.
export const SPOON = { a: 2.5, b: 1.7, D: .6, th: .11, Lh: 16.5, bend: 14 };
function spoonGeo() {
  const { a, b, D, th, Lh } = SPOON, P = [], I = [], E = [], F = [], bw = (c) => b * (1 + .07 * c), inner = (r, t) => { const c = Math.cos(t), s = Math.sin(t); return [a * r * c, bw(c) * r * s, D * Math.pow(r, 2.1)]; };
  const nIn = (r, t) => { const e = 1e-3, p = inner(r, t), u = sub(inner(Math.min(1, r + e), t), p), v = sub(inner(Math.max(r, .02), t + e), inner(Math.max(r, .02), t)); let m = norm(cross(u, v)); if (m[2] < 0) m = mul(m, -1); return m; };
  const NR = 12, NT = 48, grid = (f) => { const base = P.length / 3; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NT; j++) { P.push(...f(Math.max(.001, i / NR), j / NT * Math.PI * 2)); E.push((1 - i / NR) * b); F.push(...nIn(Math.min(.85, Math.max(.02, i / NR)), j / NT * Math.PI * 2)); } return base; }; /* vF of the bowl: its surface 15% in from the rim */
  const bi = grid(inner), bo = grid((r, t) => sub(inner(r, t), mul(nIn(r, t), th)));
  for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) { const k = (o) => o + i * (NT + 1) + j, k1 = (o) => o + (i + 1) * (NT + 1) + j; I.push(k(bi), k1(bi), k1(bi) + 1, k(bi), k1(bi) + 1, k(bi) + 1, k(bo), k1(bo) + 1, k1(bo), k(bo), k(bo) + 1, k1(bo) + 1); }
  const rb = P.length / 3, RK = 4; for (let s = 0; s <= RK; s++) for (let j = 0; j <= NT; j++) { const t = j / NT * Math.PI * 2, p = inner(1, t), n = nIn(1, t), o = norm([Math.cos(t) * a, Math.sin(t) * bw(Math.cos(t)), 0]), ang = Math.PI * s / RK, c = sub(p, mul(n, th / 2));
    P.push(c[0] + (n[0] * Math.cos(ang) + o[0] * Math.sin(ang) * .9) * th / 2, c[1] + (n[1] * Math.cos(ang) + o[1] * Math.sin(ang) * .9) * th / 2, c[2] + n[2] * Math.cos(ang) * th / 2); E.push(0); F.push(...nIn(.85, t)); }
  for (let s = 0; s < RK; s++) for (let j = 0; j < NT; j++) { const k = rb + s * (NT + 1) + j, k1 = k + NT + 1; I.push(k, k + 1, k1 + 1, k, k1 + 1, k1); }
  const C = [], S = 72, ds = Lh / S; let x = -a + .35, z = D - .03;
  const width = (s) => { let w = s < 1.3 ? 1.25 - .7 * Math.sin(Math.PI / 2 * s / 1.3) : s < 6 ? .55 + .25 * ((s - 1.3) / 4.7) ** 1.3 : .8 + 1.2 * Math.pow(Math.min(1, (s - 6) / 7), 1.2); if (s > Lh - 1) w *= Math.sqrt(Math.max(0, 1 - (s - Lh + 1) ** 2)); return Math.max(.05, w); };
  const thick = (s) => .22 + .1 * Math.exp(-(((s - 1.2) / .9) ** 2));
  for (let i = 0; i <= S; i++) { const s = i * ds, e = (SPOON.bend * clamp((s - .4) / 2.6) - 5 * clamp((s - 10.5) / 4)) * Math.PI / 180; C.push({ s, x, z, e }); x -= Math.cos(e) * ds; z += Math.sin(e) * ds; }
  const hb = P.length / 3, NS = 12;
  // the face beside the edge (vF): the handle's top 2 mm in from its edge, where the crown has not yet turned down
  const sec = (q, w, h) => { const cq = Math.cos(q), sq = Math.sin(q); return [Math.sign(cq) * Math.pow(Math.abs(cq), .35) * w, Math.sign(sq) * Math.pow(Math.abs(sq), .9) * h * (sq > 0 ? 1 + .35 * (1 - Math.abs(cq)) : 1)]; };
  for (const c of C) { const w = width(c.s) / 2, h = thick(c.s) / 2, nx = Math.sin(c.e), nz = Math.cos(c.e), qs = Math.acos(Math.min(1, Math.pow(Math.max(0, 1 - .2 / w), 1 / .35))), A = sec(qs + 1e-3, w, h), B = sec(qs - 1e-3, w, h), Ty = A[0] - B[0], Tn = A[1] - B[1], fl = Math.hypot(Ty, Tn) || 1;
    for (let k = 0; k < NS; k++) { const q = k / NS * Math.PI * 2, cq = Math.cos(q), sq = Math.sin(q), ey = Math.sign(cq) * Math.pow(Math.abs(cq), .35) * w, en = Math.sign(sq) * Math.pow(Math.abs(sq), .9) * h * (sq > 0 ? 1 + .35 * (1 - Math.abs(cq)) : 1); P.push(c.x + nx * en, ey, c.z + nz * en); E.push(w - Math.abs(ey)); const sd = Math.abs(cq) < 1e-6 ? 0 : Math.sign(cq); if (!sd || qs < 1e-3) F.push(nx, 0, nz); else F.push(nx * -Ty / fl, sd * Tn / fl, nz * -Ty / fl); } } /* one side of the section all round (the shader turns it to the eye): top and bottom never average to nothing across the side */
  for (let i = 0; i < C.length - 1; i++) for (let k = 0; k < NS; k++) { const a0 = hb + i * NS + k, a1 = hb + i * NS + (k + 1) % NS; I.push(a0, a0 + NS, a1 + NS, a0, a1 + NS, a1); }
  const N = new Float32Array(P.length); for (let i = 0; i < I.length; i += 3) { const A = I[i] * 3, B = I[i + 1] * 3, Cc = I[i + 2] * 3, u = [P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]], v = [P[Cc] - P[A], P[Cc + 1] - P[A + 1], P[Cc + 2] - P[A + 2]], n = cross(u, v); for (const o of [A, B, Cc]) { N[o] += n[0]; N[o + 1] += n[1]; N[o + 2] += n[2]; } }
  // points that keep the spoon above the plate
  const low = []; for (let j = 0; j < 24; j++) { const t = j / 24 * Math.PI * 2; for (const r of [1, .6]) low.push(sub(inner(r, t), mul(nIn(r, t), th))); } low.push([0, 0, -th]); for (const c of C) if (c.s > 2 && c.s < 14) low.push([c.x, 0, c.z - .12]);
  const E_ = C[C.length - 1]; return { P: new Float32Array(P), N, I: new Uint16Array(I), E: new Float32Array(E), F: new Float32Array(F), low, end: [E_.x, 0, E_.z] };
}
// the spoon's frame in the world from the direction towards the hand (horizontal) and the pitch of the handle (degrees)
function spoonBasis(h, pitch) { const p = pitch * Math.PI / 180, A = norm([h[0] * Math.cos(p), h[1] * Math.cos(p), Math.sin(p)]), T = norm(sub(Z, mul(A, A[2]))), be = 11 * Math.PI / 180;
  const X = norm(add(mul(A, -Math.cos(be)), mul(T, Math.sin(be)))), Zs = norm(add(mul(A, Math.sin(be)), mul(T, Math.cos(be)))); return { X, Y: norm(cross(Zs, X)), Z: Zs }; }
// ---------------------------------------------------------------- shaders
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;
uniform vec3 uEye,uRi,uUp,uFw;uniform vec4 uPr;uniform vec2 uNF;uniform mat4 uLV;
vec4 cam(vec3 w){vec3 d=w-uEye;float x=dot(d,uRi),y=dot(d,uUp),z=dot(d,uFw);return vec4(uPr.x*x+uPr.y*z,uPr.z*y+uPr.w*z,(2.*(z-uNF.x)/(uNF.y-uNF.x)-1.)*z,z);}
`;
const SHD = `uniform sampler2DShadow uSM;float shd(vec3 p,float b){vec4 c=uLV*vec4(p,1);vec3 u=c.xyz*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 1.;const float k=.7/1024.;
 return .25*(texture(uSM,vec3(u.xy+vec2(-k,-k),u.z-b))+texture(uSM,vec3(u.xy+vec2(k,-k),u.z-b))+texture(uSM,vec3(u.xy+vec2(-k,k),u.z-b))+texture(uSM,vec3(u.xy+vec2(k,k),u.z-b)));}
`;
const GVS = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aR;layout(location=2) in vec4 aQ;layout(location=3) in vec4 aH;layout(location=4) in float aL;
uniform sampler2D uPose,uProf;uniform sampler3D uTemp,uT0,uRef;uniform float uPass,uMode,uBlend,uRise,uK,uTm,uRot,uSpOn,uFix;uniform vec3 uSpO,uSpX,uSpY,uSpZ;
out vec3 vW,vN;out float vT,vL,vO;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 qm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
float tt(sampler3D s,vec3 p){return texture(s,vec3(clamp(p.z/7.2,0.,1.),p.y/24.+.5,p.x/24.+.5)).r;}
float ptop(float r){return -.15+.34*smoothstep(9.9,12.2,r)+mix(.15,.07,smoothstep(8.,12.1,r))+.04;}
void main(){int f=int(aH.w)*2;vec4 fp=texelFetch(uPose,ivec2(f%1024,f/1024),0),fq=texelFetch(uPose,ivec2((f+1)%1024,(f+1)/1024),0);
 vec3 c=fp.xyz+qr(fq,aR.xyz);vec4 q=qm(fq,aQ);
 // never inside the spoon's steel: a grain sits in the bowl or stays under it
 if(uSpOn>.5){vec3 d=c-uSpO,V=vec3(dot(d,uSpX),dot(d,uSpY),dot(d,uSpZ));float bw=1.7*(1.+.07*clamp(V.x/2.5,-1.,1.)),e=length(vec2(V.x/2.5,V.y/bw));if(e<1.04){float zi=.6*pow(min(1.,e),2.1),m=.13;if(V.z>zi-.11-m&&V.z<zi+m)c+=uSpZ*((V.z>zi-.055?zi+m:zi-.11-m)-V.z);}}
 float r=length(c.xy);if(r>9.5){c.xy*=9.5/r;r=9.5;}c.z=max(c.z,ptop(r)+.07);
 float T=0.;if(uPass<.5){if(uMode<.5)T=tt(uTemp,aH.xyz);else{float a=tt(uT0,aH.xyz);T=min(100.,mix(a,uTm+uK*(a-uTm),uBlend)+uRise*(tt(uTemp,c)-tt(uRef,c)));} /* the model's rice never passes boiling */
  if(uFix>-99.)T=uFix;vO=1.-.3*smoothstep(0.,.9,max(0.,texture(uProf,vec2(r/12.7,.5)).r-c.z-.1));}
 float cr=cos(uRot),sr=sin(uRot);c.xy=mat2(cr,sr,-sr,cr)*c.xy;q=qm(vec4(0,0,sin(uRot*.5),cos(uRot*.5)),q);
 vec3 ax=vec3(.32,.145,.135)*aR.w,w=c+qr(q,aP*ax);vW=w;vN=qr(q,aP/ax);vT=T;vL=aL;gl_Position=uPass>.5?uLV*vec4(w,1):cam(w);}`;
const GFS = HEAD + SHD + `in vec3 vW,vN;in float vT,vL,vO;uniform sampler2D uLut;uniform float uDark,uRf,uS;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;
void main(){vec3 n=normalize(vN),v=normalize(uEye-vW),L=normalize(vec3(-.52,-.42,.95));float nl=max(dot(n,L),0.),s=shd(vW+n*.03,.0012);
 vec3 key=mix(vec3(1.12,1.09,1.04),vec3(1.2,1.02,.84),uDark),amb=mix(vec3(.5,.51,.53),vec3(.17,.16,.17),uDark);
 float oc=vO;vec3 alb=vec3(.924,.875,.766)*vL*vec3(oc,oc*(1.-.1*(1.-oc)),oc*(1.-.27*(1.-oc)));vec3 h=normalize(L+v);
 vec3 lit=alb*(key*nl*s*.82+amb*oc*(.65+.35*n.z))+key*pow(max(dot(n,h),0.),40.)*s*.10;
 float lum=dot(lit,vec3(.2126,.7152,.0722));vec3 hc=pow(texture(uLut,vec2((vT-(${T0.toFixed(1)}))/${(T1 - T0).toFixed(1)},.5)).rgb,vec3(2.2));
 o=vec4(mix(lit,min(hc*clamp(lum/uRf,.2,1.6),vec3(1)),uS),1);o1=vec4(length(vW-uEye),0,0,1);}`;
const ZFS = `#version 300 es
precision mediump float;out vec4 o;void main(){o=vec4(0);}`;
const SVS = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in float aE;layout(location=3) in vec3 aF;uniform vec3 uSpO,uSpX,uSpY,uSpZ;uniform float uPass;out vec3 vW,vN,vF;out float vE,vX;
void main(){vec3 w=uSpO+uSpX*aP.x+uSpY*aP.y+uSpZ*aP.z;vW=w;vE=aE;vX=aP.x;vF=uSpX*aF.x+uSpY*aF.y+uSpZ*aF.z;vN=uSpX*aN.x+uSpY*aN.y+uSpZ*aN.z;gl_Position=uPass>.5?uLV*vec4(w,1):cam(w);}`;
// the spoon: satin steel (see steel() below)
const SFS = HEAD + SHD + `in vec3 vW,vN,vF;in float vE,vX;uniform float uDark,uDbg;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;
float sm(float a,float b,float x){return smoothstep(a,b,x);}
// satin steel (reviewer, 2027-01-02: mirroring a studio of bright and dark panels, the steep handle jumped between near black and near white as it
// turned). The shading now follows the eye, not the room: lighter where the surface faces the eye, darker toward the outline, so the rounded handle
// keeps the same gradient however it turns; the room adds only a soft +-4 % (lighter above and toward the key light), shadow at most -6 %; a highlight only on the bowl (a highlight sliding along the handle was what still jumped); and the
// result is held in a mid-grey band (light: sRGB 105-165, dark: 95-170), never near the background. tests/flicker.mjs measures it.
vec3 steel(vec3 n,vec3 v,float s,float hl){float c0=dot(n,v);if(c0<.34)n=normalize(n+v*(.34-c0)*1.6); /* seen edge-on, a surface never turns further from the eye than 70° */
 vec3 r=reflect(-v,n),L=normalize(vec3(-.52,-.42,.95));vec3 tint=mix(vec3(.79,.81,.83),vec3(.63,.65,.69),uDark);float cv=max(dot(n,v),0.);
 float e=.6*sm(-.6,.9,r.z)+.4*pow(max(dot(r,normalize(vec3(-24,-18,34))),0.),2.),k=(.4+.13*cv)*(.96+.08*e);
 vec3 c=tint*k*vec3(1.02,1.,.97)*mix(.74,.82,uDark)*mix(.94,1.,s)+mix(vec3(1.12,1.09,1.04),vec3(1.2,1.02,.84),uDark)*pow(max(dot(n,normalize(L+v)),0.),60.)*hl*s;
 return c;}
vec3 band(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722)),lo=mix(.142,.114,uDark),hi=mix(.384,.41,uDark);return c*clamp(l,lo,hi)/max(l,1e-4);}
void main(){vec3 n=normalize(vN),v=normalize(uEye-vW);if(dot(n,v)<0.)n=-n;vec3 up=normalize(vF);if(dot(up,v)<0.)up=-up;
 // the outline. The rounded edges of the handle and of the bowl's rim are narrower than a pixel and turn the normal through 90°: shaded as they are, they
 // mirror dark bits of the studio in broken dashes along the outline (and the underside there is in the spoon's own shadow). So near the outline the
 // colour goes over to that of the face beside it (vF: the handle's top or bottom as it bends, the bowl's surface): where the normal lies in the face's
 // plane, within 3 pixels of the edge (epx) or within 0.9 mm of it. Colours are mixed, not normals, so no darker seam
 float epx=vE/max(fwidth(vE),1e-5),fl=max(1.-smoothstep(.2,.6,abs(dot(n,up))),max(1.-smoothstep(.5,3.,epx),1.-smoothstep(.03,.09,vE)));
 float s=shd(vW+n*.04,.002),sf=shd(vW+up*.04,.002);float hl=.12*sm(-2.6,-1.9,vX);vec3 c=band(mix(steel(n,v,s,hl),steel(up,v,max(sf,fl),hl),fl)*(.84+.2*sm(0.,.35,vE))); /* a little darker toward the outline, in the spoon's own frame, so it never changes as it turns */
 if(uDbg==3.||uDbg==15.)c=vec3(1,0,1);if(uDbg==6.)discard;
 // how much of the pixel the spoon covers, from the distance to its edge in pixels; premultiplied, blended over what is already there (grains, or nothing: render.js fills that with the plate and the table)
 float cov=uDbg==3.||uDbg==15.?1.:clamp(epx+.15,0.,1.);o=vec4(min(c,vec3(1))*cov,cov);o1=vec4(length(vW-uEye),0,0,1);}`; // uDbg (S.dbgSp, tests/outline.mjs): 3 the spoon in one colour, 15 the same without the grains, 6 the spoon hidden (its shadow stays); S.dbgSp 7 draws no spoon at all
function prog(gl, vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); U[u.name] = [gl.getUniformLocation(p, u.name), u.type]; }
  const set = (o) => { for (const k in o) { const u = U[k]; if (!u) continue; const v = o[k]; if (u[1] === gl.FLOAT) gl.uniform1f(u[0], v); else if (u[1] === gl.FLOAT_VEC2) gl.uniform2fv(u[0], v); else if (u[1] === gl.FLOAT_VEC3) gl.uniform3fv(u[0], v); else if (u[1] === gl.FLOAT_VEC4) gl.uniform4fv(u[0], v); else if (u[1] === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u[0], false, v); else gl.uniform1i(u[0], v); } };
  return { p, set }; }
// ---------------------------------------------------------------- the rice: grains, lumps, and the turn-overs
const SCOOPS = [[-3.6, 4.6], [.6, 3.6], [4.4, 2.2], [-5.6, .4], [-1.4, .2], [2.6, -1.2], [-3.2, -3.6], [1.2, -4.6]], SANG = [8, -6, -14, 14, 2, -10, 12, -4];
const HD = norm([.3, 1, 0]); // the cook sits across the table: the handle rises away from the viewer and a little to the right, so it always leaves the top of the picture
const CAD = .42, FL = .40, A_SL = .16, A_LV = .16, BLEND = 1.5, GAP = 2.4, REF = [.79, .53]; // one turn-over every 0.42 s, a lump is in the air 0.40 s; slide, lever; colours blend in 1.5 s; a finger turns one over every 2.4 cm
const wob = (x, y) => Math.sin(x * 1.7 + 2.1 * Math.sin(y * 1.3)) * .35 + Math.sin(y * 2.3 + x * .7) * .25, wob3 = (x, y, z) => Math.sin(x * 1.9 + 2.1 * Math.sin(y * 1.3 + z * 1.7)) * .4 + Math.sin(y * 2.3 + x * .7 - z * 2.2) * .3 + Math.sin(z * 3.1 + x * 2.9) * .15;
function build(pf) {
  const hcm = (r) => Math.max(0, pf(r * 10) / 10); let RD = 0; for (let r = 0; r < 12.4; r += .05) if (hcm(r) > .25) RD = r;
  const R = rng(7), G = []; const sx = .33, sz = .27;
  for (let x = -RD; x <= RD; x += sx) for (let y = -RD; y <= RD; y += sx) for (let z = .12; z < 6; z += sz) { const px = x + (R() - .5) * sx * .9, py = y + (R() - .5) * sx * .9, pz = z + (R() - .5) * sz * .8, h = hcm(Math.hypot(px, py)); if (h < .25 || pz > h - .1 || pz < .11) continue;
    const rx = (R() - .5) * .9, ry = (R() - .5) * .7, rz = R() * Math.PI * 2, q = qmul(qax(Z, rz), qmul(qax([0, 1, 0], ry), qax([1, 0, 0], rx))); G.push({ o: [px, py, pz], q, s: .88 + R() * .24 }); }
  const seeds = [], R2 = rng(11), st = .95; for (let x = -RD; x <= RD + .01; x += st) for (let y = -RD; y <= RD + .01; y += st) { const px = x + (R2() - .5) * st * .8, py = y + (R2() - .5) * st * .8, h = hcm(Math.hypot(px, py)); if (h < .3) continue; const nl = Math.max(1, Math.round(h / .8));
    for (let l = 0; l < nl; l++) seeds.push([px + (R2() - .5) * .3, py + (R2() - .5) * .3, h * (l + .5) / nl + (R2() - .5) * .2]); }
  const B = new Map(), key = (i, j) => i * 1000 + j, cs = 1.2; seeds.forEach((s, i) => { const k = key(Math.floor(s[0] / cs), Math.floor(s[1] / cs)); if (!B.has(k)) B.set(k, []); B.get(k).push(i); });
  const RL = rng(5), own = seeds.map(() => []), frags = [];
  for (const g of G) { const ci = Math.floor(g.o[0] / cs), cj = Math.floor(g.o[1] / cs); let b = 1e9, b2 = 1e9, bi = -1;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const i of B.get(key(ci + a, cj + c)) || []) { const s = seeds[i], d = Math.hypot(g.o[0] - s[0], g.o[1] - s[1], (g.o[2] - s[2]) * 1.1) + wob3(g.o[0] * 2.2 + i * .37, g.o[1] * 2.2 - i * .21, g.o[2] * 2.2) * .12; if (d < b) { b2 = b; b = d; bi = i; } else if (d < b2) b2 = d; }
    if (b2 - b < .09 && RL() < .5) frags.push({ g: [g], single: true }); else own[bi].push(g); }
  for (const g of own) if (g.length) frags.push({ g, single: false });
  const RB = rng(77); for (const g of G) g.l = .92 + .08 * RB();
  frags.forEach((f, i) => { let c = [0, 0, 0]; for (const g of f.g) c = add(c, g.o); c = mul(c, 1 / f.g.length); f.p0 = c; f.q0 = [0, 0, 0, 1]; f.i = i; for (const g of f.g) { g.rel = sub(g.o, c); g.f = i; } });
  // per grain, for the GPU: rel.xyz + scale, own turn, home.xyz + lump, brightness
  const n = G.length, A = new Float32Array(n * 13); G.forEach((g, i) => { A.set([...g.rel, g.s, ...g.q, ...g.o, g.f, g.l], i * 13); });
  const prof = new Float32Array(128); for (let i = 0; i < 128; i++) prof[i] = hcm(i / 127 * 12.7);
  return { hcm, RD, frags, n, A, prof };
}
export function makeRice(gl, { still = false, snap = () => {}, texs = () => ({}), spin = () => 0 } = {}) {
  if (!gl.getExtension("EXT_color_buffer_float")) return null;
  const GP = prog(gl, GVS, GFS), GZ = prog(gl, GVS, ZFS), SP = prog(gl, SVS, SFS), SZ = prog(gl, SVS, ZFS);
  // the grain: a low ellipsoid (unit sphere, 8 × 5)
  const sph = []; const sidx = []; { const NA = 8, NB = 5; for (let j = 0; j <= NB; j++) for (let i = 0; i <= NA; i++) { const th = Math.PI * j / NB, ph = 2 * Math.PI * i / NA; sph.push(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)); }
    for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; if (j > 0) sidx.push(a, b, a + 1); if (j < NB - 1) sidx.push(a + 1, b, b + 1); } }
  const vaoG = gl.createVertexArray(), bufS = gl.createBuffer(), bufI = gl.createBuffer(), bufA = gl.createBuffer(); gl.bindVertexArray(vaoG);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufS); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sph), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sidx), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufA); for (const [loc, size, off] of [[1, 4, 0], [2, 4, 4], [3, 4, 8], [4, 1, 12]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 52, off * 4); gl.vertexAttribDivisor(loc, 1); }
  const SG = spoonGeo(), vaoS = gl.createVertexArray(); gl.bindVertexArray(vaoS); const bp = gl.createBuffer(), bn = gl.createBuffer(), bx = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, SG.P, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, SG.N, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  const be = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, be); gl.bufferData(gl.ARRAY_BUFFER, SG.E, gl.STATIC_DRAW); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
  const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, SG.F, gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, SG.I, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const tex2 = (ifmt, w, h, fmt, ty, filt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, ty, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  gl.activeTexture(gl.TEXTURE8); const tLut = tex2(gl.RGBA8, 568, 1, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 568, 1, gl.RGBA, gl.UNSIGNED_BYTE, lut());
  const tProf = tex2(gl.R32F, 128, 1, gl.RED, gl.FLOAT, gl.NEAREST); let tPose = null, poseRows = 0;
  // the shadow map: the key light's view of grains and spoon, also used by render.js for the plate and the table
  const SMN = 1024, tSM = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tSM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SMN, SMN, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fbSM = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbSM); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tSM, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return null; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const LX = norm(cross(Z, L)), LY = cross(L, LX), RS = 16, DS = 24, LV = new Float32Array([LX[0] / RS, LY[0] / RS, -L[0] / DS, 0, LX[1] / RS, LY[1] / RS, -L[1] / DS, 0, LX[2] / RS, LY[2] / RS, -L[2] / DS, 0, 0, 0, 0, 1]);
  let fbG = null, tG = null, tD = null, rbG = null, gw = 0, gh = 0;
  function target(w, h) { if (w === gw && h === gh && fbG) return; gw = w; gh = h; if (fbG) { gl.deleteFramebuffer(fbG); gl.deleteTexture(tG); gl.deleteTexture(tD); gl.deleteRenderbuffer(rbG); }
    gl.activeTexture(gl.TEXTURE8); tG = tex2(gl.RGBA16F, w, h, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST); tD = tex2(gl.R16F, w, h, gl.RED, gl.HALF_FLOAT, gl.NEAREST); rbG = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rbG); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    fbG = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbG); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tG, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tD, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbG); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  // ---------------------------------------------------------------- state
  const cache = new Map(); let R = null, pose = null, poseDirty = true;
  const S = { on: false, C: [0, 0, 14], kv: 1, tm: 0, mode: 0, blend: 0, rise: 0, rot0: 0, tau: 0, rate: 1, A: null, sp: null, aim: null, was: false, grains: 0, lumps: 0 };
  function setFood(pf, key) { let b = cache.get(key); if (!b) { b = build(pf); cache.set(key, b); if (cache.size > 4) cache.delete(cache.keys().next().value); } R = b; stop(); reset();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufA); gl.bufferData(gl.ARRAY_BUFFER, R.A, gl.STATIC_DRAW); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, tProf); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RED, gl.FLOAT, R.prof);
    const rows = Math.ceil(R.frags.length * 2 / 1024); if (rows !== poseRows) { if (tPose) gl.deleteTexture(tPose); tPose = tex2(gl.RGBA32F, 1024, rows, gl.RGBA, gl.FLOAT, gl.NEAREST); poseRows = rows; pose = new Float32Array(1024 * rows * 4); }
    S.grains = R.n; S.lumps = R.frags.length; }
  function reset() { if (!R) return; for (const f of R.frags) { f.p = f.p0.slice(); f.q = f.q0.slice(); f.ev = []; f.cp = f.p0; f.cq = f.q0; } S.mode = 0; S.blend = 0; S.rise = 0; S.A = null; S.sp = null; S.on = false; S.aim = null; S.tau = 0; S.rate = 1; S.rot0 = spin(); poseDirty = true; }
  const surf = (x, y) => R ? R.hcm(Math.hypot(x, y)) : 2;
  // one turn-over: the lumps inside an oval ahead of the spoon's tip lift, turn over about a level axis and fall back, a little spread and pushed on; the rice around is nudged aside
  function plan(s) { const side = [-s.d[1], s.d[0], 0], RE = rng(23 + Math.round(s.t0 * 977)), RM0 = rng(101 + Math.round(s.t0 * 100)), k = R.RD / 9.2;
    const ellip = (f) => { const x = f.p[0] - s.C[0], y = f.p[1] - s.C[1], a = x * s.d[0] + y * s.d[1], c = x * side[0] + y * side[1]; return Math.hypot(a / 2.0, c / 1.55) + wob(f.p[0] * 1.6 + s.t0, f.p[1] * 1.6) * .25; };
    const busyAt = (f, t) => f.ev.length && f.ev[f.ev.length - 1].t1 > t, mem = []; for (const f of R.frags) { const e = ellip(f), pick = RM0(); if ((e < .82 || (e < 1.2 && pick < (1.2 - e) / .38)) && !busyAt(f, s.t0 - .02)) { mem.push(f); f.mk = s; } }
    let Cm = [0, 0, 0], n = 0; for (const f of mem) if (!f.single) { Cm = add(Cm, f.p); n++; } Cm = n ? mul(Cm, 1 / n) : [s.C[0], s.C[1], surf(s.C[0], s.C[1]) * .5]; s.Cm = Cm; s.n = mem.length;
    for (const f of mem) { const rel = sub(f.p, Cm), along = dot(rel, s.d), sg = f.single, delay = .07 * clamp((along + 2) / 4);
      const ax = norm(rotZ(cross(Z, s.d), (RE() - .5) * (sg ? 1.4 : .42))), rk = RE(), th = Math.PI * (sg ? .5 + RE() * 1.1 : rk < .6 ? .8 + RE() * .4 : .3 + RE() * .5);
      const fwd = add(mul(s.d, sg ? .3 + RE() * .9 : .2 + RE() * .5), mul(side, (RE() - .5) * (sg ? 1.1 : .7))), jit = qax(norm([RE() - .5, RE() - .5, RE() - .5]), (RE() - .5) * (sg ? 2.5 : 1.6));
      const Rq = qax(ax, th), rr = qrot(Rq, rel); rr[0] *= 1.12; rr[1] *= 1.12; rr[2] *= .9; const p1 = add(add(Cm, rr), fwd), r1 = Math.hypot(p1[0], p1[1]), rmax = (sg ? 9.4 : 8.9) * k; if (r1 > rmax) { p1[0] *= rmax / r1; p1[1] *= rmax / r1; }
      p1[2] = Math.min(p1[2], Math.max(.15, R.hcm(Math.min(r1, rmax)) - (sg ? .05 : .25)));
      const e = { k: 1, t0: s.t0 + delay, t1: s.t0 + delay + FL * (sg ? 1.15 : 1), p0: f.p, q0: f.q, p1, q1: qmul(jit, qmul(Rq, f.q)), Cm, rel, ax, th, fwd, jit, lift: (sg ? 1.2 : .95) + RE() * .35 }; e.end = sub(p1, add(add(Cm, rr), fwd)); f.ev.push(e); f.p = p1; f.q = e.q1; }
    for (const f of R.frags) { if (f.mk === s) continue; const e0 = ellip(f); if (e0 < 1 || e0 > 1.7 || busyAt(f, s.t0)) continue; const x = f.p[0] - s.C[0], y = f.p[1] - s.C[1];
      const dir = norm(add(mul(side, Math.sign(x * side[0] + y * side[1]) || 1), mul(s.d, .35 * Math.sign(x * s.d[0] + y * s.d[1])))), kk = .3 * (1.7 - e0) / .7, p1 = add(f.p, mul(dir, kk)); p1[2] += .06 * kk / .3; const r1 = Math.hypot(p1[0], p1[1]), rm = 9.1 * k; if (r1 > rm) { p1[0] *= rm / r1; p1[1] *= rm / r1; }
      f.ev.push({ k: 0, t0: s.t0 - .06, t1: s.t0 + .22, p0: f.p, q0: f.q, p1, q1: f.q }); f.p = p1; }
    let end = s.t0; for (const f of mem) end = Math.max(end, f.ev[f.ev.length - 1].t1); s.t1 = end; return s; }
  function fragPose(f, t) { let p = f.p0, q = f.q0; for (const e of f.ev) { if (t <= e.t0) break; if (t >= e.t1) { p = e.p1; q = e.q1; continue; } const u = (t - e.t0) / (e.t1 - e.t0), w = ease(u); if (!e.k) return [vmix(e.p0, e.p1, w), e.q0];
      const tq = qax(e.ax, e.th * sm(0, .95, u)), rr = qrot(tq, e.rel), sx = lerp(1, 1.12, w); rr[0] *= sx; rr[1] *= sx; rr[2] *= lerp(1, .9, w);
      const P = add(add(add(e.Cm, rr), mul(e.fwd, w)), mul(e.end, w)); P[2] += e.lift * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), .85); return [P, qmul(qslerp1(e.jit, w), qmul(tq, e.q0))]; }
    return [p, q]; }
  // ---------------------------------------------------------------- the spoon's path: dip behind the lump, slide under it, lever it over the tip, lift, next
  const scoopDir = (i) => mul(rotZ(HD, SANG[i % 8] * Math.PI / 180), -1);
  function key(s, ph) { const d = s.d, P = [s.Cm[0], s.Cm[1], 0], h = mul(d, -1); const at = (k, dz, pitch) => { const q = add(P, mul(d, k)); q[2] = surf(q[0], q[1]) + dz; return { P: q, pitch, h }; };
    return ph === 0 ? at(-2.5, .25, 62) : ph === 1 ? at(-1.5, 0, 64) : at(-.4, 1.05, 34); }
  const far = (k) => ({ P: [k.P[0] + k.h[0] * 26, k.P[1] + k.h[1] * 26, k.P[2] + 20], pitch: 58, h: k.h });
  const mixKey = (a, b, u, arc = 0) => { const P = vmix(a.P, b.P, u); P[2] += arc * Math.sin(Math.PI * u); return { P, pitch: lerp(a.pitch, b.pitch, u), h: norm(vmix(a.h, b.h, u)) }; };
  // where the spoon rests while it waits for the finger or the button: just in the rice behind the first lump
  const restKey = () => { const s = { C: mul(SCOOPS[0], R.RD / 9.2), d: scoopDir(0) }; s.Cm = [s.C[0], s.C[1], 1]; return key(s, 0); };
  function auto(now, { kEnd = 1, tm = S.tm, then } = {}) { if (!R) return; S.kv = kEnd; S.tm = tm; S.on = true; const t = S.tau, A = { auto: true, then, kEnd, scoops: [] };
    if (still) { A.jump = t + .35; A.scoops = SCOOPS.map((c, i) => plan({ C: mul(c, R.RD / 9.2), d: scoopDir(i), t0: t + .35 + CAD * i })); A.tOut = t + .35; A.tEnd = Math.max(...A.scoops.map((s) => s.t1)); A.tb0 = A.jump; S.A = A; S.sp = null; return; }
    const from = S.sp || far(restKey()), s0C = mul(SCOOPS[0], R.RD / 9.2), k0 = key({ C: s0C, d: scoopDir(0), Cm: [s0C[0], s0C[1], 1] }, 0), lead = .12 + Math.min(.5, Math.hypot(from.P[0] - k0.P[0], from.P[1] - k0.P[1], from.P[2] - k0.P[2]) / 30);
    A.from = from; A.tIn = t; A.scoops = SCOOPS.map((c, i) => plan({ C: mul(c, R.RD / 9.2), d: scoopDir(i), t0: t + lead + A_SL + CAD * i }));
    const last = A.scoops[7]; A.tOut = last.t0 + A_LV + .37; A.tEnd = Math.max(A.tOut, ...A.scoops.map((s) => s.t1)); A.tb0 = A.tEnd + .15; S.A = A; poseDirty = true; }
  function autoSpoon(A, t) { const sc = A.scoops, s0 = sc[0], k0 = key(s0, 0); if (t < s0.t0 - A_SL) { const u = clamp((t - A.tIn) / (s0.t0 - A_SL - A.tIn)); return { ...mixKey(A.from, k0, ease(u)) }; }
    for (let i = 0; i < sc.length; i++) { const s = sc[i], ta = s.t0 - A_SL, tb = s.t0 + A_LV; if (t < ta) { const p = sc[i - 1]; return mixKey(key(p, 2), key(s, 0), ease(clamp((t - p.t0 - A_LV) / (ta - p.t0 - A_LV))), 1.6); }
      if (t < s.t0) return mixKey(key(s, 0), key(s, 1), ease((t - ta) / A_SL)); if (t < tb) { if (!s.heard) { s.heard = 1; snd.plop(); } return mixKey(key(s, 1), key(s, 2), ease((t - s.t0) / A_LV)); } }
    const kl = key(sc[sc.length - 1], 2), tl = sc[sc.length - 1].t0 + A_LV; if (t >= A.tOut) return null; const u = clamp((t - tl) / (A.tOut - tl)); return mixKey(kl, far(kl), u * u); }
  // the finger: the bowl goes where it points (30 ms behind), its grip never changes; every 2.4 cm a lump ahead of the tip is turned over
  const followKey = (F) => ({ P: [F[0], F[1], surf(F[0], F[1])], pitch: 64, h: HD });
  function follow(hit) { if (!R || (S.A && (S.A.auto || S.A.gather))) return; S.on = true; const F = [clamp(hit.p[0], -R.RD, R.RD), clamp(hit.p[1], -R.RD, R.RD)], r = Math.hypot(...F), m = R.RD - .6; if (r > m) { F[0] *= m / r; F[1] *= m / r; }
    if (!S.A) S.A = { drag: true, scoops: [], trav: 0, last: null, lever: -9 }; const A = S.A; if (A.last) A.trav += Math.hypot(F[0] - A.last[0], F[1] - A.last[1]); A.last = F; S.aim = F;
    if (A.trav >= GAP && S.tau > A.lever + A_SL + A_LV + .1 && !still) { A.trav = 0; const d = scoopDir(A.scoops.length), C = [F[0] + 1.5 * d[0], F[1] + 1.5 * d[1]], rc = Math.hypot(...C), mc = R.RD - 1.2; if (rc > mc) { C[0] *= mc / rc; C[1] *= mc / rc; }
      A.scoops.push(plan({ C, d, t0: S.tau + A_SL })); A.lever = S.tau; A.ld = d; poseDirty = true; } }
  function release() { S.aim = null; }
  // after the finger's last stroke (the stir is complete): the lumps in the air land, the spoon lifts out, then the colours blend
  function gather(now, then) { if (!R) return then && then(); const A = S.A || { drag: true, scoops: [] }; A.gather = true; A.then = then; A.kEnd = S.kv; A.from = S.sp || far(restKey()); A.tIn = S.tau; A.tOut = S.tau + (still ? 0 : .35);
    if (still) { A.jump = S.tau + .2; if (!A.scoops.length) A.scoops = SCOOPS.map((c, i) => plan({ C: mul(c, R.RD / 9.2), d: scoopDir(i), t0: S.tau + CAD * i })); }
    A.tEnd = Math.max(A.tOut, ...A.scoops.map((s) => s.t1), S.tau); A.tb0 = still ? A.jump : A.tEnd + .15; S.A = A; S.aim = null; }
  // pressed again while it runs: the rest in about half a second
  function hurry() { const A = S.A; if (!A || A.done || !(A.auto || A.gather)) return; const left = A.tb0 - S.tau; if (left > .5) S.rate = left / .5; }
  function begin(pf, now) { if (!R) return; snap("t0"); S.mode = 1; S.blend = 0; S.rise = 0; S.on = true; S.kv = 1; S.rate = 1;
    // the rice turns with the plate while it heats; from here on the lumps are planned where they are now
    const a = spin() - S.rot0; if (Math.abs(a) > 1e-6) { const qa = qax(Z, a); for (const f of R.frags) { f.p0 = rotZ(f.p0, a); f.q0 = qmul(qa, f.q0); f.p = rotZ(f.p, a); f.q = qmul(qa, f.q); } S.rot0 = spin(); poseDirty = true; }
    const rk = restKey(); S.intro = { from: far(rk), to: rk, t0: S.tau, D: still ? 0 : .45 }; S.A = null; }
  // the numbers are final (the real stir has been applied): from now on the model's later heating is added to each grain where it lies
  function settled() { snap("ref"); S.rise = 1; }
  // a finished stir without any motion (a link to the finished step, reduced motion): the lumps where the eight turn-overs leave them, the colours blended
  function instant(tm, kEnd) { if (!R) return; snap("t0"); S.mode = 1; S.tm = tm; S.kv = kEnd; const t = S.tau; SCOOPS.forEach((c, i) => plan({ C: mul(c, R.RD / 9.2), d: scoopDir(i), t0: t + CAD * i })); S.tau = t + 30; S.blend = 1; S.A = null; S.sp = null; S.on = false; poseDirty = true; }
  const busy = () => !!S.A && (S.A.auto || S.A.gather) && !S.A.done, active = () => S.on || !!S.A;
  function update(now, dt) { if (!R) return false; dt = Math.min(.05, dt); const prev = S.sp; let moving = false;
    if (S.A || S.on) { S.tau += dt * S.rate; moving = true; }
    const A = S.A, t = S.tau; let sp = null;
    if (A && (A.auto || A.gather)) { if (A.jump !== undefined) { sp = null; if (t >= A.jump && !A.jumped) { A.jumped = 1; S.tau = Math.max(S.tau, A.tEnd + .01); S.blend = 1; } } else if (A.auto && t < A.tOut) sp = autoSpoon(A, t); else if (A.gather && t < A.tOut) { const u = clamp((t - A.tIn) / Math.max(.01, A.tOut - A.tIn)); sp = mixKey(A.from, far(A.from), u * u); }
      if (!A.done && S.tau >= A.tb0) { A.done = true; S.on = false; S.rate = 1; const f = A.then; A.then = null; if (f) f(); }
      if (A.done && A.jump === undefined) { S.blend = ease(clamp((S.tau - A.tb0) / BLEND)); if (S.blend >= 1 && S.tau > A.tEnd) { S.A = null; S.blend = 1; } } else if (A.done) S.A = null; }
    else if (S.on) { const I = S.intro; let k = I ? (I.D ? mixKey(I.from, I.to, ease(clamp((t - I.t0) / I.D))) : I.to) : null;
      if (S.aim) { const f = followKey(S.aim); if (!S.dr) S.dr = f.P.slice(); /* the first touch: the bowl goes straight there */ S.dr = vmix(S.dr, f.P, 1 - Math.exp(-dt / .03)); k = { P: S.dr.slice(), pitch: 64, h: HD }; if (A && A.ld) { const u = (t - A.lever - A_SL) / A_LV, w = u < 0 ? 0 : u < 1 ? ease(u) : 1 - ease(clamp((u - 1) * A_LV / .22)); k.P = add(k.P, add(mul(A.ld, .8 * w), [0, 0, 1.05 * w])); k.pitch = 64 - 30 * w; } }
      else if (A && A.drag && prev) k = { P: (S.dr || prev.P).slice(), pitch: 64, h: HD };
      sp = k; }
    if (sp) { const B = spoonBasis(sp.h, sp.pitch); let low = 1e9; for (const v of SG.low) low = Math.min(low, sp.P[2] + v[0] * B.X[2] + v[1] * B.Y[2] + v[2] * B.Z[2]); const P = sp.P.slice(); if (low < .12) P[2] += .12 - low; S.sp = { ...sp, P, B }; S.C = P; }
    else S.sp = null;
    const inRice = !!S.sp && S.sp.P[2] < surf(S.sp.P[0], S.sp.P[1]) + .35, v = prev && S.sp ? Math.hypot(S.sp.P[0] - prev.P[0], S.sp.P[1] - prev.P[1]) / Math.max(dt, 1e-3) : 0;
    snd.scrape(inRice ? clamp(v / 30) : 0); if (inRice && !S.was) snd.plop(); S.was = inRice;
    if (moving || poseDirty) { let any = poseDirty; for (const f of R.frags) { if (!f.ev.length) { if (poseDirty) { f.cp = f.p0; f.cq = f.q0; } continue; } const last = f.ev[f.ev.length - 1]; if (t > last.t1 + .05 && f.cp === last.p1 && !poseDirty) continue; const [p, q] = fragPose(f, t); if (p !== f.cp || q !== f.cq) { f.cp = p; f.cq = q; any = true; } }
      if (any) { for (const f of R.frags) { const o = f.i * 8, p = f.cp, q = f.cq; pose[o] = p[0]; pose[o + 1] = p[1]; pose[o + 2] = p[2]; pose[o + 4] = q[0]; pose[o + 5] = q[1]; pose[o + 6] = q[2]; pose[o + 7] = q[3]; } gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, tPose); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, poseRows, gl.RGBA, gl.FLOAT, pose); poseDirty = false; } }
    return moving || !!S.sp; }
  function uniforms() { return { uSpoon: S.sp ? 1 : 0 }; }
  function stop() { if (S.A) S.A.then = null; S.A = null; S.dr = null; S.on = false; S.aim = null; S.sp = null; S.intro = null; S.rate = 1; snd.scrape(0); }
  // one frame: the key light's view, then the grains and the spoon into a float buffer (colour, distance) of the canvas size; render.js puts it into the picture
  function draw(c, dark) { if (!R || !tPose) return null; const T = texs(); target(c.w, c.h); const sp = S.dbgSp === 7 ? null : S.sp, rot = spin() - S.rot0;
    const U = { uEye: c.eye, uRi: c.ri, uUp: c.up, uFw: c.fw, uPr: [2 * c.h / (c.w * c.fov), 2 * c.off[0] / c.w, 2 / c.fov, 2 * c.off[1] / c.h], uNF: [2, 600], uLV: LV, uPose: 8, uProf: 9, uTemp: 10, uT0: 11, uRef: 12, uSM: 13, uLut: 14,
      uMode: S.mode, uBlend: S.blend, uRise: S.rise, uK: S.kv, uTm: S.tm, uRot: rot, uSpOn: sp ? 1 : 0, uSpO: sp ? sp.P : [0, 0, 0], uSpX: sp ? sp.B.X : [1, 0, 0], uSpY: sp ? sp.B.Y : [0, 1, 0], uSpZ: sp ? sp.B.Z : [0, 0, 1], uDark: dark, uRf: REF[dark > .5 ? 1 : 0], uS: S.dbgS ?? .92, uFix: S.dbgT ?? -999, uDbg: S.dbgSp ?? 0 };
    const b = (n, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(k, t); }; b(8, tPose); b(9, tProf); b(10, T.temp, gl.TEXTURE_3D); b(11, T.t0 || T.temp, gl.TEXTURE_3D); b(12, T.ref || T.temp, gl.TEXTURE_3D); b(13, null); b(14, tLut);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    // key light's view (depth only)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbSM); gl.viewport(0, 0, SMN, SMN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CCW);
    gl.useProgram(GZ.p); GZ.set({ ...U, uPass: 1 }); gl.bindVertexArray(vaoG); gl.drawElementsInstanced(gl.TRIANGLES, sidx.length, gl.UNSIGNED_SHORT, 0, R.n);
    if (sp) { gl.disable(gl.CULL_FACE); gl.useProgram(SZ.p); SZ.set({ ...U, uPass: 1 }); gl.bindVertexArray(vaoS); gl.drawElements(gl.TRIANGLES, SG.I.length, gl.UNSIGNED_SHORT, 0); gl.enable(gl.CULL_FACE); }
    // the picture
    b(13, tSM); gl.bindFramebuffer(gl.FRAMEBUFFER, fbG); gl.viewport(0, 0, c.w, c.h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [1e4, 0, 0, 0]); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (S.dbgSp !== 15) { gl.useProgram(GP.p); GP.set({ ...U, uPass: 0 }); gl.bindVertexArray(vaoG); gl.drawElementsInstanced(gl.TRIANGLES, sidx.length, gl.UNSIGNED_SHORT, 0, R.n); }
    if (sp) { gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(SP.p); SP.set({ ...U, uPass: 0 }); gl.bindVertexArray(vaoS); gl.drawElements(gl.TRIANGLES, SG.I.length, gl.UNSIGNED_SHORT, 0); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); b(13, null);
    return { gb: tG, gd: tD, sm: tSM, lv: LV }; }
  // for tests: the mean colour (linear) and luminance of the grains' pixels inside a box of the buffer (device px, origin bottom left)
  function probe(x0, y0, x1, y1) { if (!fbG) return null; const w = x1 - x0, h = y1 - y0, px = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fbG); gl.readPixels(x0, y0, w, h, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let n = 0, c = [0, 0, 0]; for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > .5) { n++; for (let k = 0; k < 3; k++) c[k] += px[i * 4 + k] / px[i * 4 + 3]; } if (!n) return { n }; c = c.map((v) => v / n); return { n, c, lum: .2126 * c[0] + .7152 * c[1] + .0722 * c[2] }; }
  // for tests: the temperature each grain shows, computed on the CPU in the same way (samplers: (x, y, z) => °C of uTemp, uT0, uRef)
  function shown(smp) { if (!R) return null; const out = new Float32Array(R.n), C = new Float32Array(R.n * 3), A = R.A; for (let i = 0; i < R.n; i++) { const o = i * 13, f = R.frags[A[o + 11]], p = f.cp, q = f.cq, c = add(p, qrot(q, [A[o], A[o + 1], A[o + 2]])), h = [A[o + 8], A[o + 9], A[o + 10]];
      const r = Math.hypot(c[0], c[1]); if (r > 9.5) { c[0] *= 9.5 / r; c[1] *= 9.5 / r; } c[2] = Math.max(c[2], .11); if (!S.mode) out[i] = smp.temp(...h); else { const a = smp.t0(...h); out[i] = Math.min(100, lerp(a, S.tm + S.kv * (a - S.tm), S.blend) + S.rise * (smp.temp(...c) - smp.ref(...c))); } C.set(c, i * 3); } return { T: out, c: C }; }
  // for tests: how much was turned over, and how much of the rice now on top came from the bottom half
  function stats() { if (!R) return null; const A = R.A, top = new Map(), c = new Float32Array(R.n * 3), cell = (x, y) => Math.round(x / .5) * 1000 + Math.round(y / .5); let turned = 0;
    for (let i = 0; i < R.n; i++) { const o = i * 13, f = R.frags[A[o + 11]], p = add(f.cp, qrot(f.cq, [A[o], A[o + 1], A[o + 2]])); c.set(p, i * 3); const k = cell(p[0], p[1]); top.set(k, Math.max(top.get(k) ?? -9, p[2])); if (f.ev.some((e) => e.k === 1)) turned++; }
    let nt = 0, below = 0; for (let i = 0; i < R.n; i++) { const o = i * 13; if (c[i * 3 + 2] < top.get(cell(c[i * 3], c[i * 3 + 1])) - .3) continue; nt++; if (A[o + 10] < R.hcm(Math.hypot(A[o + 8], A[o + 9])) * .5) below++; }
    const sc = S.A ? S.A.scoops.length : 0; return { grains: R.n, lumps: R.frags.length, turned: turned / R.n, top: nt, topFromBelow: below / nt, scoops: sc, flips: R.frags.reduce((s, f) => s + f.ev.filter((e) => e.k === 1).length, 0) }; }
  // for tests: where the end of the handle is now (world, cm), or null while the spoon is out
  const handleEnd = () => { const sp = S.sp; if (!sp) return null; const e = SG.end; return add(sp.P, add(add(mul(sp.B.X, e[0]), mul(sp.B.Y, e[1])), mul(sp.B.Z, e[2]))); };
  return { stats, handleEnd, probe, setFood, begin, follow, release, auto, hurry, gather, settled, instant, update, uniforms, busy, active, stop, draw, shown, S, get rest() { return R ? restKey().P : [0, 0, 0]; } };
}
