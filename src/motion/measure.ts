import { FitLine, NARROW, WIDE } from './fit';
import { ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { clamp, lerp, smooth } from './store';

/**
 * « Des sites taillés sur mesure » : la mesure est fixe, la hauteur circule d'une ligne à l'autre.
 * Une ligne ouverte (1) est étroite et haute, une ligne fermée (0) est large et basse.
 */
export function initMeasure(): () => void {
  const section = document.querySelector<HTMLElement>('[data-measure]');
  const block = section?.querySelector<HTMLElement>('[data-measure-block]');
  if (!section || !block) return () => {};
  const reduced = prefersReducedMotion();
  let wrap = block;
  let lines: FitLine[] = [];
  /** Hauteur occupée par chaque ligne, en part de son corps (l'accent d'une capitale prend la sienne) */
  let heights: number[] = [];
  /** Trois lignes sur un écran large, cinq au téléphone : celles qui sont affichées */
  const pick = () => {
    const shown = Array.from(block.querySelectorAll<HTMLElement>('[data-fit]')).find((el) => el.clientWidth);
    if (!shown || shown === wrap) return;
    wrap = shown;
    lines = Array.from(wrap.querySelectorAll<HTMLElement>('[data-fit-line]')).map((el) => new FitLine(el));
    heights = lines.map((l) => (l.el.classList.contains('fit-accent') ? 1.01 : 0.86));
  };
  let measure = 0;
  let room = 0;
  let reach = 1;

  const openness = (p: number, i: number) => {
    const n = lines.length;
    const at = p * (n - 1);
    return smooth(1, 0, Math.abs(at - i));
  };
  const total = (p: number, k: number) =>
    lines.reduce((h, l, i) => h + l.sizeFor(measure, lerp(WIDE, NARROW, openness(p, i) * k)) * heights[i], 0);

  const layout = () => {
    pick();
    measure = wrap.clientWidth;
    room = block.clientHeight;
    // Écran peu haut : les lignes s'ouvrent moins ; si même fermées elles débordent, le bloc se resserre
    const worst = (k: number) => Math.max(total(0, k), total(0.5, k), total(1, k));
    while (worst(0) > room && measure > 200) measure *= 0.97;
    reach = 1;
    while (reach > 0 && worst(reach) > room) reach -= 0.02;
    reach = clamp(reach);
  };
  const draw = (p: number) =>
    lines.forEach((l, i) => {
      const wdth = lerp(WIDE, NARROW, openness(p, i) * reach);
      l.set(l.sizeFor(measure, wdth), wdth);
    });

  layout();
  draw(reduced ? 1 : 0);
  let width = window.innerWidth;
  let st: ScrollTrigger | null = null;
  const onResize = () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    layout();
    draw(st?.progress ?? 1);
  };
  window.addEventListener('resize', onResize);
  if (!reduced)
    st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      // Un palier au début et à la fin, pour laisser lire
      onUpdate: (self) => draw(clamp((self.progress - 0.08) / 0.78)),
    });
  return () => {
    st?.kill();
    window.removeEventListener('resize', onResize);
  };
}
