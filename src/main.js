// Connects the screens, the drawing, the touch input and the match.
import { AREAS } from './areas.js';
import { BOOSTS, HUMAN, MODES, NEUTRAL, TICK } from './config.js';
import { createInput } from './input.js';
import { LADDER, SETS } from './ladder.js';
import { mapById } from './map.js';
import { MAPS } from './maps.js';
import { advance, drawBoosts, newMatch } from './match.js';
import { isOpen, loadStars, nextLevel, recordWin, setOf } from './progress.js';
import { createRenderer, NEUTRAL_COLOR, PLAYER_COLORS } from './render.js';
import { applyCommand } from './rules.js';
import { clearMatch, loadMatch, saveMatch } from './save.js';
import { createSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const renderer = createRenderer(canvas);
const sound = createSound();

let match = null;
let screen = 'start'; // 'start' | 'game' | 'paused' | 'end'
let half = false;
let level = null; // the ladder level being played, null in a match of your own
let aiming = false; // the Bombard button is on, waiting for a target
let lastFrame = 0;
let owed = 0; // time not yet simulated
let endTimer = 0;

const input = createInput(canvas, {
  toMap: renderer.toMap,
  getMatch: () => match,
  isActive: () => screen === 'game' && match.status === 'playing',
  onSend: (from, to) => notice(applyCommand(match, { type: 'send', owner: HUMAN, from, to, half })),
  onTurn: (march, to) => notice(applyCommand(match, { type: 'redirect', owner: HUMAN, march, to, half })),
  onSupply(from, to) {
    const [done] = applyCommand(match, { type: 'supply', owner: HUMAN, from, to });
    if (done) showTip(done.to === null ? 'Supply line ended' : 'Supply line: new troops keep going there', 2.5);
  },
  onHold(on) { if (!aiming) showTip(on ? 'Supply line: drag to another place of yours' : ''); },
  isAiming: () => aiming,
  onShot(to) {
    const events = to === null ? [] : applyCommand(match, { type: 'bombard', owner: HUMAN, to });
    notice(events);
    if (events.length || to === null || match.regions[to].owner === HUMAN) aim(false); // a tap elsewhere calls it off
  },
});

let tipTimer = 0;
function showTip(text, seconds = 0) {
  clearTimeout(tipTimer);
  $('tip').textContent = text;
  $('tip').hidden = !text;
  $('tip').classList.toggle('news', seconds > 0); // passing news at the top, out of your way
  if (seconds) tipTimer = setTimeout(() => showTip(''), seconds * 1000);
}

function aim(value) {
  aiming = value;
  const { boost, shots } = match.players[HUMAN];
  const button = $('bombard');
  button.hidden = boost !== 'bombard';
  button.disabled = shots === 0;
  button.setAttribute('aria-pressed', aiming);
  button.setAttribute('aria-label', `Bombard, ${shots} left`);
  $('shots').textContent = shots;
  showTip(aiming ? 'Tap a rival place to bombard it' : '');
}

// ---------- screens ----------
function show(name) {
  screen = name;
  for (const id of ['start', 'paused', 'end']) $(id).hidden = id !== name;
  $('game').inert = name !== 'game';
  sound.setLively(name === 'game');
  if (name !== 'game') input.cancel();
  if (match) aim(false);
  if (name === 'start') offerResume();
  if (name === 'start') drawRivals();
  if (name === 'paused') $('paused-title').textContent = level ? `Level ${level}, paused` : 'Paused';
  if (name === 'paused') listBoosts($('match-boosts'), match.players.map((p) => p.boost));
}

function play(settings, ladderLevel = null) {
  enter(newMatch(settings), false, ladderLevel);
}
const playLevel = (number, boost) => play({ ...LADDER[number - 1], boost }, number);

/** Start playing a match, new or resumed. */
function enter(nextMatch, nextHalf, nextLevel) {
  clearTimeout(endTimer);
  match = nextMatch;
  level = nextLevel;
  renderer.reset();
  setHalf(nextHalf);
  buildPowerBar();
  updateHud();
  owed = 0;
  show('game');
  save();
}

function pause() {
  if (screen !== 'game' || match.status !== 'playing') return;
  show('paused');
  save();
}

// ---------- saving ----------
// Saved on every pause and every few seconds while playing, because iOS may close an app
// without any warning. Forgotten as soon as the match is over or the player quits.
const SAVE_EVERY = 2; // seconds of match time
let savedAt = 0;
function save() {
  if (match.status !== 'playing') return;
  saveMatch(match, half, level);
  savedAt = match.time;
}

let hasSaved = false;
function offerResume() {
  const saved = loadMatch();
  $('saved').hidden = !saved;
  hasSaved = !!saved;
  showChoice();
  $('play').classList.toggle('primary', !saved);
  if (!saved) return;
  const count = saved.match.players.length - 1;
  $('saved-info').textContent = saved.level ? `Level ${saved.level}, ${clockText(saved.match.time)}` :
    `${mapById(saved.match.mapId).name}, ${MODES[saved.match.mode].name.toLowerCase()}, ${saved.match.fog ? 'fog, ' : ''}${saved.match.difficulty}, ${count} rival${count > 1 ? 's' : ''}, ${clockText(saved.match.time)}`;
  $('continue').onclick = () => enter(saved.match, saved.half, saved.level);
}

function finish() {
  clearMatch();
  $('result').textContent = match.status === 'won' ? 'You won' : 'You lost';
  const won = match.status === 'won';
  let summary = `Match time ${clockText(match.time)}`;
  $('stars').hidden = !(level && won);
  $('next').hidden = !(level && won && setOf(level + 1) === setOf(level));
  $('again').classList.toggle('primary', $('next').hidden);
  $('again').textContent = level ? 'Try again' : 'Play again';
  if (level && won) {
    const stars = recordWin(level, match.time);
    const [three, two] = LADDER[level - 1].stars;
    $('stars').innerHTML = `${'★'.repeat(stars)}<b>${'★'.repeat(3 - stars)}</b>`;
    $('stars').setAttribute('aria-label', `${stars} of 3 stars`);
    if (stars < 3) summary += `. Win within ${clockText(stars === 2 ? three : two)} for ${stars + 1} stars.`;
    else if (setOf(level + 1) !== setOf(level)) summary += '. You beat the last level!';
    pickedLevel = nextLevel(loadStars(), setOf(level));
  }
  if (level) $('result').textContent = `Level ${level} ${won ? 'won' : 'lost'}`;
  $('summary').textContent = summary;
  // Leave a moment to see the last capture.
  endTimer = setTimeout(() => show('end'), 900);
}

// Restart and Play again repeat the match on screen, whatever is picked on the start screen.
const sameAgain = () => (level ? playLevel(level, match.players[HUMAN].boost) : play({ mapId: match.mapId, mode: match.mode, fog: match.fog, boost: match.players[HUMAN].boost, rivalBoosts: match.players.slice(1).map((p) => p.boost), opponents: match.players.length - 1, difficulty: match.difficulty }));
$('next').onclick = () => playLevel(level + 1, match.players[HUMAN].boost);
$('play').onclick = () => {
  const settings = readSettings();
  if (settings.tab === 'ladder') playLevel(pickedLevel, settings.boost);
  else play({ ...settings, rivalBoosts: nextBoosts });
};
$('again').onclick = sameAgain;
$('restart').onclick = sameAgain;
$('resume').onclick = () => show('game');
$('pause').onclick = pause;
$('quit').onclick = $('home').onclick = () => { match = null; clearMatch(); show('start'); };
$('bombard').onclick = () => aim(!aiming);
$('amount').onclick = () => setHalf(!half);

function setHalf(value) {
  half = value;
  $('amount').setAttribute('aria-label', `Troops to send: ${half ? 'half' : 'all'}`);
  for (const span of $('amount').children) span.classList.toggle('on', (span.dataset.amount === 'half') === half);
}

// ---------- ladder ----------
let pickedLevel = nextLevel(loadStars());
/** Show the ladder or the settings of your own match, whichever is picked. */
function showChoice() {
  const ladder = chosen('tab').value === 'ladder';
  $('ladder').hidden = !ladder;
  $('custom').hidden = ladder;
  $('howto').hidden = !ladder || hasSaved || loadStars().some((n) => n > 0); // only until you know how it works
  $('play').textContent = ladder ? `Play level ${pickedLevel}` : hasSaved ? 'New match' : 'Play';
  if (!ladder) return;
  const stars = loadStars();
  const set = setOf(pickedLevel);
  const [first, last] = SETS[set];
  const other = SETS[1 - set];
  const turn = Object.assign(document.createElement('button'), {
    type: 'button', textContent: set ? `‹ ${other.join('–')}` : `${other.join('–')} ›`,
    onclick() { pickedLevel = nextLevel(loadStars(), 1 - set); showChoice(); showRivals(); },
  });
  turn.setAttribute('aria-label', `Show levels ${other.join(' to ')}`);
  $('levels').replaceChildren(...LADDER.slice(first - 1, last).map((_, k) => {
    const number = first + k;
    const i = number - 1;
    const label = document.createElement('label');
    const radio = Object.assign(document.createElement('input'), {
      type: 'radio', name: 'level', value: number, checked: number === pickedLevel, disabled: !isOpen(stars, number),
    });
    radio.setAttribute('aria-label', `Level ${number}, ${stars[i]} of 3 stars`);
    const face = document.createElement('span');
    const row = Object.assign(document.createElement('i'), { textContent: '★'.repeat(stars[i]) });
    face.append(String(number), row);
    label.append(radio, face);
    return label;
  }), turn);
  const { mapId, opponents, difficulty, mode, fog, stars: [three, two] } = LADDER[pickedLevel - 1];
  $('level-title').textContent =
    `${mapById(mapId).name}, ${opponents} ${difficulty} rival${opponents > 1 ? 's' : ''}${mode === 'extended' ? ', extended' : ''}${fog ? ', fog' : ''}`;
  $('level-info').textContent = `3 stars: win within ${clockText(three)}. 2 stars: ${clockText(two)}.`;
}
$('levels').onchange = (e) => { pickedLevel = Number(e.target.value); showChoice(); showRivals(); };
for (const tab of document.querySelectorAll('input[name=tab]')) tab.onchange = () => { showChoice(); showRivals(); };

// ---------- boosts ----------
// Rivals draw theirs before the match, so you can see them while picking your own.
let nextBoosts = [];
function drawRivals() {
  nextBoosts = drawBoosts(Number(chosen('opponents').value));
  showRivals();
}
function showRivals() {
  const { opponents, seed } = LADDER[pickedLevel - 1];
  listBoosts($('rival-boosts'), [null, ...(chosen('tab').value === 'ladder' ? drawBoosts(opponents, seed) : nextBoosts)]);
}
/** One colored dot and name per player; null leaves a player out. */
function listBoosts(box, boosts) {
  box.replaceChildren(...(boosts[HUMAN] ? [] : ['Rivals:']), ...boosts.flatMap((id, owner) => {
    if (!id) return [];
    const item = document.createElement('b');
    item.style.setProperty('--dot', PLAYER_COLORS[owner]);
    item.textContent = (owner === HUMAN ? 'You: ' : '') + BOOSTS[id].name;
    return [item];
  }));
}

// ---------- sound ----------
/** Show and sound what just happened. Rivals fighting each other stay silent. */
function notice(events) {
  renderer.notice(events, match);
  for (const e of events) {
    if (e.type === 'captured' && e.owner === HUMAN) sound.effect('capture');
    else if (e.type === 'captured' && e.previous === HUMAN) sound.effect('lost');
    else if (e.type === 'area' && !aiming) {
      const { name } = AREAS[match.mapId][e.area];
      showTip(e.owner === HUMAN ? `You hold ${name}: it grows 30% faster` : `A rival holds all of ${name}`, 3.5);
    } else if (e.type === 'bombarded') sound.effect('bombard');
    else if (e.type === 'ended') sound.effect(e.status === 'won' ? 'won' : 'lost_match');
  }
}
function showSound() {
  for (const button of document.querySelectorAll('.music')) button.setAttribute('aria-pressed', sound.on[button.dataset.sound]);
}
for (const button of document.querySelectorAll('.music')) button.onclick = () => { sound.toggle(button.dataset.sound); showSound(); };
showSound();

// ---------- settings ----------
const SETTINGS_KEY = 'outposts.settings';
const chosen = (name) => document.querySelector(`input[name=${name}]:checked`);
function readSettings() {
  const settings = {
    tab: chosen('tab').value,
    set: setOf(pickedLevel),
    mapId: $('map').value, mode: chosen('mode').value, fog: chosen('fog').value === 'on', boost: chosen('boost').value,
    opponents: Number(chosen('opponents').value), difficulty: chosen('difficulty').value,
  };
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* storage is optional */ }
  return settings;
}
const fill = (box, group, options) => $(box).replaceChildren(...options.map(({ id, name }) => {
  const label = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: group, value: id });
  const text = Object.assign(document.createElement('span'), { textContent: name });
  label.append(input, text);
  return label;
}));
const listOf = (table) => Object.entries(table).map(([id, { name }]) => ({ id, name }));
$('map').replaceChildren(...MAPS.map(({ id, name }) => new Option(name, id)));
fill('mode', 'mode', listOf(MODES));
fill('boost', 'boost', listOf(BOOSTS));
function explain() {
  $('mode-text').textContent = MODES[chosen('mode').value].text;
  $('boost-text').textContent = BOOSTS[chosen('boost').value].text;
}
$('mode').onchange = $('boost').onchange = explain;
$('opponents').onchange = drawRivals;
function restoreSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {}; } catch { /* use the defaults */ }
  const pick = (name, value, fallback) => {
    const radios = [...document.querySelectorAll(`input[name=${name}]`)];
    (radios.find((r) => r.value === String(value)) ?? radios.find((r) => r.value === fallback)).checked = true;
  };
  $('map').value = mapById(saved.mapId) ? saved.mapId : MAPS[0].id;
  pick('opponents', saved.opponents, '1');
  pick('difficulty', saved.difficulty, 'easy');
  pick('tab', saved.tab, 'ladder');
  pickedLevel = nextLevel(loadStars(), saved.set === 1 ? 1 : 0);
  pick('mode', saved.mode, 'standard');
  pick('fog', saved.fog ? 'on' : 'off', 'off');
  pick('boost', saved.boost, 'nolimit');
  explain();
}

