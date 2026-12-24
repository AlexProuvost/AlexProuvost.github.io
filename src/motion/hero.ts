import { EDGES, heart, setWord, writeEdges } from '@/content/alex';
import { keepAlive } from '@/gl/alive';
import { Pace } from '@/gl/pace';
import { STRIDE, Wall } from '@/gl/wall';
import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { sound } from './sound';
import { clamp, damp, motion, smooth } from './store';

const QUARTER = Math.PI / 2;
const TURN = Math.PI * 2;
const isControl = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button');

/** Un seul carreau, quatre façons de le tourner : des cibles, des vagues, des boucles, des écailles */
const patterns: Array<(x: number, y: number) => number> = [
  (x, y) => (x + y) & 1,
  (_, y) => y & 1,
  (x, y) => ((x >> 1) + (y >> 1) + (x & 1 & ((y & 1) ^ 1))) & 1,
  (x, y) => (x & 1) ^ ((y >> 1) & 1),
];

type Tile = {
  x: number;
  y: number;
  /** Place en carreaux, pour les ondes et les motifs */
  u: number;
  v: number;
  /** Porte un morceau de lettre : un quart de tour ne peut y être que passager */
  lettered: boolean;
  /** Uni : un texte est posé dessus */
  plain: boolean;
  spin: number;
  goal: number;
  /** Avant de revenir en place, en secondes */
  home: number;
  /** Le retournement en cours : départ, arrivée, temps (négatif : pas encore parti) et durée */
  from: number;
  to: number;
  at: number;
  span: number;
  /** Motif du recto et du verso */
  turn: [number, number];
  bloom: number;
  wait: number;
};

/**
 * L'ouverture : ALEX peint sur un mur de carreaux qui bouge comme de l'eau (gl/wall.ts).
 *  - Arrivée : l'écran est cobalt, des lignes blanches s'y dessinent, le mot est là mais ses carreaux sont mélangés ;
 *    une onde les retourne un à un, et chacun se remet dans le bon sens.
 *  - La souris soulève le mur et tourne les carreaux qu'elle traverse ; ceux des lettres reviennent en place.
 *  - Un clic retourne tout le mur en partant de là : bleu sur blanc, blanc sur bleu. Sans visiteur, il le fait seul.
 *  - Au défilement, on plonge dans le fût du E jusqu'à l'aplat de la section suivante.
 *  - Au téléphone, ALEX remplit l'écran sur deux rangées. Une bosse se promène sous les carreaux et suit
 *    l'inclinaison de l'appareil ; le doigt qui glisse la prend.
 */
export function initHero(): () => void {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const stage = document.querySelector<HTMLElement>('[data-hero-stage]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-hero-canvas]');
  const line = document.querySelector<HTMLElement>('[data-hero-line]');
  if (!hero || !stage || !canvas || !line) return () => {};
  const html = document.documentElement;
  const calm = () => {
    html.classList.remove('opening');
    hero.dataset.tone = line.dataset.on = 'ink';
  };
  const stop = keepAlive(canvas, {
    start: (fresh, again) => raise({ hero, stage, canvas: fresh, line }, again),
    onLost: calm,
    giveUp: () => {
      calm();
      // La section devient plus courte : ce qu'on lisait en dessous ne doit pas bouger
      const before = hero.offsetHeight;
      const below = window.scrollY > before - window.innerHeight;
      html.classList.add('no-wall');
      if (below) window.scrollBy(0, hero.offsetHeight - before);
      ScrollTrigger.refresh();
    },
  });
  return () => {
    stop();
    html.classList.remove('no-wall');
  };
}

type Parts = { hero: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement; line: HTMLElement };

