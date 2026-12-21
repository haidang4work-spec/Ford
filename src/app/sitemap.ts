import type { MetadataRoute } from 'next';
import { getPublishedModels } from '@/lib/data/public';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const entries: MetadataRoute.Sitemap = [{ url: `${base}/` }];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return entries;
  try {
    for (const m of await getPublishedModels()) entries.push({ url: `${base}/xe/${m.slug}` });
  } catch {
    // Supabase tạm lỗi: vẫn trả sơ đồ tối thiểu.
  }
  return entries;
}
