import { describe, expect, test } from 'vitest';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import {
  autoFeeAmounts,
  computeQuote,
  registrationTaxBasisPoints,
  validateGifts,
  validateQuoteInput,
} from '@/lib/quote/calc';
import { SAMPLE_MACH_E_INPUT } from '@/lib/quote/fixtures';
import { FEE_KEYS, type FeeContext, type QuoteInput } from '@/lib/quote/types';

const S = SAMPLE_MACH_E_INPUT;

function withFees(patch: Partial<FeeContext>, rest: Partial<QuoteInput> = {}): QuoteInput {
  return { ...S, ...rest, fees: { ...S.fees, ...patch } };
}

const petrolHanoi = withFees(
  {
    category: { ...S.fees.category, lptbMode: 'province', lptbMultiplier: 1, lptbZeroNote: null },
    region: { ...S.fees.region, lptbRate: 0.12 },
    lptbBasePrice: 1_545_000_000,
  },
  { listPrice: 1_545_000_000, discount: 0 },
);

describe('computeQuote', () => {
  test('mẫu Mach-E khớp từng đồng', () => {
    const { lines, totals } = computeQuote(S, DEFAULT_FEE_LABELS);
    expect(totals).toEqual({
      listPrice: 2599000000,
      discount: 900000000,
      specialPrice: 1699000000,
      feesTotal: 22180700,
      onRoad: 1721180700,
      deposit: 50000000,
      remaining: 1671180700,
    });
    expect(lines.map((l) => l.key)).toEqual([...FEE_KEYS]);
    expect(lines.map((l) => l.amount)).toEqual([0, 14000000, 530700, 90000, null, 1560000, 6000000]);
    expect(lines[0].document).toBe('Thuế trước bạ xe điện 0%');
    expect(lines[0].label).toBe('Thuế trước bạ');
  });

  test('xe xăng Hà Nội 12%', () => {
    const { lines } = computeQuote(petrolHanoi, DEFAULT_FEE_LABELS);
    expect(lines[0].amount).toBe(185_400_000);
    expect(lines[0].document).toBe('Biên lai lệ phí trước bạ');
  });

  test('bán tải: 60% mức tỉnh', () => {
    const input = withFees({
      category: { ...S.fees.category, lptbMode: 'province', lptbMultiplier: 0.6, lptbZeroNote: null },
      region: { ...S.fees.region, lptbRate: 0.12 },
      lptbBasePrice: 1_000_000_000,
    });
    expect(registrationTaxBasisPoints(input.fees)).toBe(720);
    expect(computeQuote(input, DEFAULT_FEE_LABELS).lines[0].amount).toBe(72_000_000);
  });

  test('lptbFixedRate bị bỏ qua ở chế độ tỉnh, lptbMultiplier bị bỏ qua ở chế độ cố định', () => {
    const province = withFees({
      category: { ...S.fees.category, lptbMode: 'province', lptbMultiplier: 1, lptbFixedRate: 0.5 },
    });
    expect(registrationTaxBasisPoints(province.fees)).toBe(1000);
    const fixed = withFees({
      category: { ...S.fees.category, lptbMode: 'fixed', lptbFixedRate: 0.02, lptbMultiplier: 0.6 },
    });
    expect(registrationTaxBasisPoints(fixed.fees)).toBe(200);
  });

  test('xe 16 chỗ: cố định 2%, biển số loại "other"', () => {
    const input = withFees({
      category: {
        ...S.fees.category,
        lptbMode: 'fixed',
        lptbFixedRate: 0.02,
        lptbZeroNote: null,
        plateClass: 'other',
      },
      lptbBasePrice: 1_000_000_000,
    });
    const { lines } = computeQuote(input, DEFAULT_FEE_LABELS);
    expect(lines[0].amount).toBe(20_000_000);
    expect(lines[1].amount).toBe(500_000);
  });

  test('sửa tay một dòng', () => {
    const { lines, totals } = computeQuote({ ...S, overrides: { plate: 1_000_000 } }, DEFAULT_FEE_LABELS);
    const plate = lines[1];
    expect(plate.amount).toBe(1_000_000);
    expect(plate.autoAmount).toBe(14_000_000);
    expect(plate.overridden).toBe(true);
    expect(lines[0].overridden).toBe(false);
    expect(totals.feesTotal).toBe(9_180_700);
  });

  test('BH vật chất bật: Giá ưu đãi × tỷ lệ', () => {
    const input = withFees({ physicalInsurance: { enabled: true, rate: 0.014 } });
    const { lines, totals } = computeQuote(input, DEFAULT_FEE_LABELS);
    expect(lines[4].amount).toBe(23_786_000);
    expect(lines[4].autoAmount).toBe(23_786_000);
    expect(totals.feesTotal).toBe(22_180_700 + 23_786_000);
  });

  test('BH vật chất tắt thì bỏ qua số sửa tay', () => {
    const { lines, totals } = computeQuote(
      { ...S, overrides: { physical_insurance: 5_000_000 } },
      DEFAULT_FEE_LABELS,
    );
    expect(lines[4].amount).toBeNull();
    expect(lines[4].autoAmount).toBeNull();
    expect(lines[4].overridden).toBe(false);
    expect(totals.feesTotal).toBe(22_180_700);
  });

  test('cọc 0 → còn lại = lăn bánh', () => {
    const { totals } = computeQuote({ ...S, deposit: 0 }, DEFAULT_FEE_LABELS);
    expect(totals.remaining).toBe(totals.onRoad);
  });
});

