import type { SurfacePoint } from '@/graphics/ribbon/path';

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
  | { type: 'pair'; left: Art; right: Art; lead?: 'left' | 'right'; caption?: string }
  | { type: 'compare'; before: Art; after: Art; labels: [string, string]; caption?: string }
  | { type: 'film'; src: string; poster: Art; ratio: number; caption?: string }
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
  /** Every project so far is the studio's own. It says so wherever it appears. */
  origin: 'Self-initiated concept';
  year: number;
  scope: string[];
  /** the project's own world: ground and text of its opening, and its typeface */
  world: { ground: string; text: string; accent: string; scheme: 'light' | 'dark'; face?: 'gothic' };
  /**
   * `front`: the object of the wide picture on its own. The project's name then passes behind it.
   * `matte`: for an opening of its own, everything but the object, as a mask in public/projects.
   */
  hero?: { wide: Art; tall: Art; front?: string; matte?: string };
  /** a first screen that only this project has, registered in sections/case/custom.tsx */
  opening?: string;
  share?: string;
  live?: { href: string; label: string };
  meta: { title: string; description: string };
  story?: Block[];
}
