import { ButtonLink } from '@/components/Button';
import { Go } from '@/components/Go';
import { services, servicesIntro, type Service as Content } from '@/content/services';
import { First, Story } from '../case/Blocks';
import { Offers } from '../case/Offers';
import styles from '../case/Case.module.css';

/** The page of one service. It begins like the page of a project: where you are, what it is, what you get. Then examples, from my own work. */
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
      <Offers title={servicesIntro.others} text={servicesIntro.together} services={services.filter((other) => other.id !== s.id)} />
    </article>
  );
}
