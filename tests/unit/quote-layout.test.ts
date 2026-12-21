import { describe, expect, test } from 'vitest';
import { SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import { QUOTE_COLORS, quoteVisibility, splitGifts } from '@/components/quote/theme';

describe('quoteVisibility', () => {
  test('mẫu đầy đủ hiện cả ba', () => {
    expect(quoteVisibility(SAMPLE_SNAPSHOT)).toEqual({
      discountRows: true,
      depositRows: true,
      gifts: true,
    });
  });
  test('giảm giá 0 ẩn hàng giảm giá', () => {
    const s = {
      ...SAMPLE_SNAPSHOT,
      totals: { ...SAMPLE_SNAPSHOT.totals, discount: 0 },
    };
    expect(quoteVisibility(s).discountRows).toBe(false);
  });
  test('cọc 0 ẩn hàng cọc', () => {
    const s = {
      ...SAMPLE_SNAPSHOT,
      totals: { ...SAMPLE_SNAPSHOT.totals, deposit: 0 },
    };
    expect(quoteVisibility(s).depositRows).toBe(false);
  });
  test('không có quà ẩn khối quà', () => {
    expect(quoteVisibility({ ...SAMPLE_SNAPSHOT, gifts: [] }).gifts).toBe(false);
  });
});

describe('splitGifts', () => {
  test('tách 3 TẶNG và 3 có trị giá', () => {
    const { accessories, valued } = splitGifts(SAMPLE_SNAPSHOT.gifts);
    expect(accessories).toHaveLength(3);
    expect(valued).toHaveLength(3);
  });
});

test('màu theo mẫu', () => {
  expect(QUOTE_COLORS.title).toBe('#FFF200');
});
