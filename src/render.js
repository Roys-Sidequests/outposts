// Draws a match on a canvas. Only reads the match, never changes it.
import { NEUTRAL } from './config.js';
import { mapById } from './map.js';
import { troopsIn } from './rules.js';

export const PLAYER_COLORS = ['#4da3ff', '#ff7468', '#ffc94a', '#b993ff'];
export const NEUTRAL_COLOR = '#3b4554';
const SEA = '#11161f';
const INK = '#0d121a';
const TEXT = '#eef2f7';
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const colorOf = (owner) => (owner === NEUTRAL ? NEUTRAL_COLOR : PLAYER_COLORS[owner]);
const PULSE = 0.55; // seconds a capture pulse lasts

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, left: 0, top: 0 };
  let pulses = [];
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
      } else if (e.type === 'clash') {
        pulses.push({ x: e.x, y: e.y, r: 9, color: TEXT, born: clock });
      }
    }
  }

  function draw(match, drag, dt) {
    clock += dt;
    pulses = pulses.filter((p) => clock - p.born < PULSE);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    fit(match);
    drawLand(match, drag);
    if (drag) drawAim(match, drag);
    for (const region of match.regions) drawNumber(region, places(match)[region.id].short);
    drawTroops(match);
    for (const p of pulses) {
      const age = (clock - p.born) / PULSE;
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5 * (1 - age) + 1;
      circle(p.x, p.y, p.r + 26 * (1 - (1 - age) ** 2));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function number(value, x, y, size, color) {
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y + size * 0.355);
  }

  function drawAim(match, drag) {
    const target = drag.target === null ? null : match.regions[drag.target];
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = TEXT;
    ctx.globalAlpha = target ? 0.8 : 0.45;
    for (const id of drag.sources) {
      if (id === drag.target) continue;
      const from = match.regions[id];
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(target ? target.x : drag.x, target ? target.y : drag.y);
      ctx.stroke();
    }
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

  function drawLand(match, drag) {
    const paths = outlinesOf(match);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = SEA;
    for (const region of match.regions) {
      const path = paths[region.id];
      ctx.fillStyle = colorOf(region.owner);
      ctx.fill(path);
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
    if (!drag) return;
    ctx.strokeStyle = TEXT;
    for (const id of new Set([...drag.sources, drag.target])) {
      if (id === null) continue;
      ctx.lineWidth = id === drag.target ? 4 : 2.5;
      ctx.stroke(paths[id]);
    }
  }

  function drawNumber(region, short) {
    const text = troopsIn(region);
    const color = region.owner === NEUTRAL ? TEXT : INK;
    const size = Math.max(16, Math.min(28, region.r)) * (text > 99 ? 0.8 : 1);
    const named = region.r >= 19;
    number(text, region.x, region.y + (named ? size * 0.22 : 0), size, color);
    if (named) number(short, region.x, region.y - size * 0.62, 10, color);
  }

  /** Each row of a march is a line of soldiers side by side; the count of those on the road walks in front. */
  function drawTroops(match) {
    const fronts = new Map();
    for (const group of match.groups) {
      if (group.wait > 0) continue; // still at home, and still in that region's number
      const march = fronts.get(group.march);
      if (march) march.total += group.count;
      else fronts.set(group.march, { group, total: group.count });
      const gap = Math.min(6.5, 82 / Math.max(1, group.count - 1));
      const size = Math.max(1.5, Math.min(2.9, gap * 0.45));
      ctx.beginPath();
      for (let i = 0; i < group.count; i++) {
        const side = (i - (group.count - 1) / 2) * gap;
        const [x, y] = [group.x - group.dy * side, group.y + group.dx * side];
        ctx.moveTo(x + size, y);
        ctx.arc(x, y, size, 0, Math.PI * 2);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = gap > 5 ? 2.4 : 1; // fuller rows need thinner outlines to stay separate soldiers
      ctx.stroke();
      ctx.fillStyle = colorOf(group.owner);
      ctx.fill();
    }
    for (const { group, total } of fronts.values()) {
      const x = group.x + group.dx * 15;
      const y = group.y + group.dy * 15;
      const width = total > 99 ? 30 : total > 9 ? 23 : 17;
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 9, width, 18, 9);
      ctx.fillStyle = INK;
      ctx.fill();
      number(total, x, y, 14, colorOf(group.owner));
    }
  }

  return { draw, fit, toMap, notice, reset: () => { pulses = []; } };
}
