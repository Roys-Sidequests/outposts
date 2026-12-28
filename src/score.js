// The theme, written down as plain data: which notes sound on which step. An original tune in D minor.
// Time is counted in steps of a sixteenth note; a bar has 16 of them. music.js turns this into sound.
export const STEP = 60 / 92 / 4; // seconds: 92 beats a minute
export const BARS = 16;

// One chord per bar: root of the bass, then the notes of the chord (as MIDI note numbers).
const Dm = [38, 62, 65, 69];
const Bb = [34, 58, 62, 65];
const F = [41, 60, 65, 69];
const C = [36, 60, 64, 67];
const Gm = [43, 58, 62, 67];
const A = [33, 57, 61, 64];
const CHORDS = [Dm, Bb, F, C, Dm, Bb, Gm, A, F, C, Gm, Dm, Bb, F, Gm, A];

// The melody: per bar, [step, note, length in steps].
const MELODY = [
  [[0, 69, 6], [6, 74, 2], [8, 76, 4], [12, 77, 4]], [[0, 74, 10], [12, 70, 4]],
  [[0, 72, 6], [6, 69, 2], [8, 72, 4], [12, 77, 4]], [[0, 76, 12]],
  [[0, 69, 6], [6, 74, 2], [8, 76, 4], [12, 77, 4]], [[0, 82, 6], [6, 81, 2], [8, 77, 8]],
  [[0, 79, 6], [6, 77, 2], [8, 74, 4], [12, 70, 4]], [[0, 73, 12]],
  [[0, 81, 8], [8, 77, 4], [12, 72, 4]], [[0, 79, 8], [8, 76, 8]],
  [[0, 77, 4], [4, 74, 4], [8, 70, 4], [12, 74, 4]], [[0, 69, 12]],
  [[0, 70, 4], [4, 74, 4], [8, 77, 8]], [[0, 76, 4], [4, 72, 4], [8, 69, 8]],
  [[0, 70, 6], [6, 74, 2], [8, 79, 4], [12, 77, 4]], [[0, 76, 8], [8, 73, 6]],
];
const ARPEGGIO = [1, 2, 3, 2, 1, 3, 2, 3];
const KICK = [0, 6, 8];
const SNARE = [4, 12, 14, 15];

/** Everything that starts on a step. `lively` is during a match: with drums and a marching bass. */
export function notesAt(step, lively) {
  const bar = Math.floor(step / 16) % BARS;
  const at = step % 16;
  const [root, ...chord] = CHORDS[bar];
  const notes = [];
  const add = (voice, note, length, volume = 1) => notes.push({ voice, note, length, volume });
  if (at === 0) for (const note of chord) add('pad', note, 16);
  if (at % 2 === 0) add('pluck', chord[ARPEGGIO[at / 2] - 1] + 12, 2, at % 8 === 0 ? 1 : 0.7);
  if (lively ? at % 4 === 0 || at === 14 : at === 0) add('bass', root, lively ? 3 : 14);
  // On the menus the tune is left out every other time round, so it does not wear thin.
  if (lively || Math.floor(step / 16 / BARS) % 2 === 0) for (const [start, note, length] of MELODY[bar]) if (start === at) add('lead', note, length);
  if (lively) {
    if (KICK.includes(at)) add('kick', 0, 2);
    if (SNARE.includes(at)) add('snare', 0, 1, at % 8 === 4 ? 1 : 0.4);
    if (at % 4 === 2) add('hat', 0, 1);
  }
  return notes;
}
