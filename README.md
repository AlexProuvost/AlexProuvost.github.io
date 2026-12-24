# Portfolio — Alex

« De l'idée au site » — portfolio de développeur web créatif (Tournai, BE), en FR / EN.

**Direction : le carreau de Tournai.** Blanc de porcelaine, un seul bleu cobalt (`--cobalt`), et une seule
famille de caractères, Archivo, dont la largeur varie de 62 à 125 %. Trois idées, partout les mêmes :

1. **Le carreau.** Des quarts de cercle qui se prolongent chez les voisins. Le site s'ouvre sur un mur plein écran où ALEX est peint, d'abord mélangé, puis remis en ordre carreau par carreau ; la souris le soulève comme de l'eau, un clic le retourne en blanc sur bleu. On retrouve le carreau dans le mur d'outils et entre deux pages, où le motif pousse depuis le clic jusqu'à remplir l'écran. C'est la signature du site : les démos, elles, ont chacune leur dessin.
2. **Le sur mesure.** Les lettres changent de largeur pour remplir exactement leur mesure, sans être déformées, et s'élargissent sous la souris. Titres, projets et étapes en vivent.
3. **Essayer plutôt que lire.** Chaque service a son propre visuel : huit devantures qui se montent avec le nom du visiteur, des écrans qui glissent au défilement, une commande dont le ticket s'imprime. Peu de texte : un titre, un visuel, une phrase, un bouton ; le détail vit dans les études de cas. Le bouton emporte ce qu'il a fait jusqu'au formulaire.

La ligne relie le tout : les cadres que laisse la fenêtre des projets, les vingt-quatre lignes de la méthode qui deviennent un plan, puis un site.
Une seule scène en 3D, à la toute fin : ALEX, en porcelaine, sort d'une mer d'émail cobalt.
Le son est coupé par défaut (bouton « Activer le son ») : une note par carreau, des gouttes.

## Lancer le projet

```bash
npm install
npm run dev        # http://localhost:3000  → redirige vers /fr
```

Autres commandes :

```bash
npm run build      # build de production (pages /fr et /en pré-générées)
npm run start      # sert le build
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm run format     # Prettier
npm run export:pages  # site statique pour GitHub Pages → out/ + site-github-pages.zip
```

## Mettre en ligne sur GitHub Pages

Le code source vit dans le dépôt **`AlexProuvost.github.io`** (site à la racine : `https://alexprouvost.github.io`).

1. Chaque push sur `main` lance `.github/workflows/deploy.yml` : `npm ci`, `npm run export:pages`, puis mise en ligne du dossier `out/`.
2. Réglage (une fois) : Settings → Pages → Source : _GitHub Actions_.
3. Suivi des déploiements : onglet **Actions** du dépôt. Relancer à la main : Actions → « Déployer sur GitHub Pages » → _Run workflow_.
4. La racine redirige vers `/fr/` ou `/en/` selon la langue du navigateur.

Pour un dépôt d'un autre nom (site à `ton-nom.github.io/portfolio`), il faudrait ajouter `basePath: '/portfolio'` à l'export.

Node 20 ou plus récent.

## Stack

- Next.js 16 (App Router, Turbopack) + TypeScript strict
- next-intl — `/fr` (par défaut) et `/en`
- Polices auto-hébergées via `next/font/local` : Archivo (variable en largeur et en graisse), Instrument Serif italique (réservée au projet Nuance végétale)
- CSS Modules + tokens CSS (pas de framework CSS)
- GSAP 3.15 (ScrollTrigger, SplitText) + Lenis 1.3, une seule boucle requestAnimationFrame
- WebGL2 sans bibliothèque pour l'ouverture ; Canvas 2D pour les lignes, les cadres et les carreaux
- three.js, chargé à part, pour la seule scène de fin de page
- Web Audio pour les sons, fabriqués à la volée (aucun fichier audio)

## Arborescence

