import type { ServiceId } from './services';
import type { FilmMoment } from './vanta';

/** A picture from a media manifest: "project/name". */
export interface Art {
  src: string;
  alt: string;
}

/**
 * The parts a case study can be made of. A project page is a list of these, in any order.
 * Something that only one project needs is a `custom` block, registered in sections/case/custom.tsx.
 */
export type Block =
  /** `link`: leads to a project, from the page of a service */
  | { type: 'text'; title: string; body: string[]; list?: { term: string; detail: string }[]; link?: { label: string; project: string } }
  /**
   * As wide as the page. In a low window a little is cut off above and below, so that it fits.
   * `ground`: for pictures of which nothing may be cut, like a program with words in it. It stays whole, on a panel of this colour.
   * `focus`: what has to stay when something is cut off, as in CSS `object-position`.
   */
  | { type: 'full'; art: Art; tall?: string; caption?: string; ground?: string; focus?: string }
  | { type: 'pair'; left: Art; right: Art; caption?: string }
  /** `ground`: as above */
  | { type: 'compare'; before: Art; after: Art; labels: [string, string]; caption?: string; ground?: string }
  | { type: 'film'; src: string; poster: Art; ratio: number; caption?: string }
  /** one of VANTA's animations, with what it shows */
  | { type: 'moment'; show: FilmMoment; title: string; body: string[]; hint?: string }
  | { type: 'custom'; id: string };

export interface Project {
  slug: string;
  name: string;
  /** Only published projects get a page, a place on the home page and an entry in the sitemap. */
  status: 'published' | 'awaiting assets';
  order: number;
  /** what the product is, in a few words */
  kind: string;
  /** for the home page: what was done, in one sentence */
  did: string;
  /** for the project's own page */
  summary: string;
  /** No project so far was made for a client. It says so wherever it appears. */
  origin: 'Self-initiated concept project';
  year: number;
  scope: string[];
  /** which of the services it shows, the most important one first */
  shows: ServiceId[];
  /** the project's colours, for its place on the home page and the link to it */
  /** `accent`: what the product is stands out in this colour, for products that a picture alone does not explain */
  world: { ground: string; text: string; scheme: 'light' | 'dark'; accent?: string };
  /** a picture for the link to it at the end of the project before. `fades`: its ground has the project's colour, so its edges go over into it. `edge`: the colours of that edge from top to bottom, where one colour for all of it would leave faint lines */
  card: { src: string; focus?: string; fades?: boolean; edge?: string[] };
  /** a picture for landscape and one for portrait screens */
  hero?: { wide: Art; tall: Art };
  /** what the project page shows first, right below the facts */
  first?: Block;
  share?: string;
  live?: { href: string; label: string };
  /** something on the project's own page that is worth going to directly */
  also?: { place: string; label: string };
  meta: { title: string; description: string };
  story?: Block[];
}
