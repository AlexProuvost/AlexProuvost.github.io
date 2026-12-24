import { initBasket } from './services/basket';
import { initVitrine } from './services/vitrine';

/** Les deux offres qui s'essaient : la devanture et la boutique */
export function initServices(): () => void {
  const stops = [initVitrine(), initBasket()];
  return () => stops.forEach((stop) => stop());
}
