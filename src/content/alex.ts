/**
 * Le dessin exact de A, L, E, X dans Archivo ExtraBold, relevé à trois largeurs de la police (62, 100 et 125 %).
 * Les quatre lettres n'ont que des bords droits : entre deux largeurs, il suffit d'interpoler les coins.
 * Unités : millièmes du corps, ligne de base à y = 0, capitales à 688.
 */
type Corners = Array<[number, number]>;
type Letter = {
  /** Largeur occupée, à chaque palier */
  advance: [number, number, number];
  /** Contours (l'extérieur, puis l'œil de la lettre), chacun aux trois paliers */
  loops: Array<[Corners, Corners, Corners]>;
};

export const CAP = 688;
/** Épaisseur de la barre du A */
const BAR = 134;
const STOPS = [62, 100, 125];

// prettier-ignore
const letters: Letter[] = [
  {
    advance: [503, 746, 933],
    loops: [
      [
        [[147, 688], [355, 688], [503, 0], [342, 0], [319, 127], [179, 127], [156, 0], [0, 0]],
        [[266, 688], [481, 688], [739, 0], [548, 0], [507, 119], [233, 119], [192, 0], [8, 0]],
        [[352, 688], [580, 688], [918, 0], [697, 0], [645, 110], [277, 110], [225, 0], [15, 0]],
      ],
      [
        [[244, 551], [198, 255], [300, 255], [255, 551]],
        [[366, 531], [276, 253], [463, 253], [374, 531]],
        [[461, 523], [345, 259], [577, 259], [469, 523]],
      ],
    ],
  },
  {
    advance: [414, 623, 754],
    loops: [
      [
        [[47, 688], [199, 688], [199, 132], [404, 132], [404, 0], [47, 0]],
        [[75, 688], [254, 688], [254, 147], [603, 147], [603, 0], [75, 0]],
        [[85, 688], [288, 688], [288, 164], [730, 164], [730, 0], [85, 0]],
      ],
    ],
  },
  {
    advance: [456, 699, 863],
    loops: [
      [
        [[47, 0], [47, 688], [430, 688], [430, 556], [199, 556], [199, 415], [393, 415], [393, 283], [199, 283], [199, 132], [433, 132], [433, 0]],
        [[76, 0], [76, 688], [644, 688], [644, 547], [255, 547], [255, 418], [595, 418], [595, 282], [255, 282], [255, 140], [651, 140], [651, 0]],
        [[85, 0], [85, 688], [802, 688], [802, 537], [288, 537], [288, 421], [737, 421], [737, 275], [288, 275], [288, 151], [809, 151], [809, 0]],
      ],
    ],
  },
  {
    advance: [490, 736, 940],
    loops: [
      [
        [[-5, 0], [145, 361], [11, 688], [175, 688], [249, 483], [323, 688], [479, 688], [347, 361], [495, 0], [331, 0], [242, 240], [151, 0]],
        [[7, 0], [254, 361], [31, 688], [248, 688], [377, 487], [505, 688], [708, 688], [484, 361], [731, 0], [513, 0], [361, 237], [210, 0]],
        [[23, 0], [349, 359], [53, 688], [316, 688], [483, 496], [654, 688], [897, 688], [601, 363], [926, 0], [663, 0], [467, 224], [267, 0]],
      ],
    ],
  },
];

export const COUNT = letters.length;
export const EDGES = letters.reduce((n, l) => n + l.loops.reduce((m, loop) => m + loop[0].length, 0), 0);

/** Première arête de chaque lettre, puis le total */
export const RANGES = letters.reduce(
  (r, l) => [...r, r[r.length - 1] + l.loops.reduce((m, loop) => m + loop[0].length, 0)],
  [0],
);

const grid = (v: number) => Math.round(v * 64) / 64;

const at = (wdth: number) => {
  const i = wdth < STOPS[1] ? 0 : 1;
  return { i, t: (wdth - STOPS[i]) / (STOPS[i + 1] - STOPS[i]) };
};

/** Largeur occupée par une lettre, en millièmes du corps */
export function advance(letter: number, wdth: number) {
  const { i, t } = at(wdth);
  const a = letters[letter].advance;
  return a[i] + (a[i + 1] - a[i]) * t;
}

/** Blanc à gauche de A et à droite de X : le mot touche la mesure par ses lettres, pas par ses approches */
export const bearing = 12;

