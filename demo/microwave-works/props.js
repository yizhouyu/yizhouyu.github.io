// The things in the picture, in centimeters: a countertop microwave oven (left side cut away so we can see in), its glass tray,
// a bowl of rice, a mug of water, an empty plate. Procedural textures only (no downloads).
import * as T from './three.module.min.js?v=ddddab90';
import { RoundedBoxGeometry } from './rbox.js?v=ddddab90';

const TAU = Math.PI * 2;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (opts.srgb !== false) t.colorSpace = T.SRGBColorSpace; return t;
}
// brushed steel: fine horizontal streaks (used as a roughness and bump map)
function brushed() {
  return canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const y = rnd() * h, l = 40 + rnd() * 260, x = rnd() * w, v = 110 + rnd() * 60 | 0; g.strokeStyle = `rgba(${v},${v},${v},${.25 + rnd() * .35})`; g.lineWidth = .6 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - .5) * 1.2); g.stroke(); } }, { srgb: false });
}
// cooked rice: many grains, each a soft ellipse with a highlight; color map + bump map from the same drawing
function riceTex() {
  const W = 1024, grains = []; seed = 11; // 1024 px = 6 cm: a grain is ~90 x 32 px
  for (let i = 0; i < 700; i++) grains.push([rnd() * W, rnd() * W, 38 + rnd() * 12, 14 + rnd() * 4, rnd() * Math.PI]);
  const draw = (bump) => (g) => {
    g.fillStyle = bump ? '#000000' : '#a89c86'; g.fillRect(0, 0, W, W); // the shade between grains
    for (const [x, y, a, b, r] of grains) for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) {
      const X = x + dx, Y = y + dy; if (X < -60 || X > W + 60 || Y < -60 || Y > W + 60) continue;
      g.save(); g.translate(X, Y); g.rotate(r);
      const gr = g.createRadialGradient(-a * .2, -b * .35, 1, 0, 0, a);
      if (bump) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(.6, '#bdbdbd'); gr.addColorStop(1, '#2a2a2a'); }
      else { gr.addColorStop(0, '#fffefa'); gr.addColorStop(.5, '#f5f1e8'); gr.addColorStop(1, '#d9cfbc'); }
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, TAU); g.fill();
      if (!bump) { g.strokeStyle = 'rgba(120,104,78,.35)'; g.lineWidth = 1.6; g.stroke(); }
      g.restore(); }
  };
  const map = canvasTex(W, W, draw(false)), bump = canvasTex(W, W, draw(true), { srgb: false });
  return { map, bump };
}
const planarUV = (geo, size) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / size + .5, p.getZ(i) / size + .5); return geo; };
// the perforated metal screen of the door: one hole per tile, repeated; mipmaps average it to gray when far away
export function meshTex() {
  return canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; g.beginPath(); g.arc(w / 2, h / 2, w * .37, 0, TAU); g.fill(); }, { srgb: false });
}

// lathe helper: profile [[r, y], ...] from the inside bottom round to the outside bottom
const lathe = (pts, seg = 96, phi = TAU, start = 0) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg, start, phi);
function roundProfile(outer, inner, n = 6) { // outer/inner: arrays of points; joined with a rounded rim
  return inner.slice().reverse().concat(outer);
}

