// Generated sound only: granite clicks, brush hiss, a soft release.
// No audio files, nothing loaded. Created lazily on first user gesture.
let ctx = null;
let muted = false;
let brushNode = null;

export function setMuted(value) { muted = value; if (muted) stopBrush(); }
export function isMuted() { return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, gain, type = 'sine') {
  const ac = ensure(); if (!ac) return;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(); osc.stop(ac.currentTime + dur);
}

function noise(dur, gain, filterFreq) {
  const ac = ensure(); if (!ac) return;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

// Granite on granite: pitch and volume follow impact strength.
export function stoneClick(strength) {
  const s = Math.min(1, strength / 320);
  tone(620 + s * 700, 0.09, 0.05 + s * 0.16, 'triangle');
  noise(0.05, 0.03 + s * 0.1, 2400);
}

export function releaseSound() { noise(0.35, 0.05, 700); }
export function scoreChime() { tone(523, 0.18, 0.08); setTimeout(() => tone(784, 0.28, 0.08), 130); }

// Looping brush hiss while sweeping.
export function startBrush() {
  const ac = ensure(); if (!ac || brushNode) return;
  const len = ac.sampleRate;
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ac.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 1600;
  const g = ac.createGain(); g.gain.value = 0.035;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
  brushNode = { src, g };
}

export function stopBrush() {
  if (!brushNode) return;
  try { brushNode.src.stop(); } catch { /* already stopped */ }
  brushNode = null;
}
