import { plans } from '@/content/blueprint';
import { FitLine } from './fit';
import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { clamp, damp, lerp, motion, smooth } from './store';

const LINES = 24;
/** Points par ligne : un multiple de 4, pour que chaque rectangle ait ses quatre coins */
const POINTS = 112;
const TAU = Math.PI * 2;
const COBALT = '#2e3bff';

type Rect = { x: number; y: number; w: number; h: number };

/** Point `k` (0 → 1) du tour d'un rectangle, en partant du milieu du bord droit */
function around(r: Rect, k: number): [number, number] {
  // Un quart des points par côté : les coins tombent toujours sur un point
  const s = (((k + 0.125) % 1) + 1) % 1;
  const side = Math.floor(s * 4);
  const t = s * 4 - side;
  if (side === 0) return [r.x + r.w, r.y + r.h * t];
  if (side === 1) return [r.x + r.w * (1 - t), r.y + r.h];
  if (side === 2) return [r.x, r.y + r.h * (1 - t)];
  return [r.x + r.w * t, r.y];
}

/**
 * Vingt-quatre lignes fermées racontent les quatre étapes :
 * un écheveau, le plan de la page (content/blueprint.ts ; au téléphone, sa version téléphone), la page qui se remplit, puis les ondes autour du site en ligne.
 */