export function makeMaterials(env) {
  const br = brushed(); br.repeat.set(2, 2);
  const M = {
    steel: new T.MeshPhysicalMaterial({ color: 0xc9ccd0, metalness: 1, roughness: .34, roughnessMap: br, bumpMap: br, bumpScale: .02, envMapIntensity: 1 }),
    blackGlass: new T.MeshPhysicalMaterial({ color: 0x0a0b0d, metalness: 0, roughness: .06, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.2 }),
    plastic: new T.MeshStandardMaterial({ color: 0x18191c, roughness: .55, metalness: 0 }),
    enamel: new T.MeshStandardMaterial({ color: 0x8f8c86, roughness: .55, metalness: .05, emissive: 0xfff2df, emissiveIntensity: 0 }), // a mid gray inside, so the food stands out
    enamelDark: new T.MeshStandardMaterial({ color: 0xbdb9ae, roughness: .6, metalness: .1 }),
    cut: new T.MeshStandardMaterial({ color: 0x8e9196, roughness: .45, metalness: .7 }),
    mica: new T.MeshStandardMaterial({ color: 0xcbb68a, roughness: .5, metalness: 0 }),
    glass: new T.MeshPhysicalMaterial({ color: 0xe8f2ec, metalness: 0, roughness: .03, transparent: true, opacity: .22, envMapIntensity: 1.6, depthWrite: false, side: T.DoubleSide }),
    glassEdge: new T.MeshPhysicalMaterial({ color: 0x9fc4b4, metalness: 0, roughness: .1, transparent: true, opacity: .75 }),
    ceramic: new T.MeshPhysicalMaterial({ color: 0xf3f0e9, roughness: .16, metalness: 0, side: T.DoubleSide }),
    ceramicIn: new T.MeshPhysicalMaterial({ color: 0xf6f3ed, roughness: .15, metalness: 0, side: T.DoubleSide }),
    rubber: new T.MeshStandardMaterial({ color: 0x222325, roughness: .8 }),
    roller: new T.MeshStandardMaterial({ color: 0xc3c8c5, roughness: .6 }), // the light plastic roller ring under the glass tray (as most are): it does not draw the eye
    water: new T.MeshPhysicalMaterial({ color: 0xbfd6dc, metalness: 0, roughness: .02, transparent: true, opacity: .62, envMapIntensity: 1.5, ior: 1.33 }),
    display: new T.MeshBasicMaterial({ color: 0x0d0f0e }),
    plate: new T.MeshPhysicalMaterial({ color: 0xfdfcf9, roughness: .12, metalness: 0, side: T.DoubleSide }), // no clearcoat on the round ceramics: at the outline its Fresnel reaches 1 and takes the whole base color away, leaving near-black specks
    band: new T.MeshStandardMaterial({ color: 0x4f6a86, roughness: .35 }),
  };
  const r = riceTex();
  M.rice = new T.MeshStandardMaterial({ map: r.map, bumpMap: r.bump, bumpScale: 1.6, roughness: .5, color: 0xffffff, side: T.DoubleSide });
  M.bowlOut = new T.MeshPhysicalMaterial({ color: 0x35557a, roughness: .14, metalness: 0, side: T.DoubleSide }); // a blue-glazed rice bowl
  M.glassRim = new T.MeshPhysicalMaterial({ color: 0x8fb5aa, roughness: .08, metalness: 0, transparent: true, opacity: .7, envMapIntensity: 1 });
  return M;
}

