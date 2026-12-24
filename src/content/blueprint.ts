/**
 * Le plan de la page d'accueil de Hybrid Timing, relevé sur la vraie capture (1900 × 1000, cadrée à 1900 × 886).
 * Méthode : ces zones sont d'abord tracées comme un wireframe, puis remplies par le vrai écran, une à une.
 */
export const SHEET = { w: 1900, h: 886, src: '/contenu/videos/hybrid-plan.webp', srcH: 1000 };

export type Box = { x: number; y: number; w: number; h: number };

const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

export const boxes: Box[] = [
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
