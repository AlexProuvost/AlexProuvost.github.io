/**
 * Projets.
 * Les textes vivent dans messages/{fr,en}.json : `projects.<id>` (dont `screens`, textes alternatifs des captures),
 * `cases.<id>` (étude de cas) et `work.slides.<clé>` (projets de l'accueil).
 * Toutes les captures et vidéos viennent des vrais sites en ligne : public/contenu/videos.
 *
 * Ajouter un projet = une entrée dans `projects`, une ou plusieurs dans `slides`, ses textes dans les deux langues,
 * et la typographie de son nom dans Work.module.css et CaseStudy.module.css.
 */

export type ProjectTheme = {
  /** Fond */
  bg: string;
  /** Texte principal */
  fg: string;
  /** Couleur d'accent */
  accent: string;
  /** Texte secondaire (contraste vérifié ≥ 4.5:1 sur bg) */
  muted: string;
  /** Lignes / bordures */
  line: string;
};

/** Une capture, chemin depuis /public, avec ses dimensions réelles. `video` : le même écran, filmé. */
export type Screen = { src: string; w: number; h: number; video?: string };

export type Project = {
  id: 'yetic' | 'hybrid' | 'nuance';
  /** Adresse de l'étude de cas : /fr/projets/<slug> */
  slug: string;
  /** Adresse du site, une fois en ligne */
  url?: string;
  theme: ProjectTheme;
  /** Texte clair sur fond sombre ? (couleur du menu) */
  dark: boolean;
  media: {
    /** Captures ordinateur ; aucune : le projet se montre en trois téléphones */
    desktop?: Screen[];
    /** Captures téléphone (370 × 800) */
    phones: Screen[];
  };
  /** Technologies (texte, jamais de logos) */
  stack: string[];
};

const DIR = '/contenu/videos';
const film = (name: string, w: number, h: number): Screen => ({
  src: `${DIR}/${name}.webp`,
  video: `${DIR}/${name}.mp4`,
  w,
  h,
});
const wide = (name: string) => film(name, 1680, 1050);
const phone = (name: string) => film(name, 556, 1202);

export const projects: Project[] = [
  {
    id: 'yetic',
    slug: 'yetic',
    url: 'https://yetic.com',
    dark: true,
    theme: {
      bg: '#1B192D', // nuit du site
      fg: '#FFFFFF',
      accent: '#2BB5AC', // sarcelle de la mascotte
      muted: '#ABA9C0',
      line: '#35324E',
    },
    media: {
      desktop: [wide('yetic-bureau'), wide('formation-bureau')],
      phones: [phone('yetic-mobile')],
    },
    stack: ['React', 'Vite', 'Stripe'],
  },
  {
    id: 'hybrid',
    slug: 'hybrid-timing',
    url: 'https://hybrid-timing.be',
    dark: true,
    theme: {
      bg: '#171717', // noir du site
      fg: '#F5F5F3',
      accent: '#FFC700', // jaune Hybrid
      muted: '#A3A3A0',
      line: '#2C2C2C',
    },
    media: {
      desktop: [wide('hybrid-bureau'), { src: `${DIR}/hybrid-carte.webp`, w: 1280, h: 800 }],
      phones: [phone('hybrid-mobile')],
    },
    stack: ['React', 'Dart', 'Flutter'],
  },
  {
    id: 'nuance',
    slug: 'nuance-vegetale',
    url: 'https://nuance-vegetal.github.io',
    dark: false,
    theme: {
      bg: '#F3EADF', // crème du site
      fg: '#3A2A20', // brun chocolat
      accent: '#5C4639', // brun des boutons
      muted: '#6E5B4E',
      line: '#DED0BF',
    },
    media: { phones: [phone('nuance-a'), phone('nuance-b'), phone('nuance-c')] },
    stack: ['React', 'Open Food Facts API', 'PDF'],
  },
];

/**
 * Les projets de l'accueil : une vue par site, dans l'ordre du défilement (motion/work.ts).
 * Chaque site y passe de sa version ordinateur (`wide`) à sa version téléphone (`phone`).
 */
export type Slide = {
  key: 'yetic' | 'formation' | 'hybrid' | 'nuance';
  project: Project['id'];
  url: string;
  wide: Screen;
  phone: Screen;
  bg: string;
  fg: string;
  accent: string;
  /** Les cadres laissés par la fenêtre, ton sur ton */
  echo: string;
};

export const slides: Slide[] = [
  {
    key: 'yetic',
    project: 'yetic',
    url: 'https://yetic.com',
    wide: wide('yetic-bureau'),
    phone: phone('yetic-mobile'),
    bg: '#1B192D',
    fg: '#FFFFFF',
    accent: '#2BB5AC',
    echo: '#322F55',
  },
  {
    key: 'formation',
    project: 'yetic',
    url: 'https://formation.yetic.com',
    wide: wide('formation-bureau'),
    phone: phone('formation-mobile'),
    bg: '#2BB5AC',
    fg: '#14122A',
    accent: '#14122A',
    echo: '#1C9E96',
  },
  {
    key: 'hybrid',
    project: 'hybrid',
    url: 'https://hybrid-timing.be',
    wide: wide('hybrid-bureau'),
    phone: phone('hybrid-mobile'),
    bg: '#FFC700',
    fg: '#171717',
    accent: '#171717',
    echo: '#EFAE00',
  },
  {
    key: 'nuance',
    project: 'nuance',
    url: 'https://nuance-vegetal.github.io',
    wide: wide('nuance-bureau'),
    phone: phone('nuance-a'),
    bg: '#F3EADF',
    fg: '#3A2A20',
    accent: '#5C4639',
    echo: '#E2D1BC',
  },
];
