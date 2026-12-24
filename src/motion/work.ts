import { FitLine } from './fit';
import { between, drawFrames, type Rect, sizeFrames } from './frames';
import { gsap, ScrollTrigger } from './gsap';
import { getLenis, scrollToTarget } from './loop';
import { prefersReducedMotion } from './reducedMotion';
import { sound } from './sound';
import { clamp, motion, smooth } from './store';

/** Durées en hauteurs d'écran (leur total est repris dans Work.module.css › .track) : plein écran, fenêtre qui se resserre, lecture, puis le projet suivant qui monte */
const FULL = 0.15;
const RESIZE = 0.7;
const READ = 0.4;
const COVER = 0.7;
const STAY = FULL + RESIZE + READ;

/** Départ et arrivée en douceur */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Les projets : une fenêtre par site. Elle arrive en grandissant jusqu'à remplir l'écran, puis passe du format
 * ordinateur au format téléphone (l'inverse sur un écran en hauteur). Le nom occupe toujours toute la place laissée,
 * grâce à la largeur variable d'Archivo. Tout suit le défilement ; tirer la poignée fait défiler la page.
 */
export function initWork(): () => void {
  const track = document.querySelector<HTMLElement>('[data-gallery]');
  const stage = track?.querySelector<HTMLElement>('[data-gallery-stage]');
  if (!track || !stage || prefersReducedMotion()) return () => {};

  const one = <T extends HTMLElement>(el: HTMLElement, s: string) => el.querySelector<T>(s)!;
  const views = Array.from(stage.querySelectorAll<HTMLElement>('[data-slide]')).map((el) => ({
    el,
    name: one(el, '[data-slide-name]'),
    lines: Array.from(el.querySelectorAll<HTMLElement>('[data-slide-line]')).map((l) => new FitLine(l)),
    screen: one(el, '[data-slide-screen]'),
    echo: one<HTMLCanvasElement>(el, '[data-slide-echo]'),
    win: null as Rect | null,
    grip: one(el, '[data-slide-grip]'),
    text: one(el, '[data-slide-text]'),
    shade: one(el, '[data-slide-shade]'),
    wide: one<HTMLVideoElement>(el, '[data-clip="wide"]'),
    phone: one<HTMLVideoElement>(el, '[data-clip="phone"]'),
    leading: 0.84,
    /** Jambages sous la dernière ligne (le g de « végétale »), en part du corps */
    tail: 0,
    textTop: 0,
    small: null as boolean | null,
    /** 0 : version ordinateur, 1 : version téléphone */
    mix: 0,
    seen: false,
    state: '',
  }));
  const n = views.length;
  track.setAttribute('data-live', '');
  const starts = views.map((_, i) => i * (STAY + COVER));

  let W = 1;
  let H = 1;
  let tall = false;
  let gutter = 20;
  let full: Rect = { x: 0, y: 0, w: 1, h: 1, r: 0 };
  let far = full;
  let end = full;
  const measure = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    tall = W < H;
    gutter = clamp(W * 0.044, 20, 72);
    full = { x: 0, y: 0, w: W, h: H, r: 0 };
    const k = 0.66;
    far = { x: (W * (1 - k)) / 2, y: (H * (1 - k)) / 2, w: W * k, h: H * k, r: 18 };
    if (tall) {
      const w = W - gutter * 2;
      end = { x: gutter, y: clamp(H * 0.06, 28, 72), w, h: w * 0.58, r: 10 };
    } else {
      const h = H * 0.78;
      const w = h * (370 / 800);
      end = { x: W - gutter * 1.4 - w, y: (H - h) / 2 + 8, w, h, r: h * 0.034 };
    }
    views.forEach((v) => {
      // La mesure se prend sans la réduction posée par `draw`
      v.name.style.transform = 'none';
      v.lines.forEach((l) => l.measure());
      const type = getComputedStyle(v.name);
      v.leading = parseFloat(type.lineHeight) / parseFloat(type.fontSize) || 0.84;
      v.tail = type.fontStyle === 'italic' ? 0.24 : 0;
      v.text.style.left = `${gutter}px`;
      v.text.style.width = `${tall ? W - gutter * 2 : end.x - gutter * 2.2}px`;
      const h = v.text.offsetHeight;
      v.textTop = tall ? H - parseFloat(getComputedStyle(stage).paddingBottom) - h - 24 : end.y + end.h - h;
      v.text.style.top = `${v.textTop}px`;
      v.state = '';
      sizeFrames(v.echo, W, H);
    });
  };
  measure();

  // ── Vidéos ── lues seulement quand on les voit ; la suivante se charge pendant qu'on regarde celle-ci
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const prepare = (v?: (typeof views)[number]) =>
    v &&
    !saving &&
    [v.wide, v.phone].forEach((film) => {
      if (film.preload === 'auto') return;
      film.muted = true;
      film.preload = 'auto';
      film.load();
    });
  const play = (film: HTMLVideoElement, on: boolean) => {
    if (saving) return;
    if (on && film.paused) film.play().catch(() => {});
    else if (!on && !film.paused) film.pause();
  };

  const restart = (film: HTMLVideoElement) => {
    if (film.readyState > 0) film.currentTime = 0;
  };
  /** La version téléphone se déroule depuis la poignée */
  const wipe = (v: (typeof views)[number]) => {
    v.phone.style.clipPath = v.mix >= 1 ? 'none' : `inset(0 ${((1 - v.mix) * 100).toFixed(2)}% 0 0)`;
    v.phone.style.visibility = v.mix > 0 ? '' : 'hidden';
  };

  /** Défilement depuis l'épinglage, en hauteurs d'écran (négatif : la section arrive) */
  const position = () => -track.getBoundingClientRect().top / H;
  const arrival = (i: number, x: number) => (i === 0 ? clamp(x + 1) : clamp((x - starts[i] + COVER) / COVER));

  const draw = (x: number) =>
    views.forEach((v, i) => {
      const a = arrival(i, x);
      const gone = i + 1 < n ? arrival(i + 1, x) : 0;
      const q = clamp((x - starts[i] - FULL) / RESIZE);
      const state = `${a.toFixed(4)} ${gone.toFixed(4)} ${q.toFixed(4)}`;
      if (state === v.state) return;
      v.state = state;
      const here = a > 0 && gone < 1;

      // Le projet suivant recouvre celui-ci, qui recule plus lentement
      const down = i === 0 ? 0 : (1 - a) * 100;
      v.el.style.transform = `translate3d(0, ${(down - gone * 24).toFixed(3)}%, 0)`;
      v.shade.style.opacity = (gone * 0.5).toFixed(3);
      v.screen.style.visibility = here ? '' : 'hidden';
      v.el.toggleAttribute('data-on', q > 0.7 && gone < 0.3);
      if (!here) {
        v.text.style.opacity = '0';
        return;
      }

      const win = q > 0 ? between(full, end, ease(q)) : between(far, full, ease(a));
      v.win = win;
      const s = v.screen.style;
      s.left = `${win.x.toFixed(2)}px`;
      s.top = `${win.y.toFixed(2)}px`;
      s.width = `${win.w.toFixed(2)}px`;
      s.height = `${win.h.toFixed(2)}px`;
      s.borderRadius = `${win.r.toFixed(1)}px`;
      v.grip.style.transform = `translate3d(${Math.max(win.x, 16).toFixed(2)}px, ${(win.y + win.h / 2).toFixed(2)}px, 0)`;
      v.grip.style.opacity = smooth(0.92, 1, a).toFixed(3);

      // Le point de rupture : le site bascule d'un coup de sa version ordinateur à sa version téléphone
      const now = win.w / win.h < 0.87;
      if (now !== v.small) {
        const first = v.small === null;
        v.small = now;
        gsap.killTweensOf(v, 'mix');
        restart(now ? v.phone : v.wide);
        // Un grand saut (la barre de défilement) : la fenêtre a déjà changé de taille, le site aussi
        if (first || Math.abs(x - last) > 0.12) {
          v.mix = now ? 1 : 0;
          wipe(v);
        } else {
          gsap.to(v, { mix: now ? 1 : 0, duration: 0.5, ease: 'power3.out', onUpdate: wipe, onUpdateParams: [v] });
          if (a === 1) sound.note(i * 3, now ? 1 : 3, 0);
        }
      }

      // Le nom : toute la place entre le bord de l'écran et la fenêtre
      const box = tall
        ? { x: gutter, y: win.y + win.h + 26, w: W - gutter * 2, h: v.textTop - win.y - win.h - 50 }
        : { x: gutter, y: end.y, w: win.x - gutter * 2.2, h: v.textTop - end.y - 44 };
      const shown = q > 0 && box.w > 24 && box.h > 8;
      v.name.style.visibility = shown ? '' : 'hidden';
      if (shown) {
        const want = box.h / (v.lines.length * v.leading + v.tail);
        const sizes = v.lines.map((l) => l.fit(box.w, want).size);
        const height = sizes.reduce((sum, size) => sum + size * v.leading, 0) + sizes[sizes.length - 1] * v.tail;
        // Trop haut même au plus large : le nom entier se réduit
        const k = Math.min(1, box.h / height);
        const spare = tall ? (box.h - height * k) / 2 : 0;
        v.name.style.transform = `translate3d(${box.x.toFixed(1)}px, ${(box.y + spare).toFixed(1)}px, 0) scale(${k.toFixed(4)})`;
        v.name.style.opacity = (smooth(0, 0.12, q) * (tall ? smooth(0.15, 0.7, k) : 1)).toFixed(3);
      }
      const say = smooth(0.74, 1, q);
      v.text.style.opacity = say.toFixed(3);
      v.text.style.transform = `translate3d(0, ${((1 - say) * 28).toFixed(1)}px, 0)`;
    });

  // ── Les cadres ── chaque taille traversée par la fenêtre reste derrière elle, et file vers les bords
  let phase = 0;
  // ── Boucle ──
  let visible = false;
  let last = NaN;
  let current = -1;
  const tick = () => {
    if (!visible || document.hidden) return;
    const x = position();
    if (x !== last) draw(x);
    last = x;
    phase += motion.dt * (0.35 + Math.abs(motion.velocity) * 0.02);
    // Une seule vidéo à la fois, celle qu'on regarde : à deux, l'affichage perd une image sur trois
    let front = -1;
    views.forEach((v, i) => {
      const on = arrival(i, x) > 0.02 && (i + 1 >= n || arrival(i + 1, x) < 0.98);
      // À chaque arrivée, le site se présente depuis le haut
      if (on && !v.seen) [v.wide, v.phone].forEach(restart);
      if (on !== v.seen) v.echo.style.display = on ? '' : 'none';
      v.seen = on;
      if (on && v.win) drawFrames(v.echo, v.win, W, H, v.echo.dataset.slideEcho!, phase);
      if (on) front = i;
    });
    views.forEach((v, i) => {
      play(v.wide, i === front && !v.small);
      play(v.phone, i === front && !!v.small);
    });
    if (front > current) {
      current = front;
      prepare(views[front]);
      prepare(views[front + 1]);
    }
  };
  const near = new IntersectionObserver(([e]) => e.isIntersecting && prepare(views[0]), { rootMargin: '150% 0px' });
  near.observe(track);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    last = NaN;
    if (visible) return;
    views.forEach((v) => {
      v.seen = false;
      v.echo.style.display = 'none';
      [v.wide, v.phone].forEach((f) => play(f, false));
    });
  });
  io.observe(stage);
  // Une toile cachée ne coûte rien : elle ne revient qu'avec son projet
  views.forEach((v) => (v.echo.style.display = 'none'));
  draw(position());
  gsap.ticker.add(tick);

  let size = `${W}x${H}`;
  const ro = new ResizeObserver(() => {
    const now = `${stage.clientWidth}x${stage.clientHeight}`;
    if (now === size) return;
    size = now;
    measure();
    draw(position());
  });
  ro.observe(stage);
  // La typographie de Nuance végétale arrive parfois après les autres
  const onFonts = () => {
    measure();
    draw(position());
  };
  document.fonts.addEventListener('loadingdone', onFonts);

  const goTo = (x: number, now: boolean) => {
    const y = track.getBoundingClientRect().top + window.scrollY + x * H;
    if (!now) scrollToTarget(y, 1.2);
    else if (getLenis()) getLenis()!.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  };
  // Au clavier, arriver sur le lien d'un projet y conduit
  const onFocus = (e: FocusEvent) => {
    const i = views.findIndex((v) => v.text.contains(e.target as Node));
    if (i >= 0 && !views[i].el.hasAttribute('data-on')) goTo(starts[i] + FULL + RESIZE + READ / 2, false);
  };
  stage.addEventListener('focusin', onFocus);

  // ── La poignée ── le bord suit la souris : on cherche le défilement qui le met à cet endroit
  const grips = views.map((v, i) => {
    let held = false;
    const move = (e: PointerEvent) => {
      if (!held) return;
      const x = e.clientX - stage.getBoundingClientRect().left;
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) / 2;
        if (between(full, end, ease(mid)).x < x) lo = mid;
        else hi = mid;
      }
      goTo(starts[i] + FULL + lo * RESIZE, true);
    };
    const down = (e: PointerEvent) => {
      held = true;
      v.grip.setPointerCapture(e.pointerId);
      v.grip.setAttribute('data-held', '');
      e.preventDefault();
    };
    const up = () => {
      held = false;
      v.grip.removeAttribute('data-held');
    };
    v.grip.addEventListener('pointerdown', down);
    v.grip.addEventListener('pointermove', move);
    v.grip.addEventListener('pointerup', up);
    v.grip.addEventListener('pointercancel', up);
    return () => {
      v.grip.removeEventListener('pointerdown', down);
      v.grip.removeEventListener('pointermove', move);
      v.grip.removeEventListener('pointerup', up);
      v.grip.removeEventListener('pointercancel', up);
    };
  });

  return () => {
    gsap.ticker.remove(tick);
    gsap.killTweensOf(views);
    near.disconnect();
    io.disconnect();
    ro.disconnect();
    document.fonts.removeEventListener('loadingdone', onFonts);
    stage.removeEventListener('focusin', onFocus);
    grips.forEach((fn) => fn());
    track.removeAttribute('data-live');
    views.forEach((v) => {
      [v.wide, v.phone].forEach((f) => f.pause());
      v.el.style.removeProperty('transform');
      v.el.removeAttribute('data-on');
      [v.name, v.screen, v.grip, v.text, v.shade, v.phone, ...v.lines.map((l) => l.el)].forEach((x) =>
        x.removeAttribute('style'),
      );
    });
    ScrollTrigger.refresh();
  };
}
