import type { ComponentType, CSSProperties } from 'react';
import { ButtonLink } from '@/components/Button';
import { Film } from '@/components/Film';
import { Heading } from '@/components/Heading';
import { KeyboardFigure } from '@/components/KeyboardFigure';
import { Picture } from '@/components/Picture';
import { work } from '@/content/home';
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
      src="/video/margin-app.mp4"
      ratio={1712 / 944}
      tall={{ src: '/video/margin-app-tall.mp4', poster: 'margin/app-board-tall', ratio: 1 }}
      poster={{ src: 'margin/app-board', alt: 'The MARGIN application: a cobalt picture with two numbered pins on it, the comments that belong to them on the right and a list of projects on the left.' }}
    />
  ),
};

/** Every project in its own colours, always in the same order: name, what it is, what we did, and then the thing itself. */
export function Work() {
  return (
    <section id="work" className={styles.section} data-scheme="light" aria-labelledby="work-title">
      <Heading id="work-title" title={work.title}>
        {work.text}
      </Heading>
      {published.map((p) => (
        <Entry key={p.slug} project={p} />
      ))}
    </section>
  );
}

function Entry({ project: p }: { project: Project }) {
  const Shown = SHOWN[p.slug];
  return (
    <article className={styles.entry} data-scheme={p.world.scheme} style={{ '--ground': p.world.ground, '--on': p.world.text } as CSSProperties} aria-labelledby={`work-${p.slug}`}>
      <div className={styles.about}>
        <div>
          <h3 id={`work-${p.slug}`} className="wide">
            {p.name}
          </h3>
          <p>{p.kind}</p>
        </div>
        <div>
          <p>{p.did}</p>
          <div className={styles.actions}>
            <ButtonLink main href={`/work/${p.slug}`}>
              See the project<span className="sr-only"> {p.name}</span>
            </ButtonLink>
            {p.live && (
              <ButtonLink external href={p.live.href}>
                {p.live.label}
              </ButtonLink>
            )}
          </div>
        </div>
      </div>
      {Shown ? <Shown /> : <Picture src={p.hero!.wide.src} tall={p.hero!.tall.src} alt={p.hero!.wide.alt} className={styles.picture} />}
    </article>
  );
}
