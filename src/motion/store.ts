/** État partagé, mis à jour une fois par image par la boucle (motion/loop.ts). Objet mutable, aucun rendu React. */
export const motion = {
  scroll: 0,
  /** Vitesse du défilement (px par image), lissée */
  velocity: 0,
  /** Depuis combien de secondes la page est immobile, sans doigt posé dessus */
  still: 0,
  /** Souris en pixels, et si elle a déjà bougé (jamais vrai au doigt) */
  mouse: { x: 0, y: 0, active: false, target: null as EventTarget | null },
  time: 0,
  dt: 1 / 60,
};

/** Interpolation exponentielle indépendante de la fréquence d'écran (`k` : part parcourue par image à 60 Hz) */
export function damp(current: number, target: number, k: number, dt: number) {
  return current + (target - current) * (1 - Math.pow(1 - k, dt * 60));
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progression lissée de v entre a et b */
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
