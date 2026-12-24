import { FitLine, NARROW, WIDE } from '../fit';
import { gsap } from '../gsap';
import { strokeTile } from '../motif';
import { prefersReducedMotion } from '../reducedMotion';
import { sound } from '../sound';
import { clamp, damp, lerp, motion, smooth } from '../store';
import { createIdeas, ECHOES, type Box, type Scene } from './ideas';

const QUARTER = Math.PI / 2;
const SVG = 'http://www.w3.org/2000/svg';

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
 * La devanture. Le visiteur tape son nom, et les lettres remplissent la place. Huit idées (ideas.ts), chacune avec
 * son dessin, ses couleurs et sa voix ; « Une autre idée » recouvre tout de carreaux, puis dévoile la suivante.
 * Tant que personne n'y touche, chaque idée s'écrit toute seule avec son exemple.
 */
export function initVitrine(): () => void {
  const root = document.querySelector<HTMLElement>('[data-vitrine]');
  const stage = root?.querySelector<HTMLElement>('[data-vitrine-stage]');
  const back = stage?.querySelector<HTMLCanvasElement>('[data-vitrine-back]');
  const front = stage?.querySelector<HTMLCanvasElement>('[data-vitrine-front]');
  const halo = stage?.querySelector<HTMLElement>('[data-vitrine-echo]');
  const input = root?.querySelector<HTMLInputElement>('[data-vitrine-input]');
  const holder = root?.querySelector<HTMLElement>('[data-vitrine-name]');
  const device = root?.querySelector<HTMLButtonElement>('[data-vitrine-device]');
  const next = root?.querySelector<HTMLButtonElement>('[data-vitrine-next]');
  const quote = root?.closest('[data-offer]')?.querySelector<HTMLElement>('[data-quote]');
  if (!root || !stage || !back || !front || !halo || !input || !holder || !next) return () => {};
  const ctx = back.getContext('2d')!;
  const top = front.getContext('2d')!;
  const reduced = prefersReducedMotion();
  const ideas = createIdeas();
  const names = JSON.parse(root.dataset.names ?? '[]') as string[];
  const template = quote?.dataset.message ?? '';

  let idea = 0;
  let name = names[0] ?? '';
  let lines: Array<{ el: HTMLElement; fit: FitLine; share: number; size: number; wdth: number }> = [];
  let full = 1;
  const phone = { k: 0 };
  const box: Box = { x: 0, y: 0, w: 1, h: 1 };
  const scene: Scene = {
    ctx,
    W: 1,
    H: 1,
    size: 100,
    cols: 1,
    rows: 1,
    tall: false,
    letters: [1],
    age: 0,
    time: 0,
    dt: 0,
    mouse: { x: 0, y: 0 },
  };
  const pointer = { x: 0, y: 0 };
  /** Le passage d'une idée à l'autre : temps écoulé, ou -1 */
  let wave = -1;
  let coming = 0;
  let busy = true;
  let upright = false;

  const now = () => ideas[idea];

  // ── Le nom ──
  const spell = () => {
    scene.letters = Array.from(name.toLowerCase().replace(/\s+/g, '') || 'alex', (c) => c.codePointAt(0)!);
    // Le message du formulaire ne reprend que le nom du visiteur, jamais un exemple
    if (quote) quote.dataset.message = input.value.trim() ? template.replace('{name}', input.value.trim()) : '';
  };
  const line = (text: string) => {
    const { face, mode } = now();
    const el = document.createElement('span');
    const accent = !face && /[ÀÂÄÉÈÊËÎÏÔÖÙÛÜ]/.test(text.toUpperCase());
    el.className = accent ? 'fit-line fit-accent' : 'fit-line';
    el.textContent = text;
    holder.appendChild(el);
    const share = face === 'serif' ? 0.92 : face === 'low' ? 0.94 : accent ? 1.01 : 0.86;
    if (mode === 'rows') el.setAttribute('aria-hidden', 'true');
    return { el, fit: new FitLine(el), share, size: 0, wdth: 100 };
  };
  const write = () => {
    holder.replaceChildren();
    upright = scene.tall;
    spell();
    busy = true;
    placed = '';
    if (now().mode === 'rows') return repeat();
    const room = now().box(scene);
    lines = split(name, room.w * scene.W, room.h * scene.H).map(line);
  };

  // ── Le nom en rangées ──
  /** Largeur donnée à une rangée : elle peut dépasser à droite, pour que les rangées tombent juste en hauteur */
  let measure = 1;
  let known = 0;
  let tempo = 1 / 60;
  let steps = false;
  /** Dernier instant dessiné, ou -1 quand les rangées viennent de changer */
  let rolled = -1;
  const repeat = () => {
    known = scene.W;
    rolled = -1;
    if (!name.trim()) return void (lines = []);
    const mean = (l: FitLine, times = 1) => {
      const long = (w: number) => (l.advance(w) + 24) * times - 24;
      return (scene.W * 50) / long(WIDE) + (scene.W * 50) / long(NARROW);
    };
    const probe = line(name);
    probe.el.remove();
    const once = scene.H / (mean(probe.fit) * probe.share);
    measure = scene.W;
    if (once > 9) {
      // Un nom long serait minuscule : ses mots se relaient, une rangée chacun
      const parts = split(name, scene.W, scene.H * 0.5);
      lines = [];
      for (let left = scene.H; left > 0 && lines.length < 14;) {
        const l = line(parts[lines.length % parts.length]);
        lines.push(l);
        left -= mean(l.fit) * l.share;
      }
      return;
    }
    // Un nom court se répète dans la rangée ; répété, il peut dépasser à droite, seul, il reste entier
    let best = { times: 1, count: Math.ceil(once), f: once >= 4 ? 1.03 : 9 };
    for (let times = 2; times <= 9; times++) {
      const fill = scene.H / (mean(probe.fit, times) * probe.share);
      const count = Math.floor(fill);
      if (count >= 4 && count < 10 && fill / count < best.f - 0.03) best = { times, count, f: fill / count };
    }
    if (best.times > 1) measure *= Math.min(best.f, 1.3);
    lines = Array.from({ length: best.count }, () => line(Array(best.times).fill(name).join(' ')));
  };
  /** Les rangées se passent leur hauteur : la somme ne change presque pas */
  const roll = () => {
    if (Math.abs(known - scene.W) > 1) write();
    // Redessiner toutes ces lettres coûte cher : un appareil qui ne suit pas passe à un rythme par à-coups
    if (scene.dt) tempo = damp(tempo, scene.dt, 0.06, 1 / 60);
    if (tempo > 1 / 38) steps = true;
    const beat = steps ? Math.floor(scene.time / 0.6) * 0.6 : scene.time;
    if (beat === rolled) return;
    rolled = beat;
    let tallest = 0;
    lines.forEach((l, i) => {
      const k = 0.5 + 0.5 * Math.cos((i / lines.length - beat * 0.13 - 0.3) * Math.PI * 2);
      l.size = lerp(l.fit.sizeFor(measure, WIDE), l.fit.sizeFor(measure, NARROW), k);
      l.fit.set(l.size, l.fit.wdthFor(measure, l.size));
      if (l.size > lines[tallest].size) tallest = i;
    });
    lines.forEach((l, i) => l.el.toggleAttribute('data-hot', i === tallest));
    holder.style.inset = '0 auto auto 0';
  };

  // ── Le nom et ses contours ──
  let rings: Array<{ svg: SVGSVGElement; texts: SVGTextElement[] }> = [];
  let drawn = '';
  const ring = () => {
    const { W, H, tall, time } = scene;
    const count = tall ? ECHOES.length - 1 : ECHOES.length;
    if (rings.length !== count + 1 || rings[0].texts.length !== lines.length) {
      halo.replaceChildren();
      drawn = '';
      // Du plus large au nom lui-même
      rings = Array.from({ length: count + 1 }, () => {
        const svg = document.createElementNS(SVG, 'svg');
        const texts = lines.map(() => svg.appendChild(document.createElementNS(SVG, 'text')));
        halo.appendChild(svg);
        return { svg, texts };
      });
    }
    const key = lines.map((l) => `${l.el.textContent} ${l.size.toFixed(1)} ${l.wdth.toFixed(1)}`).join('|') + W;
    if (key !== drawn) {
      drawn = key;
      const gap = Math.min(H * 0.105, W * 0.13);
      rings.forEach(({ texts }, n) => {
        const step = count - n;
        let y = box.y * H;
        lines.forEach((l, i) => {
          const el = texts[i];
          el.textContent = l.el.textContent!.toLocaleUpperCase();
          el.setAttribute('x', (box.x * W).toFixed(1));
          el.setAttribute('y', (y + (l.share - 0.096) * l.size).toFixed(1));
          el.style.fontSize = `${l.size.toFixed(2)}px`;
          el.style.fontStretch = `${l.wdth.toFixed(2)}%`;
          el.style.fill = el.style.stroke = step ? ECHOES[step - 1] : now().ink;
          el.style.strokeWidth = `${step * gap}px`;
          y += l.share * l.size;
        });
      });
    }
    // Chaque contour suit le précédent, avec un peu plus d'élan : on regarde dans un tunnel
    const reach = Math.min(W, H) * 0.017;
    const x = Math.sin(time * 0.9) * 0.8 + scene.mouse.x * 1.8;
    const y = Math.cos(time * 0.7) * 0.7 + scene.mouse.y * 1.8;
    rings.forEach(({ svg }, n) => {
      const step = count - n;
      const open = scene.dt ? smooth(0, 1, clamp(scene.age * 1.5 - step * 0.16)) : 1;
      svg.style.opacity = open > 0.02 ? '1' : '0';
      svg.style.transform = `translate3d(${(x * step * reach).toFixed(2)}px, ${(y * step * reach).toFixed(2)}px, 0)`;
    });
  };

  let placed = '';
  const place = () => {
    const { W, H } = scene;
    const key = `${box.x} ${box.y} ${box.w} ${box.h} ${W} ${H}`;
    if (key === placed) return;
    placed = key;
    const w = box.w * W;
    const h = box.h * H;
    holder.style.inset = `${(box.y * H).toFixed(1)}px auto auto ${(box.x * W).toFixed(1)}px`;
    if (lines.length) {
      // Toutes les lignes remplissent la largeur ; si elles sont trop hautes, les plus hautes s'élargissent
      const most = lines.map((l) => l.fit.sizeFor(w, NARROW));
      const common = cap(
        most,
        lines.map((l) => l.share),
        h,
      );
      lines.forEach((l, i) => {
        l.size = Math.min(most[i], common);
        l.wdth = l.size < l.fit.sizeFor(w, WIDE) ? WIDE : l.fit.wdthFor(w, l.size);
        l.fit.set(l.size, l.wdth);
      });
    }
  };

  // ── La scène ──
  const dress = () => {
    const { bg, ink, face, mode } = now();
    stage.style.background = bg;
    stage.style.color = ink;
    stage.style.setProperty('--idea-bg', bg);
    stage.dataset.face = face ?? 'caps';
    stage.dataset.mode = mode ?? 'lines';
    if (mode !== 'echo') {
      halo.replaceChildren();
      rings = [];
    }
    scene.age = 0;
  };
  const measureStage = () => {
    full = stage.parentElement!.clientWidth;
    scene.H = stage.clientHeight;
    const size = clamp(full / 12, 62, 124);
    scene.size = scene.H / Math.max(4, Math.round(scene.H / size));
    scene.rows = Math.round(scene.H / scene.size);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    [back, front].forEach((c) => {
      c.width = Math.round(full * dpr);
      c.height = Math.round(scene.H * dpr);
      c.style.width = `${full}px`;
      c.style.height = `${scene.H}px`;
      c.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    widen();
  };
  const widen = () => {
    scene.W = Math.round(lerp(full, Math.min(full, scene.H * 0.54), phone.k));
    scene.cols = Math.ceil(scene.W / scene.size - 0.02);
    scene.tall = scene.W < scene.H * 0.9;
    stage.style.width = scene.W >= full ? '' : `${scene.W}px`;
    busy = true;
  };
  const settle = () => Object.assign(box, now().box(scene));
  const layout = () => {
    measureStage();
    settle();
    write();
    draw(0);
  };

  /** L'idée suivante est posée, encore cachée sous les carreaux */
  const swap = () => {
    idea = coming;
    dress();
    settle();
    if (!mine) {
      typed = 0;
      name = '';
      pause = 0.5;
    } else if (!input.value.trim()) name = names[idea];
    if (!input.value) input.placeholder = names[idea];
    write();
  };

  const draw = (dt: number) => {
    const live = dt && !reduced ? dt : 0;
    // Ordinateur ou téléphone : le nom ne se coupe pas au même endroit
    if (scene.tall !== upright) write();
    scene.dt = live;
    if (live) scene.time += live;
    let moving = false;
    const goal = now().box(scene);
    (Object.keys(box) as Array<keyof Box>).forEach((k) => {
      box[k] = live ? damp(box[k], goal[k], 0.16, live) : goal[k];
      if (Math.abs(box[k] - goal[k]) > 0.0008) moving = true;
      else box[k] = goal[k];
    });
    scene.mouse.x = live ? damp(scene.mouse.x, pointer.x, 0.07, live) : 0;
    scene.mouse.y = live ? damp(scene.mouse.y, pointer.y, 0.07, live) : 0;

    ctx.clearRect(0, 0, full, scene.H);
    if (now().mode === 'rows') {
      roll();
      moving = true;
    } else {
      place();
      if (now().mode === 'echo') {
        ring();
        moving = true;
      }
    }
    if (now().paint?.(scene)) moving = true;
    scene.age += live;

    // Une autre idée : ses carreaux recouvrent l'ancienne, puis s'amincissent
    if (wave >= 0) {
      wave += live;
      const { size, rows } = scene;
      const cols = Math.ceil(scene.W / size);
      const lag = 0.034;
      const last = (cols + rows) * lag + 0.42;
      top.clearRect(0, 0, full, scene.H);
      if (wave > last && idea !== coming) swap();
      const over = idea === coming && wave > last;
      top.fillStyle = top.strokeStyle = ideas[coming].bg;
      for (let i = 0; i < cols * rows; i++) {
        const x = i % cols;
        const y = Math.floor(i / cols);
        const wait = (x + rows - 1 - y) * lag;
        const k = over ? 1 - clamp((wave - last - wait) / 0.42) : clamp((wave - wait) / 0.42);
        if (k <= 0) continue;
        if (k >= 1) top.fillRect(x * size - 0.5, y * size - 0.5, size + 1, size + 1);
        else strokeTile(top, (x + 0.5) * size, (y + 0.5) * size, size, (x + y) % 2 ? QUARTER : 0, smooth(0, 1, k));
      }
      moving = true;
      if (wave > last * 2 + 0.1) {
        wave = -1;
        top.clearRect(0, 0, full, scene.H);
      }
    }
    busy = moving && !reduced;
  };

  const change = () => {
    if (wave >= 0) return;
    coming = (idea + 1) % ideas.length;
    if (reduced) {
      swap();
      draw(0);
    } else wave = 0;
    busy = true;
  };

  // ── Les exemples, tant que personne n'y touche ──
  let mine = reduced;
  let typed = name.length;
  let pause = 2.4;
  const demo = (dt: number) => {
    if (mine || document.activeElement === input || (pause -= dt) > 0) return;
    const goal = names[idea];
    if (typed >= goal.length) return change();
    typed++;
    name = goal.slice(0, typed);
    pause = typed === goal.length ? 4.2 : goal[typed] === ' ' ? 0.02 : 0.06;
    write();
  };

  let visible = false;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.12 });
  io.observe(stage);
  const tick = () => {
    if (!visible) return;
    demo(motion.dt);
    if (busy) draw(motion.dt);
  };

  /** Le visiteur prend la main : l'exemple en cours finit de s'écrire */
  const take = () => {
    mine = true;
    name = input.value.trim() ? input.value : names[idea];
    write();
    if (reduced) draw(0);
  };
  const onInput = () => {
    take();
    sound.note(input.value.length % 10, 1, 0);
  };
  const onNext = () => {
    if (!mine) take();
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
  // Le dessin suit la souris, et les carreaux tournent sur son passage
  let last = -1;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    pointer.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    pointer.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    busy = true;
    const x = Math.floor((e.clientX - r.left) / scene.size);
    const y = Math.floor((e.clientY - r.top) / scene.size);
    if (x * 100 + y === last) return;
    last = x * 100 + y;
    if (now().poke?.(x, y)) sound.note(x, y, x / scene.cols - 0.5);
  };
  const onLeave = () => {
    pointer.x = pointer.y = 0;
    busy = true;
  };
  input.addEventListener('input', onInput);
  next.addEventListener('click', onNext);
  device?.addEventListener('click', onDevice);
  if (!reduced) {
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);
  }

  dress();
  layout();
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
    halo.replaceChildren();
    window.removeEventListener('resize', onResize);
    input.removeEventListener('input', onInput);
    next.removeEventListener('click', onNext);
    device?.removeEventListener('click', onDevice);
    stage.removeEventListener('pointermove', onMove);
    stage.removeEventListener('pointerleave', onLeave);
  };
}
