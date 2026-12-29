// Turns public-domain borders (US Census, Natural Earth) into game maps, written to src/maps.js.
// Small places are gently inflated, the way a cartogram does it, so that even Rhode Island fits a thumb.
// Needs, in any folder given as the first argument:
//   npm i us-atlas@3 world-atlas@2 topojson-client topojson-simplify polylabel
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const from = resolve(process.argv[2] ?? '.');
const require = createRequire(from + '/package.json');
const { mergeArcs, feature } = require('topojson-client');
const { presimplify, simplify } = require('topojson-simplify');
const polylabelModule = await import(require.resolve('polylabel'));
const polylabel = polylabelModule.default.default ?? polylabelModule.default;
const load = (path) => JSON.parse(readFileSync(`${from}/node_modules/${path}`));

const US = 'us-atlas/states-10m.json';
const COUNTIES = 'us-atlas/counties-10m.json';
const WORLD = 'world-atlas/countries-50m.json';
const list = (text) => Object.fromEntries(text.split(',').map((s) => s.trim().split('=')));
const MAPS = [
  { id: 'east', name: 'East Coast', source: US, key: 'states', tilt: 9, even: 0.4, detail: 0.0012, merge: { Maryland: ['District of Columbia'] },
    places: list('Maine=ME,New Hampshire=NH,Vermont=VT,Massachusetts=MA,Rhode Island=RI,Connecticut=CT,New York=NY,New Jersey=NJ,Pennsylvania=PA,Delaware=DE,Maryland=MD,Virginia=VA,West Virginia=WV,North Carolina=NC,South Carolina=SC,Georgia=GA,Florida=FL') },
  { id: 'heartland', name: 'Heartland', source: US, key: 'states', even: 0.8, detail: 0.0012,
    places: list('Minnesota=MN,Wisconsin=WI,Michigan=MI,Iowa=IA,Illinois=IL,Indiana=IN,Ohio=OH,Missouri=MO,Kentucky=KY,Tennessee=TN,Arkansas=AR,Louisiana=LA,Mississippi=MS,Alabama=AL') },
  { id: 'samerica', name: 'S. America', source: WORLD, key: 'countries', even: 0.68, detail: 0.06,
    places: list('Venezuela=VE,Colombia=CO,Ecuador=EC,Peru=PE,Bolivia=BO,Chile=CL,Argentina=AR,Uruguay=UY,Paraguay=PY,Brazil=BR,Guyana=GY,Suriname=SR') },
  { id: 'west', name: 'Wild West', source: US, key: 'states', even: 0.55, detail: 0.0012,
    places: list('Washington=WA,Oregon=OR,California=CA,Nevada=NV,Idaho=ID,Montana=MT,Wyoming=WY,Utah=UT,Colorado=CO,Arizona=AZ,New Mexico=NM,Texas=TX') },
  { id: 'europe', name: 'Europe', source: WORLD, key: 'countries', even: 0.35, detail: 0.02, box: [-12, 35, 32, 72],
    places: list('Ireland=IE,United Kingdom=UK,Portugal=PT,Spain=ES,France=FR,Belgium=BE,Netherlands=NL,Germany=DE,Denmark=DK,Norway=NO,Sweden=SE,Finland=FI,Poland=PL,Czechia=CZ,Austria=AT,Switzerland=CH,Italy=IT') },
  { id: 'africa', name: 'Africa', source: WORLD, key: 'countries', even: 0.6, detail: 0.04, merge: { 'South Africa': ['Lesotho', 'eSwatini'] },
    places: list('Cameroon=CM,Central African Rep.=CF,S. Sudan=SS,Ethiopia=ET,Gabon=GA,Congo=CG,Dem. Rep. Congo=CD,Uganda=UG,Kenya=KE,Tanzania=TZ,Angola=AO,Zambia=ZM,Mozambique=MZ,Zimbabwe=ZW,Namibia=NA,Botswana=BW,South Africa=ZA') },
  { id: 'plains', name: 'Great Plains', source: US, key: 'states', even: 0.6, detail: 0.0012,
    places: list('North Dakota=ND,South Dakota=SD,Nebraska=NE,Kansas=KS,Oklahoma=OK,Texas=TX,Montana=MT,Wyoming=WY,Colorado=CO,New Mexico=NM,Minnesota=MN,Iowa=IA,Missouri=MO,Arkansas=AR,Louisiana=LA') },
  { id: 'wafrica', name: 'W. Africa', source: WORLD, key: 'countries', even: 0.4, detail: 0.02,
    places: list("Mauritania=MR,Senegal=SN,Guinea-Bissau=GW,Guinea=GN,Sierra Leone=SL,Liberia=LR,Côte d'Ivoire=CI,Mali=ML,Burkina Faso=BF,Ghana=GH,Togo=TG,Benin=BJ,Niger=NE,Nigeria=NG") },
  { id: 'nile', name: 'The Nile', source: WORLD, key: 'countries', even: 0.4, detail: 0.02,
    places: list('Egypt=EG,Sudan=SD,Eritrea=ER,Djibouti=DJ,Ethiopia=ET,S. Sudan=SS,Somalia=SO,Kenya=KE,Uganda=UG,Rwanda=RW,Burundi=BI,Tanzania=TZ'), merge: { Somalia: ['Somaliland'] } },
  { id: 'mideast', name: 'Middle East', source: WORLD, key: 'countries', even: 0.3, detail: 0.02,
    places: list('Syria=SY,Lebanon=LB,Israel=IL,Palestine=PS,Jordan=JO,Iraq=IQ,Iran=IR,Kuwait=KW,Saudi Arabia=SA,Qatar=QA,United Arab Emirates=AE,Oman=OM,Yemen=YE') },
  { id: 'balkans', name: 'Balkans', source: WORLD, key: 'countries', even: 0.45, detail: 0.004,
    places: list('Hungary=HU,Slovenia=SI,Croatia=HR,Bosnia and Herz.=BA,Serbia=RS,Romania=RO,Moldova=MD,Montenegro=ME,Kosovo=XK,Albania=AL,Macedonia=MK,Bulgaria=BG,Greece=GR') },
  { id: 'silk', name: 'Silk Road', source: WORLD, key: 'countries', even: 0.4, detail: 0.03,
    places: list('Kazakhstan=KZ,Uzbekistan=UZ,Turkmenistan=TM,Kyrgyzstan=KG,Tajikistan=TJ,Afghanistan=AF,Iran=IR,Pakistan=PK,India=IN,Nepal=NP,Bhutan=BT,Bangladesh=BD,Sri Lanka=LK') },
  { id: 'nevada', name: 'Nevada', source: COUNTIES, key: 'counties', within: '32', even: 0.4, detail: 0.0003,
    places: list('Washoe=WA,Humboldt=HU,Elko=EL,Pershing=PE,Lander=LA,Eureka=EU,White Pine=WP,Churchill=CH,Storey=ST,Carson City=CC,Lyon=LY,Douglas=DO,Mineral=MI,Nye=NY,Esmeralda=ES,Lincoln=LI,Clark=CL') },
  { id: 'arizona', name: 'Arizona', source: COUNTIES, key: 'counties', within: '04', even: 0.5, detail: 0.0003,
    places: list('Mohave=MO,Coconino=CO,Navajo=NA,Apache=AP,Yavapai=YA,La Paz=LP,Maricopa=MA,Gila=GI,Yuma=YU,Pinal=PL,Graham=GR,Greenlee=GE,Pima=PI,Santa Cruz=SC,Cochise=CC') },
  { id: 'vermont', name: 'Vermont', source: COUNTIES, key: 'counties', within: '50', even: 0.5, detail: 0.0001,
    places: list('Grand Isle=GI,Franklin=FR,Orleans=OL,Essex=ES,Lamoille=LA,Caledonia=CA,Chittenden=CH,Washington=WA,Addison=AD,Orange=OR,Rutland=RU,Windsor=WR,Bennington=BE,Windham=WM') },
];
const WIDTH = 400;
const MARGIN = 7;

