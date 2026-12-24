import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reducedMotion';
import { sound } from './sound';
import { motion } from './store';

/** Rend la main au navigateur entre deux étapes lourdes */
const breathe = () => new Promise<void>((ok) => requestAnimationFrame(() => setTimeout(ok)));

/** Un lien ou un bouton posé sur la scène garde son propre clic */
const isControl = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button');

/** La scène de fin de page. */
export function initFinale(): () => void {
  const footer = document.querySelector<HTMLElement>('[data-finale]');
  const canvas = footer?.querySelector<HTMLCanvasElement>('[data-finale-canvas]');
  if (!footer || !canvas || prefersReducedMotion()) return () => {};
  let dead = false;
  let cleanup = () => {};
  const fail = () => {
    document.documentElement.classList.add('no-gl');
    ScrollTrigger.refresh();
  };

  // Montée à la première pause du défilement une fois la galerie passée, au plus tard à un écran et demi
  const before = document.querySelector('[data-gallery]');
  let started = false;
  const wait = window.setInterval(() => {
    if (started || document.hidden) return;
    const past = !before || before.getBoundingClientRect().bottom < 0;
    const close = footer.getBoundingClientRect().top < window.innerHeight * 2.5;
    if (close || (past && Math.abs(motion.velocity) < 0.2)) mount();
  }, 180);

  const mount = () => {
    started = true;
    window.clearInterval(wait);
    import('@/gl/FinaleScene')
      .then(async ({ FinaleScene }) => {
        if (dead) return;
        const scene = new FinaleScene(canvas, footer);
        await breathe();
        await scene.light();
        await breathe();
        scene.resize();
        await breathe();
        await scene.warm();
        if (dead) {
          scene.dispose();
          return;
        }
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
        const io = new IntersectionObserver(([v]) => (visible = v.isIntersecting));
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
        const onLost = (ev: Event) => {
          ev.preventDefault();
          cleanup();
          fail();
        };
        canvas.addEventListener('webglcontextlost', onLost);
        gsap.ticker.add(tick);
        cleanup = () => {
          gsap.ticker.remove(tick);
          canvas.removeEventListener('webglcontextlost', onLost);
          footer.removeEventListener('pointerdown', onDown);
          footer.removeEventListener('click', onClick);
          st.kill();
          io.disconnect();
          ro.disconnect();
          scene.dispose();
          cleanup = () => {};
        };
      })
      .catch(fail);
  };
  return () => {
    dead = true;
    window.clearInterval(wait);
    cleanup();
  };
}
