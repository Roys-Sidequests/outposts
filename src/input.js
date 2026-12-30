// One-thumb dragging. Turns touches into orders and nothing else.
import { HUMAN } from './config.js';
import { regionAt } from './shapes.js';

const HOLD = 400; // milliseconds a finger has to rest on a place to start a supply line
const GRIP = 20; // map units: how close to marching troops a finger has to be to pick them up

export function createInput(canvas, { toMap, getMatch, isActive, onSend, isAiming, onShot, onTurn, onSupply, onHold }) {
  let drag = null; // { pointer, sources: [ids], march: id|null, supply: held long enough for a supply line, target: id|null, x, y }

  /** Own regions the finger crossed between two readings, in order. A quick swipe must not skip any.
   *  Only the middle of a place counts, so you can pass over a corner of one without picking it. */
  function crossed(regions, a, b) {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const length2 = dx * dx + dy * dy || 1;
    return regions
      .filter((r) => r.owner === HUMAN)
      .map((r) => {
        const t = Math.max(0, Math.min(1, ((r.x - a.x) * dx + (r.y - a.y) * dy) / length2));
        return { id: r.id, t, hit: Math.hypot(a.x + dx * t - r.x, a.y + dy * t - r.y) <= r.r };
      })
      .filter((c) => c.hit)
      .sort((c, d) => c.t - d.t)
      .map((c) => c.id);
  }

  /** Our own troops on the road under the finger. The middle of our own places comes first. */
  function marchAt(match, p, place) {
    if (place?.owner === HUMAN && Math.hypot(place.x - p.x, place.y - p.y) < place.r * 0.7) return null;
    let [best, bestDistance] = [null, GRIP];
    for (const g of match.groups) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (g.owner === HUMAN && g.wait === 0 && d < bestDistance) [best, bestDistance] = [g.march, d];
    }
    return best;
  }

  let holdTimer = 0;
  let start = null; // where the finger came down, on the screen
  const still = (event) => Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10;

  function follow(event) {
    const { regions } = getMatch();
    const p = toMap(event.clientX, event.clientY);
    if (drag.march !== null || drag.supply) {
      Object.assign(drag, p, { target: regionAt(getMatch(), p)?.id ?? null });
      return;
    }
    if (!drag.moved && still(event)) return; // a resting finger is never perfectly quiet
    drag.moved = true;
    clearTimeout(holdTimer);
    for (const id of crossed(regions, drag, p)) if (!drag.sources.includes(id)) drag.sources.push(id);
    const over = regionAt(getMatch(), p);
    Object.assign(drag, p, { target: over && !(drag.sources.length === 1 && over.id === drag.sources[0]) ? over.id : null });
  }

  function end() {
    clearTimeout(holdTimer);
    if (drag?.supply) onHold(false);
    drag = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (drag || !isActive()) return;
    const p = toMap(event.clientX, event.clientY);
    if (isAiming()) { // the Bombard button is on: this tap picks its target
      const over = regionAt(getMatch(), p);
      onShot(over ? over.id : null);
      return;
    }
    const place = regionAt(getMatch(), p);
    const march = marchAt(getMatch(), p, place);
    if (march === null && place?.owner !== HUMAN) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, sources: march === null ? [place.id] : [], march, supply: false, moved: false, target: null, ...p };
    start = { x: event.clientX, y: event.clientY };
    clearTimeout(holdTimer);
    if (march === null) {
      holdTimer = setTimeout(() => {
        if (!drag || !isActive()) return;
        drag.supply = true;
        onHold(true);
      }, HOLD);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.pointer === event.pointerId) follow(event);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    follow(event);
    const { sources, march, supply, target } = drag;
    end();
    if (target === null || !isActive()) return;
    // A supply line links own places. Let go anywhere else after holding, and it is an ordinary attack.
    if (supply && getMatch().regions[target].owner === HUMAN) onSupply(sources[0], target);
    else if (march === null) onSend(sources, target);
    else onTurn(march, target);
  });
  const cancel = (event) => { if (drag?.pointer === event.pointerId) end(); };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);

  // Keep Safari from scrolling, zooming or showing the magnifier.
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  // The menus may scroll when they do not fit.
  document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('#start, #paused, #stats')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  return {
    /** The drag to show, without regions lost to a rival since they were picked. */
    current() {
      if (!drag) return null;
      if (drag.march !== null && !getMatch().groups.some((g) => g.march === drag.march)) drag = null; // they arrived or fell
      if (!drag) return null;
      drag.sources = drag.sources.filter((id) => getMatch().regions[id].owner === HUMAN);
      if (!drag.sources.length && drag.march === null) end(); // everything picked was lost
      return drag;
    },
    cancel() { if (drag) end(); },
  };
}
