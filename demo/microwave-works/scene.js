// The 3-D picture: renderer, light, camera moves, the oven and what is inside it for each step.
import * as T from './three.module.min.js?v=ddddab90';
import { RoomEnvironment } from './room.js?v=ddddab90';
import { makeMaterials, makeOven, makeTray, makeBowl, makeMug, makePlate, OV } from './props.js?v=ddddab90';

const TAU = Math.PI * 2;
export const ITEMS = { bowl: { a: 300 }, mug: { a: 60 }, plate: { a: 180 } }; // angle on the tray (deg), radius 7.8 cm: lab/cavity.c's layout (90/210/330) turned by 210 degrees, so the flat plate is nearest the cut side and hides nothing
const RING = 7.8;
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function makeScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const pm = new T.PMREMGenerator(renderer); const envTex = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environment = envTex; scene.environmentIntensity = .75;
  const M = makeMaterials(envTex);
  const camera = new T.PerspectiveCamera(30, 1, 1, 800);
  // light: a soft key from the front left and above, a fill, and the oven lamp (on while it runs)
  const key = new T.DirectionalLight(0xfff6ea, 1.5); key.position.set(-60, 90, 70); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 260 }); key.shadow.bias = -.0004; key.shadow.normalBias = .04; key.shadow.radius = 4; scene.add(key);
  const fill = new T.HemisphereLight(0xf4f1ea, 0x9a958c, .55); scene.add(fill);
  const lamp = new T.PointLight(0xffe2b0, 0, 60, 1.6); lamp.position.set(OV.cx1 - 7, OV.cy1 - 1.2, OV.cz0 + 7); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.002; lamp.shadow.radius = 6; scene.add(lamp);
  const inside = new T.PointLight(0xfff4e6, .0, 60, 1.3); inside.position.set(-15, 22, -16); scene.add(inside); // a soft fill for the cut-away view
  // ground: only its shadow (the page color shows through), plus a very soft contact shade under the oven
  const ground = new T.Mesh(new T.PlaneGeometry(600, 600), new T.ShadowMaterial({ opacity: .16 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; // not added: beyond the counter it caught the counter's shadow as big gray shapes
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); return new T.Mesh(new T.PlaneGeometry(70, 52), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .45 })); })();
  blob.rotation.x = -Math.PI / 2; blob.position.set(0, .02, -20); scene.add(blob);
  // a kitchen counter: pale quartz with fine speckles, its front edge just visible
  const qz = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#e7e4dc'; g.fillRect(0, 0, 512, 512); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 9000; i++) { const v = 150 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 10},${.08 + r() * .25})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2.2, 1 + r() * 2.2); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 2.2); t.anisotropy = 8; return t; })();
  const counterMat = new T.MeshStandardMaterial({ map: qz, roughness: .72, envMapIntensity: .45 }); // matte: a glossy top mirrored the room light as big soft shapes
  const counter = new T.Mesh(new T.BoxGeometry(240, 3, 76), counterMat); counter.position.set(0, -1.5, -26); counter.receiveShadow = true; scene.add(counter); ground.position.y = -3.01;
  const counterDark = (d) => { counterMat.color.set(d ? 0x55565a : 0xffffff); };

  const oven = makeOven(M); scene.add(oven.group);
  const tr = makeTray(M); scene.add(tr.group);
  const items = { bowl: makeBowl(M), mug: makeMug(M), plate: makePlate(M) };
  for (const k in items) { const a = ITEMS[k].a * Math.PI / 180; items[k].position.set(RING * Math.cos(a), .25, -RING * Math.sin(a)); tr.tray.add(items[k]); }
  // steam: soft sprites above the hot ones
  const steamTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const steam = {};
  for (const k of ['bowl', 'mug']) { const arr = []; for (let i = 0; i < 18; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { ph: i / 18, dx: (Math.random() - .5) * 3, dz: (Math.random() - .5) * 3 }; s.scale.setScalar(2); scene.add(s); arr.push(s); } steam[k] = arr; }

  // what is cut away: 'side' (left wall only), 'top' (also the top, the ceiling, the door and the front frame: to look down in)
  const HIDE = { side: [], lid: ['top', 'ceil', 'lampWin'], top: ['top', 'ceil', 'lampWin', 'door', 'frame', 'base'] };
  function cut(mode) { const g = oven.group; g.children.forEach((o) => { if (HIDE.top.includes(o.name) || o.name === 'foot') o.visible = !HIDE[mode].includes(o.name === 'foot' ? 'base' : o.name); }); S.dirty = true; }
  function rollers(on) { tr.group.children.forEach((o) => { if (o.name === 'roller') o.visible = on; }); S.dirty = true; } // under the clear tray: hidden when we look closely at a cut food
  const S = { w: 1, h: 1, spin: 0, spinOn: true, running: false, heat: { bowl: 0, mug: 0, plate: 0 }, cam: null, camFrom: null, camTo: null, camT0: 0, camDur: 0, dirty: true };
  const tmp = new T.Vector3();
  function setSize(w, h, dpr) { S.w = w; S.h = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); S.dirty = true; }
  // a view: where the camera is and what it looks at; 'shift' moves the picture sideways on screen (for the text column)
  function view(v, dur = 0) { const from = S.cam ? { ...S.cam } : null; S.camTo = v; if (!from || dur <= 0) { S.cam = { ...v }; S.camFrom = null; } else { S.camFrom = from; S.camT0 = performance.now(); S.camDur = dur; } S.dirty = true; }
  function applyCam() {
    const c = S.cam; camera.fov = c.fov || 30; camera.position.set(...c.pos); camera.up.set(0, 1, 0); camera.lookAt(...c.look);
    camera.setViewOffset(S.w, S.h, -(c.sx || 0) * S.w, -(c.sy || 0) * S.h, S.w, S.h); camera.updateProjectionMatrix();
  }
  const lerpV = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  function frame(now, dt) {
    if (S.camFrom) { const t = Math.min(1, (now - S.camT0) / S.camDur), e = ease(t), a = S.camFrom, b = S.camTo; S.cam = { pos: lerpV(a.pos, b.pos, e), look: lerpV(a.look, b.look, e), fov: (a.fov || 30) + ((b.fov || 30) - (a.fov || 30)) * e, sx: (a.sx || 0) + ((b.sx || 0) - (a.sx || 0)) * e, sy: (a.sy || 0) + ((b.sy || 0) - (a.sy || 0)) * e }; if (t >= 1) S.camFrom = null; S.dirty = true; }
    if (S.running && S.spinOn) { S.spin += dt * TAU / 10; S.dirty = true; } // a real turntable: about 10 s a turn (5-6 rpm)
    tr.tray.rotation.y = S.spin; if (tr.roll) tr.roll.rotation.y = S.spin / 2;
    lamp.intensity = S.lampOn ? 2200 : S.running ? 900 : 0; inside.intensity = 0; M.enamel.emissiveIntensity = S.fill || 0; oven.group.getObjectByName('lampWin').material.color.set(S.running || S.lampOn ? 0xfff1cf : 0x8d8a82);
    // steam follows the item and its heat (0..1)
    let any = false;
    for (const k in steam) { const h = S.heat[k] || 0; items[k].getWorldPosition(tmp); const top = items[k].userData.foodTop + OV.trayY + .4;
      for (const s of steam[k]) { const u = s.userData; u.ph = (u.ph + dt * .22) % 1; const p = u.ph; s.position.set(tmp.x + u.dx * .4 + Math.sin(p * 6 + u.dx) * .8 * p, top + p * 11, tmp.z + u.dz * .4); s.scale.setScalar(1.6 + p * 4.5); s.material.opacity = h * .16 * Math.sin(Math.PI * p); if (h > 0) any = true; } }
    if (any) S.dirty = true;
    if (!S.dirty) return false;
    applyCam(); renderer.render(scene, camera); S.dirty = false; return true;
  }
  // screen position (CSS px) of a point on an item (its top center by default)
  function at(k, up = 0) { const it = items[k]; it.getWorldPosition(tmp); tmp.y = OV.trayY + it.userData.foodTop + up; if (!S.cam) return null; applyCam(); tmp.project(camera); return { x: (tmp.x + 1) / 2 * S.w, y: (1 - tmp.y) / 2 * S.h, z: tmp.z }; }
  function pt(v) { tmp.set(...v); applyCam(); tmp.project(camera); return { x: (tmp.x + 1) / 2 * S.w, y: (1 - tmp.y) / 2 * S.h }; }
  function setDark(d) { counterDark(d); ground.material.opacity = d ? .35 : .16; blob.material.opacity = d ? .7 : .45; scene.environmentIntensity = d ? .5 : .75; fill.intensity = d ? .35 : .55; key.intensity = d ? 1.2 : 1.5; S.dirty = true; }
  return { renderer, scene, camera, oven, tray: tr, items, M, S, setSize, view, frame, at, pt, setDark, cut, rollers, mark: () => (S.dirty = true) };
}
