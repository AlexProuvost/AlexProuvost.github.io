import { initBasket } from './services/basket';
import { initScreens } from './services/screens';
import { initVitrine } from './services/vitrine';

/** Les visuels des trois offres : la devanture, les écrans, la caisse */
export function initServices(): () => void {
  const stops = [initVitrine(), initScreens(), initBasket()];
  return () => stops.forEach((stop) => stop());
}
