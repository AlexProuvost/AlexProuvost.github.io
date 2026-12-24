'use client';

import { usePathname } from '@/i18n/navigation';

type Props = { lang: string; title: string; className?: string; long?: boolean };

const names: Record<string, string> = { fr: 'Français', en: 'English' };

/** La même page dans l'autre langue (/fr/projets/x → /en/projets/x). Lien simple : rechargement complet. */
export function LangLink({ lang, title, className, long }: Props) {
  const pathname = usePathname();
  const rest = pathname === '/' ? '' : pathname;
  return (
    <a href={`/${lang}${rest}`} hrefLang={lang} className={className} title={title} data-nav-part>
      {long ? names[lang] : lang.toUpperCase()}
    </a>
  );
}
