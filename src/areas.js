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
  plains: [
    { name: 'the North', places: ['MT', 'ND', 'SD', 'MN', 'WY'] },
    { name: 'the Middle', places: ['CO', 'NE', 'KS', 'IA', 'MO'] },
    { name: 'the South', places: ['NM', 'OK', 'TX', 'AR', 'LA'] },
  ],
  wafrica: [
    { name: 'the West', places: ['MR', 'SN', 'GW', 'GN', 'SL', 'LR'] },
    { name: 'the Middle', places: ['ML', 'BF', 'CI', 'GH'] },
    { name: 'the East', places: ['NE', 'TG', 'BJ', 'NG'] },
  ],
  nile: [
    { name: 'the North', places: ['EG', 'SD', 'ER'] },
    { name: 'the Horn', places: ['SS', 'ET', 'DJ', 'SO'] },
    { name: 'the Lakes', places: ['UG', 'KE', 'RW', 'BI', 'TZ'] },
  ],
  mideast: [
    { name: 'the North', places: ['SY', 'LB', 'IQ', 'IR'] },
    { name: 'the West', places: ['IL', 'PS', 'JO', 'SA'] },
    { name: 'the Gulf', places: ['KW', 'QA', 'AE', 'OM', 'YE'] },
  ],
  balkans: [
    { name: 'the West', places: ['HU', 'SI', 'HR', 'BA'] },
    { name: 'the East', places: ['RO', 'MD', 'RS', 'BG'] },
    { name: 'the South', places: ['ME', 'XK', 'AL', 'MK', 'GR'] },
  ],
  silk: [
    { name: 'the North', places: ['KZ', 'UZ', 'TM', 'KG', 'TJ'] },
    { name: 'the Middle', places: ['IR', 'AF', 'PK'] },
    { name: 'the South', places: ['IN', 'NP', 'BT', 'BD', 'LK'] },
  ],
  nevada: [
    { name: 'the North', places: ['WA', 'HU', 'EL', 'PE', 'LA', 'EU'] },
    { name: 'the West', places: ['ST', 'CC', 'LY', 'DO', 'CH', 'MI'] },
    { name: 'the South', places: ['WP', 'NY', 'ES', 'LI', 'CL'] },
  ],
  arizona: [
    { name: 'the North', places: ['MO', 'CO', 'NA', 'AP', 'YA'] },
    { name: 'the Middle', places: ['LP', 'YU', 'MA', 'PL', 'GI'] },
    { name: 'the Southeast', places: ['PI', 'SC', 'CC', 'GR', 'GE'] },
  ],
  vermont: [
    { name: 'the North', places: ['GI', 'FR', 'OL', 'ES', 'LA', 'CA'] },
    { name: 'the Middle', places: ['CH', 'WA', 'AD', 'OR'] },
    { name: 'the South', places: ['RU', 'WR', 'BE', 'WM'] },
  ],
};

export const areaOf = (mapId, short) => AREAS[mapId].findIndex((a) => a.places.includes(short));
