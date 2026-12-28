import { ArrowLink } from '@/components/ArrowLink';
import { Film } from '@/components/Film';
import { Heading } from '@/components/Heading';
import { Picture } from '@/components/Picture';
import { WEBSITE, type Place } from '@/content/place';
import { services, servicesIntro } from '@/content/services';
import styles from './Services.module.css';

/** What can be ordered. Everything is open: nothing has to be clicked to be read. */
export function Services({ place = WEBSITE }: { place?: Place }) {
  return (
    <section id="services" className={styles.section} data-scheme="light" aria-labelledby="services-title">
      <Heading id="services-title" title={servicesIntro.title} strong>
        {servicesIntro.text}
      </Heading>
      <ul className={styles.list}>
        {services.map((s) => (
          <li key={s.id} id={s.id} style={{ '--focus-at': s.picture.focus ?? '50% 50%' } as React.CSSProperties}>
            {s.film ? <Film bare className={styles.film} src={s.film} ratio={8 / 5} poster={s.picture} /> : <Picture src={s.picture.src} alt={s.picture.alt} sizes="(max-width: 699px) 100vw, 50vw" className={styles.picture} />}
            <h3 className="wide">{s.title}</h3>
            <p>{s.text}</p>
            <ul>
              {s.capabilities.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <dl>
              <dt>{servicesIntro.get}</dt>
              <dd>{s.get}</dd>
              <dt>{servicesIntro.need}</dt>
              <dd>{s.need}</dd>
            </dl>
            {place.contact && (
              <div className={styles.go}>
                <ArrowLink href={`/services/${s.slug}`}>
                  {servicesIntro.more}
                  <span className="sr-only">: {s.title}</span>
                </ArrowLink>
                <ArrowLink href={{ pathname: '/contact', query: { service: s.id } }}>
                  {servicesIntro.ask}
                  <span className="sr-only">: {s.title}</span>
                </ArrowLink>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
