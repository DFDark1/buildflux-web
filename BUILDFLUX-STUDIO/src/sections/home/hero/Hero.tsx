import { Go } from '@/components/Go';
import { Picture } from '@/components/Picture';
import { hero } from '@/content/home';
import { services } from '@/content/services';
import { composeLine, glyphs } from '@/graphics/letterforms';
import styles from './Hero.module.css';

const G = glyphs();
/** The name in the proportions of low, flat, normal and tall windows. The stylesheet shows one of them. */
const SHAPES = {
  low: { w: 1368, h: 150, s: 35, g: 15 },
  flat: { w: 1368, h: 200, s: 43, g: 17 },
  wide: { w: 1368, h: 244, s: 47, g: 17 },
  tall: { w: 358, h: 96, s: 15.5, g: 5 },
};

/**
 * Who this is, what they do, and all four things that can be ordered, at once. The pictures lead to
 * the services further down.
 */
export function Hero() {
  return (
    <header className={styles.hero} data-over data-scheme="dark">
      <div className={styles.name} aria-hidden="true">
        {Object.entries(SHAPES).map(([shape, o]) => (
          <svg key={shape} data-shape={shape} viewBox={`0 0 ${o.w} ${o.h}`}>
            {composeLine(G, { ...o, open: 1 }).map((c, i) => (
              <path key={i} transform={`translate(${c.x.toFixed(2)} 0)`} d={c.d} />
            ))}
          </svg>
        ))}
      </div>
      <div className={styles.words}>
        <h1 className="wide">
          <span>{hero.title[0]}</span> <span>{hero.title[1]}</span>
        </h1>
        <p>{hero.text}</p>
      </div>
      <ul className={styles.shown}>
        {services.map((s) => (
          <li key={s.id} style={{ '--focus-at': s.picture.focus ?? '50% 50%' } as React.CSSProperties}>
            <Go href={`/#${s.id}`}>
              <Picture src={s.picture.src} alt="" sizes="(max-aspect-ratio: 86/100) 50vw, (max-width: 699px) 50vw, (min-width: 1650px) 380px, 24vw" first className={styles.picture} />
              <strong>{s.title}</strong>
              <span>{s.short}</span>
            </Go>
          </li>
        ))}
      </ul>
    </header>
  );
}
