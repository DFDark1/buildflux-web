'use client';

/** The last resort, when even the layout failed. It cannot use the site's styles. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeContent: 'center', gap: 16, padding: 24, background: '#f1efea', color: '#0c0c0d', font: '18px/1.45 Arial, sans-serif' }}>
        <h1 style={{ margin: 0, fontSize: 40, letterSpacing: '-0.04em' }}>Something jammed.</h1>
        <p style={{ margin: 0 }}>The site stopped while it was loading. Trying again usually helps.</p>
        <button type="button" onClick={reset} style={{ justifySelf: 'start', padding: '14px 20px', border: 0, background: '#ff4d24', font: 'inherit', fontWeight: 700 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
