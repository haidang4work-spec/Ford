import { describe, expect, it } from 'vitest';
import { settingsSchema } from '@/lib/settings-schema';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';

const valid = {
  dealerName: 'Đại lý A', hotline: null, zalo: null, address: null, logoUrl: null, bannerImageUrl: null,
  bannerTitle: null, bannerSubtitle: null, notifyEmails: ['a@b.vn'], quoteTitle: 'THƯ BÁO GIÁ',
  quoteGreeting: 'QUÝ KHÁCH HÀNG', quoteValidityDays: 7, quoteFooterNote: null, registrationServiceFee: 6_000_000,
  physicalInsuranceRate: 0.014, feeLabels: DEFAULT_FEE_LABELS,
};
const msg = (o: object) => {
  const r = settingsSchema.safeParse({ ...valid, ...o });
  return r.success ? null : r.error.issues[0].message;
};

describe('settingsSchema', () => {
  it('chấp nhận dữ liệu hợp lệ', () => expect(msg({})).toBeNull());
  it('email sai', () => expect(msg({ notifyEmails: ['x'] })).toBe('Email không hợp lệ'));
  it('hiệu lực ngoài 1–90', () => {
    expect(msg({ quoteValidityDays: 0 })).toBe('Hiệu lực tối thiểu 1 ngày');
    expect(msg({ quoteValidityDays: 91 })).toBe('Hiệu lực tối đa 90 ngày');
  });
  it('phí âm hoặc lẻ', () => {
    expect(msg({ registrationServiceFee: -1 })).toBe('Phí dịch vụ đăng ký không được âm');
    expect(msg({ registrationServiceFee: 1.5 })).toBe('Phí dịch vụ đăng ký phải là số nguyên');
  });
  it('tỷ lệ ngoài [0, 0.2]', () => expect(msg({ physicalInsuranceRate: 0.21 })).toBe('Tỷ lệ bảo hiểm vật chất tối đa 20%'));
  it('nhãn phí rỗng', () =>
    expect(msg({ feeLabels: { ...DEFAULT_FEE_LABELS, road: { label: ' ', document: '' } } })).toBe('Tên dòng phí không được để trống'));
});
