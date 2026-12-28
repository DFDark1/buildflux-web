import type { CSSProperties } from 'react';
import { ArrowLink } from '@/components/ArrowLink';
import { Open } from '@/components/Open';
import { Go } from '@/components/Go';
import { Picture } from '@/components/Picture';
import type { Block, Project } from '@/content/types';
import { Compare } from './Compare';
import { Loop } from './Loop';
import { custom, openings } from './custom';
import styles from './Case.module.css';

function Part({ block, project }: { block: Block; project: Project }) {
  switch (block.type) {
    case 'statement':
      return (
        <section className={styles.statement}>
          <h2 className="wide">{block.text}</h2>
          {block.body && (
            <div>
              {block.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          )}
        </section>
      );
    case 'text':
      return (
        <section className={styles.text}>
          <h2>{block.title}</h2>
          <div>
            {block.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {block.list && (
              <dl>
                {block.list.map((l) => (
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
    case 'full':
      return (
        <figure className={styles.full}>
          <Open>
            <Picture src={block.art.src} tall={block.tall} alt={block.art.alt} />
          </Open>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'pair':
      return (
        <figure className={styles.pair} data-lead={block.lead ?? 'left'}>
          <Open>
            <Picture src={block.left.src} alt={block.left.alt} sizes="(max-width: 699px) 100vw, 60vw" />
          </Open>
          <Open late>
            <Picture src={block.right.src} alt={block.right.alt} sizes="(max-width: 699px) 100vw, 60vw" />
          </Open>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'compare':
      return <Compare before={block.before} after={block.after} labels={block.labels} />;
    case 'film':
      return (
        <figure className={styles.full}>
          <Loop src={block.src} poster={block.poster} ratio={block.ratio} />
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

function Opening({ project }: { project: Project }) {
  const { world, hero, name, line } = project;
  const own = { '--ground': world.ground, '--on': world.text, '--accent': world.accent } as CSSProperties;
  return (
    <header className={styles.opening} style={own} data-scheme={world.scheme} data-face={world.face} data-clear>
      <Picture src={hero!.wide.src} tall={hero!.tall.src} alt={hero!.wide.alt} first className={styles.key} />
      <h1 className={styles.name}>{name}</h1>
      {hero!.front && <Picture src={hero!.front} alt="" className={`${styles.key} ${styles.front}`} />}
      <p className={styles.line}>{line}</p>
    </header>
  );
}

export function Case({ project, next }: { project: Project; next?: Project }) {
  const Own = project.opening ? openings[project.opening] : undefined;
  if (project.opening && !Own) throw new Error(`${project.slug}: no opening named "${project.opening}"`);
  return (
    <article>
        {Own ? <Own project={project} /> : <Opening project={project} />}
        <div className={styles.facts}>
          <p className={styles.summary}>{project.summary}</p>
          <dl>
            <div>
              <dt>What it is</dt>
              <dd>
                {project.origin}, {project.year}
              </dd>
            </div>
            <div>
              <dt>What we did</dt>
              <dd>{project.scope.join(', ')}</dd>
            </div>
          </dl>
          {project.live && (
            <ArrowLink href={project.live.href} external strong>
              {project.live.label}
            </ArrowLink>
          )}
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
          </Go>
        )}
    </article>
  );
}
