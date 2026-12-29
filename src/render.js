// Draws a match on a canvas. Only reads the match, never changes it.
import { DOT_GAP, HUMAN, NEUTRAL, ROW_DOTS } from './config.js';
import { AREAS } from './areas.js';
import { sightOf } from './fog.js';
import { mapById } from './map.js';
import { dotsIn, holderOf, troopsIn, turning } from './rules.js';

export const PLAYER_COLORS = ['#4da3ff', '#ff7468', '#ffc94a', '#b993ff'];
export const NEUTRAL_COLOR = '#3b4554';
const SEA = '#11161f';
const INK = '#0d121a';
const TEXT = '#eef2f7';
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const colorOf = (owner) => (owner === NEUTRAL ? NEUTRAL_COLOR : PLAYER_COLORS[owner]);
const ARROWS = { deep: 1, steady: 2, fast: 3 };
// Neutral land has a slightly different gray in each area.
const AREA_GRAYS = ['#3b4554', '#3c4a47', '#48434f'];
const landColor = (region) => (region.owner === NEUTRAL ? AREA_GRAYS[region.area] : colorOf(region.owner));
const PULSE = 0.55; // seconds a capture pulse lasts

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, left: 0, top: 0 };
  let pulses = [];
  let losses = []; // numbers that float up where a bombardment struck
  let clock = 0;
  const outlines = new Map(); // map id -> one Path2D per place

  function fit(match) {
    const { clientWidth: w, clientHeight: h } = canvas;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    const scale = Math.min(w / match.width, h / match.height);
    view = { scale, left: (w - match.width * scale) / 2, top: (h - match.height * scale) / 2 };
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * view.left, dpr * view.top);
  }

  function toMap(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    return { x: (clientX - box.left - view.left) / view.scale, y: (clientY - box.top - view.top) / view.scale };
  }

  /** Turn what happened in the rules into short visual feedback. */
  function notice(events, match) {
    for (const e of events) {
      if (e.type === 'captured') {
        const r = match.regions[e.region];
        pulses.push({ x: r.x, y: r.y, r: r.r, region: r.id, color: colorOf(e.owner), born: clock });
      } else if (e.type === 'bombarded') {
        const r = match.regions[e.region];
        const known = sightOf(match, HUMAN).place(r);
        pulses.push({ x: r.x, y: r.y, r: 6, region: r.id, color: TEXT, born: clock });
        pulses.push({ x: r.x, y: r.y, r: 20, color: colorOf(e.owner), born: clock });
        losses.push({ x: r.x, y: r.y - 24, text: known ? `-${e.lost}` : '-?', born: clock });
      } else if (e.type === 'clash' && sightOf(match, HUMAN).group({ ...e, wait: 0 })) {
        pulses.push({ x: e.x, y: e.y, r: 9, color: TEXT, born: clock });
      }
    }
  }

  function draw(match, drag, half, dt) {
    clock += dt;
    pulses = pulses.filter((p) => clock - p.born < PULSE);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    fit(match);
    // When the match is over, the fog lifts.
    const sight = sightOf(match.status === 'playing' ? match : { ...match, fog: false }, HUMAN);
    drawLand(match, drag, sight);
    drawSupplies(match, sight);
    const turned = drag && drag.march !== null ? turning(match, drag.march, half) : [];
    if (drag) drawAim(match, drag, turned);
    for (const region of match.regions) {
      const walled = region.owner !== NEUTRAL && match.players[region.owner].boost === 'rampart';
      drawNumber(region, places(match)[region.id].short, walled, sight.place(region));
    }
    drawTroops(match, turned, sight);
    for (const p of pulses) {
      const age = (clock - p.born) / PULSE;
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5 * (1 - age) + 1;
      circle(p.x, p.y, p.r + 26 * (1 - (1 - age) ** 2));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    losses = losses.filter((l) => clock - l.born < 1.2);
    for (const l of losses) {
      const age = (clock - l.born) / 1.2;
      ctx.globalAlpha = Math.min(1, 2 - 2 * age);
      number(l.text, l.x, l.y - 14 * age, 20, TEXT, SEA);
      ctx.globalAlpha = 1;
    }
  }

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  /** `edge` surrounds the text, so it stays readable where it sticks out of a small place. */
  function number(value, x, y, size, color, edge) {
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (edge) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = edge;
      ctx.strokeText(value, x, y + size * 0.355);
    }
    ctx.fillStyle = color;
    ctx.fillText(value, x, y + size * 0.355);
  }

  function drawAim(match, drag, turned) {
    const target = drag.target === null ? null : match.regions[drag.target];
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = TEXT;
    ctx.globalAlpha = target ? 0.8 : 0.45;
    if (drag.supply) ctx.setLineDash([2, 9]);
    const starts = [...drag.sources.filter((id) => id !== drag.target).map((id) => match.regions[id]), ...turned.slice(0, 1)];
    for (const from of starts) {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(target ? target.x : drag.x, target ? target.y : drag.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  const places = (match) => mapById(match.mapId).regions;

  function outlinesOf(match) {
    if (!outlines.has(match.mapId)) {
      outlines.set(match.mapId, places(match).map(({ rings }) => {
        const path = new Path2D();
        for (const ring of rings) {
          path.moveTo(ring[0], ring[1]);
          for (let i = 2; i < ring.length; i += 2) path.lineTo(ring[i], ring[i + 1]);
          path.closePath();
        }
        return path;
      }));
    }
    return outlines.get(match.mapId);
  }

  /** Supply lines: small arrowheads gliding from one place to the other. */
  function drawSupplies(match, sight) {
    for (const from of match.regions) {
      if (from.supply === null || !sight.place(from)) continue;
      const to = match.regions[from.supply];
      const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const [dx, dy] = [(to.x - from.x) / d, (to.y - from.y) / d];
      const [first, last] = [from.r * 0.8, d - to.r * 0.8];
      ctx.beginPath();
      for (let at = first + ((clock * 14) % 12); at < Math.max(last, first + 12); at += 12) {
        const [x, y] = [from.x + dx * at, from.y + dy * at];
        ctx.moveTo(x - dx * 4 - dy * 4, y - dy * 4 + dx * 4);
        ctx.lineTo(x, y);
        ctx.lineTo(x - dx * 4 + dy * 4, y - dy * 4 - dx * 4);
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = from.owner === HUMAN ? TEXT : colorOf(from.owner);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawPlaces(regions, paths, sight) {
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = SEA;
    for (const region of regions) {
      const path = paths[region.id];
      ctx.fillStyle = landColor(region);
      ctx.fill(path);
      if (!sight.place(region)) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = SEA;
        ctx.fill(path);
        ctx.globalAlpha = 1;
      }
      const pulse = pulses.findLast((p) => p.region === region.id);
      const flash = pulse ? 1 - (clock - pulse.born) / PULSE : 0;
      if (flash > 0) {
        ctx.globalAlpha = flash * 0.8;
        ctx.fillStyle = '#fff';
        ctx.fill(path);
        ctx.globalAlpha = 1;
      }
      ctx.stroke(path);
    }
  }

  function drawLand(match, drag, sight) {
    const paths = outlinesOf(match);
    ctx.lineJoin = 'round';
    // Area by area, each with a thick edge around it. Held ones come last, with a bright edge.
    const areas = AREAS[match.mapId].map((_, area) => ({ area, held: holderOf(match, area) !== null }))
      .sort((a, b) => a.held - b.held);
    for (const { area, held } of areas) {
      const inside = match.regions.filter((r) => r.area === area);
      ctx.lineWidth = held ? 7 : 6;
      ctx.strokeStyle = held ? TEXT : SEA;
      for (const region of inside) ctx.stroke(paths[region.id]);
      drawPlaces(inside, paths, sight);
    }
    if (!drag) return;
    ctx.strokeStyle = TEXT;
    for (const id of new Set([...drag.sources, drag.target])) {
      if (id === null) continue;
      ctx.lineWidth = id === drag.target ? 4 : 2.5;
      ctx.stroke(paths[id]);
    }
  }

  /** Name, troops, and below them how fast the place grows (one to three arrows) and its limit. */
  function drawNumber(region, short, walled, known) {
    const text = known ? troopsIn(region) : '?';
    const color = region.owner === NEUTRAL || !known ? TEXT : INK;
    const edge = known ? landColor(region) : SEA;
    const size = Math.max(16, Math.min(26, region.r)) * (text > 999 ? 0.68 : text > 99 ? 0.8 : 1);
    const named = region.r >= 21;
    const y = region.y + (named ? 1 : -4);
    number(text, region.x, y, size, color, edge);
    if (named) number(short, region.x + (region.fort ? 7 : 0), y - size * 0.5 - 6, 10, color, edge);
    if (region.fort) drawCastle(region.x - 11, y - size * 0.5 - 6, color, edge);
    drawTraits(region, y + size * 0.36 + 7, color, edge, walled);
  }

  function drawCastle(x, y, color, edge) {
    ctx.beginPath();
    [[-6, 5], [-6, -5], [-3.4, -5], [-3.4, -2.6], [-1.3, -2.6], [-1.3, -5], [1.3, -5], [1.3, -2.6], [3.4, -2.6], [3.4, -5], [6, -5], [6, 5], [1.6, 5], [1.6, 1.5], [-1.6, 1.5], [-1.6, 5]]
      .forEach(([dx, dy], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)));
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = edge;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawTraits(region, y, color, edge, walled) {
    const arrows = ARROWS[region.kind];
    ctx.font = `700 10px ${FONT}`;
    const textWidth = ctx.measureText(region.cap).width;
    let x = region.x - (arrows * 5 + 2 + textWidth + (walled ? 10 : 0)) / 2;
    ctx.beginPath();
    for (let i = 0; i < arrows; i++, x += 5) {
      ctx.moveTo(x, y + 3);
      ctx.lineTo(x + 2.2, y - 3);
      ctx.lineTo(x + 4.4, y + 3);
      ctx.closePath();
    }
    if (walled) { // a small shield: this place has the Rampart boost
      const s = x + 2 + textWidth + 3;
      ctx.moveTo(s, y - 3.5);
      ctx.lineTo(s + 7, y - 3.5);
      ctx.lineTo(s + 7, y);
      ctx.quadraticCurveTo(s + 6.5, y + 3, s + 3.5, y + 4.5);
      ctx.quadraticCurveTo(s + 0.5, y + 3, s, y);
      ctx.closePath();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = edge;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    number(region.cap, x + 2 + textWidth / 2, y, 10, color, edge);
  }

  /** Each row of a march is a line of soldiers side by side, at most 4, so big armies stay narrow; the count of those on the road walks in front. */
  function drawTroops(match, turned, sight) {
    const fronts = new Map();
    for (const group of match.groups) {
      if (group.wait > 0) continue; // still at home, and still in that region's number
      if (!sight.group(group)) continue;
      const march = fronts.get(group.march);
      if (march) {
        march.total += group.count;
        if (group.left < march.group.left) march.group = group;
      }
      else fronts.set(group.march, { group, total: group.count });
      const dots = dotsIn(group.count);
      ctx.beginPath();
      for (let i = 0; i < dots; i++) {
        const side = (i - (dots - 1) / 2) * DOT_GAP;
        const [x, y] = [group.x - group.dy * side, group.y + group.dx * side];
        ctx.moveTo(x + 2.9, y);
        ctx.arc(x, y, 2.9, 0, Math.PI * 2);
      }
      ctx.strokeStyle = turned.includes(group) ? TEXT : INK; // light up those about to turn
      ctx.lineWidth = turned.includes(group) ? 4 : 2.4;
      ctx.stroke();
      ctx.fillStyle = colorOf(group.owner);
      ctx.fill();
    }
    for (const { group, total } of fronts.values()) {
      if (group.supply && total <= ROW_DOTS) continue; // the soldiers themselves show how many
      const x = group.x + group.dx * 15;
      const y = group.y + group.dy * 15;
      const width = total > 999 ? 38 : total > 99 ? 30 : total > 9 ? 23 : 17;
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 9, width, 18, 9);
      ctx.fillStyle = INK;
      ctx.fill();
      number(total, x, y, 14, colorOf(group.owner));
    }
  }

  return { draw, fit, toMap, notice, reset: () => { pulses = []; losses = []; } };
}
