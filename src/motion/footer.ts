import { FitLine, NARROW, WIDE } from './fit';
import { gsap } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { clamp, damp, motion } from './store';

const REST = 90;

/**
 * Les lettres du pied de page. Chacune vise une largeur selon la distance à la souris ; un décalage commun,
 * trouvé par dichotomie, garde la somme égale à la largeur de la page. Sans souris, une onde lente les traverse.
 */
export function initFooter(): () => void {
  const word = document.querySelector<HTMLElement>('[data-footer-word]');
  // Le mot en Archivo ne s'affiche que sans la scène 3D (motion/finale.ts)
  if (!word || !word.clientWidth) return () => {};
  const letters = Array.from(word.children).map((el) => new FitLine(el as HTMLElement));
  const now = letters.map(() => REST);
  let measure = 0;
  let size = 0;

  const layout = () => {
    measure = word.clientWidth;
    size = (measure / letters.reduce((s, l) => s + l.advance(REST), 0)) * 100;
    word.style.fontSize = `${size}px`;
    word.style.height = `${size * 0.76}px`;
  };
  const place = (wish: number[]) => {
    let lo = -70;
    let hi = 70;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      const sum = letters.reduce((s, l, k) => s + (l.advance(clamp(wish[k] + mid, NARROW, WIDE)) * size) / 100, 0);
      if (sum < measure) lo = mid;
      else hi = mid;
    }
    letters.forEach((l, k) => l.set(size, clamp(wish[k] + lo, NARROW, WIDE)));
  };

  layout();
  place(now);
  let visible = false;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(word);
  const tick = () => {
    if (!visible) return;
    const r = word.getBoundingClientRect();
    const near = motion.mouse.active && motion.mouse.y > r.top - 160;
    let moved = false;
    letters.forEach((l, k) => {
      const at = near ? (motion.mouse.x - r.left) / r.width : 0.5 + 0.5 * Math.sin(motion.time * 0.7);
      const d = at * letters.length - (k + 0.5);
      const target = 72 + 53 * Math.exp(-d * d * 0.9);
      const next = damp(now[k], target, near ? 0.09 : 0.03, motion.dt);
      if (Math.abs(next - now[k]) > 0.02) moved = true;
      now[k] = next;
    });
    if (moved) place(now);
  };
  if (!prefersReducedMotion()) gsap.ticker.add(tick);
  const onResize = () => {
    if (word.clientWidth === measure) return;
    layout();
    place(now);
  };
  window.addEventListener('resize', onResize);
  return () => {
    io.disconnect();
    gsap.ticker.remove(tick);
    window.removeEventListener('resize', onResize);
  };
}
