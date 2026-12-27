/**
 * Calls `fn` when the element gets a new size, and once at the beginning.
 *
 * A page that is being left is taken out of the document while its effects are still alive: React
 * cleans them up only after the page transition. An element without a size is therefore not reported.
 */
export function onResize(el: Element, fn: () => void): () => void {
  const observer = new ResizeObserver(() => {
    if (el.getBoundingClientRect().width > 0) fn();
  });
  observer.observe(el);
  return () => observer.disconnect();
}
