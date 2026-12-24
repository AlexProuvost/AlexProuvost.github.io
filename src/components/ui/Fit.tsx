type Props = {
  lines: string[];
  /** Hauteur maximale d'une ligne, en fraction de la hauteur d'écran */
  max?: number;
  /** L'animation est pilotée ailleurs */
  manual?: boolean;
  className?: string;
  /** Les lettres s'élargissent une à une sous la souris (motion/live.ts) */
  live?: boolean;
};

/** Capitale accentuée : la ligne réserve la place de l'accent, sinon il touche la ligne du dessus */
const accented = /[ÀÂÄÉÈÊËÎÏÔÖÙÛÜ]/;

/** Un bloc de lignes qui remplissent chacune toute la largeur (motion/fit.ts). */
export function Fit({ lines, max = 0.3, manual, live, className = '' }: Props) {
  return (
    <span className={`fit ${className}`} data-fit={max} {...(manual ? { 'data-fit-manual': '' } : {})}>
      {lines.map((line) => (
        <span key={line} className={`fit-line ${accented.test(line.toUpperCase()) ? 'fit-accent' : ''}`} data-fit-line>
          {live
            ? Array.from(line).map((c, i) =>
                c === ' ' ? (
                  ' '
                ) : (
                  <span key={i} data-letter>
                    {c}
                  </span>
                ),
              )
            : line}
        </span>
      ))}
    </span>
  );
}
