// Quiet sounds: the oven's hum while it runs, a soft bell when it is done, a key click. On unless the visitor switched it off
// (mww-mute = "1"); nothing is made before the first click, tap or key (browsers require one).
let ac = null, hum = null, muted = false; try { muted = localStorage.getItem('mww-mute') === '1'; } catch (e) { }
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem('mww-mute', v ? '1' : '0'); } catch (e) { } if (v) humOff(); else wake(); }
export function wake() { if (muted) return; if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; return; } } if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => { }); }
const ok = () => !muted && ac && ac.state === 'running';
try { for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true); document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => { }); else if (!muted) ac.resume().catch(() => { }); }); } catch (e) { }
export function humOn() {
  if (hum || !ok()) return; const t = ac.currentTime, g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.012, t + .6); lp.connect(g); g.connect(ac.destination);
  const os = [[60, 1], [120, .6], [180, .25], [240, .08]].map(([f, a]) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); return o; });
  const fan = ac.createBufferSource(), n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * .25; fan.buffer = b; fan.loop = true; const fg = ac.createGain(); fg.gain.value = .5; fan.connect(fg); fg.connect(lp); fan.start(t);
  hum = { g, os, fan };
}
export function humOff() { if (!hum || !ac) { hum = null; return; } const h = hum; hum = null; const t = ac.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0, t + .35); setTimeout(() => { try { h.os.forEach((o) => o.stop()); h.fan.stop(); } catch (e) { } }, 500); }
export function bell() { if (!ok()) return; const t = ac.currentTime; for (const [f, a, d] of [[1568, .05, 1.6], [3136, .012, .8], [2350, .01, 1.1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + .05); } }
export function tick(f = 1400) { if (!ok()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.025, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .07); }
export function cut() { if (!ok()) return; const t = ac.currentTime, n = ac.sampleRate * .35 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) * .5; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = .8; g.gain.value = .05; s.buffer = b; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t); }
