/** Au-delà, la carte graphique ne suit pas : on garde le dessin de repli */
const TRIES = 5;
/** Une scène qui a tenu ce temps repart avec tous ses essais */
const SETTLED = 60_000;

type Scene = {
  /** Monte la scène et rend de quoi la démonter ; lève une erreur si WebGL manque. `again` : après une perte */
  start: (canvas: HTMLCanvasElement, again: boolean) => (() => void) | Promise<() => void>;
  /** La toile vient d'être perdue : le repli prend sa place */
  onLost?: () => void;
  /** Il n'y a plus rien à espérer */
  giveUp: () => void;
};

/**
 * Garde une scène WebGL en vie. Un téléphone reprend sa mémoire graphique quand il en manque ou qu'on change
 * d'application : la toile est perdue, et le navigateur y dessine un visage triste. On la cache aussitôt, le repli
 * s'affiche à sa place ([data-lost] sur le parent), et la scène repart sur une toile neuve dès que la page est regardée.
 */
export function keepAlive(first: HTMLCanvasElement, { start, onLost, giveUp }: Scene): () => void {
  let canvas = first;
  let stop = () => {};
  let timer = 0;
  let tries = 0;
  let since = 0;
  /** Le montage en cours : un montage dépassé se démonte tout seul */
  let run = 0;
  let over = false;

  const listen = (on: boolean) =>
    canvas[on ? 'addEventListener' : 'removeEventListener']('webglcontextlost', lost as EventListener);

  /** Rend la mémoire tout de suite, sans attendre le ramasse-miettes : un téléphone n'accepte que huit toiles */
  const release = (old: HTMLCanvasElement) =>
    setTimeout(() => {
      if (!old.isConnected) old.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    });

  const boot = (again: boolean) => {
    const mine = ++run;
    const ready = (end: () => void) => {
      if (over || mine !== run) return end();
      stop = end;
      since = performance.now();
      // Le repli ne s'efface qu'une fois la première image dessinée
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (mine === run) delete canvas.parentElement?.dataset.lost;
        }),
      );
    };
    const failed = () => {
      if (over || mine !== run) return;
      if (again) retry();
      else giveUp();
    };
    try {
      const end = start(canvas, again);
      if (end instanceof Promise) end.then(ready, failed);
      else ready(end);
    } catch {
      failed();
    }
  };

  function lost(e: Event) {
    // Sans ce signal, le navigateur peut refuser toute nouvelle toile à la page
    e.preventDefault();
    run++;
    canvas.style.visibility = 'hidden';
    if (canvas.parentElement) canvas.parentElement.dataset.lost = '';
    stop();
    stop = () => {};
    onLost?.();
    if (performance.now() - since > SETTLED) tries = 0;
    retry();
  }

  function retry() {
    window.clearTimeout(timer);
    if (over) return;
    if (tries >= TRIES) return giveUp();
    timer = window.setTimeout(renew, 250 * 2 ** tries);
  }

  function renew() {
    // Personne ne regarde : la nouvelle toile serait perdue elle aussi
    if (document.hidden) {
      document.addEventListener('visibilitychange', retry, { once: true });
      return;
    }
    tries++;
    const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
    fresh.removeAttribute('style');
    listen(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
    listen(true);
    boot(true);
  }

  listen(true);
  boot(false);

  return () => {
    over = true;
    run++;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', retry);
    listen(false);
    stop();
    release(canvas);
  };
}
