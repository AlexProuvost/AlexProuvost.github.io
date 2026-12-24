/** Libellé dont les lettres s'élargissent au survol, sans déplacer ses voisins (globals.css › .elastic). */
export function Elastic({ children }: { children: string }) {
  return (
    <span className="elastic" data-text={children}>
      {children}
    </span>
  );
}
