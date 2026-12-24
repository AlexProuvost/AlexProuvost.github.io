import { gsap } from '../gsap';
import { prefersReducedMotion } from '../reducedMotion';

/** Les écrans de l'application : au défilement, un sur deux monte pendant que les autres descendent. */
export function initScreens(): () => void {
  const wall = document.querySelector<HTMLElement>('[data-screens]');
  if (!wall || prefersReducedMotion()) return () => {};
  const phones = Array.from(wall.querySelectorAll<HTMLElement>('[data-screen]'));
  const io = new IntersectionObserver(([e]) => wall.toggleAttribute('data-seen', e.isIntersecting));
  io.observe(wall);
  const tl = gsap.timeline({ scrollTrigger: { trigger: wall, start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
  phones.forEach((p, i) => {
    const way = i % 2 ? 1 : -1;
    tl.fromTo(p, { yPercent: way * 26, y: 0 }, { yPercent: way * -14, y: 0, ease: 'none' }, 0);
  });
  return () => {
    io.disconnect();
    tl.scrollTrigger?.kill();
    tl.revert();
  };
}
