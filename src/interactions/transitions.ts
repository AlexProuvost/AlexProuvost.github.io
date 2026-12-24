import { gsap } from '@/motion/gsap';
import { strokeTile } from '@/motion/motif';
import { prefersReducedMotion } from '@/motion/reducedMotion';
import { clamp, smooth } from '@/motion/store';

const KEY = 'alex-transition';
/** Part de la durée pendant laquelle un carreau se remplit ; le reste, c'est l'onde qui le sépare du clic */
const SPAN = 0.5;

/**
 * D'une page à l'autre, le motif des carreaux pousse depuis l'endroit du clic : ses arcs s'épaississent jusqu'à
 * se toucher, l'écran est cobalt. La page suivante se découvre au même endroit, quand les arcs s'affinent.
 * La classe « arriving » (posée dans le <head>) couvre l'écran dès le premier rendu, sans flash.
 */
export function initTransitions(): () => void {
  const html = document.documentElement;
  if (prefersReducedMotion()) {
    html.classList.remove('arriving');
    return () => {};
  }

  const wall = document.createElement('canvas');
  wall.className = 'wall';
  wall.setAttribute('aria-hidden', 'true');
  document.body.appendChild(wall);
  const ctx = wall.getContext('2d')!;

  /** Prépare le mur autour du point (x, y), en fractions d'écran ; rend la fonction qui le dessine, de 0 à 1 */
  const build = (x: number, y: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cols = Math.max(4, Math.round(w / Math.max(96, w / 12)));
    const size = w / cols;
    const rows = Math.ceil(h / size);
    wall.width = w;
    wall.height = h;
    wall.style.visibility = 'visible';
    const reach = Math.hypot(Math.max(x, 1 - x) * w, Math.max(y, 1 - y) * h);
    const tiles = Array.from({ length: cols * rows }, (_, i) => {
      const left = (i % cols) * size;
      const top = Math.floor(i / cols) * size;
      return {
        left,
        top,
        angle: (((i * 7919 + 13) % 97) % 2) * (Math.PI / 2),
        delay: Math.min(1, Math.hypot(left + size / 2 - x * w, top + size / 2 - y * h) / reach) * (1 - SPAN),
      };
    });
    return (p: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ctx.strokeStyle = '#2e3bff';
      for (const { left, top, angle, delay } of tiles) {
        const t = smooth(0, 1, clamp((p - delay) / SPAN));
        // Un demi-pixel de recouvrement : aucun joint visible une fois le mur posé
        if (t >= 1) ctx.fillRect(left - 0.5, top - 0.5, size + 1, size + 1);
        else strokeTile(ctx, left + size / 2, top + size / 2, size, angle, t);
      }
    };
  };

  const clear = () => {
    wall.style.visibility = 'hidden';
    // Rend la mémoire de l'image
    wall.width = wall.height = 0;
  };

  let from: number[] | null = null;
  try {
    from = sessionStorage.getItem(KEY)?.split(' ').map(Number) ?? null;
    sessionStorage.removeItem(KEY);
  } catch {
    /* stockage bloqué : simple navigation */
  }
  // L'accueil s'ouvre lui-même sur un écran cobalt : le mur s'efface d'un coup, sans que rien ne se voie
  if (from && !html.classList.contains('opening')) {
    const draw = build(from[0] || 0, from[1] || 0);
    const state = { p: 1 };
    draw(1);
    html.classList.remove('arriving');
    gsap.to(state, {
      p: 0,
      duration: 0.95,
      ease: 'power1.inOut',
      delay: 0.08,
      onUpdate: () => draw(state.p),
      onComplete: clear,
    });
  } else html.classList.remove('arriving');

  let leaving = false;
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || leaving) return;
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/"]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.href);
    const strip = (p: string) => p.replace(/\/$/, '');
    if (strip(url.pathname) === strip(window.location.pathname) && url.hash) return;
    e.preventDefault();
    leaving = true;
    // Au clavier, le clic n'a pas de position : le mur part du lien
    const box = a.getBoundingClientRect();
    const x = clamp((e.detail ? e.clientX : box.left + box.width / 2) / window.innerWidth);
    const y = clamp((e.detail ? e.clientY : box.top + box.height / 2) / window.innerHeight);
    try {
      sessionStorage.setItem(KEY, `${x.toFixed(3)} ${y.toFixed(3)}`);
    } catch {
      /* la page suivante s'ouvrira simplement */
    }
    const draw = build(x, y);
    const state = { p: 0 };
    gsap.to(state, {
      p: 1,
      duration: 0.8,
      ease: 'power1.inOut',
      onUpdate: () => draw(state.p),
      onComplete: () => {
        window.location.href = a.href;
      },
    });
  };
  document.addEventListener('click', onClick);

  // Retour arrière depuis le cache du navigateur : le mur ne doit pas rester en place
  const onShow = (e: PageTransitionEvent) => {
    if (!e.persisted) return;
    leaving = false;
    clear();
    html.classList.remove('arriving');
  };
  window.addEventListener('pageshow', onShow);

  return () => {
    document.removeEventListener('click', onClick);
    window.removeEventListener('pageshow', onShow);
    wall.remove();
  };
}
