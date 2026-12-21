import { describe, expect, it } from 'vitest';
import { modelFormSchema, type ModelForm } from '@/lib/model-schema';

const CATEGORY = '2f629ae1-a7ad-509a-83ee-341a881c7909';
const COLOR_ID = 'c0a8e3a4-1f2b-4c3d-9e8f-0a1b2c3d4e5f';

const variant: ModelForm['variants'][number] = {
  id: null,
  tempId: 't-xls',
  name: 'XLS',
  listPrice: 707_000_000,
  lptbBasePrice: 707_000_000,
  defaultDiscount: 10_000_000,
  published: true,
};

const base: ModelForm = {
  id: null,
  slug: 'ranger',
  name: 'Ranger',
  tagline: 'Vua bán tải',
  bodyType: 'pickup',
  fuel: 'diesel',
  seats: 5,
  categoryId: CATEGORY,
  description: null,
  highlights: [],
  specs: [],
  publicPromotions: [],
  heroImageUrl: null,
  published: true,
  variants: [variant],
  colors: [],
  images: [],
  giftIds: [],
};

const msg = (patch: Partial<ModelForm>) => {
  const r = modelFormSchema.safeParse({ ...base, ...patch });
  return r.success ? null : r.error.issues[0].message;
};
const v = (patch: Partial<ModelForm['variants'][number]>) => ({ ...variant, ...patch });

describe('modelFormSchema: luật của brief', () => {
  it('chấp nhận dữ liệu hợp lệ', () => expect(msg({})).toBeNull());

  it('bắt buộc ít nhất 1 phiên bản', () => expect(msg({ variants: [] })).toBe('Cần ít nhất 1 phiên bản'));

  it('giá niêm yết phải > 0', () => {
    expect(msg({ variants: [v({ listPrice: 0, defaultDiscount: 0, lptbBasePrice: 0 })] })).toBe('Giá niêm yết phải lớn hơn 0');
    expect(msg({ variants: [v({ listPrice: -5, defaultDiscount: 0 })] })).toBe('Giá niêm yết phải lớn hơn 0');
  });

  it('giảm giá mặc định không lớn hơn giá niêm yết', () => {
    expect(msg({ variants: [v({ defaultDiscount: 707_000_001 })] })).toBe('Giảm giá mặc định không được lớn hơn giá niêm yết');
    expect(msg({ variants: [v({ defaultDiscount: 707_000_000 })] })).toBeNull();
  });

  it('slug chỉ gồm chữ thường không dấu, số và gạch ngang', () => {
    const bad = 'Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang';
    expect(msg({ slug: 'Ranger' })).toBe(bad);
    expect(msg({ slug: 'ranger 2026' })).toBe(bad);
    expect(msg({ slug: 'bán-tải' })).toBe(bad);
    expect(msg({ slug: 'ranger_raptor' })).toBe(bad);
    expect(msg({ slug: 'ranger-raptor-2026' })).toBeNull();
    expect(msg({ slug: '' })).toBe('Đường dẫn không được để trống');
  });

  it('tên phiên bản không trùng (không phân biệt hoa thường, sau khi cắt khoảng trắng)', () => {
    expect(msg({ variants: [v({}), v({ tempId: 't-2', name: ' xls ' })] })).toBe('Tên phiên bản bị trùng: xls');
    expect(msg({ variants: [v({}), v({ tempId: 't-2', name: 'XLT' })] })).toBeNull();
  });
});

