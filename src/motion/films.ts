import { gsap } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { motion } from './store';

/**
 * Vidéos des projets ([data-film]) : une seule joue à la fois, celle qu'on survole ou, à défaut, la plus proche du
 * centre de l'écran ; les autres se figent. À deux vidéos en même temps, le défilement perd des images.
 * Mouvement réduit : l'affiche suffit.
 */
export function initFilms(): () => void {
  const films = Array.from(document.querySelectorAll<HTMLVideoElement>('[data-film]'));
  if (!films.length || prefersReducedMotion()) return () => {};
  const visible = new Set<HTMLVideoElement>();
  const io = new IntersectionObserver((entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      const film = target as HTMLVideoElement;
      if (isIntersecting) visible.add(film);
      else visible.delete(film);
    }),
  );
  films.forEach((f) => {
    f.muted = true;
    io.observe(f);
  });

  /** Distance au centre de l'écran ; au survol, elle devient nulle */
  const distance = (f: HTMLVideoElement) => {
    const r = f.getBoundingClientRect();
    const { x, y, active } = motion.mouse;
    if (active && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return -1;
    return Math.hypot(r.left + r.width / 2 - window.innerWidth / 2, r.top + r.height / 2 - window.innerHeight / 2);
  };
  let playing: HTMLVideoElement | null = null;
  let since = 1;
  const tick = () => {
    since += motion.dt;
    if (since < 0.2) return;
    since = 0;
    let best: HTMLVideoElement | null = null;
    let least = Infinity;
    visible.forEach((f) => {
      const d = distance(f);
      if (d < least) [best, least] = [f, d];
    });
    if (best === playing) return;
    playing?.pause();
    playing = best;
    (best as HTMLVideoElement | null)?.play().catch(() => {});
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    io.disconnect();
    films.forEach((f) => f.pause());
  };
}
