import { describe, expect, it } from 'vitest';
import { formatPercent, formatVnd, parseMoneyInput, parsePercentInput } from '@/lib/money';

describe('formatVnd', () => {
  it('ngăn nghìn bằng dấu chấm', () => {
    expect(formatVnd(1699000000)).toBe('1.699.000.000');
    expect(formatVnd(530700)).toBe('530.700');
    expect(formatVnd(0)).toBe('0');
  });
});

describe('parseMoneyInput', () => {
  it('đọc số có dấu chấm và hậu tố đ/VNĐ', () => {
    expect(parseMoneyInput('1.699.000.000')).toBe(1699000000);
    expect(parseMoneyInput('2.599.000.000 đ')).toBe(2599000000);
    expect(parseMoneyInput('2.599.000.000 VNĐ')).toBe(2599000000);
    expect(parseMoneyInput('530.700')).toBe(530700);
    expect(parseMoneyInput('0')).toBe(0);
  });
  it('đọc hậu tố số lượng', () => {
    expect(parseMoneyInput('900tr')).toBe(900000000);
    expect(parseMoneyInput('900 triệu')).toBe(900000000);
    expect(parseMoneyInput('1,5ty')).toBe(1500000000);
    expect(parseMoneyInput('1.5 tỷ')).toBe(1500000000);
    expect(parseMoneyInput('500k')).toBe(500000);
  });
  it('từ chối đầu vào sai', () => {
    expect(parseMoneyInput('')).toBeNull();
    expect(parseMoneyInput('abc')).toBeNull();
    expect(parseMoneyInput('-5')).toBeNull();
  });
});

describe('parsePercentInput / formatPercent', () => {
  it('đổi phần trăm sang tỷ lệ', () => {
    expect(parsePercentInput('12')).toBe(0.12);
    expect(parsePercentInput('1,4')).toBe(0.014);
    expect(parsePercentInput('0')).toBe(0);
    expect(parsePercentInput('101')).toBeNull();
    expect(parsePercentInput('')).toBeNull();
  });
  it('hiển thị tỷ lệ', () => {
    expect(formatPercent(0.12)).toBe('12');
    expect(formatPercent(0.014)).toBe('1,4');
  });
});
