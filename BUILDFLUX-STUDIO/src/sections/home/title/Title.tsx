import { ArrowLink } from '@/components/ArrowLink';
import { InlineScript } from '@/components/InlineScript';
import { Picture } from '@/components/Picture';
import { cta, site } from '@/content/site';
import { composeTitle, glyphs } from '@/graphics/letterforms';
import { TitleLive } from './TitleLive';
import { titleMetrics } from './metrics';
import { preludeSource } from './prelude';
import styles from './Title.module.css';

/** The name as it is drawn when there is no script at all: a landscape composition that scales. */
function still() {
  const m = titleMetrics(1440, 900, 36, 68, 249);
  const t = composeTitle(glyphs(), { ...m, curve: 2.72 * m.size, open: 1 });
  return { m, paths: t.paths, slot: t.slot };
}

export function Title() {
  const { m, paths, slot } = still();
  return (
    <TitleLive
      name={
        <svg
          className={styles.name}
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMin meet"
          aria-hidden="true"
          suppressHydrationWarning
        >
          {paths.map((d, i) => (
            <path key={i} d={d} suppressHydrationWarning />
          ))}
        </svg>
      }
      still={
        <Picture
          src="studio/letter"
          alt=""
          first
          sizes="(max-aspect-ratio: 86/100) 56vw, 42vw"
          className={styles.still}
        />
      }
      vars={{ '--sx': slot.x + 1.32 * m.size, '--sy': m.cy, '--size': m.size }}
      prelude={<InlineScript html={preludeSource()} />}
    >
      <>
        <h1 className={`wide ${styles.headline}`}>
          <span>We make</span> <span>products move.</span>
        </h1>
        <div className={styles.aside}>
          <p>{site.intro}</p>
          <ArrowLink href={cta.href} strong>
            {cta.label}
          </ArrowLink>
        </div>
      </>
    </TitleLive>
  );
}
