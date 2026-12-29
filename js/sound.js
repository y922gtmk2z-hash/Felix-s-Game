// Sound effects, made on the spot so there are no audio files to load.
let ctx = null;
let on = true;

export const setSound = (value) => { on = value; };

// Browsers only allow sound after a tap or key press, so call this from one.
export function wake() {
  if (!on) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") ctx.resume();
  } catch { ctx = null; }
}

function note(freq, start, length, { type = "triangle", volume = 0.18, slideTo } = {}) {
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
  return osc;
}

// a referee's whistle: a high note with a fast wobble
function whistle(start, length) {
  const osc = note(2300, start, length, { type: "sine", volume: 0.07 });
  const wobble = ctx.createOscillator();
  const depth = ctx.createGain();
  wobble.frequency.value = 38;
  depth.gain.value = 160;
  wobble.connect(depth).connect(osc.frequency);
  wobble.start(ctx.currentTime + start);
  wobble.stop(ctx.currentTime + start + length);
}

const sounds = {
  start: () => whistle(0, 0.35),
  // climbs a little with every answer in a streak
  right: (streak = 1) => {
    const up = 2 ** (Math.min(streak - 1, 8) / 12);
    note(523 * up, 0, 0.14);
    note(784 * up, 0.09, 0.26);
  },
  wrong: () => { note(233, 0, 0.18); note(175, 0.15, 0.4, { slideTo: 130 }); },
  timeout: () => { whistle(0, 0.18); whistle(0.24, 0.55); },
  tick: () => note(1100, 0, 0.05, { type: "sine", volume: 0.09 }),
  boss: () => [0, 0.22, 0.44].forEach((t, i) => note(i === 2 ? 98 : 131, t, i === 2 ? 0.7 : 0.2, { type: "sawtooth", volume: 0.09 })),
  win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.13, i === 3 ? 0.7 : 0.2)),
  lose: () => [392, 370, 349, 294].forEach((f, i) => note(f, i * 0.2, i === 3 ? 0.7 : 0.22)),
};

export function play(name, arg) {
  if (!on || !ctx) return;
  try { sounds[name](arg); } catch { /* never let a sound stop the game */ }
}
