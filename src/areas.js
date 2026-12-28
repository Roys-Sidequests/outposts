// The areas of each map. Hold every place of an area and all of them grow faster.
export const AREAS = {
  east: [
    { name: 'New England', places: ['ME', 'NH', 'VT', 'MA', 'RI', 'CT'] },
    { name: 'Mid-Atlantic', places: ['NY', 'NJ', 'PA', 'DE', 'MD'] },
    { name: 'the South', places: ['VA', 'WV', 'NC', 'SC', 'GA', 'FL'] },
  ],
  heartland: [
    { name: 'the North', places: ['MN', 'WI', 'MI', 'IA'] },
    { name: 'the Middle', places: ['MO', 'IL', 'IN', 'OH', 'KY'] },
    { name: 'the South', places: ['AR', 'TN', 'LA', 'MS', 'AL'] },
  ],
  samerica: [
    { name: 'the North', places: ['CO', 'VE', 'EC', 'GY', 'SR'] },
    { name: 'the Center', places: ['PE', 'BO', 'BR'] },
    { name: 'the South', places: ['CL', 'AR', 'UY', 'PY'] },
  ],
};

export const areaOf = (mapId, short) => AREAS[mapId].findIndex((a) => a.places.includes(short));
