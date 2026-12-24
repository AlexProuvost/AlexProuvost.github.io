import { useLocale, useTranslations } from 'next-intl';
import { projects, slides, type Slide } from '@/content/projects';
import { sectionIds } from '@/content/site';
import { Elastic } from '../ui/Elastic';
import { Fit } from '../ui/Fit';
import { Basket, type BasketCopy } from './services/Basket';
import { Screens } from './services/Screens';
import { Vitrine, type VitrineCopy } from './services/Vitrine';
import styles from './Services.module.css';

type Common = { title: string; titleTall: string[]; text: string; demo: { quote: string; message: string } };
type Service = Common & ({ id: 'vitrine'; demo: VitrineCopy } | { id: 'app' } | { id: 'shop'; demo: BasketCopy });

/** Le site qui prouve chaque offre */
const proofs: Record<Service['id'], Slide['key']> = { vitrine: 'yetic', app: 'hybrid', shop: 'formation' };

/**
 * Services, à la première personne, sur le cobalt. Trois blocs de même équilibre : un titre géant, un grand visuel,
 * une phrase et ses boutons. La devanture se monte avec le nom du visiteur, les écrans glissent au défilement,
 * la caisse imprime un ticket (motion/services/). Le bouton de chaque offre remplit le formulaire avec ce qu'il a fait.
 */
export function Services() {
  const t = useTranslations('services');
  const project = useTranslations('project');
  const locale = useLocale();
  const items = t.raw('items') as Service[];

  return (
    <section id={sectionIds.services} className={styles.section} data-surface="cobalt" data-tone="white">
      <header className={`container ${styles.head}`}>
        <h2 className="title" data-title>
          {t('title')}
        </h2>
      </header>

      {items.map((item, i) => {
        const slide = slides.find((s) => s.key === proofs[item.id])!;
        const { slug } = projects.find((p) => p.id === slide.project)!;
        return (
          <article key={item.id} className={`container ${styles.offer}`} data-offer={item.id}>
            <h3 aria-label={item.title}>
              <Fit lines={[item.title]} tall={item.titleTall} max={0.42} live />
            </h3>
            {item.id === 'vitrine' && <Vitrine copy={item.demo} />}
            {item.id === 'app' && <Screens />}
            {item.id === 'shop' && <Basket copy={item.demo} />}
            <div className={styles.foot}>
              <p>{item.text}</p>
              <div className={styles.go}>
                <a href={`#${sectionIds.contact}`} className="btn" data-quote={i} data-message={item.demo.message}>
                  <Elastic>{item.demo.quote}</Elastic>
                </a>
                <a href={`/${locale}/projets/${slug}`} className="link">
                  {project('case')}
                </a>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
