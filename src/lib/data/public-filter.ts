export type BodyFilter = 'tat-ca' | 'suv' | 'ban-tai' | 'dien' | 'thuong-mai';

export const BODY_FILTERS: { value: BodyFilter; label: string }[] = [
  { value: 'tat-ca', label: 'Tất cả' },
  { value: 'suv', label: 'SUV' },
  { value: 'ban-tai', label: 'Bán tải' },
  { value: 'dien', label: 'Xe điện' },
  { value: 'thuong-mai', label: 'Thương mại' },
];

export interface PublicModelCard {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  bodyType: 'suv' | 'pickup' | 'commercial';
  fuel: 'gasoline' | 'diesel' | 'electric' | 'hybrid';
  heroImageUrl: string | null;
  minPrice: number | null;
  promotions: string[];
}

export function parseBodyFilter(value: string | string[] | undefined): BodyFilter {
  return BODY_FILTERS.find((f) => f.value === value)?.value ?? 'tat-ca';
}

export function filterModels(models: PublicModelCard[], f: BodyFilter): PublicModelCard[] {
  switch (f) {
    case 'suv':
      return models.filter((m) => m.bodyType === 'suv');
    case 'ban-tai':
      return models.filter((m) => m.bodyType === 'pickup');
    case 'thuong-mai':
      return models.filter((m) => m.bodyType === 'commercial');
    case 'dien':
      return models.filter((m) => m.fuel === 'electric');
    default:
      return models;
  }
}

export interface PromotedModel {
  id: string;
  slug: string;
  name: string;
  promotions: string[];
}

/** Khối "Khuyến mãi nổi bật" của trang chủ: các dòng xe đang có khuyến mãi công khai, giữ thứ tự. */
export function collectPromotions(models: PublicModelCard[]): PromotedModel[] {
  return models
    .map((m) => ({ id: m.id, slug: m.slug, name: m.name, promotions: m.promotions.map((p) => p.trim()).filter(Boolean) }))
    .filter((m) => m.promotions.length > 0);
}
