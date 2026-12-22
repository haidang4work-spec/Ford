import { describe, expect, test } from 'vitest';
import { galleryUrls, imageForColor, type GalleryModel } from '@/lib/gallery';

const RED = 'c-red';
const BLUE = 'c-blue';
const GREY = 'c-grey';

const model: GalleryModel = {
  heroImageUrl: 'https://x/hero.webp',
  images: [
    { url: 'https://x/a.webp', colorId: null },
    { url: 'https://x/blue-1.webp', colorId: BLUE },
    { url: 'https://x/blue-2.webp', colorId: BLUE },
    { url: 'https://x/hero.webp', colorId: null },
  ],
  colors: [
    { id: RED, imageUrl: 'https://x/red.webp' },
    { id: BLUE, imageUrl: null },
    { id: GREY, imageUrl: null },
  ],
};

describe('galleryUrls', () => {
  test('ảnh đại diện trước, rồi các ảnh theo thứ tự, bỏ trùng', () => {
    expect(galleryUrls(model)).toEqual(['https://x/hero.webp', 'https://x/a.webp', 'https://x/blue-1.webp', 'https://x/blue-2.webp']);
    expect(galleryUrls({ ...model, heroImageUrl: null })).toEqual([
      'https://x/a.webp',
      'https://x/blue-1.webp',
      'https://x/blue-2.webp',
      'https://x/hero.webp',
    ]);
    expect(galleryUrls({ heroImageUrl: null, images: [], colors: [] })).toEqual([]);
  });
});

describe('imageForColor', () => {
  test('chưa chọn màu: ảnh đầu của thư viện (như lúc trang mới mở)', () => {
    expect(imageForColor(model, null)).toBe('https://x/hero.webp');
    expect(imageForColor({ ...model, heroImageUrl: null }, null)).toBe('https://x/a.webp');
    expect(imageForColor({ heroImageUrl: null, images: [], colors: [] }, null)).toBeNull();
  });

  test('màu có ảnh riêng: ảnh của màu', () => {
    expect(imageForColor(model, RED)).toBe('https://x/red.webp');
  });

  test('màu không có ảnh riêng: ảnh đầu tiên gắn với màu đó', () => {
    expect(imageForColor(model, BLUE)).toBe('https://x/blue-1.webp');
  });

  test('màu không có ảnh nào, hoặc màu lạ: ảnh mặc định', () => {
    expect(imageForColor(model, GREY)).toBe('https://x/hero.webp');
    expect(imageForColor(model, 'khong-co')).toBe('https://x/hero.webp');
    expect(imageForColor({ ...model, heroImageUrl: null }, GREY)).toBe('https://x/a.webp');
  });
});
