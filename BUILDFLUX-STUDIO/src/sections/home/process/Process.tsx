import { Heading } from '@/components/Heading';
import { Picture } from '@/components/Picture';
import { process } from '@/content/process';
import styles from './Process.module.css';

/** Four steps, and the same product in each of them: drawn, modelled, finished, delivered. */
export function Process() {
  return (
    <section id="process" className={styles.section} data-scheme="light" aria-labelledby="process-title">
      <Heading id="process-title" title={process.title}>
        {process.text}
      </Heading>
      <ol className={styles.steps}>
        {process.steps.map((s, i) => (
          <li key={s.id}>
            <Picture src={s.picture.src} alt={s.picture.alt} sizes="(max-width: 699px) 116px, (max-width: 1099px) 50vw, 25vw" />
            <h3>
              <span>{i + 1}</span> {s.name}
            </h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
