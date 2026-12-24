import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { clamp, damp, motion } from './store';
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

/** Touches qui font défiler la page */
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/**
 * Le visiteur prend la page en main autrement qu'à la molette : la glissade en cours s'arrête là. Sinon Lenis
 * remettrait la page à sa propre place à chaque image, et la barre de défilement se battrait avec lui.
 */
const letGo = () => {
  if (lenis?.isScrolling === 'smooth' && !lenis.isStopped) (lenis as unknown as { reset?: () => void }).reset?.();
};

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
  const onPress = (e: PointerEvent) => {
    // La barre est hors de la page, ou posée sur son bord droit quand le système la superpose
    if (e.pointerType === 'mouse' && e.clientX >= document.documentElement.clientWidth - 16) letGo();
  };
  const onKey = (e: KeyboardEvent) => {
    if (KEYS.has(e.key)) letGo();
  };
  let held = false;
  const onTouch = (e: TouchEvent) => {
    held = e.touches.length > 0;
  };
  const touches = ['touchstart', 'touchend', 'touchcancel'] as const;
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
    const y = window.scrollY;
    motion.still = held || y !== motion.scroll ? 0 : motion.still + motion.dt;
    motion.scroll = y;
    // À la barre, un seul geste traverse la page : les décors gardent une vitesse lisible
    motion.velocity = damp(motion.velocity, clamp(lenis?.velocity ?? 0, -90, 90), 0.12, motion.dt);
  };

  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPress, { capture: true, passive: true });
  window.addEventListener('keydown', onKey, { capture: true });
  touches.forEach((n) => window.addEventListener(n, onTouch, { capture: true, passive: true }));
  document.documentElement.addEventListener('pointerleave', onLeave);
  document.addEventListener('click', onAnchor);
  gsap.ticker.add(tick, false, true);

  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pointerdown', onPress, { capture: true });
    window.removeEventListener('keydown', onKey, { capture: true });
    touches.forEach((n) => window.removeEventListener(n, onTouch, { capture: true }));
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('click', onAnchor);
    lenis?.destroy();
    lenis = null;
  };
}
