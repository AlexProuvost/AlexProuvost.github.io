import Link from 'next/link';
import { fontVariables } from './fonts';
import '@/styles/globals.css';

/** Page introuvable : le site est statique et sans langue connue ici, d'où le texte en deux langues. */
export default function NotFound() {
  return (
    <html lang="fr" className={fontVariables}>
      <body data-surface="cobalt">
        <main
          className="container"
          style={{ display: 'grid', alignContent: 'space-between', minHeight: '100svh', paddingBlock: 32 }}
        >
          <Link className="link" href="/">
            Alex
          </Link>
          <h1
            aria-label="404"
            style={{
              lineHeight: 0.8,
              fontSize: '50vw',
              fontWeight: 800,
              fontStretch: '100%',
              letterSpacing: '-0.02em',
            }}
          >
            404
          </h1>
          <p>Cette page n&apos;existe pas. This page does not exist.</p>
        </main>
      </body>
    </html>
  );
}