// ---------- top bar ----------
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function buildPowerBar() {
  $('power').replaceChildren(...[...match.players.keys(), NEUTRAL].map((owner) => {
    const part = document.createElement('i');
    part.dataset.owner = owner;
    part.style.background = owner === NEUTRAL ? NEUTRAL_COLOR : PLAYER_COLORS[owner];
    return part;
  }));
}
function updateHud() {
  $('clock').textContent = clockText(match.time);
  for (const part of $('power').children) {
    const owner = Number(part.dataset.owner);
    const held = match.regions.filter((r) => r.owner === owner).length;
    part.style.flexGrow = held;
    part.style.display = held ? '' : 'none';
  }
}

// ---------- loop ----------
let hudTime = -1;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastFrame) / 1000); // after a hiccup, slow down instead of jumping
  lastFrame = now;
  if (!match) return;
  if (screen === 'game' && match.status === 'playing') {
    owed += dt;
    while (owed >= TICK && match.status === 'playing') {
      owed -= TICK;
      const events = advance(match, TICK);
      if (events.length) notice(events);
    }
    if (match.status !== 'playing') finish();
    else if (match.time - savedAt >= SAVE_EVERY) save();
    if (Math.floor(match.time * 4) !== hudTime || match.status !== 'playing') {
      hudTime = Math.floor(match.time * 4);
      updateHud();
    }
  }
  renderer.draw(match, input.current(), half, screen === 'paused' ? 0 : dt);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', pause);
matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)')
  .addEventListener('change', (e) => { if (e.matches) pause(); });

restoreSettings();
show('start');
requestAnimationFrame(frame);

// Keep a copy on the phone for playing without internet.
try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* not allowed in some previews */ }

// For automated checks on a developer's own machine only.
if (location.hostname === 'localhost') window.outposts = { get match() { return match; }, renderer, sound };
