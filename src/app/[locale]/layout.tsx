import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { site } from '@/content/site';
import { fontVariables } from '../fonts';
import { Nav } from '@/components/ui/Nav';
import { Behaviours } from '@/components/Behaviours';
import '@/styles/globals.css';

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

/** Pré-génère /fr et /en au build (site 100 % statique). */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });

  return {
    ...(site.url ? { metadataBase: new URL(site.url) } : {}),
    title: t('title'),
    description: t('description'),
    alternates: {
      canonical: `/${locale}`,
      languages: { fr: '/fr', en: '/en' },
    },
    openGraph: {
      title: t('title'),
      description: t('description'),
      locale: locale === 'fr' ? 'fr_BE' : 'en_GB',
      type: 'website',
      // Image de partage (public/og.png) : il faut une URL absolue, donc seulement quand site.url est renseignée
      ...(site.url ? { images: [{ url: '/og.png', width: 1200, height: 630 }] } : {}),
    },
    twitter: { card: 'summary_large_image' },
  };
}

/**
 * Avant le premier rendu : le JS est là ; arrivée par une transition de page (interactions/transitions.ts) ;
 * arrivée en haut de l'accueil, qui s'ouvre sur un écran cobalt (motion/hero.ts).
 */
const jsFlag =
  "var h=document.documentElement;h.classList.add('js');" +
  "try{if(sessionStorage.getItem('alex-transition'))h.classList.add('arriving')}catch(e){}" +
  "if(/^\\/(fr|en)\\/?$/.test(location.pathname)&&/^(#top)?$/.test(location.hash)&&!matchMedia('(prefers-reduced-motion: reduce)').matches)h.classList.add('opening')";

export const viewport: Viewport = {
  themeColor: '#f3f5fb',
  colorScheme: 'light',
};

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlag }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Nav />
          {children}
          <Behaviours />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
