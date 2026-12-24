import { keepAlive } from '@/gl/alive';
import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { sound } from './sound';
import { motion } from './store';

/** Immobile depuis assez longtemps pour travailler sans qu'on le sente : on lit, le pouce n'est pas posé */
const REST = 0.5;

/** Un lien ou un bouton posé sur la scène garde son propre clic */
const isControl = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button');

/** La scène de fin de page. */
export function initFinale(): () => void {
  const footer = document.querySelector<HTMLElement>('[data-finale]');
  const canvas = footer?.querySelector<HTMLCanvasElement>('[data-finale-canvas]');
  if (!footer || !canvas || prefersReducedMotion()) return () => {};
  const html = document.documentElement;
  let stop = () => {};

  /** À `n` écrans de la mer */
  const within = (n: number) => footer.getBoundingClientRect().top < window.innerHeight * (n + 1);
  /** Rend la main au navigateur entre deux étapes lourdes, et n'en commence pas une sous un doigt qui défile */
  const breathe = () =>
    new Promise<void>((ok) => {
      const look = () => (motion.still > 0.2 || within(0.6) ? setTimeout(ok) : requestAnimationFrame(look));
      requestAnimationFrame(look);
    });

  // Le code arrive à la première vraie pause dans les projets, la scène à la première une fois qu'ils sont passés ;
  // au plus tard, tout se monte à un écran et demi
  const before = document.querySelector('[data-gallery]');
  const fetchScene = () => import('@/gl/FinaleScene');
  let fetched = false;
  let started = false;
  const wait = window.setInterval(() => {
    if (started || document.hidden) return;
    const box = before?.getBoundingClientRect();
    const rest = motion.still > REST;
    if (within(1.5) || (rest && (!box || box.bottom < 0))) mount();
    else if (!fetched && rest && box && box.top < 0) {
      fetched = true;
      fetchScene().catch(() => (fetched = false));
    }
  }, 180);

  const mount = () => {
    started = true;
    window.clearInterval(wait);
    stop = keepAlive(canvas, {
      start: raise,
      giveUp: () => {
        html.classList.add('no-sea');
        ScrollTrigger.refresh();
      },
    });
  };

  const raise = async (canvas: HTMLCanvasElement) => {
    const { FinaleScene } = await fetchScene();
    await breathe();
    const scene = new FinaleScene(canvas, footer);
    await breathe();
    await scene.light();
    await breathe();
    await scene.cut(breathe);
    await breathe();
    scene.resize();
    await breathe();
    await scene.warm();
    scene.onDrop = sound.drop;
    let visible = false;
    const tick = () => {
      if (!visible || document.hidden) return;
      scene.render();
      const { mouse } = motion;
      const over =
        mouse.active &&
        footer.contains(mouse.target as Node) &&
        !isControl(mouse.target) &&
        scene.over(mouse.x, mouse.y) >= 0;
      footer.style.cursor = over ? 'pointer' : '';
    };
    const io = new IntersectionObserver(
      ([v]) => {
        visible = v.isIntersecting;
        // Hors de vue, la toile rend sa mémoire
        if (!visible) scene.rest();
      },
      { rootMargin: '30% 0px' },
    );
    io.observe(footer);
    const st = ScrollTrigger.create({
      trigger: footer,
      start: 'top 85%',
      end: 'bottom bottom+=4',
      onUpdate: (self) => scene.setProgress(self.progress),
      onRefresh: (self) => scene.setProgress(self.progress),
    });
    let width = footer.clientWidth;
    const ro = new ResizeObserver(() => {
      if (footer.clientWidth === width) return;
      width = footer.clientWidth;
      scene.resize();
    });
    ro.observe(footer);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 0 && !isControl(e.target)) scene.strike(e.clientX, e.clientY);
    };
    // Le clic n'arrive au doigt qu'après un vrai toucher, jamais pendant un défilement
    const onClick = (e: MouseEvent) => {
      if ((e as PointerEvent).pointerType !== 'mouse' && !isControl(e.target)) scene.strike(e.clientX, e.clientY);
    };
    footer.addEventListener('pointerdown', onDown);
    footer.addEventListener('click', onClick);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      footer.removeEventListener('pointerdown', onDown);
      footer.removeEventListener('click', onClick);
      st.kill();
      io.disconnect();
      ro.disconnect();
      scene.dispose();
    };
  };
  return () => {
    window.clearInterval(wait);
    stop();
    html.classList.remove('no-sea');
  };
}
