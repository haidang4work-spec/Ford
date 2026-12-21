import { describe, expect, it } from 'vitest';
import { commitMoneyText, commitPercentText } from '@/lib/money-input';

describe('commitMoneyText', () => {
  it('hiểu gõ tắt', () => {
    expect(commitMoneyText('900tr', 5)).toEqual({ value: 900_000_000, error: null });
  });
  it('rỗng → null, không lỗi', () => {
    expect(commitMoneyText('  ', 5)).toEqual({ value: null, error: null });
  });
  it('sai → giữ giá trị cũ và báo lỗi', () => {
    expect(commitMoneyText('abc', 5)).toEqual({ value: 5, error: 'Số tiền không hợp lệ' });
  });
});

describe('commitPercentText', () => {
  it('đọc phần trăm', () => {
    expect(commitPercentText('1,4', 0.1)).toEqual({ value: 0.014, error: null });
  });
  it('sai hoặc rỗng → giữ giá trị cũ và báo lỗi', () => {
    expect(commitPercentText('abc', 0.1)).toEqual({ value: 0.1, error: 'Tỷ lệ không hợp lệ' });
    expect(commitPercentText('', 0.1)).toEqual({ value: 0.1, error: 'Tỷ lệ không hợp lệ' });
  });
});
