import { ButtonLink } from '@/components/Button';
import { Picture } from '@/components/Picture';
import { hero } from '@/content/home';
import { cta } from '@/content/site';
import { composeLine, glyphs } from '@/graphics/letterforms';
import { HeroLive } from './HeroLive';
import styles from './Hero.module.css';

const G = glyphs();
/** The name in the proportions of flat, normal and tall windows. The stylesheet shows one of them. */
const SHAPES = {
  flat: { w: 1368, h: 200, s: 43, g: 17 },
  wide: { w: 1368, h: 236, s: 47, g: 17 },
  tall: { w: 358, h: 96, s: 15.5, g: 5 },
};
/** the B is drawn in two parts, a stem and a curve, and is one letter all the same */
const letter = (part: number) => Math.max(0, part - 1);

/**
 * The studio's name on the wall, one of its products in front of it, and what the studio does. The
 * page is complete as it is; HeroLive swaps the picture for the live keyboard, which types the name.
 */
export function Hero() {
  return (
    <header className={styles.hero} data-over data-scheme="dark">
      <Picture
        src="vanta/home"
        sizes="125vw"
        tall="vanta/home-tall"
        tallSizes="(min-resolution: 2.5dppx) 60svh, 86svh"
        alt="The VANTA K75 HE keyboard, one of our projects, in front of the name BUILDFLUX in large letters. Its Esc and Enter keys are orange."
        first
        className={styles.picture}
      />
      <HeroLive>
        <div className={styles.wall} aria-hidden="true">
          {Object.entries(SHAPES).map(([name, o]) => (
            <svg key={name} data-shape={name} viewBox={`0 0 ${o.w} ${o.h}`}>
              {composeLine(G, { ...o, open: 1 }).map((c, i) => (
                <path key={i} data-letter={letter(i)} transform={`translate(${c.x.toFixed(2)} 0)`} d={c.d} />
              ))}
            </svg>
          ))}
        </div>
        <p className={styles.live}>
          <span>{hero.live.typed}</span>
          <span>{hero.live.touched}</span>
        </p>
      </HeroLive>
      <div className={styles.foot}>
        <h1 className="wide">
          <span>{hero.title[0]}</span> <span>{hero.title[1]}</span>
        </h1>
        <div>
          <p>{hero.text}</p>
          <div className={styles.actions}>
            <ButtonLink main href={hero.first.href}>
              {hero.first.label}
            </ButtonLink>
            <ButtonLink href={cta.href}>{cta.label}</ButtonLink>
          </div>
        </div>
      </div>
    </header>
  );
}
