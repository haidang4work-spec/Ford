import { describe, expect, it } from 'vitest';
import {
  blankModelForm,
  dropMissingColorRefs,
  saveErrorMessage,
  toModelForm,
  toSavePayload,
} from '@/lib/model-form';
import type { ModelForm } from '@/lib/model-schema';

const MODEL = '0d4c7f5e-2b1a-4c3d-8e9f-111111111111';
const CATEGORY = '2f629ae1-a7ad-509a-83ee-341a881c7909';
const V_OLD = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const V_GONE = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const C_OLD = 'cccccccc-3333-4333-8333-cccccccccccc';
const GIFT = 'dddddddd-4444-4444-8444-dddddddddddd';

const form: ModelForm = {
  id: MODEL,
  slug: 'ranger',
  name: 'Ranger',
  tagline: null,
  bodyType: 'pickup',
  fuel: 'diesel',
  seats: 5,
  categoryId: CATEGORY,
  description: 'Mô tả',
  highlights: [{ title: 'Mạnh mẽ', text: 'Bi-Turbo' }],
  specs: [
    { group: 'Động cơ', label: 'Công suất', values: { [V_OLD]: '170 hp', 't-new': '210 hp', [V_GONE]: '150 hp' } },
  ],
  publicPromotions: ['Tặng phụ kiện'],
  heroImageUrl: 'https://x/hero.webp',
  published: true,
  variants: [
    { id: V_OLD, tempId: V_OLD, name: 'XLS', listPrice: 707_000_000, lptbBasePrice: 707_000_000, defaultDiscount: 0, published: true },
    { id: null, tempId: 't-new', name: 'Wildtrak', listPrice: 979_000_000, lptbBasePrice: 979_000_000, defaultDiscount: 5_000_000, published: false },
  ],
  colors: [
    { id: C_OLD, tempId: C_OLD, name: 'Đen', hex: '#000000', imageUrl: null },
    { id: null, tempId: 'c-new', name: 'Trắng', hex: null, imageUrl: 'https://x/trang.webp' },
  ],
  images: [
    { id: null, url: 'https://x/a.webp', colorRef: 'c-new' },
    { id: 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee', url: 'https://x/b.webp', colorRef: C_OLD },
  ],
  giftIds: [GIFT],
};

/** Tìm khóa ở mọi cấp của một giá trị JSON. */
function hasKeyDeep(value: unknown, key: string): boolean {
  if (Array.isArray(value)) return value.some((v) => hasKeyDeep(v, key));
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => k === key || hasKeyDeep(v, key));
  }
  return false;
}

