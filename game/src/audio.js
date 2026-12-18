// Synthesized WebAudio: no audio files, no network. A low court drone under
// card snaps, blade swishes, burn crackle and UI chimes. Everything is
// created lazily on the first user gesture, as browsers require.

let ctx = null, master = null, droneNodes = null;
export let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startDrone();
    return true;
  } catch { return false; }
}

function startDrone() {
  // Two detuned low oscillators through a slow-breathing filter: the sound
  // of a large, warm, slightly dangerous hall.
  const gain = ctx.createGain(); gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 320;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 130;
  lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
  const oscs = [55, 55.4, 110.3].map((f) => {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    o.connect(filter); o.start(); return o;
  });
  filter.connect(gain); gain.connect(master);
  lfo.start();
  droneNodes = { oscs, lfo, gain };
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.12, freq = 1800, q = 0.8, delay = 0, type = 'bandpass' } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); },
  setMuted(m) {
    muted = m;
    if (master) master.gain.value = m ? 0 : 0.5;
    return muted;
  },
  click() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); },
  hover() { noise(0.05, { gain: 0.02, freq: 3200 }); },
  deal() { noise(0.09, { gain: 0.07, freq: 2400 }); },
  play() { noise(0.12, { gain: 0.1, freq: 1600 }); tone(440, 0.12, { type: 'triangle', gain: 0.07, slide: 160 }); },
  attack() { noise(0.18, { gain: 0.16, freq: 900, q: 0.5 }); tone(160, 0.16, { type: 'sawtooth', gain: 0.05, slide: -90 }); },
  block() { tone(220, 0.14, { type: 'square', gain: 0.05 }); noise(0.08, { gain: 0.06, freq: 700 }); },
  burn() { noise(0.35, { gain: 0.09, freq: 2600, q: 0.4 }); noise(0.2, { gain: 0.06, freq: 3800, delay: 0.08 }); },
  hurt() { tone(140, 0.22, { type: 'sawtooth', gain: 0.09, slide: -60 }); },
  gold() { tone(1180, 0.1, { type: 'triangle', gain: 0.07 }); tone(1560, 0.14, { type: 'triangle', gain: 0.06, delay: 0.07 }); },
  draft() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.08, delay: i * 0.09 })); },
  forge() { tone(880, 0.3, { type: 'square', gain: 0.04 }); tone(1320, 0.36, { type: 'sine', gain: 0.08, delay: 0.05 }); noise(0.15, { gain: 0.05, freq: 5000 }); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.1, delay: i * 0.13 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.1, delay: i * 0.2 })); },
  turn() { tone(520, 0.1, { type: 'triangle', gain: 0.06, slide: -120 }); },
};
