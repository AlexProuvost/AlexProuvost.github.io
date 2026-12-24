import {
  siCss,
  siDart,
  siFlutter,
  siGsap,
  siHtml5,
  siNextdotjs,
  siReact,
  siThreedotjs,
  siTypescript,
  siWebgl,
  type SimpleIcon,
} from 'simple-icons';

/**
 * Logos des outils (le mur de carreaux d'À propos), d'après les noms de messages/*.json › about.tools.
 * Logos : Simple Icons (CC0). Un outil sans logo connu s'affiche en texte seul.
 */
const icons: Record<string, SimpleIcon[]> = {
  React: [siReact],
  'Next.js': [siNextdotjs],
  TypeScript: [siTypescript],
  GSAP: [siGsap],
  'Three.js · WebGL': [siThreedotjs, siWebgl],
  Flutter: [siFlutter],
  Dart: [siDart],
  'HTML & CSS': [siHtml5, siCss],
};

/** Tracés SVG des logos d'un outil */
export const toolIcons = (name: string) => (icons[name] ?? []).map((i) => i.path);
