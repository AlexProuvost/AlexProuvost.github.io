import { strokeTile, THIN } from '../motif';
import { clamp, damp, lerp, smooth } from '../store';

const QUARTER = Math.PI / 2;
const TAU = Math.PI * 2;

export type Box = { x: number; y: number; w: number; h: number };

/** Ce qu'une devanture sait au moment de se peindre */
export type Scene = {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** Côté d'un carreau, et carreaux visibles (le dernier de chaque rangée peut dépasser) */
  size: number;
  cols: number;
  rows: number;
  /** Écran de téléphone */
  tall: boolean;
  /** Les codes des lettres du nom : deux noms ne donnent jamais le même dessin */
  letters: number[];
  /** Secondes depuis que cette devanture est montée (0 : tout remettre à zéro) */
  age: number;
  time: number;
  /** 0 : aller droit à l'état final, sans animation */
  dt: number;
  /** Souris lissée, de -1 à 1 depuis le centre */
  mouse: { x: number; y: number };
};

export type Idea = {
  bg: string;
  ink: string;
  /** La voix du nom : capitales (par défaut), bas de casse, ou italique à empattements */
  face?: 'low' | 'serif';
  /** Le nom fait lui-même le décor : répété en rangées, ou entouré de ses propres contours (vitrine.ts) */
  mode?: 'rows' | 'echo';
  /** La place du nom, en part de l'écran */
  box: (s: Pick<Scene, 'W' | 'size' | 'rows' | 'tall'>) => Box;
  /** Rend vrai tant que quelque chose bouge */
  paint?: (s: Scene) => boolean;
  /** La souris passe sur ce carreau */
  poke?: (x: number, y: number) => boolean;
};

const out = (t: number) => 1 - Math.pow(1 - clamp(t), 4);

