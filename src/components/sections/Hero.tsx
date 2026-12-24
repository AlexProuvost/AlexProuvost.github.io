import { useTranslations } from 'next-intl';
import { site, sectionIds } from '@/content/site';
import { Fit } from '../ui/Fit';
import { SoundButton } from '../ui/SoundButton';
import styles from './Hero.module.css';

/**
 * Ouverture : ALEX peint sur un mur de carreaux vivant, plein écran (motion/hero.ts, gl/wall.ts).
 * La scène reste épinglée pendant qu'on plonge dans la lettre E, jusqu'au bleu de la section suivante.
 * Sans WebGL, ou le temps qu'un téléphone rende la mémoire graphique (gl/alive.ts) : le même mur, dessiné en CSS.
 */
export function Hero() {
  const t = useTranslations('hero');
  return (
    <section id={sectionIds.top} className={styles.hero} data-hero data-tone="ink">
      <div className={styles.stage} data-hero-stage>
        <h1 className="sr-only">{t('name')}</h1>
        <p className={styles.word} aria-hidden="true" data-hero-word>
          <Fit lines={[site.name]} tall={[site.name.slice(0, 2), site.name.slice(2)]} max={0.5} />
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