export function initMethod(): () => void {
  const track = document.querySelector<HTMLElement>('[data-method]');
  const stage = track?.querySelector<HTMLElement>('[data-method-stage]');
  const canvas = track?.querySelector<HTMLCanvasElement>('[data-method-canvas]');
  const spot = track?.querySelector<HTMLElement>('[data-method-spot]');
  const ctx = canvas?.getContext('2d');
  if (!track || !stage || !canvas || !spot || !ctx || prefersReducedMotion()) return () => {};
  track.setAttribute('data-live', '');

  const steps = Array.from(track.querySelectorAll<HTMLElement>('[data-step]')).map((el) => {
    const word = el.querySelector<HTMLElement>('[data-step-word]')!;
    return { el, box: word.parentElement!, line: new FitLine(word) };
  });

  const sheet = new Image();
  sheet.decoding = 'async';

  // ── Mise en place ──
  let W = 1;
  let H = 1;
  let page: Rect = { x: 0, y: 0, w: 1, h: 1 };
  let knot = { x: 0, y: 0, r: 1, wide: 1, high: 1 };
  /** La page qu'on construit : celle de l'écran qu'on a en main */
  let site = plans.desktop;
  let plan: Rect[] = [];
  let thick = 6;
  /** Les ondes s'éteignent avant les textes : à gauche de `left`, sous `bottom` */
  let quiet = { left: 0, bottom: 0 };
  const layout = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const style = getComputedStyle(stage);
    const measure = W - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    // Tous les verbes à la même hauteur, chacun à la largeur de police qui remplit la mesure
    const size = Math.min(...steps.map((s) => s.line.sizeFor(measure, 62)), H * 0.36);
    steps.forEach((s) => s.line.fit(measure, size));

    const place = { x: spot.offsetLeft, y: spot.offsetTop, w: spot.offsetWidth, h: spot.offsetHeight };
    const tall = place.h > place.w;
    site = plans[tall ? 'phone' : 'desktop'];
    if (sheet.src) sheet.src = site.src;
    const k = Math.min((place.w * 0.92) / site.w, (place.h * (tall ? 0.97 : 0.86)) / site.h);
    const w = site.w * k;
    const h = site.h * k;
    page = { x: place.x + (place.w - w) / 2, y: place.y + (place.h - h) / 2, w, h };
    knot = {
      x: place.x + place.w / 2,
      y: place.y + place.h / 2,
      r: Math.min(place.w * 0.36, place.h * 0.52),
      ...(tall ? { wide: 1, high: Math.min(1.45, place.h / place.w) } : { wide: 1.25, high: 0.92 }),
    };
    thick = clamp(W / 220, 2.6, 7);
    const info = steps[0].el.querySelector<HTMLElement>('p')!.parentElement!;
    const beside = place.x > info.offsetLeft + info.offsetWidth;
    quiet = { left: beside ? info.offsetLeft + info.offsetWidth : -999, bottom: place.y + place.h };

    // Le plan : la page, ses colonnes, puis les vraies zones
    const zone = (x: number, y: number, bw: number, bh: number): Rect => ({
      x: page.x + x * k,
      y: page.y + y * k,
      w: bw * k,
      h: bh * k,
    });
    plan = [...site.grid, ...site.boxes].map((b) => zone(b.x, b.y, b.w, b.h));
    while (plan.length < LINES) plan.push(plan[plan.length % 7]);
  };

  /** Une boucle de l'écheveau : la même courbe pour toutes, chacune un peu plus grande et décalée */
  const loop = (i: number, k: number, time: number): [number, number] => {
    const a = k * TAU;
    const s = i / (LINES - 1);
    const swing = a + Math.sin(time * 0.16 + s * 2.2) * 0.9;
    const r =
      knot.r *
      (0.2 + s * 0.62) *
      (1 + 0.42 * Math.sin(3 * a + s * 3.4 + time * 0.32) + 0.24 * Math.sin(5 * a - s * 5.2 - time * 0.21));
    return [knot.x + Math.cos(swing) * r * knot.wide, knot.y + Math.sin(swing) * r * knot.high];
  };
  /** Les ondes : des cadres de plus en plus grands, sans fin */
  const wave = (i: number, time: number) => {
    const s = ((i + time * 1.1) % LINES) / LINES;
    const out = Math.pow(s, 1.15) * Math.max(W, H) * 0.8;
    return { s, r: { x: page.x - out, y: page.y - out, w: page.w + out * 2, h: page.h + out * 2 } };
  };

  // ── Une image ──
  /** Avancement, en étapes : 0 → 4 */
  let goal = 0;
  let u = 0;
  let active = -1;
  let hum = 0;
  const pull = { x: 0, y: 0, k: 0 };

  const words = () => {
    // Le verbe suivant pousse l'autre : à eux deux, ils gardent toujours la même hauteur
    steps.forEach((s, i) => {
      const into = i === 0 ? 1 : smooth(i - 0.2, i + 0.14, u);
      const out = i === steps.length - 1 ? 0 : smooth(i + 0.8, i + 1.14, u);
      const k = Math.max(0, into - out);
      s.box.style.visibility = k > 0.02 ? 'visible' : 'hidden';
      s.box.style.transformOrigin = out > 0 ? '50% 0' : '50% 100%';
      s.box.style.transform = k < 1 ? `scaleY(${k.toFixed(4)})` : '';
    });
    const now = clamp(Math.floor(u + 0.03), 0, steps.length - 1);
    if (now === active) return;
    active = now;
    steps.forEach((s, i) => s.el.toggleAttribute('data-active', i === now));
  };

  const draw = (dt: number) => {
    u = damp(u, goal, 0.16, dt);
    if (Math.abs(u - goal) < 0.0005) u = goal;
    words();
    hum += dt;
    const { mouse } = motion;
    const box = canvas.getBoundingClientRect();
    const over = mouse.active && mouse.y > box.top && mouse.y < box.bottom;
    pull.x = damp(pull.x, mouse.x - box.left, 0.12, dt);
    pull.y = damp(pull.y, mouse.y - box.top, 0.12, dt);
    pull.k = damp(pull.k, over ? 1 : 0, 0.06, dt);

    ctx.clearRect(0, 0, W, H);
    const order = smooth(0.72, 1.3, u);
    const fill = clamp((u - 1.78) / 0.9);
    const online = smooth(2.86, 3.3, u);

    // La page se remplit zone par zone, puis tout se rejoint
    if (fill > 0 && sheet.complete && sheet.naturalWidth) {
      const { boxes } = site;
      const k = page.w / site.w;
      const whole = smooth(0.8, 1, fill);
      if (whole > 0) {
        ctx.globalAlpha = whole;
        ctx.drawImage(sheet, 0, 0, site.w, site.h, page.x, page.y, page.w, page.h);
        ctx.globalAlpha = 1;
      }
      if (whole < 1)
        boxes.forEach((b, i) => {
          const t = smooth(0, 1, clamp(fill * 1.9 - (i / boxes.length) * 0.75));
          if (t <= 0) return;
          const w = b.w * t;
          ctx.drawImage(sheet, b.x, b.y, w, b.h, page.x + b.x * k, page.y + b.y * k, w * k, b.h * k);
        });
    }

    ctx.strokeStyle = COBALT;
    ctx.lineJoin = 'round';
    const bend = pull.k * (1 - order) + pull.k * online * 0.5;
    const reach = Math.min(W, 1400) * 0.13;
    for (let i = 0; i < LINES; i++) {
      // Chaque ligne part à son tour
      const t = smooth(0, 1, clamp(order * 1.7 - (i / LINES) * 0.7));
      const away = online > 0 ? wave(i, hum) : null;
      let weight = lerp(thick, Math.max(1.6, thick * 0.42), t);
      let alpha = 1 - smooth(0.55, 1, fill) * (1 - online);
      if (away) {
        weight = lerp(weight, thick * lerp(1.5, 0.35, away.s), online);
        alpha = Math.max(alpha * (1 - online), online * smooth(0, 0.05, away.s));
      }
      if (alpha <= 0.01) continue;
      ctx.lineWidth = weight;
      ctx.globalAlpha = alpha;
      // Une onde que la souris ne déforme pas est un simple rectangle
      if (away && online === 1 && bend <= 0.01) {
        if (away.r.x > -weight || away.r.y > -weight || away.r.x + away.r.w < W || away.r.y + away.r.h < H)
          ctx.strokeRect(away.r.x, away.r.y, away.r.w, away.r.h);
        continue;
      }
      ctx.beginPath();
      for (let n = 0; n < POINTS; n++) {
        const k = n / POINTS;
        let [x, y] = t < 1 ? loop(i, k, hum) : [0, 0];
        if (t > 0) {
          const [px, py] = around(plan[i], k);
          x = lerp(x, px, t);
          y = lerp(y, py, t);
        }
        if (away) {
          const [ax, ay] = around(away.r, k);
          x = lerp(x, ax, online);
          y = lerp(y, ay, online);
        }
        if (bend > 0.01) {
          const dx = x - pull.x;
          const dy = y - pull.y;
          const g = Math.exp(-(dx * dx + dy * dy) / (reach * reach)) * bend * 0.75;
          x += dx * g;
          y += dy * g;
        }
        if (n) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (online > 0) {
      ctx.globalCompositeOperation = 'destination-out';
      const right = quiet.left + W * 0.075;
      const top = quiet.bottom - H * 0.07;
      const side = ctx.createLinearGradient(quiet.left, 0, right, 0);
      const base = ctx.createLinearGradient(0, quiet.bottom + 14, 0, top);
      for (const g of [side, base]) {
        g.addColorStop(0, `rgba(0, 0, 0, ${online})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = side;
      if (right > 0) ctx.fillRect(0, 0, right, H);
      ctx.fillStyle = base;
      ctx.fillRect(0, top, W, H - top);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Le site reste devant ses ondes
    if (online > 0 && sheet.naturalWidth) ctx.drawImage(sheet, 0, 0, site.w, site.h, page.x, page.y, page.w, page.h);
  };

  layout();
  const st = ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => (goal = self.progress * steps.length),
  });
  let visible = false;
  const near = new IntersectionObserver(([e]) => e.isIntersecting && !sheet.src && (sheet.src = site.src), {
    rootMargin: '150% 0px',
  });
  near.observe(track);
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(stage);
  const tick = () => {
    if (visible && !document.hidden) draw(motion.dt);
  };
  gsap.ticker.add(tick);
  let size = `${W}x${H}`;
  const ro = new ResizeObserver(() => {
    const now = `${stage.clientWidth}x${stage.clientHeight}`;
    if (now === size) return;
    size = now;
    layout();
  });
  ro.observe(stage);

  return () => {
    gsap.ticker.remove(tick);
    st.kill();
    near.disconnect();
    io.disconnect();
    ro.disconnect();
    track.removeAttribute('data-live');
    steps.forEach((s, i) => {
      s.box.removeAttribute('style');
      s.line.el.removeAttribute('style');
      s.el.toggleAttribute('data-active', i === 0);
    });
  };
}