// ---- the oven --------------------------------------------------------------------------------------------------------------
// outside 52 W x 30.5 H x 41 D; cavity 34 W x 22.5 H x 33 D (the same box the fields are computed in)
export const OV = { W: 52, H: 30.5, D: 41, cx0: -23, cx1: 11, cy0: 4, cy1: 26.5, cz0: -36, cz1: -3, trayY: 5.4 };
export function makeOven(M) {
  const g = new T.Group(); g.name = 'oven';
  const add = (geo, mat, x, y, z, name) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; if (name) m.name = name; g.add(m); return m; };
  const { W, H, D, cx0, cx1, cy0, cy1, cz0, cz1 } = OV, th = .5;
  // outer shell: top, right, back, bottom (left side cut away); cut edges in a darker steel
  add(new RoundedBoxGeometry(W, th, D - 3, 2, .25), M.steel, 0, H - th / 2, -D / 2 - 1.5 + 1.5, 'top').position.z = -(D - 3) / 2 - 3;
  const B0 = 1.8; /* the shell stands on the base plate (0.8 to 1.8 cm, the feet below it): no panel reaches past it */
  add(new RoundedBoxGeometry(th, H - B0, D - 3, 2, .25), M.steel, W / 2 - th / 2, (H + B0) / 2, -(D - 3) / 2 - 3, 'right');
  add(new T.BoxGeometry(W, H - B0, th), M.steel, 0, (H + B0) / 2, -D + th / 2, 'back');
  add(new T.BoxGeometry(W, th * 2, D - 3), M.plastic, 0, 1.3, -(D - 3) / 2 - 3, 'base');
  for (const [x, z] of [[-W / 2 + 4, -5], [W / 2 - 4, -5], [-W / 2 + 4, -D + 4], [W / 2 - 4, -D + 4]]) add(new T.CylinderGeometry(1.3, 1.5, 1, 24), M.rubber, x, .5, z, 'foot');
  // cavity: floor, ceiling, right wall, back wall (left wall cut away); enamel; a cut strip shows each wall's thickness
  const cw = cx1 - cx0, ch = cy1 - cy0, cd = cz1 - cz0, wt = .6;
  add(new T.BoxGeometry(cw, wt, cd), M.enamel, (cx0 + cx1) / 2, cy0 - wt / 2, (cz0 + cz1) / 2, 'floor');
  add(new T.BoxGeometry(cw, wt, cd), M.enamel, (cx0 + cx1) / 2, cy1 + wt / 2, (cz0 + cz1) / 2, 'ceil');
  add(new T.BoxGeometry(wt, ch + 2 * wt, cd), M.enamel, cx1 + wt / 2, (cy0 + cy1) / 2, (cz0 + cz1) / 2, 'rwall');
  add(new T.BoxGeometry(cw + wt, ch + 2 * wt, wt), M.enamel, (cx0 + cx1) / 2 + wt / 2, (cy0 + cy1) / 2, cz0 - wt / 2, 'bwall');
  // between the cavity and the control panel: the electronics bay, closed by a side panel we do see through the cut
  add(new T.BoxGeometry(W / 2 - th - cx1 - wt, H - 2 * th - 2, wt), M.enamelDark, (cx1 + wt + W / 2 - th) / 2, H / 2, -D + 1.5, 'bay');
  // mica cover of the waveguide, top of the right wall towards the back (where the waves come in)
  const mica = add(new T.BoxGeometry(.15, 4.3, 8.6), M.mica, cx1 - .08, 18.15, -3 - 0.62 * 33 + 0, 'mica');
  mica.position.z = cz1 - 0.62 * cd; // same place as in the field model (y_fdtd = 0.62 D from the door)
  mica.position.y = cy0 + (160 + 203) / 20;
  // oven lamp: a small bright window in the ceiling
  add(new T.BoxGeometry(5, .1, 3), new T.MeshBasicMaterial({ color: 0xfff3d6 }), cx1 - 7, cy1 - .02, cz0 + 6, 'lampWin');
  // front frame around the cavity opening (steel, with the choke seal)
  const frame = new T.Shape(); frame.moveTo(-W / 2, 2); frame.lineTo(W / 2 - 12.5, 2); frame.lineTo(W / 2 - 12.5, H); frame.lineTo(-W / 2, H); frame.closePath();
  const hole = new T.Path(); hole.moveTo(cx0, cy0); hole.lineTo(cx1, cy0); hole.lineTo(cx1, cy1); hole.lineTo(cx0, cy1); hole.closePath(); frame.holes.push(hole);
  const fr = add(new T.ExtrudeGeometry(frame, { depth: .6, bevelEnabled: false }), M.steel, 0, 0, cz1 - .6, 'frame');
  // door: black glass, inner perforated screen, frame, handle
  const door = new T.Group(); door.name = 'door'; g.add(door);
  const dW = W - 12.6, dH = H - 2.2, dx0 = -W / 2;
  const dm = (geo, mat, x, y, z, name) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (name) m.name = name; door.add(m); return m; };
  // door body: a frame with a window opening
  const ds = new T.Shape(); ds.moveTo(0, 0); ds.lineTo(dW, 0); ds.lineTo(dW, dH); ds.lineTo(0, dH); ds.closePath();
  const win = { x0: cx0 - dx0 + 1, x1: cx1 - dx0 - 1, y0: cy0 - 2.2 + 1.2, y1: cy1 - 2.2 - 1.2 };
  const dh = new T.Path(); dh.moveTo(win.x0, win.y0); dh.lineTo(win.x1, win.y0); dh.lineTo(win.x1, win.y1); dh.lineTo(win.x0, win.y1); dh.closePath(); ds.holes.push(dh);
  dm(new T.ExtrudeGeometry(ds, { depth: 2.4, bevelEnabled: true, bevelThickness: .25, bevelSize: .25, bevelSegments: 3 }), M.plastic, dx0, 2.2, cz1, 'doorBody');
  // outer glass over the whole door
  const og = dm(new T.PlaneGeometry(dW - .2, dH - .2), M.blackGlass.clone(), dx0 + dW / 2, 2.2 + dH / 2, cz1 + 2.72, 'doorGlass');
  og.material.transparent = true; og.material.opacity = .9;
  // window area: the glass is see-through there (a separate, lighter pane)
  const wg = dm(new T.PlaneGeometry(win.x1 - win.x0, win.y1 - win.y0), new T.MeshPhysicalMaterial({ color: 0x1b1d20, roughness: .04, metalness: 0, clearcoat: 1, transparent: true, opacity: .12, depthWrite: false, envMapIntensity: 1.1 }), dx0 + (win.x0 + win.x1) / 2, 2.2 + (win.y0 + win.y1) / 2, cz1 + 2.74, 'winGlass');
  og.visible = false; // the opaque part is the door body; keep only the window pane + a glossy coat over the body
  const coat = dm(new T.PlaneGeometry(dW, dH), new T.MeshPhysicalMaterial({ color: 0x000000, roughness: .05, clearcoat: 1, transparent: true, opacity: .0, depthWrite: false }), dx0 + dW / 2, 2.2 + dH / 2, cz1 + 2.76);
  // the metal screen with holes (step 4's subject): alpha from the hole texture, repeated at 1.5 mm
  const mt = meshTex(); const sw = win.x1 - win.x0, sh = win.y1 - win.y0; mt.repeat.set(sw / .15, sh / .15);
  const screen = dm(new T.PlaneGeometry(sw, sh), new T.MeshStandardMaterial({ color: 0x2a2c30, roughness: .5, metalness: .6, alphaMap: mt, transparent: true, depthWrite: false, side: T.DoubleSide }), dx0 + (win.x0 + win.x1) / 2, 2.2 + (win.y0 + win.y1) / 2, cz1 + .7, 'screen');
  screen.castShadow = false;
  // handle
  dm(new RoundedBoxGeometry(1.4, dH * .72, 2.2, 3, .6), M.steel, dx0 + dW - 2.2, 2.2 + dH / 2, cz1 + 3.9, 'handle');
  for (const yy of [2.2 + dH * .17, 2.2 + dH * .83]) dm(new T.BoxGeometry(1, 1, 1.5), M.steel, dx0 + dW - 2.2, yy, cz1 + 3.1);
  // control panel: black glass with a display and keys
  const px0 = W / 2 - 12.4, pw = 12.4;
  add(new RoundedBoxGeometry(pw, H - 2, 2.6, 2, .25), M.blackGlass, px0 + pw / 2, 2 + (H - 2) / 2, cz1 + 1.3 - .0, 'panel');
  const dcan = document.createElement('canvas'); dcan.width = 256; dcan.height = 96; const dtex = new T.CanvasTexture(dcan); dtex.colorSpace = T.SRGBColorSpace;
  const disp = add(new T.PlaneGeometry(8.6, 3.2), new T.MeshBasicMaterial({ map: dtex, toneMapped: false }), px0 + pw / 2, H - 5.2, cz1 + 2.62, 'display');
  disp.castShadow = false;
  // membrane keypad printed under the black glass (no brand, no icons): digits, stop and start as symbols (the same in both languages)
  const kc = document.createElement('canvas'); kc.width = 256; kc.height = 512; const kg = kc.getContext('2d'); kg.fillStyle = '#000'; kg.fillRect(0, 0, 256, 512);
  kg.strokeStyle = 'rgba(190,196,204,.35)'; kg.lineWidth = 1.2; kg.fillStyle = 'rgba(205,210,216,.8)'; kg.font = '500 26px Helvetica, Arial, sans-serif'; kg.textAlign = 'center'; kg.textBaseline = 'middle';
  const lab = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''];
  lab.forEach((t, i) => { const c = i % 3, r = i / 3 | 0, x = 30 + c * 70, y = 40 + r * 62; if (!t) return; kg.beginPath(); kg.roundRect(x - 4, y - 4, 60, 48, 6); kg.stroke(); kg.fillText(t, x + 26, y + 20); });
  kg.font = '500 22px Helvetica, Arial, sans-serif'; kg.beginPath(); kg.roundRect(26, 300, 96, 56, 7); kg.stroke(); kg.fillText('■', 74, 328); kg.beginPath(); kg.roundRect(134, 300, 96, 56, 7); kg.stroke(); kg.fillText('▶', 182, 328);
  kg.font = '400 15px Helvetica, Arial, sans-serif'; kg.fillStyle = 'rgba(205,210,216,.55)'; kg.fillText('+0:30', 182, 372);
  const ktex = new T.CanvasTexture(kc); ktex.colorSpace = T.SRGBColorSpace; ktex.anisotropy = 8;
  const keyp = add(new T.PlaneGeometry(9, 18), new T.MeshPhysicalMaterial({ map: ktex, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, metalness: 0 }), px0 + pw / 2, 12.3, cz1 + 2.61, 'keypad'); keyp.castShadow = false;
  const start = keyp;
  const drawDisplay = (txt, on) => { const c = dcan.getContext('2d'); c.fillStyle = '#07100c'; c.fillRect(0, 0, 256, 96); c.font = '600 64px ui-monospace, Menlo, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = on ? '#7fe3b0' : '#2e5a45'; c.fillText(txt, 128, 52); dtex.needsUpdate = true; };
  drawDisplay('0:30', false);
  return { group: g, door, screen, drawDisplay, win: { x0: dx0 + win.x0, x1: dx0 + win.x1, y0: 2.2 + win.y0, y1: 2.2 + win.y1, z: cz1 + .7 }, start };
}

