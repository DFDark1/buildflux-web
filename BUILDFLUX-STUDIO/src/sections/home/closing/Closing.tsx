import { ButtonLink } from '@/components/Button';
import { Go } from '@/components/Go';
import { closing } from '@/content/closing';
import { cta, navigation, site } from '@/content/site';
import { Name } from './Name';
import styles from './Closing.module.css';

/** The end of every page: the invitation, and the name. */
export function Closing({ invite = true }: { invite?: boolean }) {
  return (
    <footer className={styles.footer} data-scheme="dark">
      {invite && (
        <section className={styles.invite} aria-labelledby="closing-title">
          <h2 id="closing-title" className={`wide ${styles.line}`}>
            <span>{closing.line[0]}</span> <span>{closing.line[1]}</span>
          </h2>
          <div className={styles.ask}>
            <p>{closing.text}</p>
            <ButtonLink main href={cta.href} className={`wide ${styles.start}`}>
              {cta.label}
            </ButtonLink>
          </div>
        </section>
      )}
      <div className={styles.links}>
        <nav aria-label="Footer">
          <ul>
            {navigation.map((n) => (
              <li key={n.href}>
                <Go href={n.href}>{n.label}</Go>
              </li>
            ))}
          </ul>
        </nav>
        <a href={`mailto:${site.email}`}>{site.email}</a>
        <p>© {new Date().getFullYear()} {site.name}</p>
        <a href="#top" className={styles.up}>
          Back to top
        </a>
      </div>
      <Name />
    </footer>
  );
}
