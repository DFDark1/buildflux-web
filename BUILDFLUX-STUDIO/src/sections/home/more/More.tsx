import { others } from '@/content/projects';
import { Scene } from './Scene';

/** One scene for every published project besides the one in the opening. Nothing while there is none. */
export const More = () => others.map((p) => <Scene key={p.slug} project={p} />);
