import type { MetadataRoute } from 'next';
import { site } from '@/content/site';

/** Until the site has its domain (NEXT_PUBLIC_SITE_URL), nothing should be indexed. */
export default function robots(): MetadataRoute.Robots {
  if (!site.published) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/live/'] }, sitemap: `${site.url}/sitemap.xml` };
}
