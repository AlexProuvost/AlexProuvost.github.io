import { gsap, ScrollTrigger, SplitText } from './gsap';
import { prefersReducedMotion } from './reducedMotion';

/**
 * Titres de section ([data-title]) : les lignes sont figées à leur coupure finale,
 * puis les lettres s'étirent depuis leur largeur la plus étroite. Une seule fois, à l'entrée.
 */
export function initTitles(): () => void {
  if (prefersReducedMotion()) return () => {};
  const cleanups: Array<() => void> = [];
  document.querySelectorAll<HTMLElement>('[data-title]').forEach((el) => {
    const split = new SplitText(el, { type: 'lines', linesClass: 'title-line' });
    gsap.set(split.lines, { fontStretch: '62%' });
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 86%',
      once: true,
      onEnter: () =>
        gsap.to(split.lines, {
          fontStretch: '116%',
          duration: 1.4,
          ease: 'expo.out',
          stagger: 0.08,
          onComplete: () => split.revert(),
        }),
    });
    cleanups.push(() => {
      st.kill();
      split.revert();
    });
  });
  return () => cleanups.forEach((fn) => fn());
}
