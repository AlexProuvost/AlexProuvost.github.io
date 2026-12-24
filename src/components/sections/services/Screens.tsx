import type { ReactNode } from 'react';
import styles from './Screens.module.css';

const INK = '#14122a';
const CREAM = '#fff0d9';
const YELLOW = '#ffc93c';
const CORAL = '#ff5a36';
const PINK = '#ffb3cc';
const GREEN = '#0f6b4f';
const LILAC = '#b9a6ff';
const COBALT = '#2e3bff';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Un écran de 200 × 420, dessiné comme une affiche : une idée d'application, aucun texte */
const screens: Array<{ bg: string; art: ReactNode }> = [
  // Une messagerie
  {
    bg: CREAM,
    art: [
      [20, 60, 110, CORAL],
      [70, 116, 110, COBALT],
      [20, 172, 74, CORAL],
      [44, 228, 136, COBALT],
      [20, 284, 128, CORAL],
      [96, 340, 84, COBALT],
    ].map(([x, y, w, fill], i) => <rect key={i} x={x} y={y} width={w} height={44} rx={22} fill={fill as string} />),
  },
  // Un suivi d'activité
  {
    bg: YELLOW,
    art: (
      <>
        <circle cx={100} cy={112} r={58} fill={CORAL} />
        <path d="M100 112V54A58 58 0 0 1 158 112Z" fill={INK} />
        {[104, 168, 72, 140, 196].map((h, i) => (
          <rect
            key={i}
            x={20 + i * 34}
            y={400 - h}
            width={24}
            height={h}
            rx={12}
            fill={i === 4 ? CORAL : INK}
            className={styles.bar}
            style={{ animationDelay: `${i * -0.9}s` }}
          />
        ))}
      </>
    ),
  },
  // Un calendrier
  {
    bg: INK,
    art: range(40).map((i) => {
      const on = [3, 9, 10, 18, 24, 31, 32, 33];
      const hit = on.indexOf(i);
      return (
        <circle
          key={i}
          cx={31 + (i % 5) * 34.5}
          cy={70 + Math.floor(i / 5) * 42}
          r={hit < 0 ? 5 : 15}
          fill={hit < 0 ? '#6d6a94' : [YELLOW, PINK, CORAL][hit % 3]}
        />
      );
    }),
  },
  // Une carte
  {
    bg: GREEN,
    art: (
      <>
        <g fill="none" stroke={CREAM} strokeWidth={15}>
          <path d="M-10 118C70 96 84 190 210 150" />
          <path d="M52 -10C40 120 120 210 92 430" />
          <path d="M-10 322C60 300 130 352 210 300" />
        </g>
        <path
          d="M98 268C70 226 58 212 58 188A40 40 0 0 1 138 188C138 212 126 226 98 268Z"
          fill={CORAL}
          className={styles.pin}
        />
        <circle cx={98} cy={187} r={15} fill={CREAM} className={styles.pin} />
      </>
    ),
  },
  // Un lecteur, un compte à rebours, un objectif : un anneau qui avance
  {
    bg: CORAL,
    art: (
      <>
        <g fill="none" strokeWidth={17}>
          {[74, 50].map((r) => (
            <circle key={r} cx={100} cy={170} r={r} stroke="#e23f1f" />
          ))}
          <circle
            cx={100}
            cy={170}
            r={74}
            stroke={CREAM}
            strokeDasharray="320 465"
            strokeLinecap="round"
            className={styles.ring}
          />
          <circle
            cx={100}
            cy={170}
            r={50}
            stroke={YELLOW}
            strokeDasharray="150 315"
            strokeLinecap="round"
            className={styles.ring}
          />
        </g>
        <circle cx={100} cy={332} r={34} fill={INK} />
        <path d="M90 314L120 332L90 350Z" fill={CREAM} />
      </>
    ),
  },
  // Une liste de contacts
  {
    bg: LILAC,
    art: range(6).map((i) => (
      <g key={i}>
        <circle cx={42} cy={76 + i * 58} r={21} fill={[INK, CORAL, CREAM][i % 3]} />
        <rect x={76} y={66 + i * 58} width={[104, 78, 92][i % 3]} height={20} rx={10} fill={INK} />
      </g>
    )),
  },
  // Des réglages
  {
    bg: COBALT,
    art: range(5).map((i) => (
      <g key={i}>
        <rect x={30} y={62 + i * 70} width={140} height={52} rx={26} fill={i % 2 ? '#1b23b8' : YELLOW} />
        <circle cx={i % 2 ? 56 : 144} cy={88 + i * 70} r={20} fill={CREAM} />
      </g>
    )),
  },
];

/** Ce que je code, d'un coup d'œil : sept écrans qui glissent au défilement (motion/services/screens.ts) */
export function Screens() {
  return (
    <div className={styles.wall} aria-hidden="true" data-screens>
      {screens.map(({ bg, art }, i) => (
        <div key={i} className={styles.phone} data-screen>
          <svg viewBox="0 0 200 420">
            <rect width={200} height={420} fill={bg} />
            {art}
            <rect x={72} y={14} width={56} height={14} rx={7} fill={bg === INK ? '#000' : INK} />
          </svg>
        </div>
      ))}
    </div>
  );
}
