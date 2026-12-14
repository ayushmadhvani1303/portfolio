// Custom reel player: plays when on screen, tap to pause, scrub bar, sound toggle.
export function initPlayers(reduce: boolean) {
  const off: Array<() => void> = [];
  document.querySelectorAll<HTMLElement>('[data-player]').forEach((root) => {
    const v = root.querySelector('video')!;
    const play = root.querySelector<HTMLButtonElement>('[data-play]')!;
    const mute = root.querySelector<HTMLButtonElement>('[data-mute]')!;
    const track = root.querySelector<HTMLElement>('[data-track]')!;
    const fill = root.querySelector<HTMLElement>('[data-fill]')!;
    let userPaused = false;
    const sync = () => { play.textContent = v.paused ? 'Play' : 'Pause'; play.setAttribute('aria-label', v.paused ? 'Play' : 'Pause'); };
    const toggle = () => { if (v.paused) { userPaused = false; v.preload = 'auto'; v.play().catch(() => {}); } else { userPaused = true; v.pause(); } };
    play.addEventListener('click', toggle);
    v.addEventListener('click', toggle);
    v.addEventListener('play', sync); v.addEventListener('pause', sync);
    v.addEventListener('timeupdate', () => {
      const p = v.duration ? (v.currentTime / v.duration) * 100 : 0;
      fill.style.transform = `scaleX(${p / 100})`; track.setAttribute('aria-valuenow', String(Math.round(p)));
    });
    const seek = (clientX: number) => { const r = track.getBoundingClientRect(); if (v.duration) v.currentTime = Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * v.duration; };
    track.addEventListener('pointerdown', (e) => { seek(e.clientX); track.setPointerCapture(e.pointerId); });
    track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) seek(e.clientX); });
    track.addEventListener('keydown', (e) => { if (!v.duration) return; if (e.key === 'ArrowRight') v.currentTime += 1; if (e.key === 'ArrowLeft') v.currentTime -= 1; });
    mute.addEventListener('click', () => { v.muted = !v.muted; mute.setAttribute('aria-pressed', String(!v.muted)); mute.textContent = v.muted ? 'Sound on' : 'Sound off'; if (!v.muted && v.paused) toggle(); });
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !reduce && !userPaused) { v.preload = 'auto'; v.play().catch(() => {}); } else if (!e.isIntersecting) v.pause(); }, { threshold: 0.4 });
    io.observe(root);
    off.push(() => { io.disconnect(); v.pause(); });
  });
  return () => off.forEach((f) => f());
}