// glass tray on a roller ring; returns { group, tray (rotates) }
export function makeTray(M) {
  const g = new T.Group(); const R = 15, y = OV.trayY;
  const roll = new T.Group(); roll.name = 'roller'; g.add(roll); /* the roller ring turns at half the tray's speed */
  const ring = new T.Mesh(new T.TorusGeometry(9, .35, 12, 64), M.roller); ring.name = 'roller'; ring.rotation.x = Math.PI / 2; ring.position.y = OV.cy0 + .7; ring.receiveShadow = true; roll.add(ring);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3, w = new T.Mesh(new T.CylinderGeometry(.75, .75, .6, 20), M.roller); w.rotation.z = Math.PI / 2; w.rotation.y = -a; w.position.set(9 * Math.cos(a), OV.cy0 + .75, 9 * Math.sin(a)); w.name = 'roller'; roll.add(w); }
  const tray = new T.Group(); tray.position.y = y; g.add(tray);
  const prof = [[0, -.3], [R - .8, -.3], [R - .2, -.1], [R, .4], [R - .1, .7], [R - .5, .5], [R - 1.2, .2], [0, .2]];
  const disk = new T.Mesh(lathe(prof, 128), M.glass); disk.renderOrder = 5; disk.receiveShadow = true; tray.add(disk);
  // molded ribs near the glass rim, and a small molded mark at one place (as on real trays): they show the tray turning
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, rib = new T.Mesh(new T.BoxGeometry(1.1, .12, .16), M.glassEdge); rib.position.set(13.75 * Math.cos(a), .24, 13.75 * Math.sin(a)); rib.rotation.y = -a; rib.renderOrder = 4; tray.add(rib); }
  { const mk = new T.Mesh(new T.CylinderGeometry(.9, .9, .1, 24), M.glassEdge); mk.position.set(13.2 * Math.cos(1.2), .25, 13.2 * Math.sin(1.2)); mk.scale.set(1, 1, .55); mk.rotation.y = -1.2; mk.renderOrder = 4; tray.add(mk); }
  const edge = new T.Mesh(new T.TorusGeometry(R - .15, .28, 10, 128), M.glassEdge); edge.rotation.x = Math.PI / 2; edge.position.y = .3; edge.renderOrder = 4; tray.add(edge);
  // center coupler under the glass
  const cp = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 1.2, 6), M.roller); cp.name = 'roller'; cp.position.y = OV.cy0 + .6; g.add(cp);
  g.position.set((OV.cx0 + OV.cx1) / 2, 0, (OV.cz0 + OV.cz1) / 2);
  return { group: g, tray, roll };
}

