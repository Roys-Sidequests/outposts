// Every tunable number of the game lives here. Distances are in map units: every map is 400 wide.
export const NEUTRAL = -1;
export const HUMAN = 0;

export const TICK = 1 / 60; // seconds per simulation step
export const TROOP_CAP = 50; // growth stops here (reinforcements may go above it)
export const GROUP_SPEED = 24; // units per second
export const MEET_DISTANCE = 9; // hostile rows whose soldiers come closer than this fight
export const START_TROOPS = 10;

// Troops march in droves: always this many rows, one behind the other. 10 troops are 5 rows of 2.
export const ROWS = 5;
// A row is never wider than this many soldiers. In a bigger army each one stands for more troops.
export const ROW_DOTS = 4;
export const DOT_GAP = 6.5; // map units between two soldiers in a row
export const ROW_GAP = 0.45; // seconds between two rows
export const MARCH_TIME = (ROWS - 1) * ROW_GAP; // from the first row to the last

export const SIZES = {
  small: { growth: 0.7, neutral: [5, 10] },
  medium: { growth: 1, neutral: [8, 13] },
  large: { growth: 1.5, neutral: [11, 15] },
};

// How each difficulty *thinks*. Nothing here changes the rules: no extra troops, growth or speed.
export const AI_LEVELS = {
  easy: { think: [3.5, 6], sources: 1, actions: 1, defend: 0.3, foresight: false, patience: false, margin: 5, edge: 1, guard: 0.2, pickFrom: 3, regroup: false },
  normal: { think: [2.8, 4.4], sources: 2, actions: 1, defend: 0.6, foresight: false, patience: false, margin: 3, edge: 1.5, guard: 1, pickFrom: 2, regroup: true },
  hard: { think: [0.5, 0.9], sources: 5, actions: 2, defend: 1, foresight: true, patience: true, margin: 1, edge: 1.3, guard: 1, pickFrom: 1, regroup: true, lookahead: { seconds: 11, candidates: 6 } },
};
