import type { ReactNode } from 'react';
import { sectionIds, site } from '@/content/site';
import { Elastic } from '../../ui/Elastic';
import styles from './Basket.module.css';

export type BasketCopy = {
  empty: string;
  add: string;
  remove: string;
  ticket: string;
  rows: Array<[string, string]>;
  products: string[];
  quote: string;
  order: string;
  message: string;
};

/** Une case de 100 × 100 posée sur l'emballage ; son dessin tourne quand on touche le produit (motion/services/basket.ts) */
const grid = (size: number, draw: (x: number, y: number) => ReactNode, turn?: (x: number, y: number) => number) => {
  const cols = 400 / size;
  return Array.from({ length: (cols * 200) / size }, (_, n) => {
    const x = n % cols;
    const y = Math.floor(n / cols);
    // Une case droite ne porte aucune rotation, même nulle : chacune se paie à chaque image du défilement
    const quarter = turn?.(x, y) ?? 0;
    return (
      <svg key={n} x={x * size} y={y * size} width={size} height={size} viewBox="0 0 100 100">
        <g data-cell className={styles.cell} style={quarter ? { rotate: `${quarter * 90}deg` } : undefined}>
          {draw(x, y)}
        </g>
      </svg>
    );
  });
};

/** Quatre emballages, un dessin par produit */
const wraps: Array<{ bg: string; art: ReactNode }> = [
  // Le catalogue : le carreau du site
  {
    bg: '#ffffff',
    art: grid(100, (x, y) =>
      [30, 50, 70].map((r) => (
        <g key={r} fill="none" stroke="#2e3bff" strokeWidth={7}>
          <circle cx={(x + y) & 1 ? 100 : 0} cy={0} r={r} />
          <circle cx={(x + y) & 1 ? 0 : 100} cy={100} r={r} />
        </g>
      )),
    ),
  },
  // Le paiement : la rosace d'un billet de banque
  {
    bg: '#ffc93c',
    art: (
      <g fill="none" stroke="#14122a" strokeWidth={1.7}>
        {Array.from({ length: 24 }, (_, i) => (
          <g key={i} data-cell className={styles.rosette} style={{ rotate: `${i * 7.5}deg` }}>
            <ellipse cx={200} cy={100} rx={176} ry={62} />
            <ellipse cx={200} cy={100} rx={70} ry={20} />
          </g>
        ))}
      </g>
    ),
  },
  // Les commandes : des colis et leur ruban
  {
    bg: '#14122a',
    art: grid(
      100,
      (x, y) => (
        <>
          <rect x={5} y={5} width={90} height={90} rx={5} fill={['#ffd4e0', '#ff8fb1', '#f8ecd2'][(x + y * 2) % 3]} />
          <rect x={39} y={5} width={22} height={90} fill="#14122a" />
          <rect x={66} y={68} width={20} height={16} rx={2} fill="#14122a" />
        </>
      ),
      (x, y) => (x * 3 + y) % 4,
    ),
  },
  // La formation : des ailes de moulin, une case après l'autre
  {
    bg: '#ff4f2e',
    art: grid(
      50,
      (x, y) => <path d="M0 0H100L0 100Z" fill={(Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? '#fff2dd' : '#7a1436'} />,
      (x, y) => [0, 1, 3, 2][(x % 2) + (y % 2) * 2],
    ),
  },
];

/** Une caisse : on ajoute ce qui compte, le ticket s'imprime (motion/services/basket.ts). */
export function Basket({ copy }: { copy: BasketCopy }) {
  return (
    <div data-basket data-template={copy.message}>
      <div className={styles.shop}>
        <ul className={styles.shelf}>
          {copy.products.map((product, i) => {
            const wrap = wraps[i % wraps.length];
            return (
              <li key={product}>
                <button type="button" className={styles.product} aria-pressed="false" data-product={product}>
                  <span className={styles.wrap} style={{ background: wrap.bg }} data-wrap>
                    <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                      {wrap.art}
                    </svg>
                  </span>
                  <span className={styles.label}>
                    <span>{product}</span>
                    <span className={styles.action} data-add={copy.add} data-remove={copy.remove} data-action>
                      {copy.add}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className={styles.till}>
          <div className={styles.slot} data-slot />
          <div className={styles.mouth}>
            <div className={styles.paper} data-paper>
              <p className={styles.brand}>{site.name}</p>
              <p className={styles.place}>
                {site.city}, <span data-clock>--:--</span>
              </p>
              <p className={styles.empty} data-empty>
                {copy.empty}
              </p>
              <ul className={styles.lines} data-lines aria-label={copy.ticket} aria-live="polite" />
              <div className={styles.sum} data-sum hidden>
                <dl>
                  {copy.rows.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <a href={`#${sectionIds.contact}`} className={styles.order} data-quote={2} data-order>
                  <Elastic>{copy.order}</Elastic>
                </a>
                <svg
                  className={styles.code}
                  viewBox="0 0 240 40"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  data-code
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
