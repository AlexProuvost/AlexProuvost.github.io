import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { motion, damp } from './store';
import { prefersReducedMotion } from './reducedMotion';

let lenis: Lenis | null = null;

/** Instance Lenis courante (null si le visiteur demande moins d'animations). */
export function getLenis() {
  return lenis;
}

/** Défile jusqu'à une position ou un élément, en douceur si possible. */
export function scrollToTarget(target: HTMLElement | number, duration = 1.4, done?: () => void) {
  const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY;
  if (lenis) lenis.scrollTo(y, { duration, onComplete: done });
  else {
    window.scrollTo({ top: y });
    done?.();
  }
}

/** La boucle du site : gsap.ticker (seul requestAnimationFrame) → Lenis → ScrollTrigger → état partagé. */
export function initLoop(): () => void {
  if (!prefersReducedMotion()) {
    lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: false });
    lenis.on('scroll', ScrollTrigger.update);
  }

  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    motion.mouse.x = e.clientX;
    motion.mouse.y = e.clientY;
    motion.mouse.active = true;
    motion.mouse.target = e.target;
  };
  const onLeave = () => {
    motion.mouse.active = false;
  };
  const onAnchor = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const target = document.getElementById(a.getAttribute('href')!.slice(1));
    if (!target) return;
    e.preventDefault();
    scrollToTarget(target);
    // Le clavier suit le défilement
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };

  const tick = (time: number, deltaMs: number) => {
    motion.time = time;
    motion.dt = Math.min(deltaMs / 1000, 0.1);
    lenis?.raf(time * 1000);
    motion.scroll = window.scrollY;
    motion.velocity = damp(motion.velocity, lenis?.velocity ?? 0, 0.12, motion.dt);
  };

  window.addEventListener('pointermove', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  document.addEventListener('click', onAnchor);
  gsap.ticker.add(tick, false, true);

  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener('pointermove', onPointer);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('click', onAnchor);
    lenis?.destroy();
    lenis = null;
  };
}
