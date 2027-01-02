// sound.js: the train's sounds, made in the browser (no files): a rumble that follows the train's speed, louder when an express
// runs through a station, the two-note chime before the doors close, a soft tick when something is tapped. On unless turned off;
// nothing plays before the reader's first tap or key (the browser's rule).
export function makeSound(on) {
  let ac = null, rum = null, lp = null, master = null;
  const o = {
    get on() { return on; },
    set(v) { on = v; if (master) master.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .05); if (on) o.wake(); },
    wake() { if (!on) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); build(); } if (ac.state === "suspended") ac.resume(); } catch { ac = null; } },
    // rumble: level 0..1 (how near and how fast the train is), bright = an express running through a station
    ride(bright, v) { if (!ac || !rum) return; const lv = Math.min(1, Math.max(0, v / 20)), t = ac.currentTime; rum.gain.setTargetAtTime(lv * (bright ? .32 : .2), t, .25); lp.frequency.setTargetAtTime(160 + lv * (bright ? 900 : 380), t, .3); },
    doors() { if (!ac || !on) return; const t = ac.currentTime; tone(784, t, .28, .09); tone(622, t + .3, .42, .09); },
    tick() { if (!ac || !on) return; tone(1320, ac.currentTime, .05, .03); },
  };
  function build() {
    master = ac.createGain(); master.gain.value = on ? 1 : 0; master.connect(ac.destination);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { b = .985 * b + .15 * (Math.random() * 2 - 1); d[i] = b; }     // brown-ish noise: the low roar of wheels in a tunnel
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 200; rum = ac.createGain(); rum.gain.value = 0;
    src.connect(lp); lp.connect(rum); rum.connect(master); src.start();
  }
  function tone(f, t, dur, vol) { const os = ac.createOscillator(), gn = ac.createGain(); os.type = "sine"; os.frequency.value = f; gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(vol, t + .02); gn.gain.exponentialRampToValueAtTime(.0005, t + dur); os.connect(gn); gn.connect(master); os.start(t); os.stop(t + dur + .05); }
  return o;
}
