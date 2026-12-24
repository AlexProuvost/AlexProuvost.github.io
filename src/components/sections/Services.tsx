import { useLocale, useTranslations } from 'next-intl';
import { projects, slides, type Slide } from '@/content/projects';
import { sectionIds } from '@/content/site';
import { Elastic } from '../ui/Elastic';
import { Fit } from '../ui/Fit';
import { Basket, type BasketCopy } from './services/Basket';
import { Vitrine, type VitrineCopy } from './services/Vitrine';
import styles from './Services.module.css';

type Common = { title: string; titleTall: string[]; demo: { quote: string; message: string } };
type Service = Common & ({ id: 'vitrine'; demo: VitrineCopy } | { id: 'app' } | { id: 'shop'; demo: BasketCopy });

/** Le site qui prouve chaque offre */
const proofs: Record<Service['id'], Slide['key']> = { vitrine: 'yetic', app: 'hybrid', shop: 'formation' };

/**
 * Services, à la première personne : trois phrases géantes sur le cobalt, le strict nécessaire en dessous. Deux
 * s'essaient au lieu de se lire : une devanture qui se monte avec le nom du visiteur, une commande dont le ticket
 * s'imprime (motion/services/). Le bouton de chaque offre remplit le formulaire avec ce qu'il a fait.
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
            {item.id === 'shop' && <Basket copy={item.demo} />}
            <div className={styles.go}>
              <a href={`#${sectionIds.contact}`} className="btn" data-quote={i} data-message={item.demo.message}>
                <Elastic>{item.demo.quote}</Elastic>
              </a>
              <a href={`/${locale}/projets/${slug}`} className="link">
                {project('case')}
              </a>
            </div>
          </article>
        );
      })}
    </section>
  );
}
