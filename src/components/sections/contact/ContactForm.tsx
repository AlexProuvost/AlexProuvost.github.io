import { useTranslations } from 'next-intl';
import { site } from '@/content/site';
import { Elastic } from '../../ui/Elastic';
import styles from './ContactForm.module.css';

const MESSAGE_MIN = 20;
const MESSAGE_MAX = 2000;

/**
 * Formulaire de contact : trois champs posés comme des carreaux blancs sur le cobalt (nom, email, projet).
 * Le type de projet n'est pas demandé : les boutons « Demander un devis » des offres le remplissent (champ caché).
 * Pensé pour un hébergement statique (GitHub Pages) : envoyé à Formspree (content/site.ts), qui transfère le message
 * par email et en garde une copie ; FormSubmit prend le relais s'il échoue, ou s'il n'est pas réglé.
 *  - Sans JS : envoi classique avec la validation du navigateur.
 *  - Avec JS (interactions/contactForm.ts) : validation en direct, brouillon gardé, envoi en arrière-plan.
 * Le premier envoi à FormSubmit déclenche un email d'activation à valider une fois.
 */
export function ContactForm() {
  const t = useTranslations('contact.form');
  const types = t.raw('types') as string[];
  const errors = t.raw('errors') as Record<string, string>;
  const formspree = site.formspree && `https://formspree.io/f/${site.formspree}`;
  // Dans l'ordre : le suivant n'est essayé que si le précédent échoue
  const endpoints = [formspree, `https://formsubmit.co/ajax/${site.email}`].filter(Boolean);

  // Textes utilisés par le script (gabarits avec {name}, {email}…)
  const copy = {
    errors,
    counter: t.raw('counter') as string,
    draftSaved: t('draftSaved'),
    draftRestored: t('draftRestored'),
    subject: t.raw('subject') as string,
    successTitle: t.raw('successTitle') as string,
    successText: t.raw('successText') as string,
    typeLabel: t('type'),
    types,
  };

  const check = (
    <span className={styles.check} aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path d="M3.5 8.4 6.6 11.3 12.5 4.9" />
      </svg>
    </span>
  );

  /** Un champ : la question, la saisie, l'erreur. Tout le carreau est cliquable (label). */
  const question = (name: string, label: string, input: React.ReactNode, top?: React.ReactNode) => (
    <div className={styles.field} data-field={name} data-form-in>
      <label htmlFor={`cf-${name}`} className={styles.q}>
        {label}
        {top}
      </label>
      <div className={styles.control}>
        {input}
        {check}
      </div>
      <p className={styles.error} id={`cf-${name}-error`} data-error />
    </div>
  );

  return (
    <div className={styles.card} data-contact-card>
      <form
        className={styles.form}
        action={formspree || `https://formsubmit.co/${site.email}`}
        method="POST"
        data-contact-form
        data-endpoints={JSON.stringify(endpoints)}
        data-copy={JSON.stringify(copy)}
        aria-describedby="cf-summary"
      >
        {/* Réglages FormSubmit */}
        <input type="hidden" name="_subject" value="Nouveau projet via le portfolio" data-subject />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_captcha" value="false" />
        {/* Type de projet, choisi depuis une offre (« Demander un devis ») */}
        <input type="hidden" name="type" defaultValue="" data-type />
        {/* Piège à robots : reste vide pour un humain */}
        <input
          type="text"
          name={formspree ? '_gotcha' : '_honey'}
          data-honey
          className={styles.honey}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />

        <div className={styles.questions}>
          {question(
            'name',
            t('name'),
            <input
              id="cf-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              placeholder={t('namePh')}
              aria-describedby="cf-name-error"
            />,
          )}
          {question(
            'email',
            t('email'),
            <input
              id="cf-email"
              name="email"
              type="email"
              required
              maxLength={120}
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder={t('emailPh')}
              aria-describedby="cf-email-error"
            />,
          )}
          {question(
            'message',
            t('message'),
            <textarea
              id="cf-message"
              name="message"
              rows={5}
              required
              minLength={MESSAGE_MIN}
              maxLength={MESSAGE_MAX}
              placeholder={t('messagePh')}
              aria-describedby="cf-message-error"
              data-lenis-prevent
            />,
            <span className={styles.counter} data-counter aria-hidden="true" />,
          )}
        </div>

        <p className={styles.summary} id="cf-summary" data-summary role="alert" hidden>
          {errors.summary}
        </p>

        <div className={styles.footer} data-form-in>
          <div className={styles.footerSide}>
            <p className={styles.privacy}>{t('privacy')}</p>
            <p className={styles.draft} data-draft aria-live="polite">
              <span data-draft-text />
              <button type="button" className={styles.draftClear} data-draft-clear>
                {t('draftClear')}
              </button>
            </p>
          </div>
          <button type="submit" className={`btn ${styles.submit}`} data-submit>
            <span className={styles.submitIdle}>
              <Elastic>{t('send')}</Elastic>
            </span>
            <span className={styles.submitBusy}>{t('sending')}</span>
          </button>
        </div>

        <div className={styles.failure} data-form-error role="alert" hidden>
          <p>{t('error')}</p>
          <p className={styles.failureActions}>
            <button type="submit" className={styles.retry}>
              {t('retry')}
            </button>
            <span className={styles.failureOr}>
              {t('errorOr')}{' '}
              <a href={`mailto:${site.email}`} className="link">
                {site.email}
              </a>
            </span>
          </p>
        </div>
      </form>

      {/* Après l'envoi */}
      <div className={styles.success} data-form-success tabIndex={-1} hidden>
        <h3 className={styles.successTitle} data-success-title />
        <p className={styles.successText} data-success-text data-success-item />
        <div className={styles.recap} data-success-item>
          <p>{t('recap')}</p>
          <dl data-recap />
        </div>
        <button type="button" className={styles.again} data-form-again data-success-item>
          {t('again')}
        </button>
      </div>
    </div>
  );
}
