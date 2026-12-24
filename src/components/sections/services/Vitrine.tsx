import styles from './Vitrine.module.css';

export type VitrineCopy = {
  label: string;
  names: string[];
  next: string;
  phone: string;
  desk: string;
  quote: string;
  message: string;
};

/** Une devanture qui se monte avec le nom que le visiteur tape (motion/services/vitrine.ts). */
export function Vitrine({ copy }: { copy: VitrineCopy }) {
  return (
    <div data-vitrine data-names={JSON.stringify(copy.names)}>
      <div className={styles.frame}>
        <div className={styles.bar}>
          <label className={styles.address}>
            <span>{copy.label}</span>
            <input
              type="text"
              maxLength={34}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder={copy.names[0]}
              data-vitrine-input
            />
          </label>
          <div className={styles.tools}>
            <button type="button" data-vitrine-next>
              {copy.next}
            </button>
            <button
              type="button"
              className={styles.device}
              data-vitrine-device
              data-phone={copy.phone}
              data-desk={copy.desk}
            >
              {copy.phone}
            </button>
          </div>
        </div>
        <div className={styles.room}>
          <div className={styles.stage} data-vitrine-stage>
            <canvas aria-hidden="true" data-vitrine-back />
            <div className={styles.echo} aria-hidden="true" data-vitrine-echo />
            <div className={styles.name} data-vitrine-name>
              <span className="fit-line">{copy.names[0]}</span>
            </div>
            <canvas aria-hidden="true" data-vitrine-front />
          </div>
        </div>
      </div>
    </div>
  );
}
