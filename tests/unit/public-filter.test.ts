import { describe, expect, it } from 'vitest';
import { filterModels, parseBodyFilter, type PublicModelCard } from '@/lib/data/public-filter';

function card(slug: string, bodyType: PublicModelCard['bodyType'], fuel: PublicModelCard['fuel']): PublicModelCard {
  return { id: slug, slug, name: slug, tagline: null, bodyType, fuel, heroImageUrl: null, minPrice: null, promotions: [] };
}

const models = [
  card('mach-e', 'suv', 'electric'),
  card('territory', 'suv', 'gasoline'),
  card('ranger', 'pickup', 'diesel'),
  card('transit', 'commercial', 'diesel'),
];
const slugs = (list: PublicModelCard[]) => list.map((m) => m.slug);

describe('filterModels', () => {
  it('tat-ca giữ nguyên danh sách', () => {
    expect(filterModels(models, 'tat-ca')).toEqual(models);
  });
  it('suv gồm cả xe điện dạng SUV', () => {
    expect(slugs(filterModels(models, 'suv'))).toEqual(['mach-e', 'territory']);
  });
  it('dien lấy xe chạy điện', () => {
    expect(slugs(filterModels(models, 'dien'))).toEqual(['mach-e']);
  });
  it('ban-tai lấy xe bán tải', () => {
    expect(slugs(filterModels(models, 'ban-tai'))).toEqual(['ranger']);
  });
  it('thuong-mai lấy xe thương mại', () => {
    expect(slugs(filterModels(models, 'thuong-mai'))).toEqual(['transit']);
  });
});

describe('parseBodyFilter', () => {
  it('giá trị sai về tat-ca', () => {
    expect(parseBodyFilter('abc')).toBe('tat-ca');
    expect(parseBodyFilter(undefined)).toBe('tat-ca');
    expect(parseBodyFilter(['suv'])).toBe('tat-ca');
  });
  it('giá trị đúng được giữ', () => {
    expect(parseBodyFilter('dien')).toBe('dien');
  });
});
