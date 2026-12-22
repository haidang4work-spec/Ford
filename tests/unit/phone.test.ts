import { describe, expect, it } from 'vitest';
import { normalizeVnPhone, telLink, zaloLink } from '@/lib/phone';

describe('phone', () => {
  it('chuẩn hóa số hợp lệ', () => {
    expect(normalizeVnPhone('0912 345 678')).toBe('0912345678');
    expect(normalizeVnPhone('+84 912 345 678')).toBe('0912345678');
    expect(normalizeVnPhone('84912345678')).toBe('0912345678');
    expect(normalizeVnPhone('02838123456')).toBe('02838123456');
  });
  it('từ chối số sai', () => {
    expect(normalizeVnPhone('091234567')).toBeNull();
    expect(normalizeVnPhone('0123456789')).toBeNull();
  });
  it('tạo liên kết', () => {
    expect(zaloLink('0912345678')).toBe('https://zalo.me/0912345678');
    expect(telLink('0912345678')).toBe('tel:0912345678');
  });
});
