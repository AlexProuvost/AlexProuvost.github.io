import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { sound } from './sound';
import { clamp, damp, motion } from './store';

/**
 * Le mur de carreaux.
 *  - Il se comporte comme une surface d'eau : il se soulève sous la souris, un clic y fait courir une onde
 *    et chaque carreau s'incline selon la pente à sa place.
 *  - Passer sur un carreau de motif le tourne d'un quart : les courbes se raccordent autrement.
 *  - Toucher ou cliquer envoie une onde : tout le mur tourne en partant de là.
 *  - En défilant, les deux dernières rangées se retournent côté cobalt et deviennent le fond du contact.
 */
export function initTiles(): () => void {
  const wall = document.querySelector<HTMLElement>('[data-tiles]');
  if (!wall) return () => {};
  const cells = Array.from(wall.querySelectorAll<HTMLElement>('[data-tile]'));
  const angle = new Map<Element, number>();
  const spin = (cell: HTMLElement | null | undefined, delay = 0) => {
    const m = cell?.querySelector<SVGElement>('[data-motif]');
    if (!m) return;
    const a = (angle.get(m) ?? (parseFloat(m.style.rotate) || 0)) + 90;
    angle.set(m, a);
    m.style.transitionDelay = `${delay}ms`;
    m.style.rotate = `${a}deg`;
  };

  let last: HTMLElement | null = null;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    if (cell === last) return;
    last = cell;
    spin(cell);
    if (cell) {
      const r = wall.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      sound.note(Math.floor(x * 12), Math.floor((e.clientY - r.top) / cell.offsetHeight), x * 1.4 - 0.7);
    }
  };
  const onLeave = () => (last = null);
  const onClick = (e: MouseEvent) => {
    const from = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    if (!from) return;
    const a = from.getBoundingClientRect();
    cells.forEach((c) => {
      if (!c.offsetWidth) return;
      const b = c.getBoundingClientRect();
      spin(c, (Math.hypot(a.left - b.left, a.top - b.top) / a.width) * 55);
    });
    drop(e.clientX, e.clientY, 1);
  };

  // ── La surface ──
  const still = prefersReducedMotion();
  /** Au téléphone, l'eau se calme pendant qu'on fait défiler : tous ces carreaux inclinés freineraient la page */
  const touch = window.matchMedia('(pointer: coarse)').matches;
  let calm = 1;
  let spots: Array<{ el: HTMLElement; x: number; y: number; on: boolean }> = [];
  let size = 1;
  const drops: Array<{ x: number; y: number; t: number; k: number }> = [];
  const pointer = { x: 0, y: 0, k: 0 };
  const survey = () => {
    const shown = cells.filter((c) => c.offsetWidth);
    size = shown[0]?.offsetWidth || 1;
    spots = shown.map((el) => ({
      el,
      x: (el.offsetLeft + el.offsetWidth / 2) / size,
      y: (el.offsetTop + el.offsetHeight / 2) / size,
      on: false,
    }));
  };
  function drop(px: number, py: number, k: number) {
    const r = wall!.getBoundingClientRect();
    drops.push({ x: (px - r.left) / size, y: (py - r.top) / size, t: 0, k });
    if (drops.length > 5) drops.shift();
  }
  let visible = false;
  let greeted = false;
  const greet = () => {
    greeted = true;
    const r = wall.getBoundingClientRect();
    drop(r.left + r.width * 0.12, r.top + r.height * 0.1, 1.2);
  };
  let idle = 0;
  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
    },
    { threshold: 0.12 },
  );
  const surface = () => {
    if (!visible) return;
    const { mouse, dt } = motion;
    if (touch) {
      calm = damp(calm, motion.still > 0.12 ? 1 : 0, 0.2, dt);
      if (calm < 0.02) drops.length = 0;
    }
    if (!greeted && (!touch || motion.still > 0.12)) greet();
    const r = wall.getBoundingClientRect();
    const over =
      mouse.active &&
      mouse.x > r.left &&
      mouse.x < r.right &&
      mouse.y > r.top &&
      mouse.y < Math.min(r.bottom, innerHeight);
    if (over) {
      const x = (mouse.x - r.left) / size;
      const y = (mouse.y - r.top) / size;
      pointer.x = pointer.k < 0.02 ? x : damp(pointer.x, x, 0.18, dt);
      pointer.y = pointer.k < 0.02 ? y : damp(pointer.y, y, 0.18, dt);
      idle = 0;
    } else idle += dt;
    pointer.k = damp(pointer.k, over ? 1 : 0, 0.08, dt);
    // Personne ne touche au mur : une goutte tombe de temps en temps
    if (idle > 4) {
      idle = 0;
      drop(r.left + Math.random() * r.width, r.top + Math.random() * r.height * 0.6, 0.7);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      drops[i].t += dt;
      if (drops[i].t > 3.2) drops.splice(i, 1);
    }
    for (const s of spots) {
      let h = 0;
      let gx = 0;
      let gy = 0;
      if (pointer.k > 0.01) {
        const dx = s.x - pointer.x;
        const dy = s.y - pointer.y;
        const g = Math.exp(-(dx * dx + dy * dy) / 2.6) * pointer.k;
        h += g;
        gx += dx * g * 1.1;
        gy += dy * g * 1.1;
      }
      for (const d of drops) {
        const dx = s.x - d.x;
        const dy = s.y - d.y;
        const dist = Math.hypot(dx, dy) + 0.001;
        const front = dist - d.t * 5.2;
        if (front > 1.4) continue;
        const a = Math.exp(-front * front * 0.32) * Math.exp(-d.t * 0.9) * d.k;
        const phase = front * 2.3;
        h += Math.cos(phase) * a * 0.7;
        const slope = Math.sin(phase) * a * 1.35;
        gx += (dx / dist) * slope;
        gy += (dy / dist) * slope;
      }
      h *= calm;
      gx *= calm;
      gy *= calm;
      const moving = Math.abs(h) + Math.abs(gx) + Math.abs(gy) > 0.008;
      if (!moving && !s.on) continue;
      if (moving !== s.on) s.el.toggleAttribute('data-wet', moving);
      s.on = moving;
      if (!moving) {
        s.el.style.transform = '';
        s.el.style.zIndex = '';
        s.el.style.removeProperty('--light');
        continue;
      }
      s.el.style.transform = `perspective(620px) translateZ(${(h * 46).toFixed(1)}px) rotateX(${clamp(-gy * 30, -38, 38).toFixed(1)}deg) rotateY(${clamp(gx * 30, -38, 38).toFixed(1)}deg)`;
      s.el.style.zIndex = h > 0.05 ? String(Math.round(h * 20)) : '';
      // Le reflet : clair vers la lampe (en haut à gauche), sombre à l'opposé
      s.el.style.setProperty('--light', clamp(-(gx + gy) * 0.9, -1, 1).toFixed(2));
    }
  };
  wall.addEventListener('pointermove', onMove);
  wall.addEventListener('pointerleave', onLeave);
  wall.addEventListener('click', onClick);

  // Leur dos et leur profondeur ne sont montés qu'à l'approche du mur
  let near = false;
  let turning: HTMLElement[] = [];
  const approach = new IntersectionObserver(
    ([e]) => {
      near = e.isIntersecting;
      turning.forEach((c) => c.toggleAttribute('data-flip', near));
    },
    { rootMargin: '50% 0px' },
  );
  let tl: gsap.core.Timeline | null = null;
  const build = () => {
    tl?.scrollTrigger?.kill();
    tl?.kill();
    const shown = cells.filter((c) => c.offsetWidth);
    const tiles = shown.map((c) => c.firstElementChild as HTMLElement);
    gsap.set(tiles, { clearProps: 'transform' });
    const cols = getComputedStyle(wall).gridTemplateColumns.split(' ').length;
    const flip = tiles.slice(-cols * 2);
    if (still) return;
    turning = flip.map((el) => el.parentElement!);
    cells.forEach((c) => c.toggleAttribute('data-flip', near && turning.includes(c)));
    tl = gsap.timeline({
      scrollTrigger: { trigger: wall, start: 'bottom 108%', end: 'bottom 52%', scrub: 0.5 },
    });
    flip.forEach((el, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      // La rangée du bas d'abord, avec un léger désordre
      tl!.to(el, { rotateX: 180, duration: 0.42, ease: 'power2.inOut' }, (1 - row) * 0.42 + ((col * 37) % 11) * 0.028);
    });
    // Les joints du bas se fondent dans le bleu
    tl.fromTo(wall, { '--grout': 0 }, { '--grout': 1, duration: 0.3, ease: 'none' }, 0.5);
  };
  build();
  survey();
  if (!still) {
    io.observe(wall);
    approach.observe(wall);
    gsap.ticker.add(surface);
  }
  let width = window.innerWidth;
  const onResize = () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    build();
    survey();
    ScrollTrigger.refresh();
  };
  window.addEventListener('resize', onResize);

  return () => {
    io.disconnect();
    approach.disconnect();
    gsap.ticker.remove(surface);
    window.removeEventListener('resize', onResize);
    wall.removeEventListener('pointermove', onMove);
    wall.removeEventListener('pointerleave', onLeave);
    wall.removeEventListener('click', onClick);
    tl?.scrollTrigger?.kill();
    tl?.kill();
  };
}
