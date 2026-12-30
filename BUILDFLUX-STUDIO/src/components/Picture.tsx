import type { CSSProperties } from 'react';
import aurel from '@/content/media/aurel.json';
import margin from '@/content/media/margin.json';
import studio from '@/content/media/studio.json';
import vanta from '@/content/media/vanta.json';

interface Entry {
  w: number;
  h: number;
  widths: number[];
  color?: string;
  alpha?: boolean;
  /** folder the files are in, when it is not public/projects/<project> */
  base?: string;
}

/** Manifests written by creative/scripts. Add a project's manifest here when it gets one. */
const media: Record<string, Record<string, Entry>> = { aurel, margin, studio, vanta };

export function mediaEntry(src: string): Entry {
  const [project = '', name = ''] = src.split('/');
  const entry = media[project]?.[name];
  if (!entry) throw new Error(`No picture named "${src}". Check src/content/media.`);
  return entry;
}

export function mediaFile(src: string, width: number, ext: 'avif' | 'webp') {
  const [project, name] = src.split('/');
  return `${mediaEntry(src).base ?? `/projects/${project}`}/${name}-${width}.${ext}`;
}

/** The smallest file that is at least this wide, or the largest there is. */
export function fileNear(src: string, width: number, ext: 'avif' | 'webp') {
  const { widths } = mediaEntry(src);
  return mediaFile(src, widths.find((w) => w >= width) ?? widths.at(-1)!, ext);
}

export function srcSet(src: string, ext: 'avif' | 'webp') {
  return mediaEntry(src)
    .widths.map((w) => `${mediaFile(src, w, ext)} ${w}w`)
    .join(', ');
}

/** `sizes` for a picture that is whole in the window on a computer: `less` is what the page needs of the height, in pixels. */
export const wholeSizes = (shape: number, less: number, otherwise = '100vw') => `(min-width: 1000px) min(97vw, 1560px, calc((100vh - ${less}px) * ${shape.toFixed(3)})), ${otherwise}`;

interface Props {
  /** "project/name" */
  src: string;
  alt: string;
  sizes?: string;
  /** load immediately, for pictures in the first view */
  first?: boolean;
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
  /** another picture for some windows: portrait screens, if `tallQuery` does not say otherwise */
  tall?: string;
  tallQuery?: string;
  /** how wide the tall picture is shown, if that is not the same as `sizes` */
  tallSizes?: string;
}

export function Picture({
  src, alt, sizes = '100vw', first = false, className, imgClassName, style, tall, tallQuery = '(max-aspect-ratio: 86/100), (max-width: 699px)', tallSizes = sizes,
}: Props) {
  const e = mediaEntry(src);
  // the sources have the size of the tall picture, so that its place is right before it is loaded
  const t = tall ? mediaEntry(tall) : undefined;
  return (
    <picture className={className} style={style}>
      {tall && (
        <>
          <source media={tallQuery} type="image/avif" srcSet={srcSet(tall, 'avif')} sizes={tallSizes} width={t!.w} height={t!.h} />
          <source media={tallQuery} type="image/webp" srcSet={srcSet(tall, 'webp')} sizes={tallSizes} width={t!.w} height={t!.h} />
        </>
      )}
      <source type="image/avif" srcSet={srcSet(src, 'avif')} sizes={sizes} />
      <img
        src={fileNear(src, 1200, 'webp')}
        srcSet={srcSet(src, 'webp')}
        sizes={sizes}
        width={e.w}
        height={e.h}
        alt={alt}
        loading={first ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={first ? 'high' : 'auto'}
        className={imgClassName}
        style={{ backgroundColor: e.alpha ? undefined : e.color }}
      />
    </picture>
  );
}
