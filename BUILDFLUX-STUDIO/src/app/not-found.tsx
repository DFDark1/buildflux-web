import type { Metadata } from 'next';
import { ArrowLink } from '@/components/ArrowLink';
import { Page } from '@/components/Page';
import { Lost } from '@/sections/lost/Lost';
import styles from '@/sections/lost/Lost.module.css';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <Page>
      <main id="main" className={styles.page} data-scheme="light">
        <Lost />
        <div className={styles.text}>
          <h1 className="wide">This page moved.</h1>
          <div>
            <p>It is not where the link said it would be. The work still is.</p>
            <ArrowLink href="/#work" strong>
              See the work
            </ArrowLink>
            <ArrowLink href="/contact">Write to us</ArrowLink>
          </div>
        </div>
      </main>
    </Page>
  );
}
