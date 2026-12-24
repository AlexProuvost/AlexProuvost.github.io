import { useTranslations } from 'next-intl';
import { site, sectionIds } from '@/content/site';
import { SoundButton } from '../ui/SoundButton';
import styles from './Hero.module.css';

/**
 * Ouverture : ALEX peint sur un mur de carreaux vivant, plein écran (motion/hero.ts, gl/wall.ts).
 * La scène reste épinglée pendant qu'on plonge dans la lettre E, jusqu'au bleu de la section suivante.
 * Sans WebGL : le mot en Archivo, au même endroit.
 */
export function Hero() {
  const t = useTranslations('hero');
  return (
    <section id={sectionIds.top} className={styles.hero} data-hero data-tone="ink">
      <div className={styles.stage} data-hero-stage>
        <h1 className="sr-only">{t('name')}</h1>
        <p className={styles.word} aria-hidden="true" data-hero-word>
          <span className="fit" data-fit="0.5">
            <span className="fit-line" data-fit-line>
              {site.name}
            </span>
          </span>
        </p>
        <canvas className={styles.canvas} data-hero-canvas aria-hidden="true" />
        <div className={`container ${styles.foot}`} data-hero-line>
          <p className={styles.line}>{t('line')}</p>
          <SoundButton className={styles.buttons} />
        </div>
      </div>
    </section>
  );
}
