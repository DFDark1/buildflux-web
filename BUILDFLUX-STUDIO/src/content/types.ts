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
  | { type: 'full'; art: Art; tall?: string; caption?: string }
  | { type: 'pair'; left: Art; right: Art; caption?: string }
  | { type: 'compare'; before: Art; after: Art; labels: [string, string] }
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
  /** for the home page: what we did, in one sentence */
  did: string;
  /** for the project's own page */
  summary: string;
  /** Every project so far is the studio's own. It says so wherever it appears. */
  origin: 'Self-initiated concept project';
  year: number;
  scope: string[];
  /** which of our services it shows, the most important one first */
  shows: ServiceId[];
  /** the project's colours, for its place on the home page and the link to it */
  /** `accent`: what the product is stands out in this colour, for products that a picture alone does not explain */
  world: { ground: string; text: string; scheme: 'light' | 'dark'; accent?: string };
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
