// One-thumb dragging. Turns touches into "send" commands and nothing else.
import { HUMAN } from './config.js';
import { regionAt } from './shapes.js';

export function createInput(canvas, { toMap, getMatch, isActive, onSend, isAiming, onShot }) {
  let drag = null; // { pointer, sources: [ids], target: id|null, x, y }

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

  function follow(event) {
    const { regions } = getMatch();
    const p = toMap(event.clientX, event.clientY);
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
    if (start?.owner !== HUMAN) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, sources: [start.id], target: null, ...p };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.pointer === event.pointerId) follow(event);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    follow(event);
    const { sources, target } = drag;
    drag = null;
    if (target !== null && isActive()) onSend(sources, target);
  });
  const cancel = (event) => { if (drag?.pointer === event.pointerId) drag = null; };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);

  // Keep Safari from scrolling, zooming or showing the magnifier.
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  return {
    /** The drag to show, without regions lost to a rival since they were picked. */
    current() {
      if (!drag) return null;
      drag.sources = drag.sources.filter((id) => getMatch().regions[id].owner === HUMAN);
      return drag;
    },
    cancel() { drag = null; },
  };
}