/** Le magasin : un store rayé qui bouge dans le vent */
const store = (): Idea => ({
  bg: '#ffc93c',
  ink: '#1a1330',
  box: () => ({ x: 0.05, y: 0.33, w: 0.9, h: 0.5 }),
  paint({ ctx, W, H, size, letters, age, time, dt }) {
    const k = dt ? out(age / 1.1) : 1;
    const n = Math.max(6, Math.round(W / (size * 0.72)) | 1);
    const w = W / n;
    for (let i = 0; i < n; i++) {
      const h = H * 0.2 * k + Math.sin(time * 1.7 + i * 0.6) * H * 0.009 * k;
      ctx.fillStyle = i % 2 ? '#fff2dd' : letters[i % letters.length] % 5 ? '#ff4f2e' : '#1a1330';
      ctx.beginPath();
      ctx.rect(i * w, 0, w + 0.5, h);
      ctx.arc((i + 0.5) * w, h, w / 2, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#1a1330';
    ctx.fillRect(0, 0, W, 6 * k);
    return true;
  },
});

/** Le carreau du site : chaque lettre du nom tourne ses arcs */
const arcs = (): Idea => {
  let cells: Array<{ x: number; y: number; grow: number; angle: number; goal: number }> = [];
  let known: number[] = [];
  let grid = '';
  return {
    bg: '#103d30',
    ink: '#f8ecd2',
    box: ({ tall }) => (tall ? { x: 0.07, y: 0.48, w: 0.86, h: 0.36 } : { x: 0.05, y: 0.13, w: 0.55, h: 0.74 }),
    paint({ ctx, size, cols, rows, tall, letters, age, dt }) {
      if (grid !== `${cols} ${rows}` || !age) {
        grid = `${cols} ${rows}`;
        cells = Array.from({ length: cols * rows }, (_, i) => ({
          x: i % cols,
          y: Math.floor(i / cols),
          grow: 0,
          angle: 0,
          goal: 0,
        }));
        known = [];
      }
      if (known !== letters) {
        known = letters;
        cells.forEach((c) => {
          const code = letters[(c.x + c.y * 3) % letters.length] * 31 + letters.length * 7;
          const turn = ((code >> ((c.x + c.y) % 4)) & 1) * QUARTER;
          // Toujours vers l'avant, au quart de tour voulu
          while (Math.abs(((c.goal - turn) / Math.PI) % 1) > 0.01) c.goal += QUARTER;
        });
      }
      let moving = false;
      ctx.strokeStyle = '#f5a45d';
      for (const c of cells) {
        const on = (tall ? c.y < Math.floor(rows * 0.42) : c.x >= Math.floor(cols * 0.64)) ? THIN * 1.25 : 0;
        c.grow = dt ? damp(c.grow, on, 0.14, dt) : on;
        c.angle = dt ? damp(c.angle, c.goal, 0.12, dt) : c.goal;
        if (Math.abs(c.grow - on) > 0.002 || Math.abs(c.angle - c.goal) > 0.003) moving = true;
        if (c.grow > 0.01) strokeTile(ctx, (c.x + 0.5) * size, (c.y + 0.5) * size, size, c.angle, c.grow);
      }
      return moving;
    },
    poke(x, y) {
      const c = cells.find((o) => o.x === x && o.y === y);
      if (!c || c.grow < 0.05) return false;
      c.goal += QUARTER;
      return true;
    },
  };
};

/** Une fleur d'encres superposées : un pétale par lettre */
const flower = (): Idea => {
  const inks = ['#ff6547', '#ff9ab8', '#ffb84a'];
  let long: number[] = [];
  return {
    bg: '#fbe3da',
    ink: '#7a1436',
    face: 'serif',
    box: ({ tall }) => (tall ? { x: 0.07, y: 0.58, w: 0.86, h: 0.28 } : { x: 0.05, y: 0.18, w: 0.5, h: 0.66 }),
    paint({ ctx, W, H, tall, letters, age, time, dt, mouse }) {
      if (!age) long = [];
      const n = clamp(letters.length, 6, 17);
      const R = tall ? Math.min(W * 0.52, H * 0.29) : Math.min(H * 0.62, W * 0.27);
      const half = R * Math.min(0.42, Math.sin(Math.PI / n) * 1.35);
      ctx.save();
      ctx.translate(tall ? W * 0.5 : W * 0.77, tall ? H * 0.29 : H * 0.51);
      ctx.globalCompositeOperation = 'multiply';
      for (let i = 0; i < n; i++) {
        const goal = 0.7 + ((letters[i % letters.length] % 7) / 7) * 0.42;
        long[i] = dt ? damp(long[i] ?? 0, goal, 0.07, dt) : goal;
        const open = dt ? out(age * 0.8 - i * 0.045) : 1;
        const breath = 1 + Math.sin(time * 1.1 + i * 1.7) * 0.025;
        const L = R * long[i] * open * breath;
        ctx.save();
        ctx.rotate((i / n) * TAU + time * 0.07 + mouse.x * 0.4 + (1 - open) * 0.9);
        ctx.fillStyle = inks[i % inks.length];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-half * 1.5, -L * 0.42, -half * 1.15, -L, 0, -L);
        ctx.bezierCurveTo(half * 1.15, -L, half * 1.5, -L * 0.42, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#7a1436';
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.13 * (dt ? out(age * 1.4) : 1), 0, TAU);
      ctx.fill();
      ctx.restore();
      return true;
    },
  };
};

/** Le nom, répété en rangées qui se passent leur hauteur */
const rows = (): Idea => ({
  bg: '#d9f21d',
  ink: '#15170c',
  mode: 'rows',
  box: () => ({ x: 0, y: 0, w: 1, h: 1 }),
});

/** Un jeu de cubes : chaque lettre choisit une forme et deux couleurs */
const blocks = (): Idea => {
  const [cream, red, blue, sun, black, pink] = ['#f3ead9', '#e5392c', '#2253d8', '#f8b91c', '#17161a', '#f5aec4'];
  const pairs = [
    [red, cream],
    [blue, sun],
    [sun, black],
    [cream, red],
    [black, pink],
    [pink, blue],
    [cream, blue],
  ];
  /** Une forme dans un carré de côté 2, centré */
  const shapes: Array<(c: CanvasRenderingContext2D) => void> = [
    (c) => c.arc(0, 0, 0.82, 0, TAU),
    (c) => {
      c.moveTo(-1, -1);
      c.arc(-1, -1, 2, 0, QUARTER);
    },
    (c) => {
      c.arc(0, -1, 1, 0, Math.PI);
      c.moveTo(1, 0);
      c.arc(0, 0, 1, 0, Math.PI);
    },
    (c) => {
      c.moveTo(-1, 1);
      c.lineTo(1, 1);
      c.lineTo(-1, -1);
    },
    (c) => {
      c.arc(0, 0, 0.9, 0, TAU);
      c.moveTo(0.5, 0);
      c.arc(0, 0, 0.5, 0, TAU, true);
      c.moveTo(0.22, 0);
      c.arc(0, 0, 0.22, 0, TAU);
    },
    (c) => [-1, -0.2, 0.6].forEach((x) => c.rect(x, -1, 0.4, 2)),
    (c) => {
      c.moveTo(-1, -1);
      c.arc(1, -1, 2, Math.PI, QUARTER, true);
      c.arc(-1, 1, 2, 0, -QUARTER, true);
    },
    (c) =>
      [-0.5, 0.5].forEach((x) =>
        [-0.5, 0.5].forEach((y) => {
          c.moveTo(x + 0.36, y);
          c.arc(x, y, 0.36, 0, TAU);
        }),
      ),
  ];
  type Cell = { x: number; y: number; code: number; pop: number; angle: number; goal: number; wait: number };
  let cells: Cell[] = [];
  let known: number[] = [];
  let grid = '';
  /** Un nombre entier de cubes sur la largeur */
  const across = (W: number, size: number) => Math.max(2, Math.round(W / size));
  let next = 0;
  return {
    bg: cream,
    ink: black,
    box: ({ tall, W, size, rows: r }) =>
      tall
        ? { x: 0.07, y: Math.floor(r * 0.5) / r + 0.05, w: 0.86, h: 0.32 }
        : { x: 0.04, y: 0.09, w: Math.ceil(across(W, size) * 0.5) / across(W, size) - 0.08, h: 0.76 },
    paint({ ctx, W, size, rows: r, tall, letters, age, time, dt }) {
      const cols = across(W, size);
      if (grid !== `${cols} ${r} ${tall}` || !age) {
        grid = `${cols} ${r} ${tall}`;
        cells = [];
        for (let y = 0; y < r; y++)
          for (let x = 0; x < cols; x++)
            if (tall ? y < Math.floor(r * 0.5) : x >= Math.ceil(cols * 0.5))
              cells.push({ x, y, code: -1, pop: 0, angle: 0, goal: 0, wait: (x + r - y) * 0.03 });
        known = [];
        next = time + 1.4;
      }
      if (known !== letters) {
        known = letters;
        for (const c of cells) {
          const code = letters[(c.x + c.y * 3) % letters.length] * 7 + c.x * 5 + c.y * 11;
          if (code === c.code) continue;
          if (c.code >= 0) c.wait = 0;
          Object.assign(c, { code, pop: 0, goal: ((code >> 2) % 4) * QUARTER });
          c.angle = c.goal - QUARTER;
        }
      }
      // De temps en temps, un cube tourne tout seul
      if (dt && time > next) {
        next = time + 0.35;
        cells[Math.floor(Math.random() * cells.length)].goal += QUARTER;
      }
      const half = size / 2;
      // Les cubes s'élargissent d'un rien pour tomber juste au bord
      ctx.save();
      ctx.scale(W / (cols * size), 1);
      for (const c of cells) {
        ctx.fillStyle = pairs[c.code % pairs.length][0];
        ctx.fillRect(c.x * size, c.y * size, size + 0.6, size + 0.6);
      }
      for (const c of cells) {
        if ((c.wait -= dt) > 0 && dt) continue;
        c.pop = dt ? damp(c.pop, 1, 0.12, dt) : 1;
        c.angle = dt ? damp(c.angle, c.goal, 0.12, dt) : c.goal;
        ctx.save();
        ctx.translate(c.x * size + half, c.y * size + half);
        ctx.rotate(c.angle);
        ctx.scale(half * c.pop, half * c.pop);
        ctx.fillStyle = pairs[c.code % pairs.length][1];
        ctx.beginPath();
        shapes[(c.code >> 1) % shapes.length](ctx);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return true;
    },
    poke(x, y) {
      const c = cells.find((o) => o.x === x && o.y === y);
      if (!c) return false;
      c.goal += QUARTER;
      return true;
    },
  };
};

/** Un soleil en trame d'imprimerie, qui se lève sur l'eau : un rayon par lettre */
const sunrise = (): Idea => {
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',');
  const [gold, coral, rose] = [
    [255, 200, 70],
    [255, 92, 56],
    [255, 72, 150],
  ];
  return {
    bg: '#17114a',
    ink: '#ffeadb',
    face: 'low',
    box: ({ tall }) => (tall ? { x: 0.07, y: 0.6, w: 0.86, h: 0.26 } : { x: 0.05, y: 0.17, w: 0.46, h: 0.66 }),
    paint({ ctx, W, H, tall, letters, age, time, dt, mouse }) {
      const step = clamp(W / 74, 11, 21);
      const horizon = tall ? H * 0.4 : H * 0.68;
      const R = tall ? Math.min(W * 0.4, H * 0.27) : Math.min(H * 0.46, W * 0.24);
      const cx = (tall ? W * 0.5 : W * 0.76) + mouse.x * R * 0.16;
      const cy = lerp(horizon + R * 1.1, horizon - R * 0.36, dt ? out(age / 2.4) : 1) + mouse.y * R * 0.08;
      const rays = clamp(letters.length, 5, 22);
      const end = tall ? H * 0.57 : H;
      let odd = 0;
      for (let y = step / 2; y < end; y += step * 0.866) {
        odd ^= 1;
        const t = y / end;
        ctx.fillStyle = `rgb(${t < 0.5 ? mix(gold, coral, t * 2) : mix(coral, rose, t * 2 - 1)})`;
        ctx.beginPath();
        const deep = (y - horizon) / (end - horizon);
        const drift = deep > 0 ? Math.sin(y * 0.11 - time * 2.1) * R * 0.2 * (0.3 + deep) : 0;
        const band = deep > 0 ? 0.5 + 0.5 * Math.sin(deep * 24 - time * 2.6) : 1;
        const dy = deep > 0 ? horizon - (y - horizon) * 1.15 - cy : y - cy;
        for (let x = odd ? step / 2 : 0; x < W + step; x += step) {
          const dx = x + drift - cx;
          const d = Math.hypot(dx, dy);
          if (d > R * 2.1) continue;
          let v = smooth(R * 1.04, R * 0.5, d);
          if (deep > 0) v *= band * 0.8 * (1 - deep * 0.55);
          else if (d > R * 0.9) {
            const ray = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * rays + time * 0.5);
            v = Math.max(v, ray * ray * 0.3 * smooth(R * 2.1, R * 1.05, d));
          }
          const r = step * 0.6 * Math.sqrt(v);
          if (r < 0.7) continue;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TAU);
        }
        ctx.fill();
      }
      return true;
    },
  };
};

