import { Arrow } from '@/components/ArrowLink';
import { Go } from '@/components/Go';
import { Picture } from '@/components/Picture';
import type { Service } from '@/content/services';
import styles from './Offers.module.css';

/** What can be ordered, at the end of a project's or a service's page. Every one of them with its picture, as on the first screen. */
export function Offers({ title, text, services }: { title: string; text: string; services: Service[] }) {
  return (
    <section className={styles.offers} data-scheme="light" aria-labelledby="order-title">
      <h2 id="order-title">{title}</h2>
      <p>{text}</p>
      <ul style={{ '--count': services.length } as React.CSSProperties}>
        {services.map((s) => (
          <li key={s.id}>
            <Go href={`/services/${s.slug}`} style={{ '--focus-at': s.picture.focus ?? '50% 50%' } as React.CSSProperties}>
              <Picture src={s.picture.src} alt="" sizes={`(max-width: 699px) 120px, ${Math.ceil(100 / services.length)}vw`} />
              <strong>
                {s.title} <Arrow />
              </strong>
              <span>{s.short}</span>
            </Go>
          </li>
        ))}
      </ul>
    </section>
  );
}
