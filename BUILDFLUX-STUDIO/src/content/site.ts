/**
 * Everything about BuildFlux that may need editing, in one place.
 *
 * BuildFlux is one person. So the site says "I" and never "we", on every page, in every title and in
 * every error message. The unit tests and the browser checks look for it.
 */

/** Set NEXT_PUBLIC_SITE_URL when the site has a domain. Until then search engines are asked to stay away. */
const url = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

export const site = {
  name: 'BuildFlux',
  url: url ?? 'http://localhost:3000',
  published: Boolean(url),
  /** The one address for inquiries: shown on the site and used by the form. */
  email: 'buildfluxwebs@gmail.com',
  title: 'BuildFlux — Interactive Websites, 3D & Motion',
  description:
    'BuildFlux is one person who designs and builds interactive websites, product animations and photorealistic 3D pictures.',
} as const;

export const navigation = [
  { label: 'Work', href: '/#work' },
  { label: 'Services', href: '/#services' },
  { label: 'How I work', href: '/#process' },
  { label: 'About me', href: '/#about' },
] as const;

export const cta = { label: 'Start a project', href: '/contact' } as const;
