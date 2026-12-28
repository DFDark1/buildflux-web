import { ArrowLink } from '@/components/ArrowLink';
import { ButtonLink } from '@/components/Button';
import { Go } from '@/components/Go';
import { services, servicesIntro, type Service as Content } from '@/content/services';
import { First, Story } from '../case/Blocks';
import styles from '../case/Case.module.css';

/** The page of one service. It begins like the page of a project: where you are, what it is, what you get. Then examples, from our own work. */
export function Service({ service: s }: { service: Content }) {
  return (
    <article>
      <header className={styles.head} data-scheme="light">
        <nav aria-label="Breadcrumb" className={styles.path}>
          <Go href="/#services">Services</Go> <span aria-hidden="true">/</span> <span aria-current="page">{s.title}</span>
        </nav>
        <h1 className={`wide ${styles.long}`}>{s.title}</h1>
        <div className={styles.facts}>
          <div>
            <p>{s.page.intro}</p>
            <ButtonLink main href={{ pathname: '/contact', query: { service: s.id } }}>
              {servicesIntro.ask}
            </ButtonLink>
          </div>
          <dl>
            <div>
              <dt>{servicesIntro.get}</dt>
              <dd>{s.get}</dd>
            </div>
            <div>
              <dt>{servicesIntro.need}</dt>
              <dd>{s.need}</dd>
            </div>
          </dl>
        </div>
      </header>
      <First block={s.page.first} />
      <Story blocks={s.page.story} />
      <section className={styles.order} data-scheme="light" aria-labelledby="order-title">
        <h2 id="order-title">What else we do</h2>
        <ul>
          {services
            .filter((other) => other.id !== s.id)
            .map((other) => (
              <li key={other.id}>
                <ArrowLink href={`/services/${other.slug}`}>{other.title}</ArrowLink>
                <p>{other.short}</p>
              </li>
            ))}
        </ul>
      </section>
    </article>
  );
}
