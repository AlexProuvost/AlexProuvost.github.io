import { useTranslations } from 'next-intl';
import type { Project } from '@/content/projects';
import { sectionIds } from '@/content/site';
import { Elastic } from '../ui/Elastic';
import { Film } from '../ui/Film';
import { Fit } from '../ui/Fit';
import styles from './CaseStudy.module.css';

type Props = { project: Project; next: Project; locale: string };
type CaseText = {
  intro: string;
  context: string;
  challenge: string;
  approach?: string[];
  delivered: string[];
  result: string;
};

const colors = ({ theme }: Project) =>
  ({
    '--p-bg': theme.bg,
    '--p-fg': theme.fg,
    '--p-accent': theme.accent,
    '--p-muted': theme.muted,
    '--p-line': theme.line,
  }) as React.CSSProperties;

const tone = (p: Project) => (p.dark ? 'white' : 'ink');

/**
 * Étude de cas, aux couleurs et dans la typographie du projet : le nom en pleine largeur, les vrais écrans
 * filmés dans leurs cadres (motion/case.ts), le récit, puis le projet suivant et le contact.
 */
export function CaseStudy({ project, next, locale }: Props) {
  const t = useTranslations('project');
  const tnav = useTranslations('nav');
  const tp = useTranslations(`projects.${project.id}`);
  const tn = useTranslations(`projects.${next.id}`);
  const c = useTranslations('cases').raw(project.id) as CaseText;
  const alts = tp.raw('screens') as string[];
  const title = tp('title');
  const { phones, desktop = [] } = project.media;
  const cta = t.raw('cta') as string[];

  const phoneAlt = (i: number) => alts[desktop.length + i] ?? title;

  return (
    <article className={styles.case} style={colors(project)}>
      <header className={`container ${styles.head}`} data-tone={tone(project)}>
        <a href={`/${locale}/#${sectionIds.work}`} className={`link ${styles.back}`}>
          {t('back')}
        </a>
        <h1 aria-label={title}>
          <Fit lines={[title]} tall={title.split(' ')} max={0.42} className={styles[project.id]} />
        </h1>
        <div className={styles.intro}>
          <p className={styles.lead}>{c.intro}</p>
          <dl className={styles.facts}>
            <div>
              <dt>{t('client')}</dt>
              <dd>{tp('client')}</dd>
            </div>
            <div>
              <dt>{t('role')}</dt>
              <dd>{tp('role')}</dd>
            </div>
            <div>
              <dt>{t('stack')}</dt>
              <dd>{project.stack.join(', ')}</dd>
            </div>
            <div>
              <dt>{t('status')}</dt>
              <dd>
                {project.url ? (
                  <a href={project.url} target="_blank" rel="noopener noreferrer" className="link">
                    {new URL(project.url).host}
                  </a>
                ) : (
                  t('soon')
                )}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {desktop[0] ? (
        <div className={styles.grow} data-case-window>
          <canvas className={styles.frames} aria-hidden="true" data-case-frames />
          <div data-case-grow>
            <Film screen={desktop[0]} alt={alts[0]} eager />
          </div>
          {/* Sur un téléphone, c'est la version téléphone qu'on montre en grand */}
          <div className={`${styles.phone} ${styles.hand}`} data-case-hand>
            <Film screen={phones[0]} alt={phoneAlt(0)} />
          </div>
        </div>
      ) : (
        <div className={styles.phones} data-case-window>
          <canvas className={styles.frames} aria-hidden="true" data-case-frames />
          <div className={`container ${styles.fan}`} data-case-fan>
            {[1, 0, 2].map((i) => (
              <div key={i} className={styles.phone}>
                <Film screen={phones[i]} alt={phoneAlt(i)} eager />
              </div>
            ))}
          </div>
        </div>
      )}

      <section className={`container ${styles.context}`}>
        <h2>{t('context')}</h2>
        <p>{c.context}</p>
      </section>

      <section className={styles.challenge}>
        <div className="container">
          <h2>{t('challenge')}</h2>
          <p>{c.challenge}</p>
        </div>
      </section>

      <div className={`container ${styles.lists}`}>
        {c.approach && (
          <section>
            <h2>{t('approach')}</h2>
            <ol>
              {c.approach.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
        )}
        <section>
          <h2>{t('delivered')}</h2>
          <ul>
            {c.delivered.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      </div>

      {desktop[1] && (
        <div className={`container ${styles.pair}`}>
          <div className={`${styles.wide} ${styles.handOnly}`}>
            <Film screen={desktop[0]} alt={alts[0]} />
          </div>
          <div className={styles.wide}>
            <Film screen={desktop[1]} alt={alts[1]} />
          </div>
          <div className={styles.phone}>
            <Film screen={phones[0]} alt={phoneAlt(0)} />
          </div>
        </div>
      )}

      <section className={`container ${styles.result}`}>
        <h2>{t('result')}</h2>
        <p>{c.result}</p>
        {project.url && (
          <a href={project.url} target="_blank" rel="noopener noreferrer" className={`btn ${styles.visit}`}>
            <Elastic>{t('visit')}</Elastic>
          </a>
        )}
      </section>

      <a href={`/${locale}/projets/${next.slug}`} className={styles.next} style={colors(next)}>
        <span className="container">
          <span className={styles.nextLabel}>{t('next')}</span>
          <Fit lines={[tn('title')]} tall={tn('title').split(' ')} max={0.42} className={styles[next.id]} />
          <span className={styles.peek} data-layout={next.media.desktop ? 'desktop' : 'phones'} aria-hidden="true">
            {(next.media.desktop?.slice(0, 1) ?? next.media.phones).map((s) => (
              <span key={s.src}>
                <Film screen={s} alt="" />
              </span>
            ))}
          </span>
        </span>
      </a>

      <section className={styles.cta} data-surface="cobalt">
        <div className="container">
          <h2 aria-label={cta.join(' ')}>
            <Fit lines={cta} max={0.3} live />
          </h2>
          <div className={styles.ctaRow}>
            <p>{t('ctaText')}</p>
            <a href={`/${locale}/#${sectionIds.contact}`} className="btn">
              <Elastic>{tnav('talk')}</Elastic>
            </a>
          </div>
        </div>
      </section>
    </article>
  );
}
