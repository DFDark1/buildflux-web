import { Heading } from '@/components/Heading';
import { Picture } from '@/components/Picture';
import { studio } from '@/content/studio';
import styles from './Studio.module.css';

export function Studio() {
  return (
    <section id="studio" className={styles.section} data-scheme="light" aria-labelledby="studio-title">
      <Heading id="studio-title" title={studio.title}>
        {studio.lead}
      </Heading>
      <div className={styles.grid}>
        <figure>
          <Picture src={studio.set.src} alt={studio.set.alt} sizes="(max-width: 859px) 100vw, 58vw" />
          <figcaption>{studio.set.caption}</figcaption>
        </figure>
        <div>
          <p className={styles.body}>{studio.body}</p>
          <dl>
            {studio.notes.map((n) => (
              <div key={n.title}>
                <dt>{n.title}</dt>
                <dd>{n.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
