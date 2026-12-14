import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(pointer: fine)').matches;

// Hero: the visitor moves the key light over the bottle.
const hero = document.querySelector<HTMLElement>('[data-light]');
if (hero) {
  hero.classList.add('is-live');
  if (reduce) {
    hero.classList.add('is-static');
  } else if (fine) {
    let x = 0.5, y = 0.35, tx = x, ty = y, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      hero.style.setProperty('--lx', `${(x * 100).toFixed(2)}%`);
      hero.style.setProperty('--ly', `${(y * 100).toFixed(2)}%`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  } else {
    hero.classList.add('is-sweep');
  }
}

// Videos play only while on screen.
const vids = document.querySelectorAll<HTMLVideoElement>('video[data-autoplay]');
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const v = e.target as HTMLVideoElement;
    if (e.isIntersecting && !reduce) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
  }
}, { threshold: 0.35 });
vids.forEach((v) => io.observe(v));
document.querySelectorAll<HTMLButtonElement>('[data-sound]').forEach((b) => {
  const v = b.parentElement?.querySelector('video');
  b.addEventListener('click', () => {
    if (!v) return;
    v.muted = !v.muted; if (!v.muted) v.play().catch(() => {});
    b.setAttribute('aria-pressed', String(!v.muted));
    b.textContent = v.muted ? 'Sound on' : 'Sound off';
  });
});

// Contact form: posts in place, falls back to email.
const form = document.querySelector<HTMLFormElement>('[data-form]');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('.form__status')!;
    const key = (form.querySelector('[name=access_key]') as HTMLInputElement).value;
    if (key === 'WEB3FORMS_KEY') { status.textContent = 'The form is not connected yet. Please email me directly.'; return; }
    status.textContent = 'Sending…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error();
      form.reset(); status.textContent = 'Thank you. I will reply within two days.';
    } catch { status.textContent = 'That did not send. Please email me directly.'; }
  });
}

if (!reduce) {
  const lenis = new Lenis({ lerp: 0.1 });
  gsap.registerPlugin(ScrollTrigger);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // One reveal: a slow mask wipe on images. Content stays visible without JS.
  document.documentElement.classList.add('js-reveal');
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(12% 0% 12% 0%)', opacity: 0.001 }, {
      clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 1.2, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
}
