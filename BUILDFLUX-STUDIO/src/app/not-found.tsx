import type { Metadata } from 'next';
import { ButtonLink } from '@/components/Button';
import { Lost } from '@/sections/lost/Lost';
import styles from '@/sections/lost/Lost.module.css';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <>
      <main id="main" className={styles.page} data-scheme="light">
        <Lost />
        <div className={styles.text}>
          <h1 className="wide">This page does not exist.</h1>
          <div>
            <p>The link is old or has a typing error in it. From here you can go on to:</p>
            <ButtonLink main href="/#work">
              See the work
            </ButtonLink>
            <ButtonLink href="/">Home page</ButtonLink>
          </div>
        </div>
      </main>
    </>
  );
}
