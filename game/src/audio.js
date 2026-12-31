// Synthesised rink sound: stone rumble, granite clack, broom swish, chimes.
// No audio files — everything is WebAudio noise and oscillators.
let ctx = null;
let muted = false;
let rumbleGain = null;
let sweepGain = null;

export function setMuted(value) { muted = value; if (muted) stopLoops(); }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function loopNoise(filterType, freq, q) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType; filter.frequency.value = freq; filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  return gain;
}

export function startLoops() {
  if (muted || !ensure() || rumbleGain) return;
  rumbleGain = loopNoise('lowpass', 220, 0.6);
  sweepGain = loopNoise('bandpass', 2400, 0.8);
}
export function stopLoops() {
  for (const g of [rumbleGain, sweepGain]) if (g) g.gain.value = 0;
}
// stoneSpeed 0..7, sweeping 0/1 — called every frame while stones move.
export function setMotionSound(stoneSpeed, sweeping) {
  if (!ctx || muted) return;
  if (rumbleGain) rumbleGain.gain.setTargetAtTime(Math.min(0.16, stoneSpeed * 0.028), ctx.currentTime, 0.08);
  if (sweepGain) sweepGain.gain.setTargetAtTime(sweeping ? 0.09 : 0, ctx.currentTime, 0.05);
}

export function clack(strength = 0.5) {
  if (muted || !ensure()) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.12);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 3100; filter.Q.value = 2.5;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(Math.min(0.5, 0.12 + strength * 0.3), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
}

export function chime(good = true) {
  if (muted || !ensure()) return;
  const notes = good ? [659.25, 880] : [392, 329.63];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.14;
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.55);
  });
}

export function releaseSound() {
  if (muted || !ensure()) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(180, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.18);
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.22);
}
