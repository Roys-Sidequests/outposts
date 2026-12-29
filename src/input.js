// One-thumb dragging. Turns touches into orders and nothing else.
import { HUMAN } from './config.js';
import { regionAt } from './shapes.js';

const GRIP = 20; // map units: how close to marching troops a finger has to be to pick them up

export function createInput(canvas, { toMap, getMatch, isActive, onSend, isAiming, onShot, onTurn }) {
  let drag = null; // { pointer, sources: [ids], march: id|null, target: id|null, x, y }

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

  function follow(event) {
    const { regions } = getMatch();
    const p = toMap(event.clientX, event.clientY);
    if (drag.march !== null) {
      Object.assign(drag, p, { target: regionAt(getMatch(), p)?.id ?? null });
      return;
    }
    for (const id of crossed(regions, drag, p)) if (!drag.sources.includes(id)) drag.sources.push(id);
    const over = regionAt(getMatch(), p);
    Object.assign(drag, p, { target: over && !(drag.sources.length === 1 && over.id === drag.sources[0]) ? over.id : null });
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (drag || !isActive()) return;
    const p = toMap(event.clientX, event.clientY);
    if (isAiming()) { // the Bombard button is on: this tap picks its target
      const over = regionAt(getMatch(), p);
      onShot(over ? over.id : null);
      return;
    }
    const start = regionAt(getMatch(), p);
    const march = marchAt(getMatch(), p, start);
    if (march === null && start?.owner !== HUMAN) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, sources: march === null ? [start.id] : [], march, target: null, ...p };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.pointer === event.pointerId) follow(event);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    follow(event);
    const { sources, march, target } = drag;
    drag = null;
    if (target === null || !isActive()) return;
    if (march === null) onSend(sources, target);
    else onTurn(march, target);
  });
  const cancel = (event) => { if (drag?.pointer === event.pointerId) drag = null; };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);

  // Keep Safari from scrolling, zooming or showing the magnifier.
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  // The start screen may scroll when it does not fit.
  document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('#start')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  return {
    /** The drag to show, without regions lost to a rival since they were picked. */
    current() {
      if (!drag) return null;
      if (drag.march !== null && !getMatch().groups.some((g) => g.march === drag.march)) drag = null; // they arrived or fell
      if (!drag) return null;
      drag.sources = drag.sources.filter((id) => getMatch().regions[id].owner === HUMAN);
      return drag;
    },
    cancel() { drag = null; },
  };
}
