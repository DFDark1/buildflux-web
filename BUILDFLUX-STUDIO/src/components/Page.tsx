import { ViewTransition, type ReactNode } from 'react';

/** A route. The next page opens from a line where the visitor clicked, the previous one gives way. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={{ open: 'page-in', default: 'none' }} exit={{ open: 'page-out', default: 'none' }} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
