import { gsap } from '../gsap';
import { prefersReducedMotion } from '../reducedMotion';
import { sound } from '../sound';
import { clamp } from '../store';

const STEPS = 10;
const KEY = 'alex-chrono';

type Copy = Record<'idle' | 'run' | 'first' | 'record' | 'slower' | 'tile' | 'lit' | 'go' | 'unit', string>;
type Run = { total: number; splits: number[] };

const store = {
  get(): Run | null {
    try {
      const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null;
      return r && r.total > 0 && Array.isArray(r.splits) && r.splits.length === STEPS ? r : null;
    } catch {
      return null;
    }
  },
  set(r: Run) {
    try {
      localStorage.setItem(KEY, JSON.stringify(r));
    } catch {
      /* navigation privée : le record ne dure que la visite */
    }
  },
};

/**
 * La course : « Go », puis dix carreaux qui s'allument l'un après l'autre. Le chrono tourne, et le record du visiteur
 * court à côté, avec ses vrais temps de passage. Rien n'est envoyé : tout reste dans son navigateur.
 */
export function initChrono(): () => void {
  const root = document.querySelector<HTMLElement>('[data-chrono]');
  if (!root) return () => {};
  const tiles = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-chrono-tile]'));
  const time = root.querySelector<HTMLElement>('[data-chrono-time]')!;
  const status = root.querySelector<HTMLElement>('[data-chrono-status]')!;
  const board = root.querySelector<HTMLElement>('[data-chrono-tiles]')!;
  const copy = JSON.parse(root.dataset.copy ?? '{}') as Copy;
  const alex = Number(root.dataset.alex) || 0;
  const reduced = prefersReducedMotion();
  const comma = document.documentElement.lang.startsWith('fr');
  const show = (s: number) => (comma ? s.toFixed(2).replace('.', ',') : s.toFixed(2));

  const lane = (id: string) => {
    const el = root.querySelector<HTMLElement>(`[data-lane="${id}"]`);
    return el && { bar: el.querySelector<HTMLElement>('b')!, time: el.querySelector<HTMLElement>('[data-lane-time]')! };
  };
  const you = lane('you')!;
  const ghost = lane('best')!;
  const rival = lane('alex');

  let best = store.get();
  let running = false;
  let start = 0;
  let splits: number[] = [];
  let lit = -1;
  let byKey = false;

  /** Où en est une course à l'instant t, d'après ses temps de passage */
  const progress = (list: number[], t: number) => {
    let i = 0;
    while (i < list.length && list[i] <= t) i++;
    if (i >= list.length) return 1;
    const from = i ? list[i - 1] : 0;
    return (i + clamp((t - from) / (list[i] - from))) / STEPS;
  };
  const bar = (el: HTMLElement, k: number) => (el.style.transform = `scaleX(${k.toFixed(4)})`);

  const light = (i: number, go = false) => {
    tiles.forEach((t, n) => {
      t.toggleAttribute('data-lit', n === i);
      t.toggleAttribute('data-go', go && n === i);
      t.setAttribute('aria-label', n === i ? (go ? copy.go : copy.lit) : copy.tile);
    });
    lit = i;
  };
  /** Jamais deux fois de suite au même endroit, ni juste à côté : il faut chercher */
  const pick = () => {
    const far = tiles
      .map((_, n) => n)
      .filter((n) => Math.abs((n % 4) - (lit % 4)) + Math.abs((n >> 2) - (lit >> 2)) > 1);
    return far[Math.floor(Math.random() * far.length)];
  };
  const flip = (el: HTMLElement) => {
    const svg = el.querySelector('svg')!;
    svg.style.rotate = `${(parseFloat(svg.style.rotate) || 0) + 90}deg`;
    if (reduced) return;
    gsap.fromTo(
      el,
      { rotateX: -180, zIndex: 2 },
      { rotateX: 0, duration: 0.55, ease: 'expo.out', clearProps: 'transform,zIndex' },
    );
  };

  const begin = () => {
    running = true;
    start = performance.now();
    splits = [];
    bar(you.bar, 0);
    you.time.textContent = '–';
    status.textContent = copy.run.replace('{n}', '0');
    light(pick());
  };
  const finish = () => {
    running = false;
    const total = splits[STEPS - 1];
    const before = best;
    time.textContent = you.time.textContent = show(total);
    bar(you.bar, 1);
    bar(ghost.bar, before ? 1 : 0);
    if (rival) bar(rival.bar, 1);
    if (!before) status.textContent = copy.first;
    else if (total < before.total) status.textContent = copy.record.replace('{d}', show(before.total - total));
    else status.textContent = copy.slower.replace('{d}', show(total - before.total));
    if (!before || total < before.total) {
      best = { total, splits };
      store.set(best);
      ghost.time.textContent = show(total);
    }
    // Le mur entier se retourne en partant du dernier carreau
    const from = lit;
    light(-1);
    tiles.forEach((t, n) => {
      const d = Math.hypot((n % 4) - (from % 4), (n >> 2) - (from >> 2));
      gsap.delayedCall(reduced ? 0 : d * 0.07, () => {
        flip(t);
        sound.note(n, n >> 2, (n % 4) / 2 - 0.7);
      });
    });
    gsap.delayedCall(reduced ? 0 : 0.9, () => {
      if (running) return;
      light(5, true);
      if (byKey) tiles[5].focus({ preventScroll: true });
    });
  };

  const hit = (i: number) => {
    if (i !== lit) {
      // À côté : le mur dit non
      if (running && !reduced)
        gsap.fromTo(board, { x: -7 }, { x: 0, duration: 0.4, ease: 'elastic.out(1.2, .3)', clearProps: 'x' });
      return;
    }
    flip(tiles[i]);
    if (!running) return begin();
    splits.push((performance.now() - start) / 1000);
    sound.note(splits.length - 1, 1, (i % 4) / 2 - 0.7);
    status.textContent = copy.run.replace('{n}', String(splits.length));
    if (splits.length === STEPS) return finish();
    light(pick());
    if (byKey) tiles[lit].focus({ preventScroll: true });
  };
  // Le doigt et la souris comptent dès qu'ils se posent : un clic attendrait qu'ils se relèvent
  const onDown = (e: PointerEvent) => {
    const i = tiles.indexOf((e.target as HTMLElement).closest<HTMLButtonElement>('[data-chrono-tile]')!);
    if (i < 0 || !running) return;
    byKey = false;
    hit(i);
  };
  const onClick = (e: MouseEvent) => {
    const i = tiles.indexOf((e.target as HTMLElement).closest<HTMLButtonElement>('[data-chrono-tile]')!);
    if (i < 0) return;
    const key = e.detail === 0;
    if (running && !key) return;
    byKey = key;
    hit(i);
    if (running && key) tiles[lit].focus({ preventScroll: true });
  };

  const tick = () => {
    if (!running) return;
    const t = (performance.now() - start) / 1000;
    time.textContent = show(Math.min(t, 99.99));
    bar(you.bar, splits.length / STEPS);
    if (best) bar(ghost.bar, progress(best.splits, t));
    if (rival && alex) bar(rival.bar, Math.min(1, t / alex));
    // Parti sans finir : on remet tout à zéro
    if (t > 60) {
      running = false;
      status.textContent = copy.idle;
      time.textContent = show(0);
      bar(you.bar, 0);
      light(5, true);
    }
  };

  time.textContent = show(best?.total ?? 0);
  if (best) ghost.time.textContent = show(best.total);
  if (rival) rival.time.textContent = show(alex);
  light(5, true);
  board.addEventListener('pointerdown', onDown);
  board.addEventListener('click', onClick);
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    board.removeEventListener('pointerdown', onDown);
    board.removeEventListener('click', onClick);
  };
}
