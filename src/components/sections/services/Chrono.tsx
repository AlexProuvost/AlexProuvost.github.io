import { alexTime } from '@/content/chrono';
import styles from './Chrono.module.css';

export type ChronoCopy = {
  go: string;
  you: string;
  best: string;
  alex: string;
  idle: string;
  run: string;
  first: string;
  record: string;
  slower: string;
  tile: string;
  lit: string;
  unit: string;
  hint: string;
  quote: string;
  message: string;
};

const TILES = 12;
const STEPS = 10;

/** Une petite application de chrono : dix carreaux à toucher, une course en direct contre son record (motion/services/chrono.ts). */
export function Chrono({ copy }: { copy: ChronoCopy }) {
  const lanes = [
    { id: 'you', label: copy.you },
    { id: 'best', label: copy.best },
    ...(alexTime ? [{ id: 'alex', label: copy.alex }] : []),
  ];
  return (
    <div data-chrono data-copy={JSON.stringify(copy)} data-alex={alexTime ?? ''}>
      <div className={styles.app}>
        <div className={styles.board}>
          <p className={styles.time} data-chrono-time aria-hidden="true">
            0,00
          </p>
          <div className={styles.lanes} aria-hidden="true">
            {lanes.map((lane) => (
              <div key={lane.id} className={styles.lane} data-lane={lane.id}>
                <span className={styles.who}>{lane.label}</span>
                <span className={styles.track}>
                  {Array.from({ length: STEPS }, (_, i) => (
                    <i key={i} />
                  ))}
                  <b />
                </span>
                <span className={styles.split} data-lane-time>
                  –
                </span>
              </div>
            ))}
          </div>
          <p className={styles.status} data-chrono-status aria-live="polite">
            {copy.idle}
          </p>
        </div>
        <div className={styles.tiles} data-chrono-tiles>
          {Array.from({ length: TILES }, (_, i) => (
            <button key={i} type="button" className={styles.tile} aria-label={copy.tile} data-chrono-tile>
              <svg
                viewBox="0 0 100 100"
                aria-hidden="true"
                style={{ rotate: `${((i % 4) + Math.floor(i / 4)) % 2 ? 90 : 0}deg` }}
              >
                {[30, 50, 70].map((r) => (
                  <g key={r}>
                    <circle cx={0} cy={0} r={r} />
                    <circle cx={100} cy={100} r={r} />
                  </g>
                ))}
              </svg>
              <span>{copy.go}</span>
            </button>
          ))}
        </div>
      </div>
      <p className={styles.hint}>{copy.hint}</p>
    </div>
  );
}
