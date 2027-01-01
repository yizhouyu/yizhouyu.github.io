// Copied from the bed demo (demos/bed/site), unchanged but for the import path.
// Carved bodies (build/bodies/sculpt.py): loads a .bin, makes a skinned mesh, and poses it from bone frames (bones.js).
// Needs only three.js 0.170, nothing of the bed page, so other pages can draw the same people.
import * as THREE from '../vendor/three.module.min.js?v=b8c8d268';

// files are gzipped by sculpt.py (the server sends them as they are); DecompressionStream undoes it
const cache = new Map();
export function fetchBody(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); }).then(gunzip).then(parse));
  return cache.get(url);
}
async function gunzip(buf) {
  const b = new Uint8Array(buf); if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/* Each vertex carries the two regions it lies between and how far across (rmix, 0.5 on the border); the shader draws the
   border as a smooth line. Inside a region the second-nearest region can change from vertex to vertex, and blending across
   that change would paint a faint seam: there both slots are set to the region the vertex is in, so only triangles that
   really straddle a border keep a pair. */
function settle(r1, r2, t, F) {
  const n = r1.length, dom = new Uint8Array(n), edge = new Uint8Array(n);
  for (let i = 0; i < n; i++) dom[i] = t[i] < 0.5 ? r1[i] : r2[i];
  for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2]; if (dom[a] !== dom[b] || dom[a] !== dom[c]) edge[a] = edge[b] = edge[c] = 1; }
  const side = new Int8Array(n).fill(-1);
  for (let f = 0; f < F.length; f += 3) for (let k = 0; k < 3; k++) { const v = F[f + k]; if (edge[v]) continue;
    for (let m = 0; m < 3; m++) { const u = F[f + m]; if (edge[u]) { side[v] = t[u] < 0.5 ? 0 : 1; break; } } }
  for (let i = 0; i < n; i++) if (!edge[i]) { r1[i] = r2[i] = dom[i]; t[i] = side[i] > 0 ? 1 : 0; }
  // where three regions meet, neighbours blend different pairs and the per-pixel mix steps in triangles: there each vertex
  // keeps its own colour and the triangle shades smoothly between them
  const bad = new Uint8Array(n), key = i => r1[i] === r2[i] ? -1 : r1[i] * 256 + r2[i];
  for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2], ka = key(a), kb = key(b), kc = key(c);
    const ks = [ka, kb, kc].filter(k => k >= 0); if (ks.some(k => k !== ks[0])) bad[a] = bad[b] = bad[c] = 1; }
  for (let i = 0; i < n; i++) if (bad[i]) { r1[i] = r2[i] = dom[i]; t[i] = 0; }
}

export function parse(buf) {
  const dv = new DataView(buf), magic = String.fromCharCode(...new Uint8Array(buf, 0, 4));
  if (magic !== 'BED3') throw new Error('not a body');
  const hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), nv = head.nv, nf = head.nf, B = new Uint8Array(buf);
  let at = 8 + hl;
  const pos = new Float32Array(nv * 3), lo = head.lo, hi = head.hi;
  for (let k = 0; k < 3; k++) { let q = 0; const L = at + k * nv, H = at + (3 + k) * nv, s = (hi[k] - lo[k]) / 65535; for (let i = 0; i < nv; i++) { q = (q + (B[L + i] | B[H + i] << 8)) & 0xffff; pos[i * 3 + k] = lo[k] + q * s; } }
  at += nv * 6;
  const region = B.slice(at, at + nv), region2 = B.slice(at + nv, at + nv * 2), mixr = Float32Array.from(B.subarray(at + nv * 2, at + nv * 3), x => x / 255); at += nv * 3;
  const bi = new Uint16Array(nv * 4), bw = new Float32Array(nv * 4);
  for (let k = 0; k < 4; k++) for (let i = 0; i < nv; i++) bi[i * 4 + k] = B[at + k * nv + i]; at += nv * 4;
  for (let k = 0; k < 4; k++) for (let i = 0; i < nv; i++) bw[i * 4 + k] = B[at + k * nv + i] / 255; at += nv * 4;
  const n3 = nf * 3, faces = new Uint16Array(n3); let hw = 0;
  for (let i = 0; i < n3; i++) { const v = hw - (B[at + i] | B[at + n3 + i] << 8); faces[i] = v; if (v === hw) hw++; }
  settle(region, region2, mixr, faces);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bi, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4));
  g.setIndex(new THREE.BufferAttribute(faces, 1));
  g.setAttribute('rmix', new THREE.BufferAttribute(mixr, 1));
  g.computeVertexNormals();
  g.userData = { head, region, region2 };
  return { head, geo: g, region, region2 };
}

// a bone frame {o, x, y, len} as a matrix; rest = the frame the mesh was carved in (its length scales the bone)
const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
export function frameMatrix(f, out = new THREE.Matrix4(), sy = 1, sx = 1) {
  X.fromArray(f.x); Y.fromArray(f.y); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
  return out.set(X.x * sx, Y.x * sy, Z.x * sx, f.o[0], X.y * sx, Y.y * sy, Z.y * sx, f.o[1], X.z * sx, Y.z * sy, Z.z * sx, f.o[2], 0, 0, 0, 1);
}

// one skinned mesh; bones are children of the mesh's parent (a figure group), so bone frames are in the group's space
export function skinned(body, material, { shadow = true } = {}) {
  const { head, geo } = body, bones = [], inv = [];
  for (const b of head.bones) { const n = new THREE.Bone(); n.name = b.name; n.matrixAutoUpdate = false; frameMatrix(b, n.matrix); bones.push(n); inv.push(new THREE.Matrix4().copy(n.matrix).invert()); }
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = shadow;
  const sk = new THREE.Skeleton(bones, inv);
  mesh.add(...bones); mesh.bind(sk, new THREE.Matrix4());
  mesh.userData.rest = head.bones; mesh.userData.byName = Object.fromEntries(head.bones.map((b, i) => [b.name, i]));
  return mesh;
}

// put a mesh in the pose given by bone frames (same names as the rest); thick = how much a bone's cross-section scales
export function pose(mesh, frames, thick = () => 1) {
  const sk = mesh.skeleton, by = mesh.userData.byName, rest = mesh.userData.rest;
  for (const f of frames) { const i = by[f.name]; if (i === undefined) continue; const b = sk.bones[i]; frameMatrix(f, b.matrix, f.len / rest[i].len, thick(f.name)); b.matrixWorldNeedsUpdate = true; }
}
