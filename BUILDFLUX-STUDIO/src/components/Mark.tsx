import { symbol } from '@/graphics/letterforms';

const mark = symbol();

/** The logo: a line, and the same line set in motion. The line has the colour of the text around it, the curve is always vermilion. */
export function Mark({ height = 36, className }: { height?: number; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${mark.w} ${mark.h}`} height={height} width={(mark.w / mark.h) * height} overflow="visible" aria-hidden="true">
      <path d={mark.stem} fill="currentColor" />
      <path data-curve transform={`translate(${mark.at} 0)`} d={mark.curve} fill="var(--vermilion)" />
    </svg>
  );
}
