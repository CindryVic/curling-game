// Synthesised rink sound: stone clack, brush scrub, crowd swell, whistle.
// No audio files — everything is WebAudio, started on first input.
let ctx = null;
let muted = false;
let brushGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Looping filtered noise = the brush on pebbled ice, gain follows sweeping.
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.7;
    brushGain = ctx.createGain(); brushGain.gain.value = 0;
    src.connect(filter).connect(brushGain).connect(ctx.destination);
    src.start();
  } catch { ctx = null; }
}
export function setMuted(v) { muted = v; if (brushGain) brushGain.gain.value = 0; }
export function isMuted() { return muted; }
export function setBrush(on, intensity = 1) {
  if (!ctx || !brushGain) return;
  const target = on && !muted ? 0.05 * intensity : 0;
  brushGain.gain.setTargetAtTime(target, ctx.currentTime, 0.06);
}
function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur + 0.02);
}
export function clack(force) {
  // Granite on granite: a bright tick with a low body thump.
  const v = Math.min(1, force / 260);
  tone(1900 + Math.random() * 500, 0.09, 'triangle', 0.16 * v, 900);
  tone(210, 0.14, 'sine', 0.22 * v, 120);
}
export function release() { tone(320, 0.18, 'sine', 0.05, 180); }
export function cheer(big) {
  if (!ctx || muted) return;
  const dur = big ? 1.6 : 0.8;
  const len = ctx.sampleRate * dur;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.4;
  const g = ctx.createGain(); g.gain.value = big ? 0.16 : 0.08;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start();
  tone(660, 0.35, 'triangle', 0.05, 880);
}
export function whistle() { tone(2350, 0.32, 'square', 0.035, 2350); }
