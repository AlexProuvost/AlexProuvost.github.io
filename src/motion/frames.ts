import { clamp, lerp } from './store';

export type Rect = { x: number; y: number; w: number; h: number; r: number };

export const between = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
  r: lerp(a.r, b.r, t),
});

/** Ajuste la surface de dessin à sa taille affichée */
export function sizeFrames(canvas: HTMLCanvasElement, W: number, H: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * Les cadres : toutes les tailles entre la fenêtre et les bords, l'une dans l'autre.
 * Épais contre la fenêtre, plus fins vers les bords ; ils avancent avec `phase`.
 */
export function drawFrames(canvas: HTMLCanvasElement, win: Rect, W: number, H: number, color: string, phase: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);
  const gap = Math.max(win.x, win.y, W - win.x - win.w, H - win.y - win.h);
  if (gap < 4) return;
  const n = gap / clamp(W / 34, 22, 52);
  const edge: Rect = { x: -2, y: -2, w: W + 4, h: H + 4, r: 0 };
  ctx.fillStyle = color;
  for (let k = -1; k < n; k++) {
    const at = (k + (phase % 1)) / n;
    const a = clamp(at);
    const b = clamp(at + lerp(0.56, 0.16, a) / n);
    if (b <= a) continue;
    const inner = between(win, edge, a);
    const outer = between(win, edge, b);
    ctx.beginPath();
    ctx.roundRect(outer.x, outer.y, outer.w, outer.h, outer.r);
    ctx.roundRect(inner.x, inner.y, inner.w, inner.h, inner.r);
    ctx.fill('evenodd');
  }
}
