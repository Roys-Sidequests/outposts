// The level ladder, from easy to hard. The seed fixes where everybody starts, the forts and the rivals' boosts.
// `stars`: win within the first time for 3 stars, within the second for 2. Any win is worth 1.
// Chosen and timed with tools/ladder.js: about half of a decent player's wins are fast enough for 3 stars.
export const LADDER = [
  { mapId: 'east', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 100, stars: [115, 160] },
  { mapId: 'heartland', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 203, stars: [160, 225] },
  { mapId: 'samerica', opponents: 1, difficulty: 'easy', mode: 'standard', seed: 104, stars: [120, 170] },
  { mapId: 'heartland', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 209, stars: [145, 205] },
  { mapId: 'samerica', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 110, stars: [130, 180] },
  { mapId: 'east', opponents: 2, difficulty: 'easy', mode: 'standard', seed: 106, stars: [160, 225] },
  { mapId: 'samerica', opponents: 1, difficulty: 'easy', mode: 'extended', seed: 259, stars: [355, 500] },
  { mapId: 'heartland', opponents: 1, difficulty: 'normal', mode: 'standard', seed: 120, stars: [120, 165] },
  { mapId: 'samerica', opponents: 1, difficulty: 'normal', mode: 'extended', seed: 176, stars: [335, 470] },
  { mapId: 'east', opponents: 1, difficulty: 'normal', mode: 'standard', seed: 219, stars: [225, 320] },
  { mapId: 'heartland', opponents: 2, difficulty: 'normal', mode: 'standard', seed: 227, stars: [160, 225] },
  { mapId: 'samerica', opponents: 1, difficulty: 'hard', mode: 'standard', seed: 140, stars: [130, 185] },
  { mapId: 'east', opponents: 2, difficulty: 'normal', mode: 'standard', seed: 124, stars: [205, 285] },
  { mapId: 'heartland', opponents: 2, difficulty: 'normal', mode: 'extended', seed: 281, stars: [385, 540] },
  { mapId: 'east', opponents: 2, difficulty: 'hard', mode: 'standard', seed: 243, stars: [160, 225] },
  { mapId: 'samerica', opponents: 3, difficulty: 'normal', mode: 'standard', seed: 235, stars: [255, 360] },
  { mapId: 'heartland', opponents: 2, difficulty: 'hard', mode: 'standard', seed: 245, stars: [195, 275] },
  { mapId: 'samerica', opponents: 2, difficulty: 'hard', mode: 'extended', seed: 301, stars: [340, 475] },
  { mapId: 'samerica', opponents: 3, difficulty: 'hard', mode: 'standard', seed: 253, stars: [215, 300] },
  { mapId: 'heartland', opponents: 3, difficulty: 'hard', mode: 'standard', seed: 251, stars: [220, 310] },
  { mapId: 'east', opponents: 3, difficulty: 'hard', mode: 'extended', seed: 303, stars: [465, 650] },
  // From here on in fog.
  { mapId: 'heartland', opponents: 2, difficulty: 'normal', mode: 'standard', fog: true, seed: 501, stars: [170, 240] },
  { mapId: 'samerica', opponents: 1, difficulty: 'hard', mode: 'extended', fog: true, seed: 557, stars: [265, 370] },
  { mapId: 'samerica', opponents: 2, difficulty: 'hard', mode: 'standard', fog: true, seed: 607, stars: [150, 205] },
  { mapId: 'east', opponents: 3, difficulty: 'hard', mode: 'extended', fog: true, seed: 663, stars: [370, 520] },
];