// a bowl of rice: outer radius 5.7 at the rim, 3.8 at the foot, 6.2 tall (as in the field model)
export function makeBowl(M, { cut = false } = {}) {
  const g = new T.Group(); const phi = cut ? Math.PI : TAU, st = cut ? Math.PI / 2 : 0;
  const inner = [[0, .6], [2.0, .65], [3.6, 1.2], [4.6, 3.2], [5.2, 5.6], [5.3, 6.15], [5.5, 6.23]], outer = [[5.5, 6.23], [5.7, 6.2], [5.75, 6.0], [5.5, 4.2], [5.0, 2.2], [4.3, .8], [3.9, .6], [3.8, .05], [3.2, 0], [0, .02]];
  for (const [pts, mat] of [[inner, M.ceramicIn], [outer, M.bowlOut]]) { const b = new T.Mesh(lathe(pts, 96, phi, st), mat); b.castShadow = b.receiveShadow = true; g.add(b); }
  // rice: a low mound filling the bowl to 4.6 cm, grainy
  const rp = []; for (let i = 0; i <= 24; i++) { const r = 5.25 * i / 24; rp.push([r, 6.0 - 1.0 * Math.pow(r / 5.25, 2.4) + .05 * Math.cos(r * 2.1)]); } // a low mound, about as much rice as in the field model (lab/cavity.c)
  rp.reverse(); rp.push([0, 6.0]);
  const rice = new T.Mesh(planarUV(lathe(rp.reverse().map(([r, y]) => [r, y]), 96, phi, st), 6), M.rice); rice.castShadow = rice.receiveShadow = true; g.add(rice);
  g.userData = { foodTop: 5.9, r: 5.7 };
  return g;
}
// a clear drinking glass of water: outer radius 4.1, 9.5 tall, thin wall, thick base; water 5.5 deep (250 mL), as in the field model
export function makeMug(M, { cut = false } = {}) {
  const g = new T.Group(); const phi = cut ? Math.PI : TAU, st = cut ? Math.PI / 2 : 0;
  const prof = [[0, .8], [3.72, .8], [3.78, 9.4], [3.92, 9.5], [4.08, 9.42], [4.0, .35], [3.8, 0], [0, 0]];
  const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .02, transmission: 1, thickness: .3, ior: 1.25, /* at 1.5 the thin lip showed a dotted grey ring at 1x */ transparent: true, envMapIntensity: .7, side: T.DoubleSide, specularIntensity: .8 });
  const m = new T.Mesh(lathe(prof.reverse(), 96, phi, st), glass); m.castShadow = false; m.receiveShadow = false; m.renderOrder = 7; g.add(m);
  const rimT = new T.Mesh(new T.TorusGeometry(4.0, .09, 8, 96, phi), M.glassRim); rimT.rotation.x = Math.PI / 2; rimT.rotation.z = -st; rimT.position.y = 9.45; g.add(rimT);
  const base = new T.Mesh(new T.CylinderGeometry(3.95, 3.85, .8, 96, 1, false, st, phi), M.glassRim); base.position.y = .4; g.add(base); // the thick glass bottom looks darker, as in a real tumbler
  const water = new T.MeshPhysicalMaterial({ color: 0x4a88aa, metalness: 0, roughness: .05, transparent: true, opacity: .7, envMapIntensity: .9, depthWrite: false });
  const body = new T.Mesh(new T.CylinderGeometry(3.68, 3.68, 5.5, 96, 1, false, st, phi), water); body.position.y = .8 + 2.75; body.renderOrder = 6; g.add(body);
  const line = new T.Mesh(new T.TorusGeometry(3.66, .07, 8, 96, phi), new T.MeshStandardMaterial({ color: 0x3f6f88, roughness: .2, transparent: true, opacity: .9 })); line.rotation.x = Math.PI / 2; line.rotation.z = -st; line.position.y = 6.3; g.add(line); // the water line
  g.userData = { foodTop: 6.3, r: 4.1 };
  return g;
}
// an empty side plate, radius 7.5
export function makePlate(M, R = 7.5) {
  const k = R / 7.5;
  const prof = [[0, .55], [5.0 * k, .55], [6.6 * k, 1.05], [7.5 * k - .12, 1.33], [7.5 * k, 1.34], [7.5 * k + .1, 1.27], [7.5 * k + .06, 1.18], [7.5 * k - .2, 1.1], [6.7 * k, .8], [5.3 * k, .3], [4.6 * k, 0], [4.2 * k, .08], [0, .12]]; /* the rim ends in a rounded bead (a sharp edge showed its underside as a broken dark line) */
  const p = new T.Mesh(lathe(prof, 128), M.plate || M.ceramic); p.castShadow = true; p.receiveShadow = false; // its own shadow on the thin rim showed as a broken dark ring
  
  const g = new T.Group(); g.add(p);
  const band = new T.Mesh(new T.TorusGeometry(7.05 * k, .07, 6, 128), M.band); band.rotation.x = Math.PI / 2; band.position.y = 1.2; g.add(band); // a thin colored line near the rim, as on common plates
  g.userData = { foodTop: .6, r: R }; return g;
}
