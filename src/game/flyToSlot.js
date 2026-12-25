/** A list is much higher than one of its slots, above all beside the picture. */
const SLOT_PX = 56;

/**
 * A find flies from the scene to its slot in the list (skipped with reduced motion).
 * `from` and `target` are screen rectangles; the target can also be the whole list. `flyers` collects running animations, so that a scene can cancel them.
 */
export function flyToSlot(node, from, target, flyers) {
  if (!target || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const { left, top, width, height } = from;
  node.classList.add('glimmer-flyer');
  Object.assign(node.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  document.body.appendChild(node);
  const slot = Math.min(target.height, SLOT_PX);
  const dx = target.left + slot * 0.55 - (left + width / 2);
  const dy = target.top + target.height / 2 - (top + height / 2);
  const s = Math.min(1, (slot * 0.8) / Math.max(width, height));
  // A find right above its slot (the Cabinet's winding key) would only sink a little: it hops higher and grows more,
  // so the player still sees it leave the picture.
  const near = Math.max(0, 1 - Math.hypot(dx, dy) / 260);
  const anim = node.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.35}px, ${dy * 0.2 - 40 - 90 * near}px) scale(${Math.max(s, 1.15 + 0.3 * near)})`, opacity: 1, offset: 0.35 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.9 },
  ], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' });
  flyers.add(anim);
  const remove = () => {
    flyers.delete(anim);
    node.remove();
  };
  anim.onfinish = remove;
  anim.oncancel = remove;
}
