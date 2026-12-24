import { useTranslations } from 'next-intl';
import { site, sectionIds } from '@/content/site';
import { Fit } from '../ui/Fit';
import { ContactForm } from './contact/ContactForm';
import styles from './Contact.module.css';

/** Contact, sur le cobalt : la question en pleine largeur, les coordonnées directes, puis trois champs. */
export function Contact() {
  const t = useTranslations('contact');
  const title = t.raw('title') as string[];

  return (
    <section id={sectionIds.contact} className={styles.section} data-surface="cobalt" data-tone="white">
      <div className="container">
        <h2 aria-label={title.join(' ')}>
          <Fit lines={title} max={0.34} live />
        </h2>

        <div className={styles.grid}>
          <div className={styles.aside}>
            <p className={styles.lead}>{t('lead')}</p>
            <div className={styles.direct}>
              <p className={styles.email}>
                <a href={`mailto:${site.email}`} className="link" aria-label={`${t('emailLabel')} : ${site.email}`}>
                  {site.email}
                </a>
                <button type="button" className={styles.copy} data-copy-email={site.email} data-copied={t('copied')}>
                  <span data-copy-label aria-live="polite">
                    {t('copy')}
                  </span>
                </button>
              </p>
              {site.links.map((l) => (
                <p key={l.id}>
                  <a href={l.href} target="_blank" rel="noopener noreferrer" className="link">
                    {l.label}
                  </a>
                </p>
              ))}
            </div>
            <p className={styles.local}>
              {t('available')}.
              <br />
              {t('local')} <span data-clock>--:--</span>.
            </p>
          </div>
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
