import { Go } from '@/components/Go';
import { Picture } from '@/components/Picture';
import { hero } from '@/content/home';
import { WEBSITE, type Place } from '@/content/place';
import { services } from '@/content/services';
import { composeLine, glyphs } from '@/graphics/letterforms';
import styles from './Hero.module.css';

const G = glyphs();
/** The name in the proportions of low, flat, normal and high windows, and of phones. The stylesheet shows one of them. */
const SHAPES = {
  low: { w: 1368, h: 150, s: 35, g: 15 },
  flat: { w: 1368, h: 200, s: 43, g: 17 },
  wide: { w: 1368, h: 244, s: 47, g: 17 },
  high: { w: 1368, h: 330, s: 54, g: 18 },
  tall: { w: 358, h: 96, s: 15.5, g: 5 },
};

/** The pictures cover boxes that can be higher than wide, so what is loaded has to be wider than the box. */
const SIZES = '(max-width: 699px) 66vw, (max-aspect-ratio: 86/100) 52vw, (min-height: 1160px) 820px, (min-width: 1650px) 700px, (min-aspect-ratio: 19/10) 30vw, 38vw';

/**
 * Windows in which the places of the pictures are at least 1.36 times as wide as high. Measured in 1900
 * window sizes, because their height is what the name and the words leave over, and these change at
 * certain sizes too: see Hero.module.css. After a change there, measure again; the group `products`
 * of the browser checks notices when a product is cut off.
 */
const LOW = [
  // computers
  '(min-width: 1650px) and (max-height: 879px)',
  '(min-width: 1560px) and (max-width: 1649px) and (min-height: 800px) and (max-height: 859px)',
  '(min-width: 1280px) and (max-width: 1559px) and (min-height: 800px) and (min-aspect-ratio: 185/100)',
  '(min-width: 1280px) and (max-width: 1649px) and (max-height: 799px) and (min-aspect-ratio: 201/100)',
  '(min-width: 1000px) and (max-width: 1279px) and (min-aspect-ratio: 182/100)',
  '(min-width: 1000px) and (max-width: 1279px) and (min-aspect-ratio: 160/100) and (max-aspect-ratio: 165/100)',
  // phones held sideways, and tablets held upright
  '(min-width: 600px) and (max-width: 999px) and (max-height: 555px)',
  '(min-width: 600px) and (max-width: 699px)',
  '(min-width: 700px) and (min-aspect-ratio: 66/100) and (max-aspect-ratio: 86/100)',
  // phones
  '(max-width: 599px) and (min-aspect-ratio: 55/100)',
  '(max-width: 599px) and (min-height: 760px) and (min-aspect-ratio: 492/1000) and (max-aspect-ratio: 54/100)',
].join(', ');

/**
 * Who this is, what they do, and all four things that can be ordered, at once. The pictures lead to
 * the services further down.
 */
export function Hero({ place = WEBSITE }: { place?: Place }) {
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
        {services.map(({ card, ...s }) => (
          <li key={s.id} style={{ '--focus-at': (card ?? s.picture).focus ?? '50% 50%' } as React.CSSProperties}>
            <Go href={`${place.home}#${s.id}`}>
              <Picture src={(card ?? s.picture).src} tall={card?.wide} tallQuery={LOW} alt="" sizes={SIZES} first className={styles.picture} />
              <strong>{s.title}</strong>
              <span>{s.short}</span>
            </Go>
          </li>
        ))}
      </ul>
    </header>
  );
}
