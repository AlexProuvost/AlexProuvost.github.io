import { useTranslations } from 'next-intl';
import { SHEET } from '@/content/blueprint';
import { sectionIds } from '@/content/site';
import { Fit } from '../ui/Fit';
import styles from './Method.module.css';

type Step = { title: string; text: string; duration: string; get: string[]; need: string[] };

/**
 * Méthode : vingt-quatre lignes, emmêlées, se rangent en plan de page, se remplissent avec le vrai site,
 * puis rayonnent autour de lui (motion/method.ts). Le verbe de l'étape occupe toute la largeur en dessous.
 * Sans JS ou en mouvement réduit : les quatre étapes l'une sous l'autre.
 */
export function Method() {
  const t = useTranslations('approach');
  const steps = t.raw('steps') as Step[];

  return (
    <section id={sectionIds.approach} className={styles.section} data-tone="ink">
      <header className={`container ${styles.head}`}>
        <h2 aria-label={t('title')}>
          <Fit lines={[t('title')]} max={0.3} live />
        </h2>
        <p>{t('lead')}</p>
      </header>

      <div className={styles.track} data-method>
        <div className={`container ${styles.stage}`} data-method-stage>
          <canvas
            className={styles.canvas}
            role="img"
            aria-label={t('briefLabel')}
            data-method-canvas
            data-src={SHEET.src}
          />
          <span className={styles.spot} data-method-spot />
          <ol className={styles.steps}>
            {steps.map((s, i) => (
              <li key={s.title} className={styles.step} data-step {...(i === 0 ? { 'data-active': '' } : {})}>
                <h3 className={styles.word}>
                  <span data-step-word>{s.title}</span>
                </h3>
                <div className={styles.info}>
                  <p className={styles.text}>{s.text}</p>
                  <dl className={styles.facts}>
                    <div>
                      <dt>{t('duration')}</dt>
                      <dd>{s.duration}</dd>
                    </div>
                    <div>
                      <dt>{t('receive')}</dt>
                      {s.get.map((g) => (
                        <dd key={g}>{g}</dd>
                      ))}
                    </div>
                    <div>
                      <dt>{t('need')}</dt>
                      {s.need.map((n) => (
                        <dd key={n}>{n}</dd>
                      ))}
                    </div>
                  </dl>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
