import { z } from 'zod';
import { FEE_KEYS } from '@/lib/quote/types';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự`)
    .nullable()
    .transform((v) => (v ? v : null));

const feeLabel = z.object({
  label: z.string().trim().min(1, 'Tên dòng phí không được để trống').max(100, 'Tên dòng phí tối đa 100 ký tự'),
  document: z.string().trim().max(100, 'Chứng từ tối đa 100 ký tự'),
});

export const settingsSchema = z.object({
  dealerName: z.string().trim().min(1, 'Vui lòng nhập tên đại lý').max(100, 'Tên đại lý tối đa 100 ký tự'),
  hotline: optionalText(30),
  zalo: optionalText(30),
  address: optionalText(300),
  logoUrl: optionalText(1000),
  bannerImageUrl: optionalText(1000),
  bannerTitle: optionalText(150),
  bannerSubtitle: optionalText(300),
  notifyEmails: z.array(z.email('Email không hợp lệ').max(200)).max(20, 'Tối đa 20 email'),
  quoteTitle: z.string().trim().min(1, 'Vui lòng nhập tiêu đề báo giá').max(100, 'Tiêu đề tối đa 100 ký tự'),
  quoteGreeting: z.string().trim().min(1, 'Vui lòng nhập lời chào').max(100, 'Lời chào tối đa 100 ký tự'),
  quoteValidityDays: z
    .number('Số ngày hiệu lực không hợp lệ')
    .int('Số ngày hiệu lực phải là số nguyên')
    .min(1, 'Hiệu lực tối thiểu 1 ngày')
    .max(90, 'Hiệu lực tối đa 90 ngày'),
  quoteFooterNote: optionalText(500),
  registrationServiceFee: z
    .number('Phí dịch vụ đăng ký không hợp lệ')
    .int('Phí dịch vụ đăng ký phải là số nguyên')
    .min(0, 'Phí dịch vụ đăng ký không được âm')
    .max(1_000_000_000, 'Phí dịch vụ đăng ký quá lớn'),
  physicalInsuranceRate: z
    .number('Tỷ lệ bảo hiểm vật chất không hợp lệ')
    .min(0, 'Tỷ lệ bảo hiểm vật chất không được âm')
    .max(0.2, 'Tỷ lệ bảo hiểm vật chất tối đa 20%'),
  feeLabels: z.object(Object.fromEntries(FEE_KEYS.map((k) => [k, feeLabel])) as Record<(typeof FEE_KEYS)[number], typeof feeLabel>),
});