describe('autoFeeAmounts', () => {
  test('trả null cho BH vật chất khi tắt', () => {
    const a = autoFeeAmounts(S.fees, 1_699_000_000);
    expect(a.physical_insurance).toBeNull();
    expect(a.registration_tax).toBe(0);
    expect(a.road).toBe(1_560_000);
  });
});

describe('validateQuoteInput', () => {
  test('hợp lệ', () => {
    expect(validateQuoteInput(S)).toEqual([]);
  });
  test('các lỗi', () => {
    expect(validateQuoteInput({ ...S, discount: 3_000_000_000 })).toContain('Giảm giá không được lớn hơn giá xe');
    expect(validateQuoteInput({ ...S, listPrice: 0 })).toContain('Giá xe phải lớn hơn 0');
    expect(validateQuoteInput({ ...S, discount: -1 })).toContain('Giảm giá không được âm');
    expect(validateQuoteInput({ ...S, deposit: 2_000_000_000 })).toContain('Tiền cọc không được lớn hơn giá lăn bánh');
    expect(validateQuoteInput({ ...S, overrides: { plate: -5 } })).toContain('Chi phí không được âm');
    expect(validateQuoteInput({ ...S, deposit: 1.5 })).toContain('Số tiền phải là số nguyên');
  });
  test('không trùng thông báo', () => {
    const errors = validateQuoteInput({ ...S, overrides: { plate: -5, road: -7, service: 1.5, inspection: 2.5 } });
    expect([...errors].sort()).toEqual(['Chi phí không được âm', 'Số tiền phải là số nguyên'].sort());
  });
  test('cọc âm', () => {
    expect(validateQuoteInput({ ...S, deposit: -1 })).toContain('Tiền cọc không được âm');
  });
});

describe('validateGifts', () => {
  test('quà có trị giá phải nhập trị giá (để trống thì báo giá in "TRỊ GIÁ 0")', () => {
    expect(
      validateGifts([
        { name: 'Bao da tay lái', kind: 'accessory', value: null },
        { name: 'Miễn phí 5 năm sạc pin', kind: 'valued', value: 50_000_000 },
      ]),
    ).toEqual([]);
    expect(validateGifts([])).toEqual([]);
    expect(
      validateGifts([
        { name: 'Miễn phí 5 năm sạc pin', kind: 'valued', value: null },
        { name: 'Thảm sàn', kind: 'valued', value: 0 },
        { name: 'Bao da tay lái', kind: 'accessory', value: null },
        { name: 'Miễn phí 5 năm sạc pin', kind: 'valued', value: null },
      ]),
    ).toEqual(['Nhập trị giá cho quà Miễn phí 5 năm sạc pin', 'Nhập trị giá cho quà Thảm sàn']);
  });
});
