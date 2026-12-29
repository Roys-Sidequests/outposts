// The level ladder, from easy to hard. The seed fixes where everybody starts, the forts and the rivals' boosts.
// `stars`: win within the first time for 3 stars, within the second for 2. Any win is worth 1.
// Chosen and timed with tools/ladder.js: about half of a decent player's wins are fast enough for 3 stars.
export const LADDER = [
  { mapId: 'east', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 100, stars: [135, 190] },
  { mapId: 'heartland', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 203, stars: [135, 190] },
  { mapId: 'samerica', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 104, stars: [125, 170] },
  { mapId: 'heartland', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 4063, stars: [140, 200] },
  { mapId: 'samerica', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 4088, stars: [135, 190] },
  { mapId: 'east', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 106, stars: [160, 225] },
  { mapId: 'samerica', opponents: 1, difficulty: 'easy', mode: 'extended', seed: 259, stars: [305, 430] },
  { mapId: 'heartland', opponents: 1, difficulty: 'normal', mode: 'standard', seed: 4142, stars: [90, 125] },
  { mapId: 'samerica', opponents: 1, difficulty: 'normal', mode: 'extended', seed: 4167, stars: [275, 385] },
  { mapId: 'east', opponents: 1, difficulty: 'normal', mode: 'standard', seed: 4191, stars: [125, 170] },
  { mapId: 'heartland', opponents: 2, difficulty: 'normal', mode: 'standard', seed: 4203, stars: [140, 200] },
  { mapId: 'samerica', opponents: 1, difficulty: 'hard', mode: 'standard', seed: 4228, stars: [95, 130] },
  { mapId: 'east', opponents: 2, difficulty: 'normal', mode: 'standard', seed: 4243, stars: [165, 230] },
  { mapId: 'heartland', opponents: 2, difficulty: 'normal', mode: 'extended', seed: 4261, stars: [380, 535] },
  { mapId: 'east', opponents: 2, difficulty: 'hard', mode: 'standard', seed: 4283, stars: [120, 170] },
  { mapId: 'samerica', opponents: 3, difficulty: 'normal', mode: 'standard', seed: 4305, stars: [175, 245] },
  { mapId: 'heartland', opponents: 2, difficulty: 'hard', mode: 'standard', seed: 4323, stars: [140, 200] },
  { mapId: 'samerica', opponents: 2, difficulty: 'hard', mode: 'extended', seed: 4341, stars: [385, 540] },
  { mapId: 'samerica', opponents: 3, difficulty: 'hard', mode: 'standard', seed: 4370, stars: [300, 420] },
  { mapId: 'heartland', opponents: 3, difficulty: 'hard', mode: 'standard', seed: 4382, stars: [195, 275] },
  { mapId: 'east', opponents: 3, difficulty: 'hard', mode: 'extended', seed: 303, stars: [390, 545] },
  // From here on in fog.
  { mapId: 'heartland', opponents: 2, difficulty: 'normal', mode: 'standard', fog: true, seed: 4422, stars: [150, 210] },
  { mapId: 'samerica', opponents: 1, difficulty: 'hard', mode: 'extended', fog: true, seed: 4445, stars: [295, 415] },
  { mapId: 'samerica', opponents: 2, difficulty: 'hard', mode: 'standard', fog: true, seed: 4470, stars: [155, 215] },
  { mapId: 'east', opponents: 3, difficulty: 'hard', mode: 'extended', fog: true, seed: 4481, stars: [465, 650] },
  // The second set, on the newer maps. It starts easy again.
  { mapId: 'west', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 4501, stars: [120, 170] },
  { mapId: 'europe', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 1011, stars: [110, 155] },
  { mapId: 'africa', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 1021, stars: [130, 185] },
  { mapId: 'africa', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 1042, stars: [180, 255] },
  { mapId: 'europe', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 1053, stars: [170, 240] },
  { mapId: 'west', opponents: 1, difficulty: 'normal', mode: 'standard', seed: 4601, stars: [75, 105] },
  { mapId: 'europe', opponents: 1, difficulty: 'normal', mode: 'extended', seed: 4621, stars: [250, 350] },
  { mapId: 'africa', opponents: 1, difficulty: 'normal', mode: 'standard', seed: 4647, stars: [85, 120] },
  { mapId: 'europe', opponents: 2, difficulty: 'normal', mode: 'standard', seed: 1112, stars: [140, 195] },
  { mapId: 'africa', opponents: 2, difficulty: 'normal', mode: 'standard', seed: 4684, stars: [120, 170] },
  { mapId: 'west', opponents: 1, difficulty: 'hard', mode: 'standard', seed: 2023, stars: [90, 130] },
  { mapId: 'west', opponents: 2, difficulty: 'normal', mode: 'extended', seed: 4765, stars: [385, 535] },
  { mapId: 'africa', opponents: 2, difficulty: 'hard', mode: 'standard', fog: true, seed: 4781, stars: [150, 210] },
  { mapId: 'west', opponents: 3, difficulty: 'hard', mode: 'standard', seed: 4726, stars: [180, 250] },
  { mapId: 'europe', opponents: 3, difficulty: 'normal', mode: 'standard', seed: 1143, stars: [185, 260] },
  { mapId: 'west', opponents: 3, difficulty: 'hard', mode: 'standard', seed: 4810, stars: [160, 220] },
  { mapId: 'africa', opponents: 1, difficulty: 'hard', mode: 'extended', seed: 4749, stars: [230, 320] },
  { mapId: 'europe', opponents: 3, difficulty: 'hard', mode: 'extended', fog: true, seed: 1171, stars: [430, 605] },
];

// First and last level of each set. The first level of a set is always open.
// Add new levels at the very end, so everybody keeps their stars.
export const SETS = [[1, 25], [26, 43]];
