import { describe, expect, it } from 'vitest';
import { giftFormSchema } from '@/lib/gift-schema';
import { diffModelLinks } from '@/lib/gift-links';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const base = { id: null, name: 'Phim cách nhiệt', kind: 'accessory', defaultValue: null, active: true, modelIds: [] };
const msg = (o: object) => {
  const r = giftFormSchema.safeParse({ ...base, ...o });
  return r.success ? null : r.error.issues[0].message;
};

describe('giftFormSchema', () => {
  it('chấp nhận quà tặng kèm hợp lệ', () => expect(msg({})).toBeNull());
  it('chấp nhận ưu đãi có giá trị', () => expect(msg({ kind: 'valued', defaultValue: 5_000_000 })).toBeNull());
  it('valued thiếu giá trị', () => expect(msg({ kind: 'valued' })).toBe('Ưu đãi có giá trị phải có giá trị lớn hơn 0'));
  it('valued giá trị 0', () => expect(msg({ kind: 'valued', defaultValue: 0 })).toBe('Ưu đãi có giá trị phải có giá trị lớn hơn 0'));
  it('valued giá trị lẻ', () => expect(msg({ kind: 'valued', defaultValue: 1.5 })).toBe('Giá trị phải là số nguyên'));
  it('accessory có giá trị', () => expect(msg({ defaultValue: 1000 })).toBe('Quà tặng kèm không ghi giá'));
  it('accessory giá trị 0 vẫn bị từ chối', () => expect(msg({ defaultValue: 0 })).toBe('Quà tặng kèm không ghi giá'));
  it('tên rỗng', () => expect(msg({ name: '   ' })).toBe('Tên quà tặng không được để trống'));
  it('id không hợp lệ', () => expect(msg({ id: 'abc' })).toBe('Mã quà tặng không hợp lệ'));
  it('modelIds không hợp lệ', () => expect(msg({ modelIds: ['x'] })).toBe('Mã dòng xe không hợp lệ'));
  it('cắt tên và bỏ id trùng', () => {
    const r = giftFormSchema.parse({ ...base, name: '  Camera  ', modelIds: [A, B, A] });
    expect(r.name).toBe('Camera');
    expect(r.modelIds).toEqual([A, B]);
  });
});

describe('diffModelLinks', () => {
  it('tách phần xóa và phần thêm', () => expect(diffModelLinks([A], [B])).toEqual({ remove: [A], add: [B] }));
  it('không đổi thì không làm gì', () => expect(diffModelLinks([A, B], [B, A])).toEqual({ remove: [], add: [] }));
});
