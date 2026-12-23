import type { MetadataRoute } from 'next';
import { REGION_SLUG, snapshot } from '@/lib/data';

export const dynamic = 'force-static';

const BASE = 'https://dongne-hanbakwi-pyeongtaek.netlify.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE}/mission/`, lastModified, changeFrequency: 'weekly', priority: 0.9 },
  ];

  for (const c of snapshot.categories) {
    entries.push({
      url: `${BASE}/r/${REGION_SLUG}/${c.key}/`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
    for (const p of c.places) {
      entries.push({
        url: `${BASE}/r/${REGION_SLUG}/${c.key}/${encodeURIComponent(p.slug)}/`,
        lastModified,
        changeFrequency: 'weekly',
        priority: c.published ? 0.6 : 0.3,
      });
    }
  }
  return entries;
}
