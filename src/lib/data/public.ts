import { unstable_cache } from 'next/cache';
import { createPublicSupabase } from '@/lib/supabase/public';
import type { PublicModelCard } from './public-filter';

export { collectPromotions, filterModels, parseBodyFilter, BODY_FILTERS } from './public-filter';
export type { BodyFilter, PromotedModel, PublicModelCard } from './public-filter';

export interface PublicModelDetail extends PublicModelCard {
  description: string | null;
  seats: number | null;
  variants: { id: string; name: string; listPrice: number }[];
  colors: { id: string; name: string; hex: string | null; imageUrl: string | null }[];
  images: { url: string; colorId: string | null }[];
  highlights: { title: string; text: string }[];
  specs: { group: string; label: string; values: Record<string, string> }[];
}

export interface PublicSettings {
  dealerName: string;
  hotline: string | null;
  zalo: string | null;
  address: string | null;
  logoUrl: string | null;
  bannerImageUrl: string | null;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
}

export const DEFAULT_DEALER_NAME = 'Tư vấn bán hàng Ford';
const REVALIDATE_SECONDS = 300;
type PublicCacheTag = 'public-catalog' | 'public-settings';

// Mọi hàm đọc dữ liệu chỉ tạo client Supabase khi được gọi (lúc có request), nên `next build` không cần env.
// Kết quả được cache bằng Data Cache 300 giây: trang vẫn đọc được `?loai=` mà không gọi Supabase mỗi lượt.
// `tag` để quản trị xóa cache ngay khi sửa dữ liệu (xem src/lib/revalidate.ts).
function cached<A extends unknown[], R>(key: string, tag: PublicCacheTag, fn: (...args: A) => Promise<R>) {
  return unstable_cache(fn, ['public', key], { revalidate: REVALIDATE_SECONDS, tags: [tag] });
}

