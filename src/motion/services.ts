import { initBasket } from './services/basket';
import { initChrono } from './services/chrono';
import { initVitrine } from './services/vitrine';

/** Les trois offres, chacune avec quelque chose à essayer */
export function initServices(): () => void {
  const stops = [initVitrine(), initChrono(), initBasket()];
  return () => stops.forEach((stop) => stop());
}
