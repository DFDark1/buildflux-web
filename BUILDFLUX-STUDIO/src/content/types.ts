import type { SurfacePoint } from '@/graphics/ribbon/path';

/** A picture from public/projects, named by its folder and file stem. Sizes come from the manifest. */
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

export type Block =
  | { type: 'statement'; text: string; body?: string[] }
  | { type: 'text'; title: string; body: string[] }
  | { type: 'full'; art: Art; caption?: string }
  | { type: 'pair'; left: Art; right: Art; caption?: string }
  | { type: 'compare'; before: Art; after: Art; labels: [string, string]; caption?: string }
  | { type: 'morph' }
  | { type: 'film'; src: string; poster: Art; caption?: string; ratio: number }
  | { type: 'facts'; title: string; items: { term: string; detail: string }[] }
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
  /** Every project so far is the studio's own. Say so wherever it appears. */
  origin: 'Self-initiated concept';
  year: number;
  scope: string[];
  /** colours of the project's own world */
  world: { ground: string; text: string; accent: string; scheme: 'light' | 'dark' };
  hero?: { wide: Art; tall: Art };
  share?: { src: string; width: number; height: number; alt: string };
  live?: { href: string; label: string };
  meta: { title: string; description: string };
  story?: Block[];
}
