import { ButtonLink } from '@/components/Button';
import { Go } from '@/components/Go';
import { closing } from '@/content/closing';
import { WEBSITE, portfolio, type Place } from '@/content/place';
import { cta, navigation, site } from '@/content/site';
import { Name } from './Name';
import styles from './Closing.module.css';

/** The end of every page: the invitation, and the name. In the portfolio for marketplaces it says where to answer instead. */
export function Closing({ invite = true, place = WEBSITE }: { invite?: boolean; place?: Place }) {
  const line = place.contact ? closing.line : portfolio.end;
  return (
    <footer className={styles.footer} data-scheme="dark">
      {invite && (
        <section className={styles.invite} aria-labelledby="closing-title">
          <h2 id="closing-title" className={`wide ${styles.line}`}>
            <span>{line[0]}</span> <span>{line[1]}</span>
          </h2>
          <div className={styles.ask}>
            <p>{place.contact ? closing.text : portfolio.reply}</p>
            {place.contact && (
              <ButtonLink main href={cta.href} className={`wide ${styles.start}`}>
                {cta.label}
              </ButtonLink>
            )}
          </div>
        </section>
      )}
      <div className={styles.links}>
        <nav aria-label="Footer">
          <ul>
            {(place.contact ? navigation : portfolio.navigation).map((n) => (
              <li key={n.href}>
                <Go href={n.href}>{n.label}</Go>
              </li>
            ))}
          </ul>
        </nav>
        {place.contact && <a href={`mailto:${site.email}`}>{site.email}</a>}
        <p>© {new Date().getFullYear()} {site.name}</p>
        <a href="#top" className={styles.up}>
          Back to top
        </a>
      </div>
      <Name />
    </footer>
  );
}
