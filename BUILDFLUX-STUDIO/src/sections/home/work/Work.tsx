import type { ComponentType, CSSProperties } from 'react';
import { ButtonLink } from '@/components/Button';
import { Film } from '@/components/Film';
import { Go } from '@/components/Go';
import { KeyboardFigure } from '@/components/KeyboardFigure';
import { Picture } from '@/components/Picture';
import { work } from '@/content/home';
import { WEBSITE, type Place } from '@/content/place';
import { published } from '@/content/projects';
import type { Project } from '@/content/types';
import styles from './Work.module.css';

/** What a project shows on the home page. Projects without an entry here show their picture. */
const SHOWN: Record<string, ComponentType> = {
  // the photograph has free space on the left, and on a computer the words stand in it
  aurel: () => <Picture src="aurel/hero" tall="aurel/hero-tall" tallQuery="(max-width: 699px)" alt="Over-ear headphones in champagne metal with ivory leather cushions, floating above a light ground." sizes="(min-width: 1100px) 80vw, 100vw" className={styles.photo} />,
  vanta: () => <KeyboardFigure show="inside" fade />,
  margin: () => (
    <Film
      className={styles.window}
      src="/video/margin-app.mp4?v=2"
      ratio={1712 / 944}
      tall={{ src: '/video/margin-app-tall.mp4?v=2', poster: 'margin/app-board-tall', ratio: 1 }}
      poster={{ src: 'margin/app-board', alt: 'The MARGIN application: a cobalt picture with two numbered pins on it, the comments that belong to them on the right and a list of projects on the left.' }}
    />
  ),
};

/** Every project in its own colours, always in the same order: name, what it is, what went into it, and then the thing itself. */
export function Work({ place = WEBSITE }: { place?: Place }) {
  return (
    <section id="work" className={styles.section} data-scheme="dark" aria-labelledby="work-title">
      <div className={styles.intro}>
        <div className={styles.title}>
          <h2 id="work-title" className="wide">
            {work.title}
          </h2>
          <Go href={`${place.home}#project-${published[0]!.slug}`} className={styles.down} aria-label={`Down to the first project, ${published[0]!.name}`}>
            <svg viewBox="0 0 24 28" aria-hidden="true">
              <path d="M12 0v24M2 14l10 10 10-10" fill="none" stroke="currentColor" strokeWidth="5" />
            </svg>
          </Go>
        </div>
        <p>{work.text}</p>
      </div>
      {published.map((p) => (
        <Entry key={p.slug} project={p} place={place} />
      ))}
    </section>
  );
}

function Entry({ project: p, place }: { project: Project; place: Place }) {
  const Shown = SHOWN[p.slug];
  return (
    <article id={`project-${p.slug}`} className={styles.entry} data-scheme={p.world.scheme} data-accent={p.world.accent ? '' : undefined} style={{ '--ground': p.world.ground, '--on': p.world.text, '--accent': p.world.accent } as CSSProperties} aria-labelledby={`work-${p.slug}`}>
      <div className={styles.about}>
        <div className={styles.name}>
          <h3 id={`work-${p.slug}`} className="wide">
            {p.name}
          </h3>
          <p>{p.kind}</p>
        </div>
        <p className={styles.did}>{p.did}</p>
        {/* on a computer there is a whole column beside the product. On a phone this is on the project's page */}
        <dl className={styles.scope}>
          <dt>What went into it</dt>
          {p.scope.map((s) => (
            <dd key={s}>{s}</dd>
          ))}
        </dl>
        <div className={styles.actions}>
          <ButtonLink main href={place.project(p.slug)}>
            See the project<span className="sr-only"> {p.name}</span>
          </ButtonLink>
          {p.also && (
            <ButtonLink href={`${place.project(p.slug)}#${p.also.place}`}>
              {p.also.label}
              <span className="sr-only"> {p.name}</span>
            </ButtonLink>
          )}
          {p.live && (
            <ButtonLink external href={p.live.href}>
              {p.live.label}
            </ButtonLink>
          )}
        </div>
      </div>
      {Shown ? <Shown /> : <Picture src={p.hero!.wide.src} tall={p.hero!.tall.src} alt={p.hero!.wide.alt} className={styles.picture} />}
    </article>
  );
}
