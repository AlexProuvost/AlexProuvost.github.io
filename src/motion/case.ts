import { drawFrames, sizeFrames } from './frames';
import { gsap } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { motion } from './store';

/**
 * Captures des études de cas.
 *  - Téléphones ([data-case-fan]) : rangés derrière le premier, ils glissent à leur place.
 *  - Écran d'ordinateur ([data-case-grow]) : la fenêtre grandit jusqu'à toucher les deux bords de la page.
 *  - Sur un téléphone ([data-case-hand]) : la version téléphone du site grandit au milieu de ses cadres.
 */
export function initCase(): () => void {
  if (prefersReducedMotion()) return () => {};
  const mm = gsap.matchMedia();
  mm.add('(min-width: 861px)', () => {
    document.querySelectorAll<HTMLElement>('[data-case-fan]').forEach((fan) => {
      const [left, mid, right] = Array.from(fan.children) as HTMLElement[];
      const step = () => mid.offsetLeft - left.offsetLeft;
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: fan, start: 'top 92%', end: 'top 18%', scrub: 0.4, invalidateOnRefresh: true },
      });
      tl.fromTo(left, { x: step, y: 90, scale: 0.86 }, { x: 0, y: 0, scale: 1 }, 0);
      tl.fromTo(mid, { scale: 1.12 }, { scale: 1 }, 0);
      tl.fromTo(right, { x: () => -step(), y: 90, scale: 0.86 }, { x: 0, y: 0, scale: 1 }, 0);
    });
    document.querySelectorAll<HTMLElement>('[data-case-grow]').forEach((el) => {
      gsap.fromTo(
        el,
        { scale: 0.5 },
        {
          scale: 1,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 8%', scrub: 0.4 },
        },
      );
    });
  });
  // Autour de la fenêtre (ou du téléphone du milieu), les cadres de toutes ses tailles
  const surround = (selector: string) => {
    const cleanups = Array.from(document.querySelectorAll<HTMLElement>('[data-case-window]')).map((box) => {
      const canvas = box.querySelector<HTMLCanvasElement>('[data-case-frames]')!;
      const win = box.querySelector<HTMLElement>(selector);
      if (!win) return () => {};
      const color = getComputedStyle(box).getPropertyValue('--p-line').trim();
      const round = win.matches('[data-case-grow]') ? 0 : parseFloat(getComputedStyle(win).borderRadius) || 0;
      let W = 0;
      let H = 0;
      let phase = 0;
      let visible = false;
      const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      io.observe(box);
      const ro = new ResizeObserver(() => {
        W = box.clientWidth;
        H = box.clientHeight;
        sizeFrames(canvas, W, H);
      });
      ro.observe(box);
      const tick = () => {
        if (!visible || document.hidden) return;
        const b = box.getBoundingClientRect();
        const r = win.getBoundingClientRect();
        phase += motion.dt * (0.35 + Math.abs(motion.velocity) * 0.02);
        drawFrames(canvas, { x: r.x - b.x, y: r.y - b.y, w: r.width, h: r.height, r: round }, W, H, color, phase);
      };
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        io.disconnect();
        ro.disconnect();
      };
    });
    return () => cleanups.forEach((fn) => fn());
  };
  mm.add('(min-width: 861px)', () => surround('[data-case-grow], [data-case-fan] > :nth-child(2)'));
  // Téléphone : sa version téléphone grandit au milieu de ses cadres
  mm.add('(max-width: 720px)', () => {
    document.querySelectorAll<HTMLElement>('[data-case-hand]').forEach((el) => {
      gsap.fromTo(
        el,
        { scale: 0.62 },
        { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 100%', end: 'top 14%', scrub: 0.3 } },
      );
    });
    return surround('[data-case-hand]');
  });
  // Tablette : la capture, plus large que l'écran, défile sur le côté pendant qu'on descend
  mm.add('(min-width: 721px) and (max-width: 860px)', () => {
    document.querySelectorAll<HTMLElement>('[data-case-grow]').forEach((el) => {
      gsap.fromTo(
        el,
        { x: 0 },
        {
          x: () => window.innerWidth - el.offsetWidth,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 20%', scrub: true, invalidateOnRefresh: true },
        },
      );
    });
  });
  return () => mm.revert();
}
