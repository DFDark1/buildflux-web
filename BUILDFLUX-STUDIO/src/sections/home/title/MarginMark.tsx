/** MARGIN's own symbol, unchanged: a page margin with a comment pin in its corner. */
export function MarginMark({ size = 26, pin = 'var(--lime)' }: { size?: number; pin?: string }) {
  return (
    <svg width={(size * 37) / 40} height={size} viewBox="0 0 37 40" aria-hidden="true">
      <path d="M0 0h6v31h31v9H0z" fill="currentColor" />
      <path d="M23.5 0A13.5 13.5 0 0 1 37 13.5 13.5 13.5 0 0 1 23.5 27H10V13.5A13.5 13.5 0 0 1 23.5 0Z" fill={pin} />
    </svg>
  );
}