/** Monte le mur sur une toile. `again` : la précédente a été perdue, on reprend sans rejouer l'arrivée. */
function raise({ hero, stage, canvas, line }: Parts, again: boolean): () => void {
  const reduced = prefersReducedMotion();
  const html = document.documentElement;
  // Posée dans le <head> à l'arrivée sur l'accueil : l'écran est cobalt dès le premier affichage
  const opening = !again && html.classList.contains('opening') && !reduced && window.scrollY < window.innerHeight * 0.2;
  hero.dataset.tone = line.dataset.on = opening ? 'white' : 'ink';
  if (!opening) html.classList.remove('opening');

  const wall = new Wall(canvas);

  // ── Mise en place ──
  let W = 1;
  let H = 1;
  let size = 100;
  let cols = 1;
  let core = { x: 0, y: 0 };
  let depth = 1;
  const pace = new Pace();
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let drawn = 0;
  let tiles: Tile[] = [];
  let data = new Float32Array(0);
  /** Face visible (0 : bleu sur blanc, 1 : blanc sur bleu) et motif en cours */
  let face = opening ? 1 : 0;
  let pattern = 0;
  const edges = new Float32Array(EDGES * 4);

  const layout = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const gutter = clamp(W * 0.044, 20, 72);
    const measure = Math.min(W, 1760) - gutter * 2;
    const x = (W - measure) / 2;
    // Hauteur vraiment visible : au téléphone, la barre d'adresse couvre le bas de la scène
    const seen = H - parseFloat(getComputedStyle(stage).paddingBottom);
    // Le mot touche les deux marges ; les fûts s'allongent jusqu'à la hauteur voulue
    const poster = W < H * 0.8;
    const gap = Math.max(14, W * 0.05);
    const word = poster
      ? setWord(
          [
            [0, 1],
            [2, 3],
          ],
          x,
          seen * 0.475,
          measure,
          Math.min((seen * 0.68 - gap) / 2, measure * 0.86),
          gap,
        )
      : setWord([[0, 1, 2, 3]], x, seen * 0.485, measure, Math.min(seen * 0.5, measure * 1.05), 0);
    writeEdges(edges, word.spots);
    core = heart(word.spots[2]);
    depth = Math.hypot(W, H) / (62 * word.scale);

    // Les textes se lisent sur des carreaux unis
    const box = stage.getBoundingClientRect();
    const texts = [
      ...document.querySelectorAll<HTMLElement>('[data-nav] [data-nav-part]:not([href="#top"])'),
      line.firstElementChild!,
      line.lastElementChild!,
    ]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width)
      .map((r) => ({ left: r.left, right: r.right, top: r.top - box.top, bottom: r.bottom - box.top }))
      // Les liens du menu remplissent la barre : seule leur ligne de texte compte
      .map((r) => (r.top < 60 ? { ...r, top: 24, bottom: 52 } : r));

    // Un rang de plus sur chaque bord : le mur dépasse toujours de l'écran, même quand il se creuse
    cols = Math.max(5, Math.round(W / clamp(W / 12, 66, 168)));
    size = W / cols;
    // Le texte du bas tombe au milieu d'un rang
    const foot = line.firstElementChild!.getBoundingClientRect();
    const middle = foot.top + foot.height / 2 - box.top;
    const top = ((middle - size / 2) % size) - size;
    const rows = Math.ceil((H - top) / size);
    const old = tiles;
    tiles = [];
    for (let v = 0; v <= rows; v++)
      for (let u = -1; u <= cols; u++) {
        const cx = (u + 0.5) * size;
        const cy = top + (v + 0.5) * size;
        const near = (margin: number) =>
          cx + size / 2 > x - margin &&
          cx - size / 2 < x + measure + margin &&
          cy + size / 2 > word.top - margin &&
          cy - size / 2 < word.bottom + margin;
        const t = patterns[pattern](u + 1, v + 1);
        // Le hasard est fixe : le désordre de départ est toujours le même
        const lost = opening && face ? 1 + ((u * 7 + v * 5 + u * v * 3 + 99) % 3) : 0;
        tiles.push({
          x: cx,
          y: cy,
          u: cx / size,
          v: cy / size,
          lettered: near(size * 0.3),
          plain: texts.some(
            (r) =>
              cx + size / 2 > r.left && cx - size / 2 < r.right && cy + size / 2 > r.top && cy - size / 2 < r.bottom,
          ),
          spin: old.length ? 0 : lost * QUARTER,
          goal: old.length ? 0 : lost * QUARTER,
          home: 0,
          from: face * Math.PI,
          to: face * Math.PI,
          at: 1,
          span: 1,
          turn: [t, t],
          bloom: old.length || !opening ? 1 : 0,
          wait: 0,
        });
      }
    data = new Float32Array(tiles.length * STRIDE);
    wall.paint(edges);
    drawn = 0;
  };

  // ── L'eau ──
  const drops: Array<{ u: number; v: number; t: number; k: number }> = [];
  const pointer = { u: 0, v: 0, k: 0 };
  /** Quelqu'un touche au mur */
  let touched = false;
  const splash = (u: number, v: number, k: number) => {
    drops.push({ u, v, t: 0, k });
    if (drops.length > 4) drops.shift();
  };

  /** Le mur se retourne en partant de (u, v). `lag` : secondes par carreau de distance. */
  const flip = (u: number, v: number, lag: number, span: number, delay = 0) => {
    face = 1 - face;
    pattern = (pattern + 1) % patterns.length;
    tiles.forEach((t) => {
      const now = angle(t);
      t.from = now;
      t.to = Math.round(now / Math.PI) * Math.PI + Math.PI;
      if ((Math.round(t.to / Math.PI) & 1) !== face) t.to += Math.PI;
      t.span = span;
      t.at = -(delay + Math.hypot(t.u - u, t.v - v) * lag) / span;
      // Le motif change sur la face cachée, on ne le voit qu'une fois retourné
      t.turn[face] = patterns[pattern](Math.round(t.u + 0.5), Math.round(t.v + 0.5));
    });
  };
  const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const angle = (t: Tile) => t.from + (t.to - t.from) * ease(clamp(t.at));

  // ── Une image ──
  let p = 0;
  let clock = 0;
  let idle = 0;
  let last = -1;

  // ── Sans souris ── la bosse se promène seule ; pencher le téléphone la fait rouler, un doigt qui glisse la prend
  const roams = !reduced && window.matchMedia('(hover: none)').matches;
  const finger = { on: false, x: 0, y: 0 };
  const ball = { u: 0, v: 0, du: 0, dv: 0 };
  /** Inclinaison, de -1 à 1, par rapport à la façon dont on tient l'appareil depuis quelques secondes */
  const lean = { x: 0, y: 0, goalX: 0, goalY: 0, restX: NaN, restY: NaN };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null || (screen.orientation?.angle ?? 0) !== 0) return;
    if (Number.isNaN(lean.restX)) [lean.restX, lean.restY] = [e.gamma, e.beta];
    lean.restX += (e.gamma - lean.restX) * 0.006;
    lean.restY += (e.beta - lean.restY) * 0.006;
    lean.goalX = clamp((e.gamma - lean.restX) / 20, -1, 1);
    lean.goalY = clamp((e.beta - lean.restY) / 20, -1, 1);
  };
  const roll = (dt: number) => {
    const rows = H / size;
    const tilted = Math.min(1, Math.hypot(lean.x, lean.y) * 3);
    const u = cols * (0.5 + 0.44 * Math.sin(clock * 0.47));
    const v = rows * (0.46 + 0.38 * Math.sin(clock * 0.33 + 1));
    const pull = 1.5 * (1 - tilted * 0.85);
    ball.du += ((u - ball.u) * pull + lean.x * 34 - ball.du * 1.7) * dt;
    ball.dv += ((v - ball.v) * pull + lean.y * 34 - ball.dv * 1.7) * dt;
    ball.u += ball.du * dt;
    ball.v += ball.dv * dt;
    // Elle rebondit sur les bords de l'écran
    if (ball.u < 0 || ball.u > cols) ball.du *= -0.5;
    if (ball.v < 0 || ball.v > rows) ball.dv *= -0.5;
    ball.u = clamp(ball.u, 0, cols);
    ball.v = clamp(ball.v, 0, rows);
  };

  const turn = (t: Tile) => {
    // Pas pendant qu'il se retourne
    if (t.at < 1) return false;
    t.goal += QUARTER;
    if (t.lettered) t.home = 0.75;
    return true;
  };

  const draw = (dt: number) => {
    if (drawn !== dpr) {
      wall.resize(W, H, dpr, size);
      drawn = dpr;
    }
    clock += dt;
    const { mouse } = motion;
    const r = stage.getBoundingClientRect();
    const calmed = 1 - smooth(0.01, 0.16, p);
    const over = finger.on || (!reduced && mouse.active && mouse.y < r.bottom && p < 0.12);
    // Après l'arrivée seulement : le mot se lit d'abord en entier
    const roaming = roams && !finger.on && p < 0.12 && clock > (opening ? 4 : 1);
    lean.x = damp(lean.x, lean.goalX, 0.12, dt);
    lean.y = damp(lean.y, lean.goalY, 0.12, dt);
    if (roaming) {
      if (pointer.k < 0.02) [ball.u, ball.v, ball.du, ball.dv] = [cols * 0.5, H / size, 0, 0];
      roll(dt);
      cross(ball.u, ball.v, false);
    }
    if (over || roaming) {
      const at = finger.on ? finger : mouse;
      const u = roaming ? ball.u : at.x / size;
      const v = roaming ? ball.v : (at.y - r.top) / size;
      pointer.u = pointer.k < 0.02 ? u : damp(pointer.u, u, 0.2, dt);
      pointer.v = pointer.k < 0.02 ? v : damp(pointer.v, v, 0.2, dt);
      if (finger.on) [ball.u, ball.v, ball.du, ball.dv] = [u, v, 0, 0];
    }
    touched = over;
    pointer.k = damp(pointer.k, over ? 1 : roaming ? 0.85 : 0, 0.07, dt);
    for (let i = drops.length - 1; i >= 0; i--) if ((drops[i].t += dt) > 3.4) drops.splice(i, 1);

    tiles.forEach((t, i) => {
      if (t.at < 1) t.at = Math.min(1, t.at + dt / t.span);
      if (t.home > 0 && (t.home -= dt) <= 0) t.goal = Math.ceil(t.goal / TURN - 0.001) * TURN;
      t.spin = damp(t.spin, t.goal, 0.11, dt);
      if (t.wait > 0) t.wait -= dt;
      else if (t.bloom < 1) t.bloom = Math.min(1, t.bloom + dt / 0.7);

      // Une houle lente passe toujours ; la souris et les gouttes s'y ajoutent
      const swell = clock * 0.9 + t.u * 0.55 + t.v * 0.38;
      let h = Math.sin(swell) * 0.05;
      // Le téléphone penche : tous les carreaux suivent, chacun à sa façon, et la lumière glisse dessus
      const slack = 0.75 + 0.4 * Math.sin(t.u * 1.3 + t.v * 0.9);
      let gx = Math.cos(swell) * 0.075 + lean.x * slack;
      let gy = Math.cos(swell * 0.83 + 1) * 0.06 + lean.y * slack;
      if (pointer.k > 0.01) {
        const dx = t.u - pointer.u;
        const dy = t.v - pointer.v;
        const g = Math.exp(-(dx * dx + dy * dy) / 1.8) * pointer.k;
        h += g * 0.95;
        gx += dx * g * 1.1;
        gy += dy * g * 1.1;
      }
      for (const d of drops) {
        const dx = t.u - d.u;
        const dy = t.v - d.v;
        const dist = Math.hypot(dx, dy) + 0.001;
        const front = dist - d.t * 6.4;
        if (front > 1.4) continue;
        const a = Math.exp(-front * front * 0.3) * Math.exp(-d.t * 0.8) * d.k;
        h += Math.cos(front * 2.2) * a * 0.7;
        const slope = Math.sin(front * 2.2) * a * 1.3;
        gx += (dx / dist) * slope;
        gy += (dy / dist) * slope;
      }
      // Un carreau qui se retourne monte au-dessus de ses voisins, sinon il les traverse
      const k = clamp(t.at);
      if (k > 0 && k < 1) h += Math.sin(k * Math.PI) * 1.5;
      const mark = t.lettered ? 2 : 0;
      data.set(
        [
          t.x,
          t.y,
          t.spin,
          angle(t),
          h * calmed,
          gx * calmed,
          gy * calmed,
          t.turn[0] + mark,
          t.turn[1] + mark,
          smooth(0, 1, t.bloom) * (t.plain ? -1 : 1),
        ],
        i * STRIDE,
      );
    });

    const dive = smooth(0, 1, clamp((p - 0.04) / 0.86));
    const zoom = Math.pow(depth, dive);
    // Derrière les carreaux qui se soulèvent : le joint, clair ou profond selon la face
    const deep = shade();
    wall.render(data, { x: core.x, y: core.y, zoom, flood: smooth(0.5, 0.86, dive) }, [
      0.78 + (0.1 - 0.78) * deep,
      0.81 + (0.13 - 0.81) * deep,
      0.92 + (0.72 - 0.92) * deep,
    ]);
  };
  let dark = face;
  const shade = () => (dark = damp(dark, face, 0.05, motion.dt));

  /** Les textes prennent la couleur qui se lit sur le carreau du dessous, au moment où il se retourne */
  const tone = (u: number, v: number) => {
    let best = tiles[0];
    let least = Infinity;
    for (const t of tiles) {
      const d = Math.abs(t.u - u) + Math.abs(t.v - v);
      if (d < least) [best, least] = [t, d];
    }
    return Math.cos(angle(best)) < 0 ? 'white' : 'ink';
  };
  const paint = (el: HTMLElement, key: 'tone' | 'on', value: string) => {
    if (el.dataset[key] !== value) el.dataset[key] = value;
  };
  const tint = () => {
    const nav = tone((W * 0.8) / size, 38 / size);
    if (nav === 'ink') html.classList.remove('opening');
    paint(hero, 'tone', p > 0.45 ? 'white' : nav);
    paint(line, 'on', tone((W * 0.14) / size, (H - 60) / size));
  };

  // Avant toute mesure : le bouton du son prend sa place sous la ligne
  html.classList.add('gl');
  layout();
  // Mouvement réduit : une image fixe
  if (reduced) draw(0);

  // ── Défilement, souris, taille ──
  let visible = true;
  const tick = () => {
    if (!visible || document.hidden) return;
    dpr = pace.check(dpr);
    draw(motion.dt);
    tint();
    // Personne ne touche au mur : il se retourne tout seul, une goutte entre deux
    if (p > 0.01 || touched) idle = Math.min(idle, 2);
    const before = idle;
    idle += motion.dt;
    const u = (0.2 + 0.6 * ((clock * 0.37) % 1)) * cols;
    const v = (0.25 + 0.5 * ((clock * 0.61) % 1)) * (H / size);
    if (before < 5 && idle >= 5) splash(u, v, 1);
    if (idle > 9) {
      idle = 0;
      splash(u, v, 1.1);
      flip(u, v, 0.085, 0.95);
    }
  };
  const st = reduced
    ? null
    : ScrollTrigger.create({
        trigger: hero,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          p = self.progress;
          line.style.opacity = String(1 - smooth(0.02, 0.14, p));
          // On plonge toujours dans le cobalt : si les lettres sont blanches, le mur se remet à l'endroit
          if (p > 0.015 && face === 1) flip(core.x / size, core.y / size, 0.03, 0.55);
        },
      });
  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible && reduced) draw(0);
      // Hors de vue, la toile rend sa mémoire : un téléphone en a peu, et la mer du bas en demande aussi
      if (visible) return;
      wall.rest();
      drawn = 0;
    },
    { rootMargin: '60% 0px' },
  );
  io.observe(stage);

  /** Ce qui traverse un carreau le tourne, comme sur le mur d'outils */
  function cross(u: number, v: number, loud: boolean) {
    const i = tiles.findIndex((t) => Math.abs(t.u - u) <= 0.5 && Math.abs(t.v - v) <= 0.5);
    if (i === last) return;
    last = i;
    // La promenade ne touche pas au nom : elle le soulève, sans le brouiller
    if (i < 0 || (!loud && tiles[i].lettered)) return;
    if (turn(tiles[i]) && loud) sound.note(Math.floor(tiles[i].u), Math.floor(tiles[i].v), (u / cols) * 1.4 - 0.7);
  }
  const onMove = (e: PointerEvent) => {
    if (p > 0.1) return;
    // Le défilement garde le geste vertical (touch-action) ; un doigt posé ou qui glisse de côté tient la bosse
    if (e.pointerType === 'touch') Object.assign(finger, { on: true, x: e.clientX, y: e.clientY });
    cross(e.clientX / size, (e.clientY - stage.getBoundingClientRect().top) / size, true);
  };
  const onRelease = () => (finger.on = false);
  const touches = ['pointerup', 'pointercancel', 'pointerleave'] as const;
  // iOS demande une autorisation pour l'inclinaison : pas question d'ouvrir le site sur une question
  const tilts = roams && 'DeviceOrientationEvent' in window && !('requestPermission' in DeviceOrientationEvent);
  // Le clic n'arrive au doigt qu'après un vrai toucher, jamais pendant un défilement
  const onClick = (e: MouseEvent) => {
    if (isControl(e.target) || p > 0.1) return;
    const u = e.clientX / size;
    const v = (e.clientY - stage.getBoundingClientRect().top) / size;
    idle = -4;
    splash(u, v, 1.5);
    flip(u, v, 0.075, 0.9);
    sound.drop(1.1, (e.clientX / W) * 1.4 - 0.7);
  };
  if (!reduced) {
    stage.addEventListener('pointerdown', onMove);
    stage.addEventListener('pointermove', onMove);
    touches.forEach((n) => stage.addEventListener(n, onRelease));
    stage.addEventListener('click', onClick);
    if (tilts) window.addEventListener('deviceorientation', onTilt);
  }

  let known = '';
  const ro = new ResizeObserver(() => {
    // Sur mobile, la hauteur bouge avec la barre d'adresse : seule la largeur refait le mur
    const now = window.matchMedia('(pointer: coarse)').matches
      ? `${stage.clientWidth}`
      : `${stage.clientWidth}x${stage.clientHeight}`;
    if (now === known) return;
    const first = !known;
    known = now;
    if (first) return;
    layout();
    if (reduced) draw(0);
  });
  ro.observe(stage);

  // ── L'arrivée ──
  if (opening) {
    const u = core.x / size;
    const v = core.y / size;
    tiles.forEach((t) => {
      const far = Math.hypot(t.u - u, t.v - v);
      t.wait = 0.1 + far * 0.045;
    });
    flip(u, v, 0.095, 0.95, 1.05);
    gsap.delayedCall(1.05, () => splash(u, v, 1.5));
  }
  /** À l'arrivée, chaque carreau se remet dans le bon sens en même temps qu'il se retourne */
  let settling = opening;
  const settle = () => {
    if (!settling) return;
    settling = false;
    tiles.forEach((t) => {
      if (t.goal === 0) return;
      if (t.at > 0) t.goal = 0;
      else settling = true;
    });
  };
  if (!reduced) {
    gsap.ticker.add(settle);
    gsap.ticker.add(tick);
  }

  return () => {
    gsap.ticker.remove(settle);
    gsap.ticker.remove(tick);
    st?.kill();
    io.disconnect();
    ro.disconnect();
    stage.removeEventListener('pointerdown', onMove);
    stage.removeEventListener('pointermove', onMove);
    touches.forEach((n) => stage.removeEventListener(n, onRelease));
    stage.removeEventListener('click', onClick);
    window.removeEventListener('deviceorientation', onTilt);
    html.classList.remove('gl');
    wall.dispose();
  };
}
