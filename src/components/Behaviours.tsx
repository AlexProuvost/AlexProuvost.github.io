'use client';

import { useEffect } from 'react';
import { initClock } from '@/interactions/clock';
import { initAnchors, landOnAnchor } from '@/interactions/anchors';
import { initContactForm } from '@/interactions/contactForm';
import { initNav } from '@/interactions/nav';
import { initTransitions } from '@/interactions/transitions';
import { initCase } from '@/motion/case';
import { initFilms } from '@/motion/films';
import { initFinale } from '@/motion/finale';
import { initFit } from '@/motion/fit';
import { initFooter } from '@/motion/footer';
import { ScrollTrigger } from '@/motion/gsap';
import { initHero } from '@/motion/hero';
import { initLive } from '@/motion/live';
import { initLoop } from '@/motion/loop';
import { initMeasure } from '@/motion/measure';
import { initMethod } from '@/motion/method';
import { initServices } from '@/motion/services';
import { initSound } from '@/motion/sound';
import { initTiles } from '@/motion/tiles';
import { initTitles } from '@/motion/titles';
import { initWork } from '@/motion/work';

/** Branche tous les comportements, dans l'ordre de la page. Les polices d'abord : tout se mesure sur elles. */
export function Behaviours() {
  useEffect(() => {
    let cleanups: Array<() => void> = [
      initTransitions(),
      initLoop(),
      initHero(),
      initSound(),
      initClock(),
      initAnchors(),
    ];
    let alive = true;
    document.fonts.ready.then(() => {
      if (!alive) return;
      cleanups = [
        ...cleanups,
        initFit(),
        initMeasure(),
        initLive(),
        initWork(),
        initMethod(),
        initServices(),
        initTiles(),
        initCase(),
        initFilms(),
        initContactForm(),
        initFooter(),
        initFinale(),
        initTitles(),
        initNav(),
      ];
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      landOnAnchor();
    });
    return () => {
      alive = false;
      cleanups.reverse().forEach((fn) => fn());
    };
  }, []);
  return null;
}
