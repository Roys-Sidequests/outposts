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
  west: [
    { name: 'the Coast', places: ['WA', 'OR', 'CA'] },
    { name: 'the Rockies', places: ['ID', 'MT', 'WY'] },
    { name: 'the Desert', places: ['NV', 'UT', 'CO', 'AZ', 'NM', 'TX'] },
  ],
  europe: [
    { name: 'the North', places: ['NO', 'SE', 'FI', 'DK'] },
    { name: 'the West', places: ['IE', 'UK', 'FR', 'BE', 'NL', 'ES', 'PT'] },
    { name: 'the Middle', places: ['DE', 'PL', 'CZ', 'AT', 'CH', 'IT'] },
  ],
  africa: [
    { name: 'the North', places: ['CM', 'CF', 'SS', 'ET', 'UG', 'KE'] },
    { name: 'the Center', places: ['GA', 'CG', 'CD', 'AO', 'TZ'] },
    { name: 'the South', places: ['ZM', 'MZ', 'ZW', 'NA', 'BW', 'ZA'] },
  ],
};

export const areaOf = (mapId, short) => AREAS[mapId].findIndex((a) => a.places.includes(short));
