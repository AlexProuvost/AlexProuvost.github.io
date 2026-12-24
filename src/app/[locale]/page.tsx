import { setRequestLocale } from 'next-intl/server';
import { Hero } from '@/components/sections/Hero';
import { Measure } from '@/components/sections/Measure';
import { Work } from '@/components/sections/Work';
import { Method } from '@/components/sections/Method';
import { Services } from '@/components/sections/Services';
import { About } from '@/components/sections/About';
import { Contact } from '@/components/sections/Contact';
import { Footer } from '@/components/ui/Footer';

type Props = { params: Promise<{ locale: string }> };

/** Ouverture → la promesse → projets → méthode → services → à propos → contact */
export default async function Home({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <main>
        <Hero />
        <Measure />
        <Work />
        <Method />
        <Services />
        <About />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
