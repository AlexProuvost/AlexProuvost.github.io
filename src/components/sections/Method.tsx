import { useTranslations } from 'next-intl';
import { sectionIds } from '@/content/site';
import { Fit } from '../ui/Fit';
import styles from './Method.module.css';

type Step = { title: string; text: string; duration: string };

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
          <Fit lines={[t('title')]} tall={t.raw('titleTall') as string[]} max={0.3} live />
        </h2>
      </header>

      <div className={styles.track} data-method>
        <div className={`container ${styles.stage}`} data-method-stage>
          <canvas className={styles.canvas} role="img" aria-label={t('briefLabel')} data-method-canvas />
          <span className={styles.spot} data-method-spot />
          <ol className={styles.steps}>
            {steps.map((s, i) => (
              <li key={s.title} className={styles.step} data-step {...(i === 0 ? { 'data-active': '' } : {})}>
                <h3 className={styles.word}>
                  <span data-step-word>{s.title}</span>
                </h3>
                <div className={styles.info}>
                  <p className={styles.text}>{s.text}</p>
                  <p className={styles.time}>{s.duration}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
