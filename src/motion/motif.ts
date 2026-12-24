/**
 * Le carreau du site : des quarts de cercle autour de deux coins opposés, qui se prolongent chez les voisins.
 * Le mur d'outils le dessine en SVG (About.tsx) ; ici, la même chose sur une toile, avec des lignes qui grossissent.
 */
function trace(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number, radii: number[]) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = ((c - s) * size) / 2;
  const dy = ((s + c) * size) / 2;
  ctx.beginPath();
  for (const radius of radii) {
    const r = (radius * size) / 100;
    ctx.moveTo(x - dx + c * r, y - dy + s * r);
    ctx.arc(x - dx, y - dy, r, angle, angle + Math.PI / 2);
    ctx.moveTo(x + dx - c * r, y + dy - s * r);
    ctx.arc(x + dx, y + dy, r, angle + Math.PI, angle + Math.PI * 1.5);
  }
}

/** Finesse du motif au repos : un tiers de l'épaisseur qui bouche tout */
export const THIN = 1 / 3;

/**
 * Un carreau centré en (x, y). `grow` : 0, rien ; THIN, le motif ; 1, les lignes se touchent et le carreau est plein.
 * À 1, remplir plutôt le carré : aucun joint entre deux carreaux.
 */
export function strokeTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  grow: number,
) {
  if (grow <= 0) return;
  // Les trois arcs du motif d'abord, puis ceux qui bouchent les vides
  ctx.lineWidth = (grow * 21 * size) / 100;
  trace(ctx, x, y, size, angle, [30, 50, 70]);
  ctx.stroke();
  if (grow <= 0.45) return;
  ctx.lineWidth = ((grow - 0.45) * 38 * size) / 100;
  trace(ctx, x, y, size, angle, [10, 90]);
  ctx.stroke();
}
