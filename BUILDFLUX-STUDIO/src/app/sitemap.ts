import type { MetadataRoute } from 'next';
import { published } from '@/content/projects';
import { services } from '@/content/services';
import { site } from '@/content/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, priority: 1 },
    ...published.map((p) => ({ url: `${site.url}/work/${p.slug}`, priority: 0.8 })),
    ...services.map((s) => ({ url: `${site.url}/services/${s.slug}`, priority: 0.8 })),
    { url: `${site.url}/contact`, priority: 0.7 },
  ];
}
