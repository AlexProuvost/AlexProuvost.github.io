/**
 * Les plans de la page d'accueil de Hybrid Timing, relevés sur les vraies captures : ordinateur et téléphone.
 * Méthode : ces zones sont d'abord tracées comme un wireframe, puis remplies par le vrai écran, une à une.
 */
export type Box = { x: number; y: number; w: number; h: number };
export type Plan = {
  src: string;
  /** Partie de la capture qu'on montre, depuis le haut */
  w: number;
  h: number;
  /** Les grands blocs et les colonnes, tracés mais jamais remplis seuls */
  grid: Box[];
  boxes: Box[];
};

const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

const desktop: Box[] = [
  b(24, 10, 238, 44), // logo
  b(1194, 12, 105, 42), // navigation
  b(1302, 12, 131, 42),
  b(1436, 12, 107, 42),
  b(1576, 13, 187, 40), // recherche
  b(1772, 12, 106, 42), // compte
  b(372, 272, 572, 204), // titre, premier mot
  b(964, 272, 564, 204), // titre, second mot
  b(372, 480, 1158, 74), // accroche
  b(372, 570, 304, 34), // ce qu'on y fait
  b(372, 622, 564, 66), // recherche
  // La mascotte, en deux morceaux : au-dessus, le titre passe devant elle
  b(1534, 80, 356, 474),
  b(1096, 562, 794, 318),
];

const phone: Box[] = [
  b(28, 14, 90, 54), // logo
  b(314, 14, 56, 56), // recherche
  b(383, 13, 150, 58), // compte
  b(32, 134, 242, 88), // titre, premier mot
  b(282, 134, 242, 88), // titre, second mot
  b(32, 224, 492, 34), // accroche
  b(32, 280, 146, 26), // ce qu'on y fait
  b(32, 311, 248, 42),
  b(32, 376, 492, 80), // recherche
  b(32, 574, 282, 26), // inscriptions ouvertes
  b(32, 624, 404, 470), // la première compétition
  b(16, 1094, 524, 94), // barre du bas
];

export const plans: Record<'desktop' | 'phone', Plan> = {
  desktop: {
    src: '/contenu/videos/hybrid-plan.webp',
    w: 1900,
    h: 886,
    grid: [
      b(0, 0, 1900, 886),
      b(0, 0, 1900, 64),
      b(372, 64, 288, 822),
      b(660, 64, 288, 822),
      b(948, 64, 290, 822),
      b(1238, 64, 292, 822),
      b(0, 706, 1900, 180),
    ],
    boxes: desktop,
  },
  phone: {
    src: '/contenu/videos/hybrid-mobile.webp',
    w: 556,
    h: 1202,
    grid: [
      b(0, 0, 556, 1202),
      b(0, 0, 556, 84),
      b(0, 84, 556, 422),
      b(32, 506, 123, 696),
      b(155, 506, 123, 696),
      b(278, 506, 123, 696),
      b(401, 506, 123, 696),
    ],
    boxes: phone,
  },
};
