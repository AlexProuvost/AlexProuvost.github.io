import { FitLine, NARROW, WIDE } from '../fit';
import { gsap } from '../gsap';
import { strokeTile, THIN } from '../motif';
import { prefersReducedMotion } from '../reducedMotion';
import { sound } from '../sound';
import { clamp, damp, lerp, motion, smooth } from '../store';

const QUARTER = Math.PI / 2;

type Box = { x: number; y: number; w: number; h: number };
type Idea = {
  bg: string;
  ink: string;
  line: string;
  /** Ce carreau porte-t-il le motif ? `tall` : écran de téléphone */
  zone: (x: number, y: number, cols: number, rows: number, tall: boolean) => boolean;
  /** La place du nom, en part de l'écran */
  box: (cols: number, rows: number, tall: boolean) => Box;
  /** Un store rayé au-dessus de la porte, ou un seul carreau géant */
  extra?: 'awning' | 'giant';
};

/** Sept devantures : même alphabet, même carreau, sept façons de les poser */
const ideas: Idea[] = [
  {
    bg: '#ffc93c',
    ink: '#1a1330',
    line: '#ff4f2e',
    zone: () => false,
    box: () => ({ x: 0.05, y: 0.33, w: 0.9, h: 0.5 }),
    extra: 'awning',
  },
  {
    bg: '#103d30',
    ink: '#f8ecd2',
    line: '#f5a45d',
    zone: (x, y, cols, rows, tall) => (tall ? y < Math.floor(rows * 0.42) : x >= Math.ceil(cols * 0.64)),
    box: (cols, rows, tall) => (tall ? { x: 0.07, y: 0.48, w: 0.86, h: 0.36 } : { x: 0.05, y: 0.09, w: 0.55, h: 0.72 }),
  },
  {
    bg: '#ff4f2e',
    ink: '#fff2dd',
    line: '#1a1330',
    zone: () => false,
    box: (cols, rows, tall) => (tall ? { x: 0.07, y: 0.06, w: 0.86, h: 0.36 } : { x: 0.05, y: 0.09, w: 0.5, h: 0.72 }),
    extra: 'giant',
  },
  {
    bg: '#ffd4e0',
    ink: '#b80f3a',
    line: '#b80f3a',
    zone: (x, y, cols, rows) => y >= rows - 2,
    box: (cols, rows) => ({ x: 0.05, y: 0.08, w: 0.9, h: 0.76 - 2 / rows }),
  },
  {
    bg: '#1a1330',
    ink: '#fff2dd',
    line: '#ff8fb1',
    zone: (x, y, cols, rows, tall) => y < Math.floor(rows * (tall ? 0.3 : 0.34)) || (!tall && x >= cols - 2),
    box: (cols, rows, tall) => {
      const top = Math.floor(rows * (tall ? 0.3 : 0.34)) / rows + 0.05;
      return { x: 0.05, y: top, w: tall ? 0.9 : 1 - 2.2 / cols - 0.09, h: 0.87 - top };
    },
  },
  {
    bg: '#c9e6ff',
    ink: '#12225c',
    line: '#12225c',
    zone: () => false,
    box: (cols, rows, tall) => (tall ? { x: 0.07, y: 0.5, w: 0.86, h: 0.34 } : { x: 0.45, y: 0.09, w: 0.5, h: 0.72 }),
    extra: 'giant',
  },
  {
    bg: '#f4ead8',
    ink: '#27472c',
    line: '#d9822b',
    zone: (x, y, cols, rows, tall) => (tall ? y >= rows - 2 : x < Math.floor(cols * 0.3)),
    box: (cols, rows, tall) =>
      tall
        ? { x: 0.07, y: 0.08, w: 0.86, h: 0.72 - 2 / rows }
        : { x: Math.floor(cols * 0.3) / cols + 0.04, y: 0.09, w: 0.92 - Math.floor(cols * 0.3) / cols, h: 0.72 },
  },
];

/** La hauteur commune la plus grande qui fait tenir toutes les lignes, chacune bornée par sa propre limite */
function cap(most: number[], share: number[], h: number) {
  let lo = 0;
  let hi = Math.max(...most);
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (most.reduce((sum, m, n) => sum + Math.min(m, mid) * share[n], 0) > h) hi = mid;
    else lo = mid;
  }
  return lo;
}

