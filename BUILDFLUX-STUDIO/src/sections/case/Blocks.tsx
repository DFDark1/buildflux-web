import type { CSSProperties } from 'react';
import { ArrowLink } from '@/components/ArrowLink';
import { Film } from '@/components/Film';
import { KeyboardFigure } from '@/components/KeyboardFigure';
import { Picture, mediaEntry, wholeSizes } from '@/components/Picture';
import { WEBSITE, type Place } from '@/content/place';
import type { Block } from '@/content/types';
import { Compare } from './Compare';
import { custom } from './custom';
import styles from './Case.module.css';

type TextBlock = Pick<Extract<Block, { type: 'text' }>, 'title' | 'body' | 'list' | 'link'> & { hint?: string; place: Place };

function Text({ title, body, list, hint, link, place }: TextBlock) {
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
        {link && (
          <ArrowLink href={place.project(link.project)}>
            {link.label}
            <span className="sr-only">: {link.project.toUpperCase()}</span>
          </ArrowLink>
        )}
      </div>
    </section>
  );
}

/** a picture as wide as the page */
const WIDE = '(min-width: 1000px) min(97vw, 1560px), 100vw';
const shape = (src: string) => mediaEntry(src).w / mediaEntry(src).h;
/** The stylesheet needs to know the shape of a picture to fit it into the window. */
const ratio = ({ w, h }: { w: number; h: number }) => ({ '--ratio': (w / h).toFixed(4) }) as CSSProperties;

/** `first`: the visitor sees this one first, so its picture is fetched first */
function Part({ block, place, first = false }: { block: Block; place: Place; first?: boolean }) {
  switch (block.type) {
    case 'text':
      return <Text {...block} place={place} />;
    case 'moment':
      return (
        <>
          {block.title && <Text title={block.title} body={block.body} hint={block.hint} place={place} />}
          <div data-after-text>
            <KeyboardFigure show={block.show} first={first} />
          </div>
        </>
      );
    case 'full':
      return (
        <figure className={`${styles.full} ${block.ground ? styles.panel : ''}`} style={{ ...ratio(mediaEntry(block.art.src)), '--panel': block.ground, '--focus-at': block.focus } as CSSProperties}>
          <Picture src={block.art.src} tall={block.tall} alt={block.art.alt} first={first} sizes={block.ground ? wholeSizes(shape(block.art.src), 160) : WIDE} tallSizes="100vw" />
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
      return <Compare before={block.before} after={block.after} labels={block.labels} caption={block.caption} ground={block.ground} />;
    case 'film':
      return (
        <figure className={styles.full} style={ratio({ w: block.ratio, h: 1 })}>
          <Film src={block.src} poster={block.poster} ratio={block.ratio} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'custom': {
      const Custom = custom[block.id];
      if (!Custom) throw new Error(`No custom block named "${block.id}"`);
      return <Custom first={first} />;
    }
  }
}

/** What a page shows first, right below its facts. */
export const First = ({ block, place = WEBSITE }: { block: Block; place?: Place }) => (
  <div className={styles.first} data-scheme="light">
    <Part block={block} place={place} first />
  </div>
);

/** The rest of a project's or a service's page. */
export const Story = ({ blocks, place = WEBSITE }: { blocks: Block[]; place?: Place }) => (
  <div className={styles.story} data-scheme="light">
    {blocks.map((b, i) => (
      <Part key={i} block={b} place={place} />
    ))}
  </div>
);
