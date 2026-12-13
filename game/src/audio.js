// Sound is generated, never loaded: short WebAudio blips for selecting, moving, hits, misses,
// burns and the two endings. Every call is guarded, so a browser without audio still plays.

let ctx = null;
let master = null;

const NOTES = {
  select: [520, 660],
  move: [380, 420],
  hit: [180, 120],
  crit: [240, 90],
  miss: [300, 240],
  heal: [660, 880],
  fire: [140, 90],
  down: [200, 70],
  win: [523, 659, 784, 1046],
  lose: [330, 262, 196],
  click: [440, 440],
};

/** Called on the first real input, since browsers only start audio from a gesture. */
export function unlock() {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    ctx = null;
  }
}

/** One blip: a short triangle/sine tone with a soft attack and a fast decay. */
export function blip(kind = 'click') {
  if (!ctx || !master) return;
  const steps = NOTES[kind] ?? NOTES.click;
  const now = ctx.currentTime;
  steps.forEach((freq, i) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'hit' || kind === 'down' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.5, now + i * 0.07 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.16);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.18);
    } catch {
      /* a locked audio context is not worth a crash */
    }
  });
}
