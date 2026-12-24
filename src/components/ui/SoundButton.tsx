import { useTranslations } from 'next-intl';
import { Elastic } from './Elastic';

/** Le son est coupé par défaut (motion/sound.ts). */
export function SoundButton({ className }: { className: string }) {
  const t = useTranslations('scene');
  return (
    <div className={className}>
      <button type="button" aria-pressed="false" data-sound data-label-on={t('mute')} data-label-off={t('unmute')}>
        <Elastic>{t('unmute')}</Elastic>
      </button>
    </div>
  );
}
