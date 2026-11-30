export function mountCardGlow(pointerMotion: MediaQueryList) {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-glass]')];
  if (!cards.length) return;
  const lit = new Set<HTMLElement>();
  let frame = 0;
  let pointer: { x: number; y: number } | undefined;

  // Preserve the last glow origin while the opacity fades.
  const clear = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = undefined;
    for (const card of lit) card.style.removeProperty('--glow-strength');
    lit.clear();
  };

  const schedule = () => {
    if (!pointer || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!pointer) return;

      const { x, y } = pointer;
      const reach = 88;
      // Read all geometry first so style writes cannot trigger repeated layout.
      const nearby = cards.flatMap((card) => {
        const rect = card.getBoundingClientRect();
        const dx = Math.max(0, rect.left - x, x - rect.right);
        const dy = Math.max(0, rect.top - y, y - rect.bottom);
        const distance = Math.hypot(dx, dy);
        return distance < reach ? [{ card, rect, strength: 1 - distance / reach }] : [];
      });
      const current = new Set<HTMLElement>();

      for (const { card, rect, strength } of nearby) {
        current.add(card);
        card.style.setProperty('--glow-x', `${x - rect.left}px`);
        card.style.setProperty('--glow-y', `${y - rect.top}px`);
        card.style.setProperty('--glow-strength', strength.toFixed(2));
      }
      for (const card of lit) {
        if (!current.has(card)) card.style.removeProperty('--glow-strength');
      }
      lit.clear();
      for (const card of current) lit.add(card);
    });
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (!pointerMotion.matches || event.pointerType !== 'mouse') return;

      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    },
    { passive: true }
  );
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', clear);
  window.addEventListener('blur', clear);
  document.documentElement.addEventListener('pointerleave', clear);
  pointerMotion.addEventListener('change', clear);
}
