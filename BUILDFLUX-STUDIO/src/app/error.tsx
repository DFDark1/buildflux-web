'use client';

import { Button, ButtonLink } from '@/components/Button';
import { site } from '@/content/site';
import styles from '@/sections/lost/Lost.module.css';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className={styles.page} data-scheme="light">
      <span />
      <div className={styles.text}>
        <h1 className="wide">This page did not load.</h1>
        <div>
          <p>
            Something went wrong on our side. Try again, or write to <a href={`mailto:${site.email}`}>{site.email}</a>.
          </p>
          <Button main onClick={reset}>
            Try again
          </Button>
          <ButtonLink href="/">Home page</ButtonLink>
        </div>
      </div>
    </main>
  );
}