/**
 * Une lettre plus haute que nature garde l'épaisseur de ses barres : seuls les fûts s'allongent.
 * `extra` : la hauteur ajoutée, en millièmes.
 */
function rise(letter: number, y: number, extra: number) {
  if (letter === 1) return y > 300 ? y + extra : y;
  if (letter === 2) return y > 500 ? y + extra : y > 200 ? y + extra / 2 : y;
  return y * (1 + extra / CAP);
}

/** Une lettre posée : son origine sur la ligne de base (px), sa largeur de police, son échelle (px par millième) et l'allongement de ses fûts */
export type Spot = { x: number; y: number; wdth: number; scale: number; extra: number };

/** Largeur de quelques lettres côte à côte, approches des bords déduites, en millièmes */
const span = (row: number[], wdth: number) => row.reduce((sum, l) => sum + advance(l, wdth), 0) - bearing * 2;

/**
 * Pose le mot dans une mesure, sur une rangée (ALEX) ou sur deux (AL, EX : l'écran d'un téléphone).
 * Chaque rangée touche les deux bords. `cap` : hauteur voulue des capitales ; les fûts s'allongent s'il le faut.
 * `middle` : milieu du bloc. Toutes les rangées ont la même épaisseur de trait.
 */
export function setWord(rows: number[][], x: number, middle: number, measure: number, cap: number, gap: number) {
  const NARROW = STOPS[0];
  const wide = 104;
  // La rangée la plus longue donne l'échelle, les autres s'élargissent pour la rejoindre
  const wdth = Math.min(wide, Math.max(NARROW, wide - (cap / measure) * 44));
  const scale = measure / Math.max(...rows.map((r) => span(r, wdth)));
  const extra = Math.max(0, cap / scale - CAP);
  const tall = (CAP + extra) * scale;
  const height = rows.length * tall + (rows.length - 1) * gap;
  const spots: Spot[] = [];
  rows.forEach((row, k) => {
    let lo = NARROW;
    let hi = STOPS[2];
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (span(row, mid) * scale < measure) lo = mid;
      else hi = mid;
    }
    let pen = x - bearing * scale;
    row.forEach((l) => {
      spots[l] = { x: pen, y: middle - height / 2 + tall + k * (tall + gap), wdth: lo, scale, extra };
      pen += advance(l, lo) * scale;
    });
  });
  return { spots, scale, top: middle - height / 2, bottom: middle + height / 2 };
}

/** Écrit les arêtes du mot : x, y, dx, dy par arête, en pixels, y vers le bas. */
export function writeEdges(out: Float32Array, spots: Spot[]) {
  let n = 0;
  letters.forEach((letter, li) => {
    const { x: pen, y, wdth, scale, extra } = spots[li];
    const { i, t } = at(wdth);
    const k = 1 + extra / CAP;
    letter.loops.forEach((loop, hole) => {
      const pts = loop[i].map(([ax, ay], j): [number, number] => {
        const [bx, by] = loop[i + 1][j];
        return [ax + (bx - ax) * t, rise(li, ay + (by - ay) * t, extra)];
      });
      // La barre du A garde aussi son épaisseur : les coins bas de l'œil glissent le long des jambes
      if (li === 0 && hole)
        [
          [1, 0],
          [2, 3],
        ].forEach(([low, top]) => {
          const goal = pts[low][1] - BAR * (k - 1);
          pts[low][0] += ((pts[low][0] - pts[top][0]) * (pts[low][1] - goal)) / (pts[top][1] - pts[low][1]);
          pts[low][1] = goal;
        });
      // Au soixante-quatrième de pixel : deux arêtes voisines partagent exactement le même coin
      const px = pts.map((p) => [grid(pen + p[0] * scale), grid(y - p[1] * scale)]);
      px.forEach((p, j) => {
        const q = px[(j + 1) % px.length];
        out[n++] = p[0];
        out[n++] = p[1];
        out[n++] = q[0] - p[0];
        out[n++] = q[1] - p[1];
      });
    });
  });
}

/** Le cœur du E, là où la barre du milieu rejoint le fût : la plongée vise ce point. En pixels. */
export function heart({ x, y, wdth, scale, extra }: Spot) {
  const { i, t } = at(wdth);
  const mid = [122, 166, 187];
  return { x: x + (mid[i] + (mid[i + 1] - mid[i]) * t) * scale, y: y - (349 + extra / 2) * scale };
}
