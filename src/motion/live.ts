import { NARROW, WIDE } from './fit';
import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { clamp, damp, lerp, motion } from './store';

const STOPS = [62, 78, 94, 110, 125];

/**
 * Une ligne ajustée dont les lettres vivent sous la souris : celle qu'on approche s'élargit, les autres se resserrent
 * d'autant, et la ligne touche toujours les deux bords. Elle se lève aussi vers le visiteur et penche vers la souris. Le corps et la largeur de repos sont ceux posés sur la ligne
 * par motion/fit.ts ou motion/measure.ts, relus à chaque image.
 */
class LiveLine {
  private letters: HTMLElement[];
  /** Largeur de chaque lettre à 100 px, par palier */
  private table: number[][] = [];
  private amount = 0;
  private at = 0;
  private clean = true;

  constructor(private el: HTMLElement) {
    this.letters = Array.from(el.querySelectorAll<HTMLElement>('[data-letter]'));
  }

  /** Au premier passage de la souris : la ligne est alors forcément affichée */
  private measure() {
    const { el } = this;
    const probe = el.cloneNode(true) as HTMLElement;
    Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', fontSize: '100px', width: 'max-content' });
    el.parentElement!.appendChild(probe);
    const spans = Array.from(probe.querySelectorAll<HTMLElement>('[data-letter]'));
    for (const s of STOPS) {
      probe.style.fontStretch = `${s}%`;
      this.table.push(spans.map((l) => l.getBoundingClientRect().width));
    }
    probe.remove();
  }

  private read(wdth: number, i: number) {
    const x = clamp((wdth - NARROW) / (WIDE - NARROW)) * (STOPS.length - 1);
    const k = Math.min(STOPS.length - 2, Math.floor(x));
    return lerp(this.table[k][i], this.table[k + 1][i], x - k);
  }

  update() {
    const { mouse, dt } = motion;
    const r = this.el.getBoundingClientRect();
    const over =
      mouse.active && mouse.y > r.top - 10 && mouse.y < r.bottom + 10 && mouse.x > r.left && mouse.x < r.right;
    this.amount = damp(this.amount, over ? 1 : 0, over ? 0.1 : 0.06, dt);
    if (this.amount < 0.004) {
      if (!this.clean)
        this.letters.forEach((l) => {
          l.style.fontStretch = l.style.translate = l.style.rotate = '';
        });
      this.clean = true;
      return;
    }
    if (!this.table.length) this.measure();
    const base = parseFloat(this.el.style.fontStretch) || 100;
    const x = ((mouse.x - r.left) / r.width) * this.letters.length;
    this.at = this.clean ? x : over ? damp(this.at, x, 0.16, dt) : this.at;
    this.clean = false;

    const wish = this.letters.map((_, i) => {
      const d = this.at - (i + 0.5);
      return base + 62 * Math.exp(-d * d * 0.55) * this.amount;
    });
    const n = this.letters.length;
    let target = 0;
    for (let i = 0; i < n; i++) target += this.read(base, i);
    // Décalage commun qui garde la somme des largeurs constante
    let lo = -130;
    let hi = 40;
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      let sum = 0;
      for (let i = 0; i < n; i++) sum += this.read(clamp(wish[i] + mid, NARROW, WIDE), i);
      if (sum < target) lo = mid;
      else hi = mid;
    }
    const tall = r.height;
    const dip = clamp((mouse.y - r.top) / tall - 0.5, -0.5, 0.5);
    this.letters.forEach((l, i) => {
      l.style.fontStretch = `${clamp(wish[i] + lo, NARROW, WIDE).toFixed(1)}%`;
      const d = this.at - (i + 0.5);
      const g = Math.exp(-d * d * 0.42) * this.amount;
      l.style.translate = `0 ${(-g * tall * 0.03).toFixed(1)}px ${(g * tall * 0.15).toFixed(1)}px`;
      const ax = -dip * 46 * g;
      const ay = clamp(d, -1.2, 1.2) * 30 * g;
      const a = Math.hypot(ax, ay);
      l.style.rotate = a < 0.05 ? '' : `${(ax / a).toFixed(3)} ${(ay / a).toFixed(3)} 0 ${a.toFixed(1)}deg`;
    });
  }
}

/**
 * À l'arrivée, les lettres se dressent une à une, comme des plaques qu'on relève. D'ici là, la ligne est seulement
 * cachée : des lettres déjà inclinées seraient autant de calques à recalculer pendant tout le défilement.
 * Le mouvement est confié au navigateur (Web Animations) : la carte graphique le joue seule, même page occupée.
 */
function raise(): () => void {
  const ends = Array.from(document.querySelectorAll<HTMLElement>('[data-fit-line]')).flatMap((el) => {
    const letters = Array.from(el.querySelectorAll<HTMLElement>('[data-letter]'));
    if (!letters.length) return [];
    let moves: Animation[] = [];
    el.style.visibility = 'hidden';
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => {
        el.style.visibility = '';
        moves = letters.map((l, i) => {
          // Hors de l'animation : la carte graphique ne sait pas la jouer seule si l'origine en fait partie
          l.style.transformOrigin = '50% 100%';
          const move = l.animate(
            [
              { transform: 'translateZ(40px) rotateX(-96deg)', opacity: 0 },
              { opacity: 1, offset: 0.45 },
              { transform: 'translateZ(0) rotateX(0deg)', opacity: 1 },
            ],
            { duration: 1100, delay: i * 35, easing: 'cubic-bezier(0.3, 1.42, 0.5, 1)', fill: 'backwards' },
          );
          move.onfinish = move.oncancel = () => (l.style.transformOrigin = '');
          return move;
        });
      },
    });
    return () => {
      st.kill();
      moves.forEach((m) => m.cancel());
      el.style.visibility = '';
    };
  });
  return () => ends.forEach((end) => end());
}

export function initLive(): () => void {
  if (prefersReducedMotion()) return () => {};
  const lower = raise();
  if (!window.matchMedia('(hover: hover)').matches) return lower;
  const lines = Array.from(document.querySelectorAll<HTMLElement>('[data-fit-line]'))
    .filter((el) => el.querySelector('[data-letter]'))
    .map((el) => ({ el, line: new LiveLine(el), visible: false }));
  if (!lines.length) return lower;
  const io = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      const l = lines.find((x) => x.el === e.target);
      if (l) l.visible = e.isIntersecting;
    }),
  );
  lines.forEach((l) => io.observe(l.el));
  const tick = () => lines.forEach((l) => l.visible && l.line.update());
  gsap.ticker.add(tick);
  return () => {
    lower();
    io.disconnect();
    gsap.ticker.remove(tick);
  };
}
