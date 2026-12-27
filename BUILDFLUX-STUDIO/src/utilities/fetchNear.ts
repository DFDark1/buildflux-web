/**
 * Fetches the lazy pictures inside `el` as soon as it is within a window's height of the screen.
 *
 * Browsers do not count a picture as "near" while it is inside something closed, such as a clip of
 * zero width. Without this it would start loading in the very moment it is supposed to appear.
 */
export function fetchNear(el: Element): () => void {
  const near = new IntersectionObserver(
    ([e]) => {
      if (!e!.isIntersecting) return;
      near.disconnect();
      el.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
    },
    { rootMargin: '100% 0px' },
  );
  near.observe(el);
  return () => near.disconnect();
}
