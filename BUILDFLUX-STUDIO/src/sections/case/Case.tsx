import type { CSSProperties } from 'react';
import { Arrow } from '@/components/ArrowLink';
import { ButtonLink } from '@/components/Button';
import { Go } from '@/components/Go';
import { Picture } from '@/components/Picture';
import { WEBSITE, type Place } from '@/content/place';
import { servicesFor, servicesIntro } from '@/content/services';
import type { Project } from '@/content/types';
import { First, Story } from './Blocks';
import { Offers } from './Offers';
import styles from './Case.module.css';

/** Every project page begins the same way: where you are, the name, what it is and what was done. Then the thing itself. */
export function Case({ project, next, place = WEBSITE }: { project: Project; next?: Project; place?: Place }) {
  const { name, kind, summary, origin, year, scope, live, also, first, hero, shows } = project;
  return (
    <article>
      <header className={styles.head} data-scheme="light">
        <nav aria-label="Breadcrumb" className={styles.path}>
          <Go href={`${place.home}#work`}>Work</Go> <span aria-hidden="true">/</span> <span aria-current="page">{name}</span>
        </nav>
        <h1 className="wide">{name}</h1>
        <p className={styles.kind}>{kind}</p>
        <div className={styles.facts}>
          <div>
            <p>{summary}</p>
            {also && (
              <ButtonLink main href={`${place.project(project.slug)}#${also.place}`}>
                {also.label}
              </ButtonLink>
            )}
            {live && (
              <ButtonLink main external href={live.href}>
                {live.label}
              </ButtonLink>
            )}
          </div>
          <dl>
            <div>
              <dt>What it is</dt>
              <dd>
                {origin}, {year}. The brand and the product are invented.
              </dd>
            </div>
            <div>
              <dt>What went into it</dt>
              <dd>{scope.join(', ')}</dd>
            </div>
          </dl>
        </div>
      </header>
      {first ? (
        <First block={first} place={place} />
      ) : (
        <div className={styles.first} data-scheme="light">
          <Picture src={hero!.wide.src} tall={hero!.tall.src} alt={hero!.wide.alt} first className={styles.picture} />
        </div>
      )}
      <Story blocks={project.story!} place={place} />
      {place.contact && <Offers title={servicesIntro.alike} text={servicesIntro.order} services={servicesFor(shows)} />}
      {next && (
        <Go className={styles.next} href={place.project(next.slug)} style={{ '--ground': next.world.ground, '--on': next.world.text } as CSSProperties} data-scheme={next.world.scheme}>
          <div>
            <span>Next project</span>
            <strong className="wide">{next.name}</strong>
            <span>
              {next.kind} <Arrow />
            </span>
          </div>
          <Picture src={next.card.src} alt="" sizes="(max-width: 699px) 100vw, 45vw" className={next.card.fades ? styles.fades : undefined} style={{ '--focus-at': next.card.focus } as CSSProperties} />
        </Go>
      )}
    </article>
  );
}
