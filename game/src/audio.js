// Criterion 3+4: synthesised rink sounds only — granite clack, brush swish,
// stone rumble and a club-room chime. No audio files, no network.
export const rinkSoundsSynthesisedNoFiles = { ctx: null, master: null, rumble: null };
export function ensureAudioOnFirstGesture() {
  const A = rinkSoundsSynthesisedNoFiles;
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return A.ctx; }
  try {
    A.ctx = new (window.AudioContext || window.webkitAudioContext)();
    A.master = A.ctx.createGain(); A.master.gain.value = 0.5;
    A.master.connect(A.ctx.destination);
  } catch { A.ctx = null; }
  return A.ctx;
}
function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
export function graniteClackOnTakeout(impact = 1) {
  const A = rinkSoundsSynthesisedNoFiles; if (!A.ctx) return;
  const t = A.ctx.currentTime;
  const osc = A.ctx.createOscillator(), g = A.ctx.createGain();
  osc.type = 'triangle'; osc.frequency.setValueAtTime(1900, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.09);
  g.gain.setValueAtTime(Math.min(0.7, 0.18 + impact * 0.16), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(g).connect(A.master); osc.start(t); osc.stop(t + 0.18);
  const src = A.ctx.createBufferSource(); src.buffer = noiseBuffer(A.ctx, 0.08);
  const f = A.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2400;
  const ng = A.ctx.createGain(); ng.gain.setValueAtTime(0.25, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  src.connect(f).connect(ng).connect(A.master); src.start(t);
}
export function brushSwishWhileSweeping() {
  const A = rinkSoundsSynthesisedNoFiles; if (!A.ctx) return;
  const t = A.ctx.currentTime;
  const src = A.ctx.createBufferSource(); src.buffer = noiseBuffer(A.ctx, 0.28);
  const f = A.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1700, t + 0.24);
  const g = A.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
  src.connect(f).connect(g).connect(A.master); src.start(t);
}
export function stoneRumbleWhileSliding(speed) {
  const A = rinkSoundsSynthesisedNoFiles; if (!A.ctx) return;
  if (speed < 0.4) { if (A.rumble) { try { A.rumble.stop(); } catch {} A.rumble = null; } return; }
  if (A.rumble) return;
  const src = A.ctx.createBufferSource(); src.buffer = noiseBuffer(A.ctx, 2); src.loop = true;
  const f = A.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
  const g = A.ctx.createGain(); g.gain.value = 0.05;
  src.connect(f).connect(g).connect(A.master); src.start();
  A.rumble = src;
}
export function clubChimeOnScore(points) {
  const A = rinkSoundsSynthesisedNoFiles; if (!A.ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.slice(0, Math.min(4, 1 + points)).forEach((freq, i) => {
    const t = A.ctx.currentTime + i * 0.13;
    const osc = A.ctx.createOscillator(), g = A.ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(g).connect(A.master); osc.start(t); osc.stop(t + 0.55);
  });
}
export function releaseSlideWhoosh() {
  const A = rinkSoundsSynthesisedNoFiles; if (!A.ctx) return;
  const t = A.ctx.currentTime;
  const src = A.ctx.createBufferSource(); src.buffer = noiseBuffer(A.ctx, 0.5);
  const f = A.ctx.createBiquadFilter(); f.type = 'lowpass';
  f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.45);
  const g = A.ctx.createGain(); g.gain.setValueAtTime(0.14, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  src.connect(f).connect(g).connect(A.master); src.start(t);
}
