import type { ReactNode } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { details, serviceLabels, type Brief } from '@/utilities/brief';
import styles from './Sheet.module.css';

const Blank = ({ children }: { children: ReactNode }) => <span className={styles.blank}>{children}</span>;

/** The brief as it will arrive. It fills in while it is being written. */
export function Sheet({ brief }: { brief: Brief }) {
  const needs = serviceLabels(brief);
  const extra = details(brief);
  return (
    <aside className={styles.wrap} aria-labelledby="sheet-title">
      <h2 id="sheet-title">Your brief</h2>
      <p>This is what you will send me. It fills in while you write.</p>
      <div className={styles.sheet}>
        <Wordmark height={26} />
        <p className={styles.needs}>{needs.length ? needs.join(', ') : <Blank>What you need</Blank>}</p>
        <div className={styles.body}>
          {brief.description.trim() ? (
            brief.description.trim().split(/\n+/).map((p, i) => <p key={i}>{p}</p>)
          ) : (
            <p>
              <Blank>What you are building, in your own words.</Blank>
            </p>
          )}
        </div>
        {extra.length > 0 && (
          <dl>
            {extra.map((d) => (
              <div key={d.term}>
                <dt>{d.term}</dt>
                <dd>{d.detail}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className={styles.sign}>
          {brief.name.trim() || <Blank>Your name</Blank>}
          <br />
          {brief.email.trim() || <Blank>Your email</Blank>}
        </p>
      </div>
    </aside>
  );
}
