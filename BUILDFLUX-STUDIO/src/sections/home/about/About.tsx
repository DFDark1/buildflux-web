import { Heading } from '@/components/Heading';
import { Picture } from '@/components/Picture';
import { about } from '@/content/about';
import styles from './About.module.css';

/** One person and four jobs. It has to be understood without reading the small text. */
export function About() {
  return (
    <section id="about" className={styles.section} data-scheme="light" aria-labelledby="about-title">
      <Heading id="about-title" title={about.title}>
        {about.lead}
      </Heading>
      <div className={styles.grid}>
        <figure>
          <Picture src={about.set.src} alt={about.set.alt} sizes="(max-width: 859px) 100vw, 58vw" />
          <figcaption>{about.set.caption}</figcaption>
        </figure>
        <dl className={styles.jobs}>
          {about.jobs.map((j) => (
            <div key={j.name}>
              <dt>{j.name}</dt>
              <dd>{j.text}</dd>
            </div>
          ))}
        </dl>
        <dl className={styles.notes}>
          {about.notes.map((n) => (
            <div key={n.title}>
              <dt>{n.title}</dt>
              <dd>{n.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