describe('modelFormSchema: luật bổ sung', () => {
  it('tên xe được cắt khoảng trắng và không rỗng', () => {
    expect(msg({ name: '   ' })).toBe('Tên xe không được để trống');
    expect(modelFormSchema.parse({ ...base, name: '  Ranger  ' }).name).toBe('Ranger');
  });

  it('slug được cắt khoảng trắng', () => expect(modelFormSchema.parse({ ...base, slug: ' ranger ' }).slug).toBe('ranger'));

  it('bắt buộc chọn nhóm phí', () => expect(msg({ categoryId: '' })).toBe('Vui lòng chọn nhóm phí'));

  it('kiểu xe và nhiên liệu theo danh sách', () => {
    expect(msg({ bodyType: 'sedan' as never })).toBe('Kiểu xe không hợp lệ');
    expect(msg({ fuel: 'lpg' as never })).toBe('Nhiên liệu không hợp lệ');
  });

  it('số chỗ là số nguyên dương hoặc để trống', () => {
    expect(msg({ seats: 0 })).toBe('Số chỗ phải là số nguyên dương');
    expect(msg({ seats: 2.5 })).toBe('Số chỗ phải là số nguyên dương');
    expect(msg({ seats: null })).toBeNull();
  });

  it('tiền là số nguyên', () => {
    expect(msg({ variants: [v({ listPrice: 707_000_000.5 })] })).toBe('Giá niêm yết phải là số nguyên');
    expect(msg({ variants: [v({ lptbBasePrice: 1.5 })] })).toBe('Giá tính lệ phí trước bạ phải là số nguyên');
    expect(msg({ variants: [v({ defaultDiscount: 0.5 })] })).toBe('Giảm giá mặc định phải là số nguyên');
  });

  it('giá tính lệ phí trước bạ ≥ 0, giảm giá ≥ 0', () => {
    expect(msg({ variants: [v({ lptbBasePrice: -1 })] })).toBe('Giá tính lệ phí trước bạ không được âm');
    expect(msg({ variants: [v({ lptbBasePrice: 0 })] })).toBeNull();
    expect(msg({ variants: [v({ defaultDiscount: -1 })] })).toBe('Giảm giá mặc định không được âm');
  });

  it('tên phiên bản không rỗng', () => expect(msg({ variants: [v({ name: '  ' })] })).toBe('Tên phiên bản không được để trống'));

  it('mã màu dạng #RRGGBB hoặc để trống', () => {
    const color = { id: null, tempId: 'c-1', name: 'Trắng', hex: '#FFF', imageUrl: null };
    expect(msg({ colors: [color] })).toBe('Mã màu phải có dạng #RRGGBB');
    expect(msg({ colors: [{ ...color, hex: '#00aaFF' }] })).toBeNull();
    expect(msg({ colors: [{ ...color, hex: null }] })).toBeNull();
    expect(msg({ colors: [{ ...color, name: ' ' }] })).toBe('Tên màu không được để trống');
  });

  it('ảnh chỉ gắn với màu có trong form (theo tempId hoặc id)', () => {
    const colors = [
      { id: null, tempId: 'c-new', name: 'Trắng', hex: null, imageUrl: null },
      { id: COLOR_ID, tempId: COLOR_ID, name: 'Đen', hex: null, imageUrl: null },
    ];
    const img = (colorRef: string | null) => ({ id: null, url: 'https://x/a.webp', colorRef });
    expect(msg({ colors, images: [img('khong-co')] })).toBe('Ảnh gắn với màu không có trong danh sách màu');
    expect(msg({ colors, images: [img('c-new'), img(COLOR_ID), img(null)] })).toBeNull();
  });

  it('ảnh phải có đường dẫn', () =>
    expect(msg({ images: [{ id: null, url: ' ', colorRef: null }] })).toBe('Ảnh thiếu đường dẫn'));

  it('tempId của phiên bản không trùng nhau', () =>
    expect(msg({ variants: [v({}), v({ name: 'XLT' })] })).toBe('Dữ liệu phiên bản không hợp lệ'));

  it('chuẩn hóa: chuỗi trống thành null, bỏ dòng trống', () => {
    const r = modelFormSchema.parse({
      ...base,
      tagline: '  ',
      description: '',
      heroImageUrl: ' ',
      publicPromotions: ['Tặng phụ kiện', '  '],
      highlights: [{ title: 'Mạnh mẽ', text: '' }, { title: ' ', text: ' ' }],
      specs: [{ group: 'Động cơ', label: 'Công suất', values: { 't-xls': ' 170 hp ', khac: '  ' } }],
    });
    expect(r.tagline).toBeNull();
    expect(r.description).toBeNull();
    expect(r.heroImageUrl).toBeNull();
    expect(r.publicPromotions).toEqual(['Tặng phụ kiện']);
    expect(r.highlights).toEqual([{ title: 'Mạnh mẽ', text: '' }]);
    expect(r.specs).toEqual([{ group: 'Động cơ', label: 'Công suất', values: { 't-xls': '170 hp' } }]);
  });

  it('dòng thông số phải có tên', () =>
    expect(msg({ specs: [{ group: 'Động cơ', label: ' ', values: {} }] })).toBe('Tên thông số không được để trống'));
});
