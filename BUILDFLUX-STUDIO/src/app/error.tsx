'use client';

import { ArrowLink } from '@/components/ArrowLink';
import { site } from '@/content/site';
import styles from '@/sections/lost/Lost.module.css';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className={styles.page} data-scheme="light">
      <span />
      <div className={styles.text}>
        <h1 className="wide">Something jammed.</h1>
        <div>
          <p>
            The page stopped while it was loading. Try it again, or write to <a href={`mailto:${site.email}`}>{site.email}</a>.
          </p>
          <button type="button" onClick={reset} style={{ minHeight: 44, marginRight: 28, fontWeight: 580, textDecoration: 'underline' }}>
            Try again
          </button>
          <ArrowLink href="/">Home page</ArrowLink>
        </div>
      </div>
    </main>
  );
}
