import { gsap } from '@/motion/gsap';
import { getLenis, scrollToTarget } from '@/motion/loop';
import { prefersReducedMotion } from '@/motion/reducedMotion';

/**
 * Barre du haut et menu mobile.
 *  - Sur l'ouverture, transparente : chaque élément prend la couleur qui se lit dessous (data-tone).
 *  - Ensuite elle s'efface en descendant et revient en remontant, posée sur un bandeau blanc (data-bar).
 *  - Le lien de la section en cours garde ses lettres larges (aria-current).
 *  - Le menu mobile se déroule, ses mots s'étirent jusqu'aux bords. Échap ferme.
 */
export function initNav(): () => void {
  const nav = document.querySelector<HTMLElement>('[data-nav]');
  const btn = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  if (!nav || !btn || !menu) return () => {};

  const parts = Array.from(nav.querySelectorAll<HTMLElement>('[data-nav-part]'));
  const zones = Array.from(document.querySelectorAll<HTMLElement>('main [data-tone], footer[data-tone]'));
  const links = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-link]'));
  const targets = links.map((l) => document.getElementById(l.dataset.navLink!));
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  let open = false;
  let lastY = window.scrollY;

  // Tant que l'ouverture reste épinglée, la barre est posée sur la scène
  let pinned = 24;
  const measure = () => {
    if (hero) pinned = Math.max(24, hero.offsetHeight - window.innerHeight);
  };
  measure();

  const update = () => {
    const top = window.scrollY < pinned;
    const dy = window.scrollY - lastY;
    if (Math.abs(dy) > 6 || top) {
      lastY = window.scrollY;
      // Pendant la plongée dans les lettres, puis à chaque descente
      const away = top ? window.scrollY > window.innerHeight * 0.12 : dy > 0;
      nav.toggleAttribute('data-away', away && !open && !nav.contains(document.activeElement));
    }
    const bar = !top && !open;
    nav.toggleAttribute('data-bar', bar);
    const y = nav.offsetHeight / 2;
    const under = zones
      .map((z) => ({ r: z.getBoundingClientRect(), tone: z.dataset.tone! }))
      .filter(({ r }) => r.top <= y && r.bottom > y && r.width > 0);
    parts.forEach((el) => {
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2;
      let tone = open ? 'white' : 'ink';
      // La dernière zone gagne : une zone imbriquée passe devant sa section
      if (!open && !bar) for (const { r, tone: t } of under) if (r.left <= x && r.right > x) tone = t;
      if (el.dataset.on !== tone) el.dataset.on = tone;
    });
    nav.toggleAttribute('data-top', !!hero && top && !open);

    let current = -1;
    targets.forEach((t, i) => {
      if (t && t.getBoundingClientRect().top <= window.innerHeight * 0.45) current = i;
    });
    links.forEach((l, i) => {
      if (i === current) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
  };

  const reduced = prefersReducedMotion();
  const setOpen = (value: boolean) => {
    if (value === open) return;
    open = value;
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = (open ? btn.dataset.labelClose : btn.dataset.labelOpen) ?? '';
    menu.toggleAttribute('inert', !open);
    if (open) {
      getLenis()?.stop();
      gsap.set(menu, { visibility: 'visible' });
      menu.querySelectorAll('[data-fit]').forEach((f) => f.dispatchEvent(new Event('fit:play')));
    } else getLenis()?.start();
    gsap.to(menu, {
      clipPath: open ? 'inset(0 0 0% 0)' : 'inset(0 0 100% 0)',
      duration: reduced ? 0 : 0.7,
      ease: 'expo.inOut',
      overwrite: true,
      onComplete: () => {
        if (!open) gsap.set(menu, { visibility: 'hidden' });
      },
    });
    update();
  };

  const onToggle = () => setOpen(!open);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    setOpen(false);
    btn.focus();
  };
  const onLink = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('[data-menu-link]');
    const target = a && document.getElementById((a.getAttribute('href') ?? '').slice(1));
    setOpen(false);
    if (!target) return;
    e.preventDefault();
    scrollToTarget(target, 1.2);
  };

  // Une image sur quatre suffit pour changer de couleur, et la lecture des positions coûte cher
  let frame = 0;
  const tick = () => {
    if (frame++ % 4 === 0) update();
  };
  gsap.ticker.add(tick);
  window.addEventListener('resize', measure);
  btn.addEventListener('click', onToggle);
  menu.addEventListener('click', onLink);
  window.addEventListener('keydown', onKey);
  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener('resize', measure);
    btn.removeEventListener('click', onToggle);
    menu.removeEventListener('click', onLink);
    window.removeEventListener('keydown', onKey);
    if (open) getLenis()?.start();
  };
}
