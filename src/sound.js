// Plays the theme and the sound effects with the phone's own sound generator: no music files, so it also works offline.
import { notesAt, STEP } from './score.js';

const VOLUME = 0.5;
const AHEAD = 0.35; // seconds planned in advance, so a busy moment in the game never makes the music stumble
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

/** The instruments, on any audio context. play(note, time) makes one note of the score sound. */
export function createBand(ctx) {
  const out = ctx.createGain();
  out.gain.value = VOLUME;
  const limiter = ctx.createDynamicsCompressor();
  out.connect(limiter).connect(ctx.destination);
  // A soft echo gives the plucks and the melody some room.
  const echo = ctx.createDelay(1);
  echo.delayTime.value = STEP * 3;
  const again = ctx.createGain();
  again.gain.value = 0.3;
  echo.connect(again).connect(echo);
  again.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function shape(time, attack, peak, end) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    return gain;
  }
  function tone(type, frequency, time, end, gain, { cutoff = 0, detune = 0, room = false } = {}) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, time);
    osc.detune.value = detune;
    let last = osc;
    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.frequency.value = cutoff;
      last = last.connect(filter);
    }
    last.connect(gain).connect(out);
    if (room) gain.connect(echo);
    osc.start(time);
    osc.stop(end + 0.02);
    return osc;
  }
  function hiss(time, end, gain, type, cutoff) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    source.connect(filter).connect(gain).connect(out);
    source.start(time);
    source.stop(end);
  }

  const voices = {
    pad(f, t, d) {
      const gain = shape(t, 0.5, 0.05, t + d + 0.5);
      for (const detune of [-6, 6]) tone('sawtooth', f, t, t + d + 0.5, gain, { cutoff: 700, detune });
    },
    pluck: (f, t, d, v) => tone('triangle', f, t, t + 0.35, shape(t, 0.005, 0.09 * v, t + 0.35), { room: true }),
    bass: (f, t, d) => tone('triangle', f * 2, t, t + d, shape(t, 0.01, 0.3, t + d)),
    lead: (f, t, d) => tone('square', f, t, t + d + 0.15, shape(t, 0.03, 0.09, t + d + 0.15), { cutoff: 1500, room: true }),
    kick(f, t) {
      tone('sine', 130, t, t + 0.2, shape(t, 0.003, 0.5, t + 0.2)).frequency.exponentialRampToValueAtTime(45, t + 0.12);
    },
    snare: (f, t, d, v) => hiss(t, t + 0.13, shape(t, 0.002, 0.16 * v, t + 0.13), 'bandpass', 1900),
    boom(f, t) {
      tone('sine', 110, t, t + 0.9, shape(t, 0.004, 0.8, t + 0.9)).frequency.exponentialRampToValueAtTime(32, t + 0.5);
      hiss(t, t + 0.24, shape(t, 0.002, 0.7, t + 0.24), 'lowpass', 900);
    },
    hat: (f, t) => hiss(t, t + 0.05, shape(t, 0.002, 0.05, t + 0.05), 'highpass', 7000),
  };
  return {
    level: out.gain,
    play: ({ voice, note, length, volume }, time) => voices[voice](pitch(note), time, length * STEP, volume),
  };
}

/** Short sounds for what happens in a match: [voice, note, start, length] with times in steps. */
export const EFFECTS = {
  capture: [['pluck', 77, 0, 2], ['pluck', 84, 1, 2]],
  lost: [['bass', 53, 0, 3], ['bass', 46, 1.5, 4]],
  bombard: [['boom', 0, 0, 8]],
  won: [['lead', 65, 0, 2], ['lead', 69, 2, 2], ['lead', 72, 4, 2], ['lead', 77, 6, 8], ['lead', 72, 6, 8], ['pad', 65, 6, 10], ['bass', 41, 6, 10], ['kick', 0, 6, 2]],
  lost_match: [['lead', 69, 0, 3], ['lead', 65, 3, 3], ['lead', 62, 6, 3], ['lead', 57, 9, 9], ['pad', 57, 9, 10], ['bass', 38, 9, 10]],
};

const recall = (key) => { try { return localStorage.getItem(key) !== 'off'; } catch { return true; } };
const keep = (key, on) => { try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* storage is optional */ } };

export function createSound() {
  const on = { music: recall('outposts.music'), effects: recall('outposts.effects') };
  let ctx = null;
  let theme = null; // two bands, so the theme can step back without the effects
  let effects = null;
  let lively = false;
  let step = 0;
  let next = 0; // when the coming step sounds
  const last = {}; // when each effect was last heard

  function plan() {
    if (!on.music || ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    for (; next < ctx.currentTime + AHEAD; next += STEP, step++) {
      for (const note of notesAt(step, lively)) theme.play(note, next);
    }
  }

  /** Phones only allow sound once the screen has been touched, so every touch checks that it is running. */
  function wake() {
    if (document.hidden || !(on.music || on.effects)) return;
    try {
      if (!ctx) {
        // Behave like a game: respect the silent switch, and do not stop the owner's own music.
        if (navigator.audioSession) navigator.audioSession.type = 'ambient';
        ctx = new AudioContext();
        theme = createBand(ctx);
        effects = createBand(ctx);
        effects.level.value = 0.95; // clearly above the theme
        setInterval(plan, 100);
      }
      if (ctx.state !== 'running') ctx.resume().then(plan, () => {});
    } catch { on.music = on.effects = false; /* no sound here; the game carries on without it */ }
  }
  const sleep = () => { ctx?.suspend().catch(() => {}); };

  for (const type of ['pointerup', 'touchend', 'click']) document.addEventListener(type, wake, true);
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : ctx && wake()));

  return {
    on,
    get state() { return ctx?.state ?? 'off'; },
    setLively(value) { lively = value; },
    toggle(what) {
      on[what] = !on[what];
      keep(`outposts.${what}`, on[what]);
      if (on.music || on.effects) wake(); else sleep();
    },
    effect(name) {
      if (!on.effects || ctx?.state !== 'running') return false;
      const now = ctx.currentTime;
      if (now - (last[name] ?? -1) < 0.12) return false; // several at once sound as one
      last[name] = now;
      if (name === 'won' || name === 'lost_match') { // the theme makes room for the ending
        theme.level.setTargetAtTime(0.0001, now, 0.05);
        theme.level.setTargetAtTime(VOLUME, now + 3.2, 0.6);
      }
      for (const [voice, note, start, length] of EFFECTS[name]) effects.play({ voice, note, length, volume: 2 }, now + 0.01 + start * STEP);
      return true;
    },
  };
}
