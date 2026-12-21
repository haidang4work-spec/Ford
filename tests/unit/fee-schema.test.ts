import { describe, expect, it } from 'vitest';
import { categoriesSchema, regionsSchema } from '@/lib/fee-schema';

const cat = {
  id: null, name: 'Ô tô con', sortOrder: 0, needsReview: false, lptbMode: 'province', lptbMultiplier: 1,
  lptbFixedRate: 0, lptbZeroNote: null, plateClass: 'car', civilInsuranceFee: 480_700, inspectionFee: 340_000,
  roadFeeYear: 1_560_000,
};
const reg = {
  id: null, name: 'Hà Nội', sortOrder: 0, active: true, needsReview: false, lptbRate: 0.12,
  plateFeeCar: 20_000_000, plateFeeOther: 500_000,
};
const catMsg = (...rows: object[]) => {
  const r = categoriesSchema.safeParse(rows.map((o) => ({ ...cat, ...o })));
  return r.success ? null : r.error.issues[0].message;
};
const regMsg = (...rows: object[]) => {
  const r = regionsSchema.safeParse(rows.map((o) => ({ ...reg, ...o })));
  return r.success ? null : r.error.issues[0].message;
};

describe('regionsSchema', () => {
  it('chấp nhận dữ liệu hợp lệ', () => expect(regMsg({})).toBeNull());
  it('lptbRate > 0.5', () => expect(regMsg({ lptbRate: 0.51 })).toBe('Lệ phí trước bạ tối đa 50%'));
  it('lptbRate = 0.5 hợp lệ', () => expect(regMsg({ lptbRate: 0.5 })).toBeNull());
  it('phí âm', () => expect(regMsg({ plateFeeCar: -1 })).toBe('Phí biển số ô tô con không được âm'));
  it('phí lẻ', () => expect(regMsg({ plateFeeOther: 1.5 })).toBe('Phí biển số xe khác phải là số nguyên'));
  it('tên rỗng', () => expect(regMsg({ name: '   ' })).toBe('Tên tỉnh/thành không được để trống'));
  it('tên trùng không phân biệt hoa thường và khoảng trắng', () =>
    expect(regMsg({ name: 'Hà Nội' }, { name: ' hà nội ' })).toBe('Tên tỉnh/thành bị trùng: hà nội'));
  it('cắt khoảng trắng tên', () => {
    const r = regionsSchema.parse([{ ...reg, name: '  Hà Nội ' }]);
    expect(r[0].name).toBe('Hà Nội');
  });
});

describe('categoriesSchema', () => {
  it('chấp nhận dữ liệu hợp lệ', () => expect(catMsg({})).toBeNull());
  it('lptbFixedRate > 0.5', () => expect(catMsg({ lptbMode: 'fixed', lptbFixedRate: 0.6 })).toBe('Tỷ lệ cố định tối đa 50%'));
  it('phí âm', () => expect(catMsg({ roadFeeYear: -5 })).toBe('Phí đường bộ không được âm'));
  it('tên trùng', () => expect(catMsg({ name: 'A' }, { name: 'a' })).toBe('Tên loại xe bị trùng: a'));
  it('province với hệ số ≤ 0', () =>
    expect(catMsg({ lptbMode: 'province', lptbMultiplier: 0 })).toBe('Hệ số phải lớn hơn 0 khi tính theo tỉnh'));
  it('fixed cho phép hệ số 0', () => expect(catMsg({ lptbMode: 'fixed', lptbMultiplier: 0 })).toBeNull());
  it('hệ số > 9.99', () => expect(catMsg({ lptbMultiplier: 10 })).toBe('Hệ số tối đa 9,99'));
  it('ghi chú trống thành null', () => {
    const r = categoriesSchema.parse([{ ...cat, lptbZeroNote: '  ' }]);
    expect(r[0].lptbZeroNote).toBeNull();
  });
});
