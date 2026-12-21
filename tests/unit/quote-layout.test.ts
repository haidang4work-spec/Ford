import { describe, expect, test } from 'vitest';
import { SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import {
  QUOTE_COLORS,
  quoteCarLine,
  quoteConsultantLine,
  quoteDealerLine,
  quoteDocInfo,
  quoteValidityLine,
  quoteVisibility,
  splitGifts,
} from '@/components/quote/theme';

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

describe('dòng chữ dùng chung cho bản xem trước và Excel', () => {
  test('số báo giá và ngày lập', () => {
    expect(quoteDocInfo(SAMPLE_SNAPSHOT)).toEqual(['Số: BG-2026-0123', 'Ngày lập: 21/12/2026']);
    expect(quoteDocInfo({ ...SAMPLE_SNAPSHOT, number: null })).toEqual(['Ngày lập: 21/12/2026']);
  });

  test('tên xe in hoa, có màu thì thêm màu', () => {
    expect(quoteCarLine(SAMPLE_SNAPSHOT)).toBe('MUSTANG MACH-E PREMIUM');
    const s = { ...SAMPLE_SNAPSHOT, car: { ...SAMPLE_SNAPSHOT.car, colorName: 'Xanh Ford' } };
    expect(quoteCarLine(s)).toBe('MUSTANG MACH-E PREMIUM – Xanh Ford');
  });

  test('tư vấn viên: bỏ phần trống', () => {
    expect(quoteConsultantLine(SAMPLE_SNAPSHOT)).toBe(
      'Tư vấn bán hàng · Nguyễn Văn A · SĐT: 0900000000 · Zalo: 0900000000',
    );
    const s = {
      ...SAMPLE_SNAPSHOT,
      consultant: { name: 'Nguyễn Văn A', title: null, phone: null, zalo: '' },
    };
    expect(quoteConsultantLine(s)).toBe('Nguyễn Văn A');
  });

  test('đại lý: bỏ phần trống', () => {
    expect(quoteDealerLine(SAMPLE_SNAPSHOT)).toBe(
      'Đại lý Ford Mẫu · 1 Đường Mẫu, TP. Hồ Chí Minh · Hotline: 1800 0000',
    );
    const s = { ...SAMPLE_SNAPSHOT, dealer: { ...SAMPLE_SNAPSHOT.dealer, address: null, hotline: null } };
    expect(quoteDealerLine(s)).toBe('Đại lý Ford Mẫu');
  });

  test('hạn hiệu lực', () => {
    expect(quoteValidityLine(SAMPLE_SNAPSHOT)).toBe('Báo giá có hiệu lực đến 28/12/2026');
  });
});