const ringArea = (ring) => ring.reduce((sum, [x, y], i) => {
  const [a, b] = ring[(i + 1) % ring.length];
  return sum + (x * b - a * y) / 2;
}, 0);
function centroid(ring) {
  let [cx, cy] = [0, 0];
  ring.forEach(([x, y], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    const k = x * b - a * y;
    cx += (x + a) * k;
    cy += (y + b) * k;
  });
  const area = ringArea(ring);
  return [cx / (6 * area), cy / (6 * area)];
}

function build({ id, name, source, key, places, even, detail, tilt = 0, merge = {}, box, within = '' }) {
  let topo = load(source);
  const all = topo.objects[key].geometries.filter((g) => String(g.id).startsWith(within));
  const wanted = Object.keys(places).map((place) => {
    const parts = [place, ...(merge[place] ?? [])].map((n) => all.find((g) => g.properties.name === n));
    if (parts.includes(undefined)) throw new Error(`No outline for ${place}`);
    return { ...mergeArcs(topo, parts), properties: { name: place } };
  });
  topo.objects = { map: { type: 'GeometryCollection', geometries: wanted } };
  topo = simplify(presimplify(topo), detail);

  // Shared borders must move together, so every point exists once.
  const points = new Map();
  const point = ([lon, lat]) => {
    const k = `${lon.toFixed(5)},${lat.toFixed(5)}`;
    if (!points.has(k)) points.set(k, [lon, (-180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))]);
    return points.get(k);
  };
  let shapes = feature(topo, topo.objects.map).features.map((f) => {
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    // Far-off islands and overseas parts would shrink the whole map.
    const inside = polygons.filter((p) => !box || p[0].every(([lon, lat]) => lon > box[0] && lat > box[1] && lon < box[2] && lat < box[3]));
    const rings = inside.map((p) => p[0].slice(0, -1).map(point)).sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)));
    return { name: f.properties.name, short: places[f.properties.name], rings };
  });
  // Drop specks of island, keep the ones that make a place recognisable.
  const biggest = Math.max(...shapes.map((s) => Math.abs(ringArea(s.rings[0]))));
  shapes = shapes.map((s) => ({ ...s, rings: s.rings.filter((r, i) => i === 0 || Math.abs(ringArea(r)) > biggest * 0.008) }));
  const used = [...new Set(shapes.flatMap((s) => s.rings.flat()))];

  // Rubber-sheet cartogram (Dougenik, Chrisman and Niemeyer, 1985).
  const areas = () => shapes.map((s) => Math.abs(ringArea(s.rings[0])));
  const wantedShare = areas().map((a) => a ** even);
  const totalShare = wantedShare.reduce((a, b) => a + b, 0);
  for (let round = 0; round < 40; round++) {
    const now = areas();
    const total = now.reduce((a, b) => a + b, 0);
    const forces = shapes.map((s, i) => {
      const goal = (wantedShare[i] / totalShare) * total;
      return { c: centroid(s.rings[0]), radius: Math.sqrt(now[i] / Math.PI), mass: Math.sqrt(goal / Math.PI) - Math.sqrt(now[i] / Math.PI),
        error: Math.max(goal, now[i]) / Math.min(goal, now[i]) };
    });
    const soften = 0.5 / (1 + forces.reduce((sum, f) => sum + f.error, 0) / forces.length);
    const moves = used.map(([x, y]) => {
      let [mx, my] = [0, 0];
      for (const { c, radius, mass } of forces) {
        const d = Math.hypot(x - c[0], y - c[1]) || 1e-9;
        const push = d > radius ? (mass * radius) / d : mass * (d / radius) ** 2 * (4 - (3 * d) / radius);
        mx += (push * (x - c[0])) / d;
        my += (push * (y - c[1])) / d;
      }
      return [mx * soften, my * soften];
    });
    used.forEach((p, i) => { p[0] += moves[i][0]; p[1] += moves[i][1]; });
  }

  // A long coast that runs diagonally is turned a little, to fill a tall phone screen.
  const [sin, cos] = [Math.sin((-tilt * Math.PI) / 180), Math.cos((-tilt * Math.PI) / 180)];
  for (const p of used) [p[0], p[1]] = [p[0] * cos - p[1] * sin, p[0] * sin + p[1] * cos];

  const xs = used.map((p) => p[0]);
  const ys = used.map((p) => p[1]);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const scale = (WIDTH - 2 * MARGIN) / (Math.max(...xs) - left);
  const place = ([x, y]) => [(x - left) * scale + MARGIN, (y - top) * scale + MARGIN];
  const height = Math.ceil((Math.max(...ys) - top) * scale + 2 * MARGIN);
  const round = (n) => Math.round(n * 10) / 10;

  const regions = shapes.map((s) => {
    const rings = s.rings.map((r) => r.map(place));
    const label = polylabel([rings[0]], 0.2);
    return { name: s.name, short: s.short, x: round(label[0]), y: round(label[1]), room: round(label.distance),
      area: Math.round(Math.abs(ringArea(rings[0]))), rings: rings.map((r) => r.flat().map(round)) };
  });
  // A third of the places is small, a third medium, a third large.
  const order = [...regions].sort((a, b) => a.area - b.area);
  for (const r of regions) {
    r.size = ['small', 'medium', 'large'][Math.floor((order.indexOf(r) / order.length) * 3)];
    delete r.area;
  }
  console.log(name, `400x${height}`, regions.length, 'places;', regions.map((r) => `${r.short} ${r.room}`).join(', '));
  return { id, name, width: WIDTH, height, regions };
}

const maps = MAPS.map(build);
writeFileSync(new URL('../src/maps.js', import.meta.url),
  '// Made by tools/build-maps.mjs. Do not edit by hand.\n' +
  '// Borders: US Census Bureau and Natural Earth, public domain, via us-atlas and world-atlas (ISC licence).\n' +
  `export const MAPS = [\n${maps.map(({ regions, ...m }) => `  { ...${JSON.stringify(m)}, regions: [\n${regions.map((r) => `    ${JSON.stringify(r)},`).join('\n')}\n  ] },`).join('\n')}\n];\n`);
