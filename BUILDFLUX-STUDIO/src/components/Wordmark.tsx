import { logo } from '@/graphics/letterforms';

const small = logo({ s: 19, width: 72, gap: 9.5, slit: 6.5 });

/** The name on one line. Colour comes from the text around it. */
export function Wordmark({ height = 20, className }: { height?: number; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${small.w.toFixed(1)} 100`} height={height} width={(small.w / 100) * height} aria-hidden="true">
      {small.letters.map((l, i) => (
        <path key={i} data-curve={l.curve || undefined} transform={`translate(${l.x.toFixed(2)} 0)`} d={l.d} fill="currentColor" />
      ))}
    </svg>
  );
}
