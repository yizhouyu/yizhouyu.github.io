// mz.js: a lifelike sitter's download (<id>.mz, written by build/real/squeeze.mjs) back into the layouts build/real/pack.py writes.
// gzip (unzipped by the browser) around: the mesh streams in meshoptimizer's codecs (vendor/, MIT) and the hair in a small codec of its own:
// each strand's points as second differences (strands are smooth, so they are tiny numbers), zigzag, split into byte planes.
import { MeshoptDecoder as D } from './vendor/meshopt_decoder.module.js?v=e723c55c';

export async function gunzip(buf) { const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); }

/** strands: positions (u16 x3, n strands of k points) and light (u8 x2 per point, 6 bits kept) -> pack.py's q | l */
export function unStrands(P, L, n, k) {
  const np = n * k, out = new Uint8Array(np * 8), q = new Uint16Array(out.buffer, 0, np * 3), l = out.subarray(np * 6);
  const d = new Int32Array(np);
  for (let c = 0; c < 3; c++) {
    for (let p = 0; p < np; p++) { const z = P[(c * 3) * np + p] | P[(c * 3 + 1) * np + p] << 8 | P[(c * 3 + 2) * np + p] << 16; d[p] = (z >>> 1) ^ -(z & 1); }
    let root = 0;
    for (let s = 0; s < n; s++) { const b = s * k; root += d[b]; let a = root, e = root; q[b * 3 + c] = a;
      if (k > 1) { e = a + d[b + 1]; q[(b + 1) * 3 + c] = e; }
      for (let i = 2; i < k; i++) { const x = d[b + i] + 2 * e - a; q[(b + i) * 3 + c] = x; a = e; e = x; } }
  }
  for (let c = 0; c < 2; c++) for (let s = 0; s < n; s++) { let v = 0; for (let i = 0; i < k; i++) { const p = s * k + i; v = (v + L[c * np + p] - 128) & 255; l[p * 2 + c] = Math.round(v * 255 / 63); } }
  return out;
}

/** the .mz file -> { bin, hb } exactly as pack.py's <id>.bin and <id>_hair.bin (vertex order: the GPU cache order) */
export async function unpack(buf) {
  const b = await gunzip(buf), dv = new DataView(b.buffer, b.byteOffset);
  if (String.fromCharCode(...b.subarray(0, 4)) !== 'MZ01') throw new Error('mz');
  const n = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), S = Object.fromEntries(H.s.map(s => [s.name, s]));
  const at = s => b.subarray(8 + n + s.o, 8 + n + s.o + s.n); await D.ready;
  const dec = s => { const o = new Uint8Array(s.count * s.size); (s.mode === 'v' ? D.decodeVertexBuffer : D.decodeIndexBuffer)(o, s.count, s.size, at(s)); return o; };
  const v = H.v, t = H.t, ao = at(S.ao), bin = new Uint8Array(v * 30 + t * 12 + ao.length + (S.uv ? v * 8 : 0)), pos = dec(S.pos);
  for (let i = 0; i < v; i++) bin.set(pos.subarray(i * 8, i * 8 + 6), i * 6);
  let o = v * 6; for (const [k, sz] of [['nrm', 4], ['lit', 12], ['pa', 8]]) { bin.set(dec(S[k]), o); o += v * sz; }
  bin.set(dec(S.idx), o); o += t * 12; bin.set(ao, o); o += ao.length; if (S.uv) bin.set(dec(S.uv), o);   // uv: the photographic skin, when there is one
  let hb = null;
  if (H.hair) { hb = new Uint8Array(H.hair.len);
    for (const G of H.hair.groups) { const np = G.n * G.k; hb.set(unStrands(at(S['h:' + G.g]), at(S['l:' + G.g]), G.n, G.k), G.o); hb.set(at(S['w:' + G.g]), G.o + np * 8); } }
  let cb = null;   // hair cards: pos | normal, tangent | uv | light | index (pack.py)
  if (S['c:pos']) { const parts = ['c:pos', 'c:nt', 'c:uv', 'c:lit', 'c:idx'].map(k => dec(S[k])); cb = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let q = 0; for (const x of parts) { cb.set(x, q); q += x.length; } }
  return { bin: bin.buffer, hb: hb && hb.buffer, cb: cb && cb.buffer };
}
/** <id>_lod.bin (squeeze.mjs): the lighter triangle list, gzip of meshopt's index codec -> Uint32Array of n indices */
export async function unLod(buf, n) { const b = await gunzip(buf); await D.ready; const o = new Uint8Array(n * 4); D.decodeIndexBuffer(o, n, 4, b); return new Uint32Array(o.buffer); }
