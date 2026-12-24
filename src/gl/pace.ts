import { motion } from '@/motion/store';

const WINDOW = 50;
/** En dessous, les contours deviennent flous */
const FLOOR = 0.8;

/**
 * Garde la cadence : compte les images en retard par fenêtres d'une seconde environ, et rend une finesse un peu
 * plus basse dès qu'il y en a trop. Une saccade isolée ne compte pas.
 */
export class Pace {
  private frames = -40;
  private late = 0;

  check(dpr: number): number {
    if (++this.frames < 0) return dpr;
    if (motion.dt > 1 / 50) this.late++;
    if (this.frames < WINDOW) return dpr;
    const heavy = this.late > WINDOW * 0.12;
    this.late = 0;
    // Après un changement, le temps que la nouvelle taille s'installe
    this.frames = heavy ? -12 : 0;
    return heavy && dpr > FLOOR ? Math.max(FLOOR, dpr * 0.86) : dpr;
  }
}