function orThrow<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Không đọc được ${what}: ${res.error.message}`);
  return res.data as T;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

function parseHighlights(raw: unknown): PublicModelDetail['highlights'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h): h is { title: unknown; text: unknown } => !!h && typeof h === 'object')
    .map((h) => ({ title: String(h.title ?? ''), text: String(h.text ?? '') }))
    .filter((h) => h.title || h.text);
}

function parseSpecs(raw: unknown): PublicModelDetail['specs'] {
  if (!Array.isArray(raw)) return [];
  const rows: PublicModelDetail['specs'] = [];
  for (const s of raw) {
    if (!s || typeof s !== 'object') continue;
    const { group, label, values } = s as Record<string, unknown>;
    const vals: Record<string, string> = {};
    if (values && typeof values === 'object') {
      for (const [k, v] of Object.entries(values)) if (typeof v === 'string' || typeof v === 'number') vals[k] = String(v);
    }
    rows.push({ group: String(group ?? ''), label: String(label ?? ''), values: vals });
  }
  return rows;
}

interface ModelRow {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  body_type: PublicModelCard['bodyType'];
  fuel: PublicModelCard['fuel'];
  seats: number | null;
  description: string | null;
  highlights: unknown;
  specs: unknown;
  public_promotions: string[] | null;
  hero_image_url: string | null;
}

function toCard(m: ModelRow, minPrice: number | null): PublicModelCard {
  return {
    id: m.id,
    slug: m.slug,
    name: m.name,
    tagline: m.tagline,
    bodyType: m.body_type,
    fuel: m.fuel,
    heroImageUrl: m.hero_image_url,
    minPrice,
    promotions: m.public_promotions ?? [],
  };
}

export const getPublishedModels = cached('models', 'public-catalog', async (): Promise<PublicModelCard[]> => {
  const db = createPublicSupabase();
  const [models, variants] = await Promise.all([
    db.from('public_models').select('*').order('sort_order').order('name'),
    db.from('public_variants').select('model_id, list_price'),
  ]);
  const min = new Map<string, number>();
  for (const v of orThrow(variants, 'phiên bản') as { model_id: string; list_price: number }[]) {
    const price = Number(v.list_price);
    const cur = min.get(v.model_id);
    if (cur === undefined || price < cur) min.set(v.model_id, price);
  }
  return (orThrow(models, 'danh sách xe') as ModelRow[]).map((m) => toCard(m, min.get(m.id) ?? null));
});

export const getPublicModel = cached('model', 'public-catalog', async (slug: string): Promise<PublicModelDetail | null> => {
  const db = createPublicSupabase();
  const modelRes = await db.from('public_models').select('*').eq('slug', slug).maybeSingle();
  const m = orThrow(modelRes, 'dòng xe') as ModelRow | null;
  if (!m) return null;

  const [variants, colors, images] = await Promise.all([
    db.from('public_variants').select('id, name, list_price').eq('model_id', m.id).order('sort_order'),
    db.from('public_colors').select('id, name, hex, image_url').eq('model_id', m.id).order('sort_order'),
    db.from('public_model_images').select('url, color_id').eq('model_id', m.id).order('sort_order'),
  ]);
  const vs = (orThrow(variants, 'phiên bản') as { id: string; name: string; list_price: number }[]).map((v) => ({
    id: v.id,
    name: v.name,
    listPrice: Number(v.list_price),
  }));
  return {
    ...toCard(m, vs.length ? Math.min(...vs.map((v) => v.listPrice)) : null),
    description: m.description,
    seats: m.seats,
    variants: vs,
    colors: (orThrow(colors, 'màu xe') as { id: string; name: string; hex: string | null; image_url: string | null }[]).map(
      (c) => ({ id: c.id, name: c.name, hex: c.hex, imageUrl: c.image_url }),
    ),
    images: (orThrow(images, 'ảnh xe') as { url: string; color_id: string | null }[]).map((i) => ({
      url: i.url,
      colorId: i.color_id,
    })),
    highlights: parseHighlights(m.highlights),
    specs: parseSpecs(m.specs),
  };
});

export const getPublicSettings = cached('settings', 'public-settings', async (): Promise<PublicSettings> => {
  const res = await createPublicSupabase().from('public_settings').select('*').limit(1).maybeSingle();
  const s = orThrow(res, 'cài đặt') as Record<string, unknown> | null;
  return {
    dealerName: str(s?.dealer_name) ?? DEFAULT_DEALER_NAME,
    hotline: str(s?.hotline),
    zalo: str(s?.zalo),
    address: str(s?.address),
    logoUrl: str(s?.logo_url),
    bannerImageUrl: str(s?.banner_image_url),
    bannerTitle: str(s?.banner_title),
    bannerSubtitle: str(s?.banner_subtitle),
  };
});

export const getPublicRegions = cached('regions', 'public-catalog', async (): Promise<{ id: string; name: string }[]> => {
  const res = await createPublicSupabase().from('public_regions').select('id, name').order('sort_order');
  return orThrow(res, 'khu vực') as { id: string; name: string }[];
});

/** Dùng cho layout: lỗi đọc cài đặt không được làm sập cả trang. */
export async function getPublicSettingsSafe(): Promise<PublicSettings> {
  try {
    return await getPublicSettings();
  } catch {
    return {
      dealerName: DEFAULT_DEALER_NAME, hotline: null, zalo: null, address: null,
      logoUrl: null, bannerImageUrl: null, bannerTitle: null, bannerSubtitle: null,
    };
  }
}

export interface PublicVariantOption {
  id: string;
  modelId: string;
  name: string;
}

export const getPublicVariantOptions = cached('variant-options', 'public-catalog', async (): Promise<PublicVariantOption[]> => {
  const res = await createPublicSupabase()
    .from('public_variants')
    .select('id, model_id, name')
    .order('sort_order');
  return (orThrow(res, 'phiên bản') as { id: string; model_id: string; name: string }[]).map((v) => ({
    id: v.id,
    modelId: v.model_id,
    name: v.name,
  }));
});

export interface LeadFormOptions {
  models: { id: string; name: string }[];
  variants: PublicVariantOption[];
  regions: { id: string; name: string }[];
}

/** Dữ liệu cho form "Nhận báo giá"; lỗi đọc thì form vẫn dùng được (chỉ thiếu lựa chọn). */
export async function getLeadFormOptions(): Promise<LeadFormOptions> {
  const [models, variants, regions] = await Promise.all([
    getPublishedModels().catch(() => []),
    getPublicVariantOptions().catch(() => []),
    getPublicRegions().catch(() => []),
  ]);
  return { models: models.map((m) => ({ id: m.id, name: m.name })), variants, regions };
}
