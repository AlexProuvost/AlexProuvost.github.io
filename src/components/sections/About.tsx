import { useTranslations } from 'next-intl';
import { sectionIds } from '@/content/site';
import { toolIcons } from '@/content/tools';
import { Fit } from '../ui/Fit';
import styles from './About.module.css';

/** 60 carreaux ; les outils occupent ces places, le reste porte le motif */
const COUNT = 60;
const PLACES = [2, 7, 10, 16, 21, 25, 31, 34];
/**
 * Orientation de départ du motif : fixe, pour que serveur et navigateur dessinent le même mur. Elle est dans le dessin,
 * pas dans une rotation : un carreau tourné est un calcul de plus à chaque image du défilement.
 */
const turned = (i: number) => ((i * 7919 + 13) % 97) % 2 === 1;

/**
 * À propos, puis un mur de carreaux de faïence. Chaque carreau de motif porte des quarts de cercle qui se prolongent
 * chez ses voisins : en tourner un redessine le mur. Les dernières rangées passent au cobalt en défilant
 * et deviennent le fond du contact (motion/tiles.ts).
 */
export function About() {
  const t = useTranslations('about');
  const tools = t.raw('tools') as string[];
  const title = t.raw('title') as string[];

  return (
    <section id={sectionIds.about} className={styles.section} data-tone="ink">
      <div className={`container ${styles.intro}`}>
        <h2 aria-label={title.join(' ')}>
          <Fit lines={title} tall={t.raw('titleTall') as string[]} max={0.34} live />
        </h2>
        <p className={styles.bio}>{t('bio')}</p>
      </div>

      <h3 className={`container ${styles.toolsHead}`}>{t('toolsLabel')}</h3>

      <ul className={styles.wall} data-tiles>
        {Array.from({ length: COUNT }, (_, i) => {
          const tool = tools[PLACES.indexOf(i)];
          if (tool)
            return (
              <li key={i} className={styles.cell} data-tile="tool">
                <span className={styles.tile}>
                  <span className={`${styles.face} ${styles.tool}`}>
                    <span className={styles.icons} aria-hidden="true">
                      {toolIcons(tool).map((d) => (
                        <svg key={d.slice(0, 24)} viewBox="0 0 24 24">
                          <path d={d} />
                        </svg>
                      ))}
                    </span>
                    {tool}
                  </span>
                  <span className={styles.back} aria-hidden="true" />
                </span>
              </li>
            );
          return (
            <li key={i} className={styles.cell} data-tile="motif" aria-hidden="true">
              <span className={styles.tile}>
                <span className={styles.face}>
                  <svg className={styles.motif} viewBox="0 0 100 100" data-motif>
                    {[30, 50, 70].map((r) => (
                      <g key={r}>
                        <circle cx={turned(i) ? 100 : 0} cy={0} r={r} />
                        <circle cx={turned(i) ? 0 : 100} cy={100} r={r} />
                      </g>
                    ))}
                  </svg>
                </span>
                <span className={styles.back} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
