import { gsap, ScrollTrigger } from '../gsap';
import { prefersReducedMotion } from '../reducedMotion';
import { sound } from '../sound';

/**
 * La boutique : toucher un produit l'envoie dans la fente de la caisse, et sa ligne s'imprime sur le ticket.
 * Le bouton du ticket emporte la liste jusqu'au formulaire (interactions/contactForm.ts › data-message).
 */
export function initBasket(): () => void {
  const root = document.querySelector<HTMLElement>('[data-basket]');
  if (!root) return () => {};
  const products = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-product]'));
  const paper = root.querySelector<HTMLElement>('[data-paper]')!;
  const slot = root.querySelector<HTMLElement>('[data-slot]')!;
  const list = root.querySelector<HTMLElement>('[data-lines]')!;
  const empty = root.querySelector<HTMLElement>('[data-empty]')!;
  const sum = root.querySelector<HTMLElement>('[data-sum]')!;
  const code = root.querySelector<SVGElement>('[data-code]')!;
  const template = root.dataset.template ?? '';
  const quotes = Array.from(root.closest('[data-offer]')?.querySelectorAll<HTMLElement>('[data-quote]') ?? []);
  const reduced = prefersReducedMotion();
  const picked: string[] = [];
  const clones = new Set<HTMLElement>();

  const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const update = () => {
    empty.hidden = picked.length > 0;
    sum.hidden = !picked.length;
    quotes.forEach((q) => {
      q.dataset.message = picked.length ? template.replace('{items}', picked.map(small).join(', ')) : '';
    });
    // Le code-barres se lit dans la commande : chaque lettre donne une barre
    let x = 0;
    let bars = '';
    for (const c of picked.join('') + 'alex') {
      const n = c.codePointAt(0)!;
      bars += `<rect x="${x}" y="0" width="${1 + (n % 3)}" height="40"/>`;
      x += 3 + (n % 3) + ((n >> 2) % 3);
      if (x > 236) break;
    }
    code.innerHTML = bars;
  };

  /** Le papier avance par à-coups, comme une vraie imprimante, puis se balance */
  const jolt = () => {
    if (reduced) return;
    gsap.fromTo(paper, { rotate: 1.6 }, { rotate: 0, duration: 1.5, ease: 'elastic.out(1.3, .35)', overwrite: 'auto' });
  };
  const print = (name: string) => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = name;
    li.dataset.line = name;
    li.append(span);
    list.append(li);
    update();
    if (reduced) return;
    gsap.from(li, { height: 0, duration: 0.5, ease: 'steps(7)', clearProps: 'height' });
    [0, 1, 2].forEach((i) => gsap.delayedCall(i * 0.09, () => sound.note(4 + i, 1, 0.4)));
    jolt();
  };
  const tear = (name: string) => {
    const li = list.querySelector<HTMLElement>(`[data-line="${CSS.escape(name)}"]`);
    if (!li) return;
    delete li.dataset.line;
    const done = () => {
      li.remove();
      update();
    };
    if (reduced) return done();
    gsap.to(li, { height: 0, opacity: 0, duration: 0.35, ease: 'power2.inOut', onComplete: done });
  };

  const spin = (el: Element, by = 90) =>
    el.querySelectorAll<SVGElement>('[data-cell]').forEach((c, i) => {
      c.style.transitionDelay = `${i * 26}ms`;
      c.style.rotate = `${(parseFloat(c.style.rotate) || 0) + by}deg`;
    });

  const fly = (wrap: HTMLElement, then: () => void) => {
    const a = wrap.getBoundingClientRect();
    const b = slot.getBoundingClientRect();
    const clone = wrap.cloneNode(true) as HTMLElement;
    Object.assign(clone.style, {
      position: 'absolute',
      left: `${a.left + window.scrollX}px`,
      top: `${a.top + window.scrollY}px`,
      width: `${a.width}px`,
      height: `${a.height}px`,
      margin: '0',
      zIndex: '40',
      pointerEvents: 'none',
      transition: 'none',
    });
    clone.setAttribute('aria-hidden', 'true');
    document.body.append(clone);
    clones.add(clone);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    gsap
      .timeline({
        onComplete: () => {
          clone.remove();
          clones.delete(clone);
          then();
        },
      })
      .to(clone, { x: dx, duration: 0.62, ease: 'power1.inOut' }, 0)
      .to(clone, { y: Math.min(0, dy) - 70, duration: 0.3, ease: 'power2.out' }, 0)
      .to(clone, { y: dy, duration: 0.32, ease: 'power2.in' }, 0.3)
      .to(clone, { rotate: 12, scaleX: 0.72, duration: 0.3, ease: 'power1.out' }, 0)
      .to(
        clone,
        { rotate: 0, scaleX: Math.min(1, (b.width * 0.8) / a.width), scaleY: 0.04, duration: 0.34, ease: 'power2.in' },
        0.28,
      );
  };

  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-order]') && !reduced) {
      // La commande part : le ticket se détache et tombe
      gsap
        .timeline()
        .to(paper, { yPercent: 130, rotate: 7, duration: 0.75, ease: 'power2.in' })
        .set(paper, { yPercent: -101, rotate: 0 }, '+=0.9')
        .to(paper, { yPercent: 0, duration: 0.9, ease: 'steps(12)' });
      return;
    }
    const button = target.closest<HTMLButtonElement>('[data-product]');
    if (!button) return;
    const name = button.dataset.product!;
    const wrap = button.querySelector<HTMLElement>('[data-wrap]')!;
    const action = button.querySelector<HTMLElement>('[data-action]')!;
    const at = picked.indexOf(name);
    const on = at < 0;
    if (on) picked.push(name);
    else picked.splice(at, 1);
    button.setAttribute('aria-pressed', String(on));
    action.textContent = (on ? action.dataset.remove : action.dataset.add) ?? '';
    spin(wrap);
    sound.note(products.indexOf(button) * 2, on ? 1 : 0, -0.4);
    if (!on) return tear(name);
    if (reduced) return print(name);
    // Retiré pendant le vol : rien ne s'imprime
    fly(wrap, () => picked.includes(name) && !list.querySelector(`[data-line="${CSS.escape(name)}"]`) && print(name));
  };
  const onOver = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || reduced) return;
    const from = (e.target as Element).closest?.('[data-product]');
    if (!from || from.contains(e.relatedTarget as Node)) return;
    spin(from);
  };

  update();
  root.addEventListener('click', onClick);
  root.addEventListener('pointerover', onOver);
  // Le ticket sort de la fente quand on arrive devant la caisse
  const intro = reduced
    ? null
    : gsap.fromTo(
        paper,
        { yPercent: -101 },
        {
          yPercent: 0,
          duration: 1.1,
          ease: 'steps(14)',
          onComplete: jolt,
          scrollTrigger: { trigger: slot, start: 'top 78%', once: true },
        },
      );
  // Le ticket peut allonger la page : ce qui suit se recale
  let height = root.offsetHeight;
  let timer = 0;
  const ro = new ResizeObserver(() => {
    if (Math.abs(root.offsetHeight - height) < 2) return;
    height = root.offsetHeight;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => ScrollTrigger.refresh(), 400);
  });
  ro.observe(root);

  return () => {
    ro.disconnect();
    window.clearTimeout(timer);
    intro?.scrollTrigger?.kill();
    gsap.killTweensOf(paper);
    clones.forEach((c) => c.remove());
    root.removeEventListener('click', onClick);
    root.removeEventListener('pointerover', onOver);
  };
}
