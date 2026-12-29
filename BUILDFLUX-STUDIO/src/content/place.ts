/**
 * The work is shown in two places. The website, and /portfolio: the same projects without an email
 * address, without the form and without any way to them. Marketplaces such as Upwork do not allow
 * contact details before there is a contract, so /portfolio is the link to give there.
 */
export interface Place {
  home: string;
  project: (slug: string) => string;
  /** may this place say how to reach me? */
  contact: boolean;
}

export const WEBSITE: Place = { home: '/', project: (slug) => `/work/${slug}`, contact: true };
export const PORTFOLIO: Place = { home: '/portfolio', project: (slug) => `/portfolio/${slug}`, contact: false };

export const placeOf = (path: string) => (path === PORTFOLIO.home || path.startsWith(`${PORTFOLIO.home}/`) ? PORTFOLIO : WEBSITE);

/** What the portfolio says instead of an address. */
export const portfolio = {
  title: 'Portfolio',
  description: 'Interactive websites, 3D product pictures and product films. BuildFlux is one person.',
  navigation: [
    { label: 'Work', href: '/portfolio#work' },
    { label: 'Showreel', href: '/portfolio#reel' },
    { label: 'Services', href: '/portfolio#services' },
    { label: 'How I work', href: '/portfolio#process' },
  ],
  end: ['Seen something', 'you need?'],
  reply: 'Write to me on the platform where you found this page. I answer there.',
} as const;