```
src/
├─ app/[locale]/            layout · page (ordre des sections)
│  └─ projets/[slug]/       études de cas (une par projet, pré-générées)
├─ proxy.ts                 redirection de langue
├─ messages/                fr.json · en.json  ← tous les textes
├─ content/
│  ├─ site.ts               email, liens, URL
│  ├─ projects.ts           projets : couleurs, vidéos, technique · vues de l'accueil
│  ├─ tools.ts              icônes des outils
│  ├─ alex.ts               contours exacts des lettres A, L, E, X à toutes les largeurs
│  └─ blueprint.ts          plan de la page dessinée dans « De l'idée au site »
├─ components/
│  ├─ Behaviours.tsx        démarre toutes les animations, dans l'ordre de la page
│  ├─ sections/             Hero · Measure · Work · Method · Services · About · Contact
│  ├─ case/                 étude de cas
│  └─ ui/                   Nav · Footer · Fit (lignes ajustées) · Elastic (lettres qui s'élargissent au survol) · Film (écran filmé)
├─ motion/                  une animation par section, plus :
│  ├─ loop.ts               la boucle : GSAP → Lenis → ScrollTrigger
│  ├─ fit.ts                le texte sur mesure (FitLine)
│  ├─ live.ts               lettres qui s'élargissent et se lèvent sous la souris, ligne toujours calée
│  ├─ work.ts · frames.ts   les projets : la fenêtre qui se redimensionne, et ses cadres
│  ├─ method.ts             les vingt-quatre lignes de la méthode
│  ├─ motif.ts              le carreau dessiné sur une toile
│  ├─ services/             vitrine + ideas (les devantures) · screens (les écrans) · basket (la caisse)
│  ├─ films.ts              une seule vidéo à la fois, celle qu'on regarde
│  ├─ finale.ts             monte la scène de fin de page
│  ├─ sound.ts              les sons
│  └─ titles.ts             titres de section
├─ gl/                      wall (le mur de l'ouverture) · pace (finesse selon la machine)
│                           alive (relance une scène quand le téléphone lui reprend la carte graphique)
│                           FinaleScene + letters + porcelain + water (la mer)
├─ interactions/            nav · transitions · contactForm · anchors · clock
└─ styles/                  tokens.css · globals.css
```

## Contenu

1. **Formulaire de contact** : sans serveur, donc compatible GitHub Pages. Deux services, l'un après l'autre :
   - [Formspree](https://formspree.io) d'abord, si `formspree` est rempli dans `src/content/site.ts` (la fin de `https://formspree.io/f/XXXXXXXX`). Gratuit jusqu'à 50 demandes par mois ; il en garde une copie dans son tableau de bord. Dans ses réglages, laisser reCAPTCHA désactivé (l'envoi se fait en arrière-plan) et limiter le formulaire au domaine `alexprouvost.github.io`.
   - [FormSubmit](https://formsubmit.co) en secours, ou seul si `formspree` est vide. **Au tout premier envoi**, il envoie un email d'activation à `la236193@student.helha.be` : clique sur le lien une fois.
2. **Écrans des projets** : `public/contenu/videos/`, déclarés dans `src/content/projects.ts`, avec leurs textes alternatifs dans `messages/*.json` › `projects.<id>.screens`. Chaque écran = une vidéo `.mp4` et son affiche `.webp`. Téléphone : 556 × 1202. Ordinateur : 1680 × 1050. L'accueil montre les deux versions de chaque site.
3. **Études de cas** : textes dans `messages/*.json` › `cases.<id>`.
4. **Services** : `messages/*.json` › `services`, à la première personne ; `demo` contient les textes de chaque démo et le message envoyé au formulaire. Le site cité pour chaque offre se choisit dans `Services.tsx` › `proofs`, les huit devantures dans `motion/services/ideas.ts` (l'exemple n° 1 de `demo.names` va avec la première, et ainsi de suite).
5. **Image de partage et icônes** : `public/og.png`, `src/app/icon.png`, `src/app/apple-icon.png`.

## Repères pour les animations

- `<Fit lines={[…]} />` : chaque ligne remplit la largeur ; `data-title` : titre de section qui s'étire à l'entrée.
- `<Fit live />` : les lettres de la ligne réagissent à la souris.
- `<Fit tall={[…]} />` : la coupe du titre au téléphone (720 px et moins), sur plus de lignes, donc plus grande. Les textes sont dans `messages/*.json` › `titleTall` et `linesTall`.
- Téléphone : ALEX s'écrit sur deux rangées (`content/alex.ts` › `setWord`) et le mur suit le doigt et l'inclinaison ; la méthode dessine la version téléphone du site (`content/blueprint.ts` › `plans.phone`).
- `--bar` (`tokens.css`) : hauteur de la barre d'adresse d'un téléphone. Les scènes plein écran font `100lvh` et gardent cette place libre en bas.
- `data-surface="cobalt"` : toute une section passe en bleu, les couleurs suivent.
- `data-tone="ink|white"` : couleur du menu quand il passe au-dessus de l'ouverture.
- Animations réduites (réglage du système) : tout est visible d'emblée, sans épinglage ni transition de page ; les projets s'affichent l'un sous l'autre.
- Scène perdue (téléphone en veille, mémoire pleine) : ALEX en Archivo prend le relais, puis la scène repart seule (`gl/alive.ts`).
- Sans WebGL : ALEX est affiché en Archivo, à la même place, en haut comme en bas. La finesse du rendu s'adapte à la machine.