/** Un sol en damier qui ondule jusqu'à l'horizon */
const floor = (): Idea => ({
  bg: '#fff3e2',
  ink: '#c4161c',
  box: ({ tall }) => (tall ? { x: 0.07, y: 0.07, w: 0.86, h: 0.4 } : { x: 0.05, y: 0.08, w: 0.9, h: 0.4 }),
  paint({ ctx, W, H, tall, letters, age, time, dt, mouse }) {
    const horizon = H * (tall ? 0.57 : 0.6);
    const drop = (H - horizon) * 1.12;
    const wide = tall ? W * 0.42 : W * 0.17;
    const sum = letters.reduce((a, b) => a + b, 0);
    const [a, b] = [0.5 + (sum % 5) * 0.09, 0.45 + (sum % 7) * 0.07];
    const tide = 0.34 * (dt ? out(age / 1.8) : 1);
    const far = 11;
    const walk = time * 0.55;
    const from = Math.floor(walk);
    const cx = W * ((tall ? 0.62 : 0.68) - mouse.x * 0.12);
    const at = (u: number, j: number) => {
      const z = Math.max(0.42, j - walk + 0.5);
      const swell = Math.sin(u * a + time * 1.3) * Math.cos(j * b + time * 0.7) * tide * clamp(z / 1.8);
      return [cx + (u * wide) / z, horizon + (drop * (0.62 + swell)) / z] as const;
    };
    ctx.fillStyle = '#c4161c';
    ctx.beginPath();
    for (let j = from + far; j >= from; j--) {
      const z = Math.max(0.42, j - walk + 0.5);
      const n = Math.ceil((W * 0.82 * (z + 1)) / wide) + 1;
      for (let i = -n; i < n; i++) {
        if ((i + j) & 1) continue;
        const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
        ctx.lineTo(r[0], r[1]);
        ctx.lineTo(s[0], s[1]);
        ctx.closePath();
      }
    }
    ctx.fill();
    return true;
  },
});

/** Les contours du nom résonnent autour de lui, comme les sillons d'un disque */
const echo = (): Idea => ({
  bg: '#2a0f57',
  ink: '#fff0c9',
  mode: 'echo',
  box: ({ tall }) => (tall ? { x: 0.14, y: 0.24, w: 0.72, h: 0.5 } : { x: 0.14, y: 0.2, w: 0.72, h: 0.56 }),
});

/** Du nom vers le bord */
export const ECHOES = ['#e8344e', '#ff7a2f', '#ffc02e', '#fff0c9', '#16b39a', '#1267a8'];

/** Huit devantures. Le bleu qui les encadre, la grille et le nom géant restent ; tout le reste change. */
export const createIdeas = (): Idea[] => [store(), arcs(), flower(), rows(), blocks(), sunrise(), floor(), echo()];
