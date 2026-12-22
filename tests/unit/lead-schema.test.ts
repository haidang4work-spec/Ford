import { describe, expect, it } from 'vitest';
import { leadFormSchema } from '@/lib/lead-schema';

const base = { fullName: 'Nguyễn An', phone: '0912345678', modelId: null, variantId: null, regionId: null, need: 'quote', note: null, website: '' };

describe('leadFormSchema', () => {
  it('từ chối SĐT sai bằng tiếng Việt', () => {
    const r = leadFormSchema.safeParse({ ...base, phone: '123' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('Số điện thoại không hợp lệ');
  });
  it('chuẩn hóa +84', () => {
    const r = leadFormSchema.safeParse({ ...base, phone: '+84 912 345 678' });
    expect(r.success && r.data.phone).toBe('0912345678');
  });
  it('từ chối khi ô bẫy có chữ', () => {
    expect(leadFormSchema.safeParse({ ...base, website: 'http://spam' }).success).toBe(false);
  });
  it('yêu cầu họ tên và nhu cầu hợp lệ', () => {
    expect(leadFormSchema.safeParse({ ...base, fullName: '  ' }).error?.issues[0].message).toBe('Vui lòng nhập họ tên');
    expect(leadFormSchema.safeParse({ ...base, need: 'x' }).success).toBe(false);
  });
});
