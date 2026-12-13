// Sound effects made with the Web Audio API, so there are no audio files.

let ctx = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

// Call from a tap, so that mobile browsers allow sound later on.
export function unlock() {
  audio();
}

function noiseBuffer(ac, seconds) {
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function noise(ac, { at = 0, duration, type = "bandpass", freq, q = 1, gain, attack = 0.002 }) {
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, duration);
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + duration);
}

function tone(ac, { at = 0, duration, from, to, gain, type = "sine", attack = 0.005 }) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration);
}

// A hot-air balloon's burner: a roar that swells and dies away.
export function burner(at = 0, duration = 0.8) {
  const ac = audio();
  if (!ac) return;
  noise(ac, { at, duration, type: "bandpass", freq: 420, q: 0.6, gain: 0.5, attack: duration * 0.25 });
  noise(ac, { at, duration, type: "highpass", freq: 3500, q: 0.5, gain: 0.06, attack: duration * 0.25 });
}

// A small bell, for a shooting star.
export function chime(at = 0) {
  const ac = audio();
  if (!ac) return;
  const f = [1318.5, 1568, 1760, 2093][Math.floor(Math.random() * 4)];
  tone(ac, { at, duration: 1.4, from: f, to: f, gain: 0.14 });
  tone(ac, { at, duration: 0.7, from: f * 2.01, to: f * 2.01, gain: 0.05 });
}

// A slow chord that fades in and out, for the northern lights.
export function shimmer(at = 0, duration = 9) {
  const ac = audio();
  if (!ac) return;
  for (const f of [220, 329.63, 440, 554.37, 659.25]) {
    tone(ac, { at, duration, from: f, to: f * 1.004, gain: 0.05, type: "triangle", attack: duration * 0.4 });
  }
}

// Birdsong: a few quick rising notes.
export function chirp(at = 0) {
  const ac = audio();
  if (!ac) return;
  const base = 2200 + Math.random() * 1200;
  for (let i = 0; i < 3; i++) {
    tone(ac, { at: at + i * 0.11, duration: 0.07, from: base, to: base * 1.5, gain: 0.07 });
  }
}

export function fanfare(at = 0) {
  const ac = audio();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    tone(ac, {
      at: at + i * 0.13,
      duration: i === notes.length - 1 ? 0.8 : 0.2,
      from: f,
      to: f * 1.001,
      gain: 0.25,
      type: "triangle",
    });
  });
}

export function tick() {
  const ac = audio();
  if (!ac) return;
  tone(ac, { duration: 0.04, from: 1400, to: 900, gain: 0.08, type: "square" });
}
