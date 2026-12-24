import { getLenis } from '@/motion/loop';

/**
 * Liens d'ancre (#contact, #projets…) sur une page qui n'a pas la section visée (ex. une étude de cas) :
 * ils pointent alors vers l'accueil de la langue courante (/fr/#contact).
 */
export function initAnchors(): () => void {
  const lang = document.documentElement.lang || 'fr';
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    const id = a.getAttribute('href')!.slice(1);
    if (id && !document.getElementById(id)) a.setAttribute('href', `/${lang}/#${id}`);
  });
  return () => {};
}

/**
 * Arrivée par un lien direct (/fr/#contact) : le navigateur a visé la section avant que les animations ne donnent
 * leur hauteur aux précédentes. On la vise de nouveau, une fois la page à sa taille.
 * Rechargement et retour en arrière gardent, eux, la position du visiteur.
 */
export function landOnAnchor() {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  if (!target || entry?.type !== 'navigate') return;
  const y = target.getBoundingClientRect().top + window.scrollY;
  const lenis = getLenis();
  if (!lenis) return window.scrollTo(0, y);
  lenis.resize();
  lenis.scrollTo(y, { immediate: true, force: true });
}
