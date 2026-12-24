/* eslint-disable @next/next/no-img-element -- site statique : captures WebP servies telles quelles */
import type { Screen } from '@/content/projects';

type Props = { screen: Screen; alt: string; eager?: boolean };

/**
 * Un écran de projet : la vidéo du vrai site, lue seulement quand elle est visible (motion/films.ts),
 * ou sa capture quand il n'y a pas de film.
 */
export function Film({ screen, alt, eager }: Props) {
  if (!screen.video)
    return (
      <img
        src={screen.src}
        alt={alt}
        width={screen.w}
        height={screen.h}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    );
  return (
    <video
      src={screen.video}
      poster={screen.src}
      width={screen.w}
      height={screen.h}
      preload="none"
      muted
      loop
      playsInline
      disablePictureInPicture
      role="img"
      aria-label={alt}
      data-film
    />
  );
}
