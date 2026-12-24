import { useTranslations } from 'next-intl';
import { site, sectionIds } from '@/content/site';
import { SoundButton } from './SoundButton';
import styles from './Footer.module.css';

/**
 * Pied de page : ALEX sort d'une mer de cobalt, qu'on trouble avec la souris (gl/FinaleScene.ts).
 * Sans WebGL ou avec les animations réduites : les quatre lettres en Archivo, bord à bord (motion/footer.ts).
 */
export function Footer() {
  const t = useTranslations('footer');
  return (
    <footer className={styles.footer} data-surface="cobalt" data-tone="white" data-finale>
      <canvas className={styles.canvas} data-finale-canvas aria-hidden="true" />
      <div className={`container ${styles.inner}`}>
        <p className={styles.word} aria-hidden="true" data-footer-word>
          {Array.from(site.name.toUpperCase()).map((c) => (
            <span key={c}>{c}</span>
          ))}
        </p>
        <div className={styles.row}>
          <p>{t('rights')}</p>
          <p>{t('made')}</p>
          <SoundButton className={styles.buttons} />
          <a href={`#${sectionIds.top}`} className="link">
            {t('top')}
          </a>
        </div>
      </div>
    </footer>
  );
}
