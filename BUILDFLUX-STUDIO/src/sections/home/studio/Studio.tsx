import { Open } from '@/components/Open';
import { Picture } from '@/components/Picture';
import { studio } from '@/content/studio';
import styles from './Studio.module.css';

export function Studio() {
  return (
    <section id="studio" className={styles.section} data-scheme="light" aria-labelledby="studio-title">
      <h2 id="studio-title" className={`wide ${styles.lead}`}>
        {studio.lead}
      </h2>
      <figure className={styles.set}>
        <Open>
          <Picture src={studio.set.src} alt={studio.set.alt} sizes="(max-width: 899px) 100vw, 66vw" />
        </Open>
        <figcaption>{studio.set.caption}</figcaption>
      </figure>
      <div className={styles.side}>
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
    </section>
  );
}