/** Coupe le nom en trois lignes au plus : on garde la coupe qui remplit le mieux la place (w × h) */
function split(name: string, w: number, h: number): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return words;
  let best = words;
  let most = 0;
  const n = Math.min(words.length, 9);
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const lines = [words[0]];
    for (let i = 1; i < words.length; i++) {
      if (i < n && mask & (1 << (i - 1))) lines.push(words[i]);
      else lines[lines.length - 1] += ` ${words[i]}`;
    }
    if (lines.length > 3) continue;
    // Une lettre prend, en moyenne, de la moitié de son corps à une fois son corps selon la largeur de la police
    const tallest = lines.map((l) => w / (l.length * 0.5));
    const c = cap(tallest, Array(lines.length).fill(0.88), h);
    const sizes = tallest.map((m) => Math.min(m, c));
    let area = lines.reduce((sum, l, i) => sum + sizes[i] * Math.min(w, sizes[i] * l.length * 0.92), 0);
    // Un petit mot ne doit pas écraser les autres
    area /= 1 + Math.max(0, Math.max(...sizes) / Math.min(...sizes) - 1.5);
    if (area > most) [best, most] = [lines, area];
  }
  return best;
}

/**
 * La devanture. Le visiteur tape son nom : les lettres remplissent la place, et leur code décide du sens de chaque
 * carreau, donc le motif change à chaque frappe. « Une autre idée » recouvre tout de carreaux, puis dévoile la suivante.
 * Tant que personne n'y touche, des exemples s'écrivent tout seuls.
 */
