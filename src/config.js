// Every tunable number of the game lives here. Distances are in map units: every map is 400 wide.
export const NEUTRAL = -1;
export const HUMAN = 0;

export const TICK = 1 / 60; // seconds per simulation step
export const GROUP_SPEED = 31; // units per second
export const MEET_DISTANCE = 9; // hostile rows whose soldiers come closer than this fight

// Troops always need this long to leave a place, however many there are.
export const MARCH_TIME = 5; // seconds from the first row to the last
export const ROWS = 10; // rows in a march, one behind the other (fewer only when there are fewer troops)
// A row is never wider than this many soldiers. In a bigger army each one stands for more troops.
export const ROW_DOTS = 4;
export const DOT_GAP = 6.5; // map units between two soldiers in a row

// Places grow at full speed up to half their limit, then slower and slower until they are full.
export const GROWTH = {
  bend: 0.5, // share of the limit where growth starts to slow down
  slowest: 0.25, // share of full speed left when a place is almost full
};

// Every place has its own growth (troops per second) and limit: what its kind gives, times its size.
export const KINDS = {
  fast: { rate: 1.6, cap: 50 },
  steady: { rate: 1, cap: 80 },
  deep: { rate: 0.7, cap: 120 },
};
export const SIZES = {
  small: { rate: 0.85, cap: 0.8, neutral: [5, 10] },
  medium: { rate: 1, cap: 1, neutral: [8, 13] },
  large: { rate: 1.2, cap: 1.25, neutral: [11, 15] },
};

// A fort is harder to capture and holds more, whoever owns it.
// Neutral forts are thinly manned, so they are worth a race.
export const FORT = { armor: 1.5, cap: 1.5, neutral: 0.7 };
// Whoever holds every place of an area grows this much faster there.
export const AREA_GROWTH = 1.3;

// A supply line sends new troops on every few seconds, and never touches the garrison that stays behind.
export const SUPPLY_EVERY = 3; // seconds
// With fog, you see numbers and marching rivals this far (map units) from the edge of your places and from your troops.
export const SIGHT = 70;

// How long a match should take. `unit` tells the computer players how big "a few troops" is here,
// and `pace` lets them take more time to think when everything grows more slowly.
export const MODES = {
  standard: { name: 'Standard', text: 'About 2 to 4 minutes.', start: 10, rate: 1, cap: 1, neutral: 1, unit: 1, settle: 50, pace: 1 },
  extended: { name: 'Extended', text: 'About 5 minutes, with bigger armies.', start: 100, rate: 1.4, cap: 5, neutral: 7, unit: 6, settle: 170, pace: 2 },
};

// One boost per player per match, human and computer alike. Whatever a boost leaves out works as usual.
export const BOOSTS = {
  none: { name: 'None', text: 'No boost for you this match.' },
  nolimit: { name: 'No limit', text: 'Full growth up to the limit, half speed past it.', slowest: 0.95, overLimit: 0.5 },
  rampart: { name: 'Rampart', text: 'Attackers lose 5 troops for every 4 you lose.', armor: 1.25 },
  march: { name: 'Forced March', text: 'Your troops walk 30% faster.', speed: 1.3 },
  drums: { name: 'War Drums', text: 'Your places grow 10% faster, up to their limit.', growth: 1.1 },
  bombard: { name: 'Bombard', text: 'Twice a match, halve the troops in a rival place.', shots: 2, damage: 0.5 },
};

// How each difficulty *thinks*. Nothing here changes the rules: no extra troops, growth or speed.
export const AI_LEVELS = {
  easy: { think: [4.5, 7.5], sources: 1, actions: 1, defend: 0.25, foresight: false, patience: false, margin: 7, edge: 1.6, guard: 0.2, pickFrom: 4, regroup: false, turn: 0, areas: false, supply: false },
  normal: { think: [2.8, 4.4], sources: 2, actions: 1, defend: 0.6, foresight: false, patience: false, margin: 3, edge: 2, guard: 1, pickFrom: 2, regroup: true, turn: 0.6, areas: true, supply: true },
  hard: { think: [0.5, 0.9], sources: 5, actions: 2, defend: 1, foresight: true, patience: true, margin: 1, edge: 1.7, guard: 1, pickFrom: 1, regroup: true, turn: 1, areas: true, supply: true, lookahead: { seconds: 18, candidates: 6 } },
};
