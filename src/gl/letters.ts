import { BufferAttribute, ExtrudeGeometry, Path, Shape, type BufferGeometry } from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Le mot ALEX, dessiné par le code et taillé aux mesures de l'écran : on donne le rapport largeur / hauteur voulu,
 * les quatre lettres se calculent pour le remplir (larges et basses sur un ordinateur, hautes et étroites
 * sur un téléphone), sans jamais étirer leurs traits. Hauteur : 100 unités.
 */
type P = [number, number];
/** Contours d'une lettre dans le mot (le premier l'entoure, les suivants la percent), et son épaisseur */
type Section = { rings: P[][]; depth: number };
type Glyph = { w: number; outline: P[]; hole?: P[] };

export const CAP = 100;

const glyphA = (w: number, s: number, t: number): Glyph => {
  const sx = s * 1.16;
  const apex = sx * 1.22;
  const k = (w - apex) / 200;
  const y0 = 17;
  const y1 = y0 + t * 0.9;
  return {
    w,
    outline: [
      [0, 0],
      [sx, 0],
      [sx + k * y0, y0],
      [w - sx - k * y0, y0],
      [w - sx, 0],
      [w, 0],
      [(w + apex) / 2, CAP],
      [(w - apex) / 2, CAP],
    ],
    hole: [
      [sx + k * y1, y1],
      [w - sx - k * y1, y1],
      [w / 2, (w / 2 - sx) / k],
    ],
  };
};

const glyphL = (w: number, s: number, t: number): Glyph => ({
  w,
  outline: [
    [0, 0],
    [w, 0],
    [w, t],
    [s, t],
    [s, CAP],
    [0, CAP],
  ],
});

const glyphE = (w: number, s: number, t: number): Glyph => {
  const m = t * 0.92;
  return {
    w,
    outline: [
      [0, 0],
      [w, 0],
      [w, t],
      [s, t],
      [s, 50 - m / 2],
      [w * 0.93, 50 - m / 2],
      [w * 0.93, 50 + m / 2],
      [s, 50 + m / 2],
      [s, CAP - t],
      [w, CAP - t],
      [w, CAP],
      [0, CAP],
    ],
  };
};

const glyphX = (w: number, s: number): Glyph => {
  const sx = s * 1.24;
  const k = (w - sx) / CAP;
  const notch = (w - 2 * sx) / (2 * k);
  return {
    w,
    outline: [
      [0, 0],
      [sx, 0],
      [w / 2, notch],
      [w - sx, 0],
      [w, 0],
      [(w + sx) / 2, 50],
      [w, CAP],
      [w - sx, CAP],
      [w / 2, CAP - notch],
      [sx, CAP],
      [0, CAP],
      [(w - sx) / 2, 50],
    ],
  };
};

/** Trace un polygone aux angles adoucis, comme une pièce de porcelaine démoulée */
function trace(path: Shape | Path, pts: P[], r: number) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i + n - 1) % n];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const lp = Math.hypot(px - cx, py - cy);
    const ln = Math.hypot(nx - cx, ny - cy);
    const d = Math.min(r, lp * 0.42, ln * 0.42);
    const ax = cx + ((px - cx) / lp) * d;
    const ay = cy + ((py - cy) / lp) * d;
    const bx = cx + ((nx - cx) / ln) * d;
    const by = cy + ((ny - cy) / ln) * d;
    if (i === 0) path.moveTo(ax, ay);
    else path.lineTo(ax, ay);
    path.quadraticCurveTo(cx, cy, bx, by);
  }
  path.closePath();
}

/** Le point est-il dans la matière de la lettre ? */
export function inside(rings: P[][], x: number, y: number) {
  let hit = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  return hit;
}

export type Word = {
  /** Une géométrie par lettre, déjà placée dans le mot (centré en x, base à y = 0) */
  letters: BufferGeometry[];
  /** Pour savoir ce que la souris touche */
  sections: Section[];
  width: number;
  /** Profondeur de la face avant */
  front: number;
};

/** Taille les lettres une par une : entre deux, la page peut reprendre la main */
export function* cutWord(ratio: number): Generator<void, Word> {
  const width = CAP * ratio;
  const gap = Math.min(7, width * 0.022);
  const unit = (width - gap * 3) / 4.12;
  const wA = unit * 1.21;
  const wL = unit * 0.82;
  const wE = unit * 0.88;
  const wX = unit * 1.21;
  const s = Math.min(unit * 0.34, 34);
  const t = Math.min(24, s * 0.62 + 7);
  const depth = Math.min(26, Math.max(9, s * 0.95));
  const bevel = Math.min(2.9, s * 0.11);

  let x = -width / 2;
  const sections: Section[] = [];
  const letters: BufferGeometry[] = [];
  for (const g of [glyphA(wA, s, t), glyphL(wL, s, t), glyphE(wE, s, t), glyphX(wX, s)]) {
    const shape = new Shape();
    // L'arrondi des angles reste plus grand que le biseau, sinon la face rentrée se croise elle-même
    trace(shape, g.outline, bevel * 2.1);
    if (g.hole) {
      const hole = new Path();
      trace(hole, [...g.hole].reverse(), bevel * 0.9);
      shape.holes.push(hole);
    }
    const geo = new ExtrudeGeometry(shape, {
      depth,
      curveSegments: 5,
      bevelEnabled: true,
      bevelThickness: bevel * 1.15,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 7,
    });
    geo.translate(x, 0, -depth);
    const left = x;
    const ring = (path: Path) => path.getPoints(5).map((p): P => [p.x + left, p.y]);
    sections.push({ rings: [ring(shape), ...shape.holes.map(ring)], depth });
    x += g.w + gap;
    const smooth = toCreasedNormals(geo, 0.62);
    geo.dispose();
    // La face avant est plane : ses normales aussi, jusqu'au départ du biseau (sinon les reflets partent en étoile)
    const pos = smooth.attributes.position;
    const nor = smooth.attributes.normal;
    const front = bevel * 1.15 - 0.001;
    for (let v = 0; v < pos.count; v++) if (pos.getZ(v) > front) nor.setXYZ(v, 0, 0, 1);
    smooth.setAttribute('aLetter', new BufferAttribute(new Float32Array(pos.count).fill(letters.length), 1));
    letters.push(smooth);
    yield;
  }

  return { letters, sections, width, front: bevel * 1.15 };
}

export function buildWord(ratio: number): Word {
  const work = cutWord(ratio);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}
