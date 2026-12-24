import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { clamp, lerp } from './store';

/**
 * Le texte « sur mesure ».
 * Archivo est variable en largeur (62 → 125 %) : pour une mesure donnée, une même ligne peut être haute et étroite
 * ou basse et large, et remplir exactement la même place. Aucune lettre n'est déformée, c'est le dessin de la police.
 */
export const NARROW = 62;
export const WIDE = 125;
const STOPS = [62, 72, 82, 92, 100, 108, 116, 125];

export class FitLine {
  private widths: number[] = [];

  constructor(readonly el: HTMLElement) {
    this.measure();
  }

  /** Largeur de la ligne à 100 px, pour chaque palier de largeur de la police */
  measure() {
    const probe = this.el.cloneNode(true) as HTMLElement;
    probe.removeAttribute('data-fit-line');
    probe.setAttribute('aria-hidden', 'true');
    Object.assign(probe.style, {
      position: 'absolute',
      visibility: 'hidden',
      width: 'max-content',
      fontSize: '100px',
      transition: 'none',
      transform: 'none',
    });
    this.el.parentElement!.appendChild(probe);
    this.widths = STOPS.map((s) => {
      probe.style.fontStretch = `${s}%`;
      return probe.getBoundingClientRect().width;
    });
    probe.remove();
  }

  /** Largeur (px, à 100 px de corps) pour une largeur de police donnée */
  advance(wdth: number) {
    let i = 0;
    while (i < STOPS.length - 2 && wdth > STOPS[i + 1]) i++;
    const t = clamp((wdth - STOPS[i]) / (STOPS[i + 1] - STOPS[i]));
    return lerp(this.widths[i], this.widths[i + 1], t);
  }

  /** Corps qui remplit `measure` à cette largeur de police */
  sizeFor(measure: number, wdth: number) {
    return (measure / this.advance(wdth)) * 100;
  }

  /** Largeur de police qui remplit `measure` à ce corps (bornée à ce que la police sait faire) */
  wdthFor(measure: number, size: number) {
    const target = (measure / size) * 100;
    if (target <= this.widths[0]) return NARROW;
    for (let i = 1; i < STOPS.length; i++) {
      if (target <= this.widths[i]) {
        const t = (target - this.widths[i - 1]) / (this.widths[i] - this.widths[i - 1]);
        return lerp(STOPS[i - 1], STOPS[i], t);
      }
    }
    return WIDE;
  }

  set(size: number, wdth: number) {
    this.el.style.fontSize = `${size.toFixed(2)}px`;
    this.el.style.fontStretch = `${wdth.toFixed(2)}%`;
  }

  /** Pose la ligne au corps le plus proche de `size` qui remplit la mesure */
  fit(measure: number, size: number) {
    const s = clamp(size, this.sizeFor(measure, WIDE), this.sizeFor(measure, NARROW));
    const w = this.wdthFor(measure, s);
    this.set(s, w);
    return { size: s, wdth: w };
  }
}

/**
 * Blocs ajustés ([data-fit]) : chaque ligne remplit la largeur du bloc, au même corps quand c'est possible.
 * À l'arrivée, les lettres partent étroites et s'étirent jusqu'à toucher les deux bords. Au téléphone, les titres dont
 * les lettres se dressent (motion/live.ts) sont tout de suite à leur taille : redessiner chaque lettre à chaque image
 * ferait accrocher le défilement.
 */
export function initFit(): () => void {
  const reduced = prefersReducedMotion();
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const cleanups: Array<() => void> = [];

  document.querySelectorAll<HTMLElement>('[data-fit]').forEach((block) => {
    // La section « sur mesure » règle elle-même ses lignes (motion/measure.ts)
    if (block.closest('[data-measure]')) return;
    const lines = Array.from(block.querySelectorAll<HTMLElement>('[data-fit-line]')).map((el) => new FitLine(el));
    if (!lines.length) return;
    const maxVh = Number(block.dataset.fit) || 0.3;
    const fixed = reduced || (touch && !!block.querySelector('[data-letter]'));
    const state = { p: fixed ? 1 : 0 };
    let rest: Array<{ size: number; wdth: number }> = [];
    let known = block.clientWidth > 0;

    const layout = () => {
      const measure = block.clientWidth;
      // La version de l'autre format d'écran : rien à mesurer tant qu'elle est cachée
      if (!measure) return;
      if (!known) lines.forEach((l) => l.measure());
      known = true;
      const lo = Math.max(...lines.map((l) => l.sizeFor(measure, WIDE)));
      const hi = Math.min(...lines.map((l) => l.sizeFor(measure, NARROW)));
      // Corps commun si toutes les lignes l'acceptent, sinon chacune au plus près
      const size = Math.min(lo <= hi ? hi : (lo + hi) / 2, window.innerHeight * maxVh);
      rest = lines.map((l) => l.fit(measure, Math.max(size, lo <= hi ? lo : 0)));
      block.style.minHeight = `${block.scrollHeight}px`;
      draw();
    };
    const draw = () => rest.forEach((r, i) => lines[i].set(r.size, lerp(NARROW, r.wdth, state.p)));

    layout();
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      block.style.minHeight = '';
      layout();
    };
    window.addEventListener('resize', onResize);
    cleanups.push(() => window.removeEventListener('resize', onResize));

    if (!fixed && !block.hasAttribute('data-fit-manual')) {
      const tween = gsap.to(state, { p: 1, duration: 1.5, ease: 'expo.out', paused: true, onUpdate: draw });
      const st = ScrollTrigger.create({ trigger: block, start: 'top 82%', once: true, onEnter: () => tween.play() });
      cleanups.push(() => {
        st.kill();
        tween.kill();
      });
    }
    // Le menu rejoue l'étirement à chaque ouverture
    const onReplay = () => gsap.fromTo(state, { p: 0 }, { p: 1, duration: 1.1, ease: 'expo.out', onUpdate: draw });
    block.addEventListener('fit:play', onReplay);
    cleanups.push(() => block.removeEventListener('fit:play', onReplay));
  });

  return () => cleanups.forEach((fn) => fn());
}