describe('toSavePayload', () => {
  const p = toSavePayload(form);

  it('đổi sang snake_case đúng cột của admin_save_model', () => {
    expect(p).toMatchObject({
      id: MODEL,
      slug: 'ranger',
      name: 'Ranger',
      tagline: null,
      body_type: 'pickup',
      fuel: 'diesel',
      seats: 5,
      category_id: CATEGORY,
      description: 'Mô tả',
      highlights: [{ title: 'Mạnh mẽ', text: 'Bi-Turbo' }],
      public_promotions: ['Tặng phụ kiện'],
      hero_image_url: 'https://x/hero.webp',
      published: true,
      gift_ids: [GIFT],
    });
  });

  it('không bao giờ gửi sort_order hay needs_review', () => {
    expect(hasKeyDeep(p, 'sort_order')).toBe(false);
    expect(hasKeyDeep(p, 'needs_review')).toBe(false);
  });

  it('gửi temp_id cho mọi phiên bản và màu', () => {
    expect(p.variants).toEqual([
      { id: V_OLD, temp_id: V_OLD, name: 'XLS', list_price: 707_000_000, lptb_base_price: 707_000_000, default_discount: 0, published: true },
      { id: null, temp_id: 't-new', name: 'Wildtrak', list_price: 979_000_000, lptb_base_price: 979_000_000, default_discount: 5_000_000, published: false },
    ]);
    expect(p.colors).toEqual([
      { id: C_OLD, temp_id: C_OLD, name: 'Đen', hex: '#000000', image_url: null },
      { id: null, temp_id: 'c-new', name: 'Trắng', hex: null, image_url: 'https://x/trang.webp' },
    ]);
  });

  it('ảnh gửi color_ref theo tempId/id của màu', () => {
    expect(p.images).toEqual([
      { id: null, url: 'https://x/a.webp', color_ref: 'c-new' },
      { id: 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee', url: 'https://x/b.webp', color_ref: C_OLD },
    ]);
  });

  it('bỏ khóa thông số của phiên bản không còn trong form, giữ khóa tempId của phiên bản mới', () => {
    expect(p.specs).toEqual([{ group: 'Động cơ', label: 'Công suất', values: { [V_OLD]: '170 hp', 't-new': '210 hp' } }]);
  });

  it('không sửa form gốc', () => {
    expect(Object.keys(form.specs[0].values)).toHaveLength(3);
  });
});

describe('dropMissingColorRefs', () => {
  it('ảnh gắn với màu đã xóa thành không gắn màu', () => {
    const colors = [form.colors[0]];
    expect(dropMissingColorRefs(form.images, colors)).toEqual([
      { id: null, url: 'https://x/a.webp', colorRef: null },
      form.images[1],
    ]);
  });
});

describe('saveErrorMessage', () => {
  it('slug trùng', () =>
    expect(
      saveErrorMessage({ code: '23505', message: 'duplicate key value violates unique constraint "models_slug_key"' }),
    ).toBe('Đường dẫn này đã được dùng cho xe khác'));
  it('lỗi tiếng Việt của hàm admin_save_model', () =>
    expect(saveErrorMessage({ code: 'P0001', message: 'Phiên bản không thuộc dòng xe này' })).toBe(
      'Phiên bản không thuộc dòng xe này',
    ));
  it('vi phạm ràng buộc check', () =>
    expect(saveErrorMessage({ code: '23514', message: 'new row violates check constraint' })).toBe('Dữ liệu không hợp lệ'));
  it('lỗi khác', () => {
    expect(saveErrorMessage({ code: '42501', message: 'permission denied' })).toBe('Không lưu được xe. Vui lòng thử lại.');
    expect(saveErrorMessage({ code: '23505', message: 'duplicate key "gift_item_models_pkey"' })).toBe(
      'Không lưu được xe. Vui lòng thử lại.',
    );
  });
});

describe('toModelForm', () => {
  const result = toModelForm({
    model: {
      id: MODEL,
      slug: 'ranger',
      name: 'Ranger',
      tagline: null,
      body_type: 'pickup',
      fuel: 'diesel',
      seats: 5,
      category_id: CATEGORY,
      description: null,
      highlights: [{ title: 'Mạnh mẽ', text: 'Bi-Turbo' }, 'rác', { title: '', text: '' }],
      specs: [{ group: 'Động cơ', label: 'Công suất', values: { [V_OLD]: '170 hp', x: 5, y: null } }, null],
      public_promotions: null,
      hero_image_url: null,
      published: false,
      needs_review: true,
    },
    variants: [
      { id: V_OLD, name: 'XLS', list_price: '707000000', lptb_base_price: 707000000, default_discount: '0', published: true, needs_review: true },
      { id: V_GONE, name: 'XLT', list_price: 800000000, lptb_base_price: 800000000, default_discount: 0, published: false, needs_review: false },
    ],
    colors: [{ id: C_OLD, name: 'Đen', hex: '#000000', image_url: null }],
    images: [{ id: 'img-1', url: 'https://x/a.webp', color_id: C_OLD }, { id: 'img-2', url: 'https://x/b.webp', color_id: null }],
    giftIds: [GIFT],
  });

  it('đổi sang ModelForm, tempId = id cho hàng đã có', () => {
    expect(result.form).toEqual({
      id: MODEL,
      slug: 'ranger',
      name: 'Ranger',
      tagline: null,
      bodyType: 'pickup',
      fuel: 'diesel',
      seats: 5,
      categoryId: CATEGORY,
      description: null,
      highlights: [{ title: 'Mạnh mẽ', text: 'Bi-Turbo' }],
      specs: [{ group: 'Động cơ', label: 'Công suất', values: { [V_OLD]: '170 hp', x: '5' } }],
      publicPromotions: [],
      heroImageUrl: null,
      published: false,
      variants: [
        { id: V_OLD, tempId: V_OLD, name: 'XLS', listPrice: 707_000_000, lptbBasePrice: 707_000_000, defaultDiscount: 0, published: true },
        { id: V_GONE, tempId: V_GONE, name: 'XLT', listPrice: 800_000_000, lptbBasePrice: 800_000_000, defaultDiscount: 0, published: false },
      ],
      colors: [{ id: C_OLD, tempId: C_OLD, name: 'Đen', hex: '#000000', imageUrl: null }],
      images: [
        { id: 'img-1', url: 'https://x/a.webp', colorRef: C_OLD },
        { id: 'img-2', url: 'https://x/b.webp', colorRef: null },
      ],
      giftIds: [GIFT],
    });
  });

  it('trả về cờ cần kiểm tra của dòng xe và từng phiên bản', () => {
    expect(result.review).toEqual({ model: true, variantIds: [V_OLD] });
  });
});

describe('blankModelForm', () => {
  it('xe mới có 1 phiên bản trống với tempId riêng', () => {
    const a = blankModelForm();
    const b = blankModelForm();
    expect(a.id).toBeNull();
    expect(a.variants).toHaveLength(1);
    expect(a.variants[0].id).toBeNull();
    expect(a.variants[0].tempId).not.toBe(b.variants[0].tempId);
    expect(a.published).toBe(false);
  });
});
