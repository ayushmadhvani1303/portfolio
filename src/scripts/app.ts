import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { initCursor, initMagnetic } from './ui/cursor';
import { initPlayers } from './ui/player';
import { initForm } from './ui/form';
import { webglAvailable } from './gl/detect';

gsap.registerPlugin(ScrollTrigger, SplitText);
const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = () => window.matchMedia('(pointer: fine)').matches;

let lenis: Lenis | null = null;
let cleanups: Array<() => void> = [];
const cursorOff = initCursor();
void cursorOff;

function initScroll() {
  if (reduce()) return;
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (t: number) => lenis?.raf(t * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  cleanups.push(() => { gsap.ticker.remove(tick); lenis?.destroy(); lenis = null; });
}

function initReveals(delay = 0) {
  if (reduce()) return;
  document.documentElement.classList.add('motion');
  document.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
    const split = SplitText.create(el, { type: 'lines,words', mask: 'lines', autoSplit: true,
      onSplit: (self) => gsap.from(self.words, { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.04, delay: el.closest('[data-hero]') ? delay : 0,
        scrollTrigger: el.closest('[data-hero]') ? undefined : { trigger: el, start: 'top 85%', once: true } }) });
    cleanups.push(() => split.revert());
  });
  gsap.utils.toArray<HTMLElement>('[data-fade]').forEach((el, i) => {
    gsap.from(el, { opacity: 0, y: 16, duration: 1, ease: 'power3.out', delay: delay + 0.4 + i * 0.08 });
  });
  gsap.utils.toArray<HTMLElement>('.tile, .shot, [data-reveal]').forEach((el) => {
    gsap.from(el, { clipPath: 'inset(14% 0% 14% 0%)', duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}

async function runLoader(progress: Promise<unknown> | null, set?: (fn: (p: number) => void) => void) {
  const el = document.querySelector<HTMLElement>('[data-loader]');
  if (!el) return 0;
  const seen = sessionStorage.getItem('am-loaded');
  if (seen || reduce()) { el.remove(); return 0; }
  const count = el.querySelector<HTMLElement>('[data-loader-count]')!;
  const shown = { v: 0 }; let target = 0;
  set?.((p) => (target = p * 100));
  const ticker = () => { shown.v += (target - shown.v) * 0.12; count.textContent = String(Math.round(shown.v)); };
  gsap.ticker.add(ticker);
  const minTime = new Promise((r) => setTimeout(r, 1200));
  await Promise.race([Promise.all([progress, minTime]), new Promise((r) => setTimeout(r, 7000))]);
  target = 100;
  await new Promise((r) => setTimeout(r, 350));
  gsap.ticker.remove(ticker);
  count.textContent = '100';
  sessionStorage.setItem('am-loaded', '1');
  await gsap.to(el, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' });
  el.remove();
  return 0.1;
}

async function initHome() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-stage]');
  if (!canvas) return false;
  const gl = webglAvailable() && !reduce();
  let onProgress: (p: number) => void = () => {};
  let stagePromise: Promise<unknown> | null = null;
  if (gl) {
    const { initStage } = await import('./gl/stage');
    stagePromise = initStage(canvas, (p) => onProgress(p)).then((stage) => {
      document.documentElement.classList.add('has-stage');
      const hero = document.querySelector<HTMLElement>('[data-hero]')!;
      const story = document.querySelector<HTMLElement>('[data-story]')!;
      const move = (e: PointerEvent) => {
        if (fine()) stage.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
        stage.lens(e.clientX, e.clientY);
      };
      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointerdown', move, { passive: true });
      const chapters = [...story.querySelectorAll<HTMLElement>('[data-chapter]')];
      const st1 = ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onUpdate: (s) => stage.setHero(s.progress) });
      const st2 = ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: (s) => {
        stage.setStory(s.progress);
        const i = s.progress < 0.25 ? 0 : s.progress < 0.71 ? 1 : 2;
        chapters.forEach((c, j) => c.classList.toggle('is-active', j === i));
      } });
      const st3 = ScrollTrigger.create({ trigger: story, start: 'bottom bottom', end: 'bottom top', onUpdate: (s) => { canvas.style.opacity = String(1 - s.progress); },
        onLeave: () => stage.pause(), onEnterBack: () => stage.resume() });
      chapters[0]?.classList.add('is-active');
      cleanups.push(() => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move); st1.kill(); st2.kill(); st3.kill(); stage.dispose(); document.documentElement.classList.remove('has-stage'); });
    }).catch((err) => { console.warn('3D stage unavailable, showing renders instead', err); document.documentElement.classList.remove('gl'); ScrollTrigger.refresh(); });
  }
  const delay = await runLoader(stagePromise, (fn) => (onProgress = fn));
  initReveals(delay);

  // WebGL gallery over the work grid (desktop only: touch screens keep plain images).
  const imgs = [...document.querySelectorAll<HTMLImageElement>('[data-gl-img]')];
  if (gl && fine() && imgs.length) {
    const { initGallery } = await import('./gl/gallery');
    const glCanvas = document.createElement('canvas');
    glCanvas.className = 'gl-gallery'; glCanvas.setAttribute('aria-hidden', 'true');
    document.body.append(glCanvas);
    const g = initGallery(glCanvas, imgs, () => lenis?.velocity ?? 0);
    const st = ScrollTrigger.create({ trigger: '#work', start: 'top bottom', end: 'bottom top', onToggle: (s) => g.setVisible(s.isActive) });
    cleanups.push(() => { st.kill(); g.dispose(); glCanvas.remove(); });
  }
  return true;
}

async function initCase() {
  const viewer = document.querySelector<HTMLElement>('[data-viewer]');
  if (viewer && webglAvailable()) {
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const { initViewer } = await import('./gl/viewer');
      try { cleanups.push(await initViewer(viewer)); } catch (err) { console.warn('viewer failed', err); viewer.classList.add('is-failed'); }
    }, { rootMargin: '300px' });
    io.observe(viewer);
    cleanups.push(() => io.disconnect());
  }
  initReveals(0);
}

async function boot() {
  initScroll();
  cleanups.push(initMagnetic(), initPlayers(reduce()));
  initForm();
  const home = await initHome();
  if (!home) await initCase();
  ScrollTrigger.refresh();
}

function teardown() {
  cleanups.forEach((f) => { try { f(); } catch {} });
  cleanups = [];
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.globalTimeline.clear();
}

// The router swaps <html> attributes on navigation: restore the capability classes.
function flagCapabilities() {
  const d = document.documentElement;
  d.classList.add('js');
  if (webglAvailable() && !reduce()) d.classList.add('gl');
  if (fine()) d.classList.add('has-cursor');
}
document.addEventListener('astro:after-swap', flagCapabilities);
document.addEventListener('astro:page-load', boot);
document.addEventListener('astro:before-swap', teardown);
