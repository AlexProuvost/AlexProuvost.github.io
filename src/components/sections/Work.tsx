import { useLocale, useTranslations } from 'next-intl';
import { projects, slides, type Screen } from '@/content/projects';
import { sectionIds } from '@/content/site';
import { Elastic } from '../ui/Elastic';
import { Fit } from '../ui/Fit';
import styles from './Work.module.css';

const Clip = ({ screen, kind }: { screen: Screen; kind: 'wide' | 'phone' }) => (
  <video
    className={styles[kind]}
    src={screen.video}
    poster={screen.src}
    width={screen.w}
    height={screen.h}
    preload="none"
    muted
    loop
    playsInline
    disablePictureInPicture
    tabIndex={-1}
    data-clip={kind}
  />
);

/**
 * Projets : chaque site remplit d'abord tout l'écran, puis sa fenêtre se resserre jusqu'au format téléphone,
 * et le nom du projet s'étire pour occuper exactement la place libérée (motion/work.ts).
 * On peut aussi tirer le bord de la fenêtre. Sans JS ou en mouvement réduit : les projets l'un sous l'autre.
 */
export function Work() {
  const t = useTranslations('work');
  const tpr = useTranslations('project');
  const locale = useLocale();

  return (
    <section id={sectionIds.work} className={styles.section} data-tone="ink">
      <header className={`container ${styles.head}`}>
        <h2 aria-label={t('title')}>
          <Fit lines={[t('title')]} tall={t.raw('titleTall') as string[]} max={0.3} live />
        </h2>
        <p className={styles.hover}>{t('note')}</p>
        <p className={styles.touch}>{t('noteTouch')}</p>
      </header>

      <div className={styles.track} style={{ '--n': slides.length } as React.CSSProperties} data-gallery>
        <div className={styles.stage} data-gallery-stage>
          {slides.map((s) => {
            const project = projects.find((p) => p.id === s.project)!;
            const title = t(`slides.${s.key}.title`);
            const href = `/${locale}/projets/${project.slug}`;
            return (
              <article
                key={s.key}
                className={`${styles.slide} ${styles[s.key]}`}
                style={{ '--p-bg': s.bg, '--p-fg': s.fg, '--p-accent': s.accent } as React.CSSProperties}
                data-slide
              >
                <canvas className={styles.echo} aria-hidden="true" data-slide-echo={s.echo} />
                <h3 className={styles.name} aria-label={title} data-slide-name>
                  {title.split(' ').map((word) => (
                    <span key={word} aria-hidden="true" data-slide-line>
                      {word}
                    </span>
                  ))}
                </h3>
                <a href={href} className={styles.screen} tabIndex={-1} aria-hidden="true" data-slide-screen>
                  <Clip screen={s.wide} kind="wide" />
                  <Clip screen={s.phone} kind="phone" />
                </a>
                <span className={styles.grip} aria-hidden="true" data-slide-grip />
                <div className={styles.text} data-slide-text>
                  <div>
                    <p className={styles.tagline}>{t(`slides.${s.key}.tagline`)}</p>
                    <p className={styles.kind}>{t(`slides.${s.key}.kind`)}</p>
                  </div>
                  <div className={styles.links}>
                    <a href={href} className={`btn ${styles.cta}`}>
                      <Elastic>{tpr('case')}</Elastic>
                    </a>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className={`link ${styles.site}`}>
                      {new URL(s.url).host}
                    </a>
                  </div>
                </div>
                <span className={styles.shade} data-slide-shade />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
