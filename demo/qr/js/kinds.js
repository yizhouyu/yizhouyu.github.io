// The four kinds of square (core.js kindsOf) as the page shows them: one colour each, dark and light squares told apart,
// the same colours in the legend and in the video made from this page (the hex values are in CHECKPOINT.md).
import { encode, kindsOf, kindCounts, mapOf, maskBit } from "./core.js?v=5a9f3ed6";
export const ORDER = [1, 2, 0, 3]; // legend order: message, spare, guide, filler
export const NAME = ["guide", "message", "spare", "filler"];
export const INKS = [ // [dark square, light square]
  ["#161817", "#d3d6d2"], // guide
  ["#0072B2", "#c1dae5"], // message
  ["#009E73", "#c1e3d7"], // spare
  ["#E69F00", "#f3e4be"], // filler
];
export const FADE = ["#ecedea", "#f7f7f3"]; // the other kinds while one is chosen
export const ADDRESS = "yizhouyu.dev/demo/qr"; // the code of this page's own address
export function sheetOf(text = ADDRESS, level = "H") { // everything the two steps need, computed once per text
  const e = encode(text, level, { byte: true }); if (!e) return null;
  const k = kindsOf(e), map = mapOf(e);
  return { e, n: e.n, kinds: k, counts: kindCounts(k), map, letters: map.letters, of: cell => map.letters.findIndex(l => l.cells.includes(cell)) };
}
// the 8 squares as a phone reads them: undo the mask, then the first is worth 128, the last 1
export function readLetter(e, cells) { let b = 0; for (const c of cells) b = b << 1 | (e.modules[c] ^ (maskBit(e.mask, c % e.n, Math.floor(c / e.n)) ? 1 : 0)); return b; }
