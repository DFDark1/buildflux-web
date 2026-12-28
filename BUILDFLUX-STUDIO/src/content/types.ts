import type { SurfacePoint } from '@/graphics/ribbon/path';
import type { MomentName } from './vanta';

/** A picture from a media manifest: "project/name". */
export interface Art {
  src: string;
  alt: string;
}

export interface PinnedComment {
  at: SurfacePoint;
  author: string;
  time: string;
  body: string;
}

/**
 * The parts a case study can be made of. A project page is a list of these, in any order.
 * Something that only one project needs is a `custom` block, registered in sections/case/custom.tsx.
 */
export type Block =
  | { type: 'statement'; text: string; body?: string[] }
  | { type: 'text'; title: string; body: string[]; list?: { term: string; detail: string }[] }
  | { type: 'full'; art: Art; tall?: string; caption?: string }
  | { type: 'pair'; left: Art; right: Art; caption?: string }
  | { type: 'compare'; before: Art; after: Art; labels: [string, string]; caption?: string }
  | { type: 'film'; src: string; poster: Art; ratio: number; caption?: string }
  /** one of VANTA's animations, with what it shows */
  | { type: 'moment'; show: MomentName; title: string; body: string[]; hint?: string }
  | { type: 'custom'; id: string };

export interface Project {
  slug: string;
  name: string;
  /** Only published projects get a page, a place on the home page and an entry in the sitemap. */
  status: 'published' | 'awaiting assets';
  order: number;
  category: string;
  line: string;
  summary: string;
  /** for the home page: what the product is, and what we did with it. One plain sentence each */
  kind: string;
  did: string;
  /** Every project so far is the studio's own. It says so wherever it appears. */
  origin: 'Self-initiated concept project';
  year: number;
  scope: string[];
  /** the project's colours, for its place on the home page and the link to it */
  world: { ground: string; text: string; accent: string; scheme: 'light' | 'dark' };
  /** a picture for landscape and one for portrait screens */
  hero?: { wide: Art; tall: Art };
  /** what the project page shows first, right below the facts */
  first?: Block;
  share?: string;
  live?: { href: string; label: string };
  meta: { title: string; description: string };
  story?: Block[];
}
