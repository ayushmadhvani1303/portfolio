// A two-part cursor: a dot that tracks exactly and a ring that trails, with a label on links that open work.
export function initCursor() {
  if (!window.matchMedia('(pointer: fine)').matches) return () => {};
  const el = document.createElement('div');
  el.className = 'cursor';
  el.innerHTML = '<span class="cursor__dot"></span><span class="cursor__ring"><span class="cursor__label"></span></span>';
  document.body.append(el);
  const dot = el.querySelector<HTMLElement>('.cursor__dot')!, ring = el.querySelector<HTMLElement>('.cursor__ring')!, label = el.querySelector<HTMLElement>('.cursor__label')!;
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0;
  const move = (e: PointerEvent) => {
    x = e.clientX; y = e.clientY;
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const t = (e.target as Element).closest<HTMLElement>('[data-cursor], a, button');
    el.classList.toggle('is-link', !!t);
    const text = t?.dataset.cursor ?? '';
    label.textContent = text; el.classList.toggle('is-label', !!text);
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const tick = () => {
    rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(tick) : 0;
  };
  const leave = () => el.classList.add('is-out'), enter = () => el.classList.remove('is-out');
  window.addEventListener('pointermove', move);
  document.addEventListener('pointerleave', leave); document.addEventListener('pointerenter', enter);
  document.documentElement.classList.add('has-cursor');
  return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); document.removeEventListener('pointerenter', enter); el.remove(); document.documentElement.classList.remove('has-cursor'); };
}

// Buttons lean toward the cursor.
export function initMagnetic() {
  if (!window.matchMedia('(pointer: fine)').matches) return () => {};
  const els = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];
  const off: Array<() => void> = [];
  els.forEach((el) => {
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    };
    const reset = () => (el.style.transform = '');
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', reset);
    off.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', reset); });
  });
  return () => off.forEach((f) => f());
}
