import { useLocale, useTranslations } from 'next-intl';
import { routing } from '@/i18n/routing';
import { site, sectionIds } from '@/content/site';
import { Elastic } from './Elastic';
import { Fit } from './Fit';
import { LangLink } from './LangLink';
import styles from './Nav.module.css';

const langNames = { fr: 'français', en: 'English' } as const;

/**
 * Barre du haut : le nom, les sections, la langue. Sa couleur suit la surface qui passe dessous
 * (interactions/nav.ts). Sur mobile, les liens deviennent un panneau plein écran
 * où chaque mot remplit la largeur.
 */
export function Nav() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const other = routing.locales.find((l) => l !== locale)!;
  const items = [
    { id: sectionIds.work, label: t('work') },
    { id: sectionIds.approach, label: t('method') },
    { id: sectionIds.services, label: t('services') },
    { id: sectionIds.about, label: t('about') },
    { id: sectionIds.contact, label: t('contact') },
  ];

  return (
    <>
      <header className={styles.nav} data-nav>
        <div className={`container ${styles.inner}`}>
          <a href={`#${sectionIds.top}`} className={styles.logo} aria-label={t('homeLabel')} data-nav-part>
            ALEX
          </a>
          <nav className={styles.links} aria-label={t('label')}>
            {items.map((item) => (
              <a key={item.id} href={`#${item.id}`} data-nav-part data-nav-link={item.id}>
                <Elastic>{item.label}</Elastic>
              </a>
            ))}
          </nav>
          <LangLink lang={other} className={styles.lang} title={t('switchTo', { lang: langNames[other] })} />
          <button
            type="button"
            className={styles.toggle}
            data-menu-toggle
            data-nav-part
            data-label-open={t('menu')}
            data-label-close={t('close')}
            aria-expanded="false"
            aria-controls="menu"
          >
            {t('menu')}
          </button>
        </div>
      </header>

      <div id="menu" className={styles.menu} data-menu data-lenis-prevent data-surface="cobalt" inert>
        <nav className={styles.menuLinks} aria-label={t('label')}>
          {items.map((item) => (
            <a key={item.id} href={`#${item.id}`} data-menu-link>
              <Fit lines={[item.label]} max={0.13} manual />
            </a>
          ))}
        </nav>
        <p className={styles.menuFoot}>
          <a href={`mailto:${site.email}`} className="link">
            {site.email}
          </a>
          <LangLink lang={other} className="link" title={t('switchTo', { lang: langNames[other] })} long />
        </p>
      </div>
    </>
  );
}
