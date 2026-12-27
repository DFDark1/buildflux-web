/**
 * What the bar has to know about the page below it, apart from what it can see for itself: how far
 * the wall of the opening has moved. Kept out of the DOM, because a value on the root element that
 * changes in every frame makes the browser restyle the whole page in every frame.
 */
export const grounds = { wall: 0 };

/** Ask the bar to look again. */
export const groundsChanged = () => dispatchEvent(new Event('grounds'));

export function moveWall(px: number) {
  if (px === grounds.wall) return;
  grounds.wall = px;
  groundsChanged();
}
