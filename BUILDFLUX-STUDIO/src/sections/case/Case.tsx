import type { CSSProperties } from 'react';
import { ButtonLink } from '@/components/Button';
import { Film } from '@/components/Film';
import { Go } from '@/components/Go';
import { KeyboardFigure } from '@/components/KeyboardFigure';
import { Picture, mediaEntry, wholeSizes } from '@/components/Picture';
import type { Block, Project } from '@/content/types';
import { Compare } from './Compare';
import { custom } from './custom';
import styles from './Case.module.css';

function Text({ title, body, list, hint }: { title: string; body: string[]; list?: { term: string; detail: string }[]; hint?: string }) {
  return (
    <section className={styles.text}>
      <h2>{title}</h2>
      <div>
        {body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {hint && <p className={styles.hint}>{hint}</p>}
        {list && (
          <dl>
            {list.map((l) => (
              <div key={l.term}>
                <dt>{l.term}</dt>
                <dd>{l.detail}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}

const shape = (src: string) => mediaEntry(src).w / mediaEntry(src).h;
/** The stylesheet needs to know the shape of a picture to fit it into the window. */
const ratio = ({ w, h }: { w: number; h: number }) => ({ '--ratio': (w / h).toFixed(4) }) as CSSProperties;

/** `first`: the visitor sees this one first, so its picture is fetched first */
function Part({ block, project, first = false }: { block: Block; project: Project; first?: boolean }) {
  switch (block.type) {
    case 'text':
      return <Text {...block} />;
    case 'moment':
      return (
        <>
          <Text title={block.title} body={block.body} hint={block.hint} />
          <div data-after-text>
            <KeyboardFigure show={block.show} />
          </div>
        </>
      );
    case 'full':
      return (
        <figure className={styles.full} style={ratio(mediaEntry(block.art.src))}>
          <Picture src={block.art.src} tall={block.tall} alt={block.art.alt} first={first} sizes={wholeSizes(shape(block.art.src), 178)} tallSizes="100vw" />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'pair': {
      // each as wide as it has to be for both to be equally high
      const wide = [block.left, block.right].map(({ src }) => mediaEntry(src)).map((e) => e.w / e.h);
      const share = (i: number) => `(max-width: 699px) 100vw, ${Math.ceil((100 * wide[i]!) / (wide[0]! + wide[1]!))}vw`;
      return (
        <figure className={styles.pair} style={{ '--columns': wide.map((r) => `minmax(0, ${r.toFixed(4)}fr)`).join(' '), '--ratio': (wide[0]! + wide[1]!).toFixed(4) } as CSSProperties}>
          <Picture src={block.left.src} alt={block.left.alt} sizes={share(0)} />
          <Picture src={block.right.src} alt={block.right.alt} sizes={share(1)} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    }
    case 'compare':
      return <Compare before={block.before} after={block.after} labels={block.labels} />;
    case 'film':
      return (
        <figure className={styles.full} style={ratio({ w: block.ratio, h: 1 })}>
          <Film src={block.src} poster={block.poster} ratio={block.ratio} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'custom': {
      const Custom = custom[block.id];
      if (!Custom) throw new Error(`${project.slug}: no custom block named "${block.id}"`);
      return <Custom />;
    }
  }
}

/** Every project page begins the same way: where you are, the name, what it is and what was done. Then the thing itself. */
export function Case({ project, next }: { project: Project; next?: Project }) {
  const { name, kind, summary, origin, year, scope, live, first, hero } = project;
  return (
    <article>
      <header className={styles.head} data-scheme="light">
        <nav aria-label="Breadcrumb" className={styles.path}>
          <Go href="/#work">Work</Go> <span aria-hidden="true">/</span> <span aria-current="page">{name}</span>
        </nav>
        <h1 className="wide">{name}</h1>
        <p className={styles.kind}>{kind}</p>
        <div className={styles.facts}>
          <div>
            <p>{summary}</p>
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
              <dt>What we did</dt>
              <dd>{scope.join(', ')}</dd>
            </div>
          </dl>
        </div>
      </header>
      <div className={styles.first} data-scheme="light">
        {first ? <Part block={first} project={project} first /> : <Picture src={hero!.wide.src} tall={hero!.tall.src} alt={hero!.wide.alt} first className={styles.picture} />}
      </div>
      <div className={styles.story} data-scheme="light">
        {project.story!.map((b, i) => (
          <Part key={i} block={b} project={project} />
        ))}
      </div>
      {next && (
        <Go className={styles.next} href={`/work/${next.slug}`} style={{ '--ground': next.world.ground, '--on': next.world.text } as CSSProperties} data-scheme={next.world.scheme}>
          <span>Next project</span>
          <strong className="wide">{next.name}</strong>
          <span>{next.kind}</span>
        </Go>
      )}
    </article>
  );
}