export function initVitrine(): () => void {
  const root = document.querySelector<HTMLElement>('[data-vitrine]');
  const stage = root?.querySelector<HTMLElement>('[data-vitrine-stage]');
  const canvas = stage?.querySelector('canvas');
  const input = root?.querySelector<HTMLInputElement>('[data-vitrine-input]');
  const holder = root?.querySelector<HTMLElement>('[data-vitrine-name]');
  const tagline = root?.querySelector<HTMLElement>('[data-vitrine-tagline]');
  const device = root?.querySelector<HTMLButtonElement>('[data-vitrine-device]');
  const next = root?.querySelector<HTMLButtonElement>('[data-vitrine-next]');
  const quote = root?.closest('[data-offer]')?.querySelector<HTMLElement>('[data-quote]');
  if (!root || !stage || !canvas || !input || !holder || !tagline || !next) return () => {};
  const ctx = canvas.getContext('2d')!;
  const reduced = prefersReducedMotion();
  const names = JSON.parse(root.dataset.names ?? '[]') as string[];
  const template = quote?.dataset.message ?? '';

  let idea = 0;
  let name = names[0] ?? '';
  let lines: Array<{ el: HTMLElement; fit: FitLine; accent: boolean }> = [];
  let full = 1;
  let W = 1;
  let H = 1;
  let size = 100;
  let cols = 1;
  let rows = 1;
  const phone = { k: 0 };
  const box: Box = { x: 0, y: 0, w: 1, h: 1 };
  const extras = { awning: 1, giant: 0, spin: 0, turn: 0 };
  type Cell = { x: number; y: number; grow: number; angle: number; goal: number };
  let cells: Cell[] = [];
  /** Le passage d'une idée à l'autre : temps écoulé, ou -1 */
  let wave = -1;
  let coming = 0;
  let busy = true;

  const tall = () => W < H * 0.9;
  let upright = false;

  // ── Le nom ──
  const write = () => {
    holder.replaceChildren();
    const room = ideas[idea].box(shown(), rows, tall());
    upright = tall();
    lines = split(name, room.w * W, room.h * H).map((text) => {
      const el = document.createElement('span');
      const accent = /[ÀÂÄÉÈÊËÎÏÔÖÙÛÜ]/.test(text.toUpperCase());
      el.className = accent ? 'fit-line fit-accent' : 'fit-line';
      el.textContent = text;
      holder.appendChild(el);
      return { el, fit: new FitLine(el), accent };
    });
    aim();
    busy = true;
  };
  /** Chaque lettre du nom tourne ses carreaux : deux noms ne donnent jamais le même mur */
  const aim = () => {
    const codes = Array.from(name.toLowerCase() || 'alex', (c) => c.codePointAt(0)!);
    cells.forEach((c) => {
      const code = codes[(c.x + c.y * 3) % codes.length] * 31 + codes.length * 7;
      const turn = ((code >> ((c.x + c.y) % 4)) & 1) * QUARTER;
      // Toujours vers l'avant, au quart de tour voulu
      while (Math.abs(((c.goal - turn) / Math.PI) % 1) > 0.01) c.goal += QUARTER;
    });
    extras.turn = (codes.reduce((a, b) => a + b, 0) % 4) * QUARTER;
    // Le message du formulaire ne reprend que le nom du visiteur, jamais un exemple
    if (quote) quote.dataset.message = input!.value.trim() ? template.replace('{name}', input!.value.trim()) : '';
  };
  const place = () => {
    const w = box.w * W;
    const h = box.h * H;
    holder.style.inset = `${(box.y * H).toFixed(1)}px auto auto ${(box.x * W).toFixed(1)}px`;
    tagline.style.left = `${(box.x * W).toFixed(1)}px`;
    tagline.style.top = `${((box.y + box.h) * H + 12).toFixed(1)}px`;
    if (!lines.length) return;
    // Toutes les lignes remplissent la largeur ; si elles sont trop hautes, les plus hautes s'élargissent
    const most = lines.map((l) => l.fit.sizeFor(w, NARROW));
    const common = cap(
      most,
      lines.map((l) => (l.accent ? 1.01 : 0.86)),
      h,
    );
    lines.forEach((l, i) => {
      const s = Math.min(most[i], common);
      l.fit.set(s, s < l.fit.sizeFor(w, WIDE) ? WIDE : l.fit.wdthFor(w, s));
    });
  };

  // ── La scène ──
  const paint = () => {
    const { bg, ink } = ideas[idea];
    stage.style.background = bg;
    stage.style.color = ink;
  };
  const grid = () => {
    size = clamp(full / 12, 62, 124);
    H = stage.clientHeight;
    size = H / Math.max(4, Math.round(H / size));
    cols = Math.ceil(full / size);
    rows = Math.round(H / size);
    cells = Array.from({ length: cols * rows }, (_, i) => ({
      x: i % cols,
      y: Math.floor(i / cols),
      grow: 0,
      angle: 0,
      goal: 0,
    }));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(full * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${full}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    aim();
    cells.forEach((c) => (c.angle = c.goal));
  };
  const layout = () => {
    full = stage.parentElement!.clientWidth;
    grid();
    widen();
    const goal = ideas[idea].box(shown(), rows, tall());
    Object.assign(box, goal);
    busy = true;
    draw(0);
  };
  const widen = () => {
    W = Math.round(lerp(full, Math.min(full, H * 0.54), phone.k));
    stage.style.width = W >= full ? '' : `${W}px`;
    busy = true;
  };
  const shown = () => Math.max(1, Math.round(W / size));

  const awning = (k: number, line: string, ink: string) => {
    const n = Math.max(6, Math.round(W / (size * 0.72)) | 1);
    const w = W / n;
    const h = H * 0.2 * k;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? '#fff2dd' : line;
      ctx.beginPath();
      ctx.rect(i * w, 0, w + 0.5, h);
      ctx.arc((i + 0.5) * w, h, w / 2, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, W, 6 * k);
  };

  const draw = (dt: number) => {
    const now = ideas[idea];
    const t = tall();
    // Ordinateur ou téléphone : le nom ne se coupe pas au même endroit
    if (t !== upright) write();
    const goal = now.box(shown(), rows, t);
    let moving = false;
    (Object.keys(box) as Array<keyof Box>).forEach((k) => {
      box[k] = dt && !reduced ? damp(box[k], goal[k], 0.16, dt) : goal[k];
      if (Math.abs(box[k] - goal[k]) > 0.0008) moving = true;
      else box[k] = goal[k];
    });
    place();

    ctx.clearRect(0, 0, full, H);
    ctx.strokeStyle = now.line;
    const visible = Math.min(cols, Math.ceil(W / size));
    for (const c of cells) {
      if (c.x >= visible) continue;
      const on = now.zone(c.x, c.y, shown(), rows, t) ? THIN * 1.25 : 0;
      c.grow = dt && !reduced ? damp(c.grow, on, 0.14, dt) : on;
      c.angle = dt && !reduced ? damp(c.angle, c.goal, 0.12, dt) : c.goal;
      if (Math.abs(c.grow - on) > 0.002 || Math.abs(c.angle - c.goal) > 0.003) moving = true;
      if (c.grow > 0.01) strokeTile(ctx, (c.x + 0.5) * size, (c.y + 0.5) * size, size, c.angle, c.grow);
    }
    const awn = now.extra === 'awning' ? 1 : 0;
    const big = now.extra === 'giant' ? 1 : 0;
    extras.awning = dt && !reduced ? damp(extras.awning, awn, 0.13, dt) : awn;
    extras.giant = dt && !reduced ? damp(extras.giant, big, 0.1, dt) : big;
    extras.spin = dt && !reduced ? damp(extras.spin, extras.turn, 0.09, dt) : extras.turn;
    if (Math.abs(extras.awning - awn) + Math.abs(extras.giant - big) + Math.abs(extras.spin - extras.turn) > 0.004)
      moving = true;
    if (extras.awning > 0.01) awning(extras.awning, now.line, now.ink);
    if (extras.giant > 0.01) {
      const s = t ? Math.min(W * 0.98, H * 0.45) : Math.min(H, W * 0.44) * 0.98;
      const left = now.box(shown(), rows, t);
      const x = t ? W / 2 : left.x > 0.3 ? s / 2 + W * 0.01 : W - s / 2 - W * 0.01;
      const y = t ? (left.y > 0.3 ? s / 2 + H * 0.02 : H - s / 2 - H * 0.02) : H / 2;
      strokeTile(ctx, x, y, s, extras.spin, extras.giant * THIN * 1.3);
    }

    // Une autre idée : ses carreaux recouvrent l'ancienne, puis s'amincissent
    if (wave >= 0) {
      wave += dt;
      const lag = 0.034;
      const last = (visible + rows) * lag + 0.42;
      if (wave > last && idea !== coming) {
        idea = coming;
        paint();
        Object.assign(box, ideas[idea].box(shown(), rows, tall()));
        cells.forEach((c) => (c.grow = 0));
        extras.awning = extras.giant = 0;
        write();
        place();
      }
      const over = idea === coming && wave > last;
      ctx.fillStyle = ctx.strokeStyle = ideas[coming].bg;
      for (const c of cells) {
        if (c.x >= visible) continue;
        const wait = (c.x + rows - 1 - c.y) * lag;
        const k = over ? 1 - clamp((wave - last - wait) / 0.42) : clamp((wave - wait) / 0.42);
        if (k <= 0) continue;
        if (k >= 1) ctx.fillRect(c.x * size - 0.5, c.y * size - 0.5, size + 1, size + 1);
        else
          strokeTile(ctx, (c.x + 0.5) * size, (c.y + 0.5) * size, size, (c.x + c.y) % 2 ? QUARTER : 0, smooth(0, 1, k));
      }
      moving = true;
      if (wave > last * 2 + 0.1) wave = -1;
    }
    busy = moving;
  };

  const change = () => {
    if (wave >= 0) return;
    coming = (idea + 1) % ideas.length;
    if (reduced) {
      idea = coming;
      paint();
      write();
      draw(0);
    } else wave = 0;
    busy = true;
  };

  // ── Les exemples, tant que personne n'y touche ──
  let mine = false;
  let example = 0;
  let typed = name.length;
  let pause = 1.4;
  const demo = (dt: number) => {
    if (mine || reduced || document.activeElement === input) return;
    if ((pause -= dt) > 0) return;
    const goal = names[example];
    if (typed < goal.length) {
      typed++;
      name = goal.slice(0, typed);
      input.placeholder = name;
      pause = goal[typed] === ' ' ? 0.02 : 0.075;
      write();
      if (typed === goal.length) pause = 2.6;
      return;
    }
    // Le nom suivant s'écrit dans la devanture suivante
    if (wave < 0 && idea === coming) {
      change();
      pause = 0;
      typed = goal.length;
      return;
    }
    if (idea === coming && wave >= 0) {
      example = (example + 1) % names.length;
      typed = 0;
      name = '';
      write();
      pause = 0.25;
    }
  };

  let visible = false;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.25 });
  io.observe(stage);
  const tick = () => {
    if (!visible) return;
    demo(motion.dt);
    if (busy) draw(motion.dt);
  };

  const onInput = () => {
    mine = true;
    name = input.value.trim() ? input.value : names[0];
    write();
    if (reduced) draw(0);
    sound.note(input.value.length % 10, 1, 0);
  };
  const onNext = () => {
    if (!input.value) {
      mine = true;
      name = names[example];
      write();
    }
    change();
    sound.note(idea, 0, 0);
  };
  const onDevice = () => {
    const on = phone.k < 0.5;
    device!.textContent = (on ? device!.dataset.desk : device!.dataset.phone) ?? '';
    gsap.to(phone, {
      k: on ? 1 : 0,
      duration: reduced ? 0 : 1.1,
      ease: 'expo.inOut',
      overwrite: true,
      onUpdate: () => {
        widen();
        if (reduced) draw(0);
      },
    });
  };
  // Passer sur la devanture tourne ses carreaux
  let last = -1;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    const i = cells.findIndex(
      (c) => c.x === Math.floor((e.clientX - r.left) / size) && c.y === Math.floor((e.clientY - r.top) / size),
    );
    if (i === last) return;
    last = i;
    if (i < 0 || cells[i].grow < 0.05) return;
    cells[i].goal += QUARTER;
    busy = true;
    sound.note(cells[i].x, cells[i].y, cells[i].x / cols - 0.5);
  };
  input.addEventListener('input', onInput);
  next.addEventListener('click', onNext);
  device?.addEventListener('click', onDevice);
  if (!reduced) stage.addEventListener('pointermove', onMove);

  paint();
  layout();
  write();
  draw(0);
  if (!reduced) gsap.ticker.add(tick);
  let width = window.innerWidth;
  const onResize = () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    layout();
  };
  window.addEventListener('resize', onResize);

  return () => {
    io.disconnect();
    gsap.killTweensOf(phone);
    gsap.ticker.remove(tick);
    window.removeEventListener('resize', onResize);
    input.removeEventListener('input', onInput);
    next.removeEventListener('click', onNext);
    device?.removeEventListener('click', onDevice);
    stage.removeEventListener('pointermove', onMove);
  };
}
