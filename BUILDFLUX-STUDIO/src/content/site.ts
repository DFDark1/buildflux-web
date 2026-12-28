/** Everything about the studio that may need editing, in one place. */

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
    'Independent creative studio crafting interactive websites, cinematic product animations and photorealistic 3D experiences.',
  headline: 'We make products move.',
  intro: 'An independent creative studio building interactive websites, 3D experiences and product films.',
} as const;

export const navigation = [
  { label: 'Work', href: '/#work' },
  { label: 'Services', href: '/#services' },
  { label: 'How we work', href: '/#process' },
  { label: 'Studio', href: '/#studio' },
] as const;

export const cta = { label: 'Start a project', href: '/contact' } as const;
