import { useTranslations } from 'next-intl';
import { sectionIds } from '@/content/site';
import { Elastic } from '../ui/Elastic';
import { Fit } from '../ui/Fit';
import styles from './Measure.module.css';

/**
 * La promesse, montrée par la typographie : trois lignes (cinq au téléphone) qui remplissent toujours la largeur.
 * Au défilement, la place passe de l'une à l'autre (motion/measure.ts) : chaque ligne devient haute et étroite,
 * ou basse et large, sans que ses lettres soient déformées.
 */
export function Measure() {
  const t = useTranslations('measure');
  const tn = useTranslations('nav');
  const lines = t.raw('lines') as string[];
  return (
    <section className={styles.section} data-surface="cobalt" data-tone="white" data-measure>
      <div className={styles.stage}>
        <h2 className={`container ${styles.block}`} aria-label={lines.join(' ')} data-measure-block>
          <Fit lines={lines} tall={t.raw('linesTall') as string[]} manual live />
        </h2>
        <div className={`container ${styles.foot}`}>
          <p>{t('text')}</p>
          <a href={`#${sectionIds.contact}`} className="btn">
            <Elastic>{tn('talk')}</Elastic>
          </a>
        </div>
      </div>
    </section>
  );
}
