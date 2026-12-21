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
