import localFont from 'next/font/local';

/**
 * Une seule famille pour tout le site : Archivo, variable en graisse (100–900) ET en largeur (62–125 %).
 * L'axe de largeur est l'outil principal de la mise en page : les titres s'étirent pour remplir exactement
 * leur mesure (motion/fit.ts).
 * Instrument Serif italique n'est là que pour le projet Nuance végétale, dont c'est l'identité.
 */
export const archivo = localFont({
  src: '../fonts/archivo-wdth.woff2',
  variable: '--font-archivo',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
});

export const instrumentSerif = localFont({
  src: '../fonts/instrument-serif-italic.woff2',
  variable: '--font-nuance',
  weight: '400',
  style: 'italic',
  display: 'swap',
  preload: false,
});

export const fontVariables = [archivo, instrumentSerif].map((f) => f.variable).join(' ');
