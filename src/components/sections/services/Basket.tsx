import { sectionIds, site } from '@/content/site';
import { Elastic } from '../../ui/Elastic';
import styles from './Basket.module.css';

export type BasketCopy = {
  empty: string;
  add: string;
  remove: string;
  ticket: string;
  rows: Array<[string, string]>;
  hint: string;
  quote: string;
  order: string;
  message: string;
};

const COLS = 4;
const ROWS = 2;
/** Quatre emballages : le même carreau, tourné autrement, dans quatre couleurs */
const wraps: Array<{ bg: string; line: string; turn: (x: number, y: number) => number }> = [
  { bg: '#ffffff', line: '#2e3bff', turn: (x, y) => (x + y) & 1 },
  { bg: '#ffc93c', line: '#14122a', turn: (_, y) => y & 1 },
  { bg: '#14122a', line: '#ffd4e0', turn: (x) => (x >> 1) & 1 },
  { bg: '#ff4f2e', line: '#fff2dd', turn: (x) => x & 1 },
];

/** Une caisse : on ajoute ce qui compte, le ticket s'imprime (motion/services/basket.ts). */
export function Basket({ copy, products }: { copy: BasketCopy; products: string[] }) {
  return (
    <div data-basket data-template={copy.message}>
      <div className={styles.shop}>
        <ul className={styles.shelf}>
          {products.map((product, i) => {
            const wrap = wraps[i % wraps.length];
            return (
              <li key={product}>
                <button type="button" className={styles.product} aria-pressed="false" data-product={product}>
                  <span className={styles.wrap} style={{ background: wrap.bg }} data-wrap>
                    <svg
                      viewBox={`0 0 ${COLS * 100} ${ROWS * 100}`}
                      preserveAspectRatio="xMidYMid slice"
                      aria-hidden="true"
                      stroke={wrap.line}
                    >
                      {Array.from({ length: COLS * ROWS }, (_, n) => {
                        const x = n % COLS;
                        const y = Math.floor(n / COLS);
                        return (
                          <svg key={n} x={x * 100} y={y * 100} width={100} height={100} viewBox="0 0 100 100">
                            <g data-cell style={{ rotate: `${wrap.turn(x, y) * 90}deg` }}>
                              {[30, 50, 70].map((r) => (
                                <g key={r}>
                                  <circle cx={0} cy={0} r={r} />
                                  <circle cx={100} cy={100} r={r} />
                                </g>
                              ))}
                            </g>
                          </svg>
                        );
                      })}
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
      <p className={styles.hint}>{copy.hint}</p>
    </div>
  );
}
