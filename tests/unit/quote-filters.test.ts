import { describe, expect, it } from 'vitest';
import { clampPage, lastPage, monthRange, parseQuoteFilters, sanitizeSearch, searchOrClause, toQuoteListRow } from '@/lib/quote-filters';

const ID = '123e4567-e89b-42d3-a456-426614174000';

describe('monthRange', () => {
  it('ranh giới theo giờ Việt Nam', () => {
    expect(monthRange('2026-12')).toEqual({ from: '2026-11-30T17:00:00.000Z', to: '2026-12-31T17:00:00.000Z' });
    expect(monthRange('2026-02')).toEqual({ from: '2026-01-31T17:00:00.000Z', to: '2026-02-28T17:00:00.000Z' });
  });
});

describe('parseQuoteFilters', () => {
  it('mặc định', () => {
    expect(parseQuoteFilters({})).toEqual({ q: '', createdBy: null, month: null, page: 1 });
  });
  it('trang sai → 1', () => {
    expect(parseQuoteFilters({ trang: 'abc' }).page).toBe(1);
    expect(parseQuoteFilters({ trang: '0' }).page).toBe(1);
    expect(parseQuoteFilters({ trang: '2.5' }).page).toBe(1);
    expect(parseQuoteFilters({ trang: '3' }).page).toBe(3);
  });
  it('tháng sai → null', () => {
    expect(parseQuoteFilters({ thang: '2026-13' }).month).toBeNull();
    expect(parseQuoteFilters({ thang: '2026-00' }).month).toBeNull();
    expect(parseQuoteFilters({ thang: 'abc' }).month).toBeNull();
    expect(parseQuoteFilters({ thang: '2026-12' }).month).toBe('2026-12');
  });
  it('người tạo phải là guid', () => {
    expect(parseQuoteFilters({ 'nguoi-tao': 'x' }).createdBy).toBeNull();
    expect(parseQuoteFilters({ 'nguoi-tao': ID }).createdBy).toBe(ID);
  });
  it('lấy giá trị đầu khi lặp khóa', () => {
    expect(parseQuoteFilters({ q: ['a', 'b'] }).q).toBe('a');
  });
});

describe('sanitizeSearch', () => {
  it('bỏ ký tự phá cú pháp or-filter', () => {
    expect(sanitizeSearch('Minh,created_by.eq.x')).toBe('Minhcreated_by.eq.x');
    expect(sanitizeSearch('a(b)*c%d\\e:f"g')).toBe('abcdefg');
  });
  it('gọn khoảng trắng, cắt 100 ký tự', () => {
    expect(sanitizeSearch('  anh   Minh ')).toBe('anh Minh');
    expect(sanitizeSearch('x'.repeat(150))).toHaveLength(100);
  });
  it('rỗng sau khi lọc', () => {
    expect(sanitizeSearch(' ,%() ')).toBe('');
  });
});

describe('searchOrClause', () => {
  it('không sinh thêm mệnh đề từ dấu phẩy', () => {
    const c = searchOrClause('Minh,created_by.eq.x')!;
    expect(c.split(',')).toHaveLength(4);
    expect(c).not.toContain('created_by.eq.x,');
  });
  it('rỗng → null', () => {
    expect(searchOrClause('')).toBeNull();
  });
});

describe('toQuoteListRow', () => {
  const base = {
    id: ID, number: 'BG-2026-0001', created_at: '2026-12-21T10:00:00Z', customer_name: 'Anh Minh',
    model_name: 'Ranger', variant_name: 'XLS', total_on_road: '1000', profiles: { full_name: 'Lan' },
  };
  it('ánh xạ', () => {
    expect(toQuoteListRow(base)).toEqual({
      id: ID, number: 'BG-2026-0001', createdAt: '2026-12-21T10:00:00Z', customerName: 'Anh Minh',
      modelName: 'Ranger', variantName: 'XLS', totalOnRoad: 1000, createdByName: 'Lan',
    });
  });
  it('thiếu hồ sơ → "—", khách rỗng → null, embed dạng mảng', () => {
    expect(toQuoteListRow({ ...base, profiles: null, customer_name: ' ' })).toMatchObject({ createdByName: '—', customerName: null });
    expect(toQuoteListRow({ ...base, profiles: [{ full_name: 'Hà' }] }).createdByName).toBe('Hà');
  });
});

describe('lastPage / clampPage', () => {
  it('lastPage', () => {
    expect(lastPage(0)).toBe(1);
    expect(lastPage(20)).toBe(1);
    expect(lastPage(21)).toBe(2);
    expect(lastPage(45, 20)).toBe(3);
  });
  it('clampPage kẹp vào [1, trang cuối]', () => {
    expect(clampPage(99, 45)).toBe(3);
    expect(clampPage(2, 45)).toBe(2);
    expect(clampPage(5, 0)).toBe(1);
    expect(clampPage(0, 45)).toBe(1);
  });
});
