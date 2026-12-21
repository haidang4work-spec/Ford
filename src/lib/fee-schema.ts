import { z } from 'zod';

const fee = (label: string) =>
  z
    .number(`${label} không hợp lệ`)
    .int(`${label} phải là số nguyên`)
    .min(0, `${label} không được âm`)
    .max(1_000_000_000_000, `${label} quá lớn`);

const rate = (max: number, message: string) =>
  z.number('Tỷ lệ không hợp lệ').min(0, 'Tỷ lệ không được âm').max(max, message);

const name = (label: string) =>
  z.string().trim().min(1, `${label} không được để trống`).max(100, `${label} tối đa 100 ký tự`);

const base = {
  id: z.string().nullable(),
  sortOrder: z.number().int(),
  needsReview: z.boolean(),
};

/** Báo lỗi tên trùng (không phân biệt hoa thường, sau khi cắt khoảng trắng). */
function rejectDuplicateNames(rows: { name: string }[], label: string, ctx: z.RefinementCtx) {
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const key = row.name.trim().toLowerCase();
    if (!key) return;
    if (seen.has(key)) {
      ctx.addIssue({ code: 'custom', path: [i, 'name'], message: `${label} bị trùng: ${row.name.trim()}` });
    }
    seen.add(key);
  });
}

const categoryRow = z
  .object({
    ...base,
    name: name('Tên loại xe'),
    lptbMode: z.enum(['province', 'fixed'], 'Cách tính lệ phí trước bạ không hợp lệ'),
    lptbMultiplier: z.number('Hệ số không hợp lệ').min(0, 'Hệ số không được âm').max(9.99, 'Hệ số tối đa 9,99'),
    lptbFixedRate: rate(0.5, 'Tỷ lệ cố định tối đa 50%'),
    lptbZeroNote: z
      .string()
      .trim()
      .max(300, 'Ghi chú tối đa 300 ký tự')
      .nullable()
      .transform((v) => (v ? v : null)),
    plateClass: z.enum(['car', 'other'], 'Loại biển số không hợp lệ'),
    civilInsuranceFee: fee('Phí bảo hiểm trách nhiệm dân sự'),
    inspectionFee: fee('Phí đăng kiểm'),
    roadFeeYear: fee('Phí đường bộ'),
  })
  .refine((r) => r.lptbMode !== 'province' || r.lptbMultiplier > 0, {
    path: ['lptbMultiplier'],
    message: 'Hệ số phải lớn hơn 0 khi tính theo tỉnh',
  });

const regionRow = z.object({
  ...base,
  name: name('Tên tỉnh/thành'),
  active: z.boolean(),
  lptbRate: rate(0.5, 'Lệ phí trước bạ tối đa 50%'),
  plateFeeCar: fee('Phí biển số ô tô con'),
  plateFeeOther: fee('Phí biển số xe khác'),
});

export const categoriesSchema = z
  .array(categoryRow)
  .max(100, 'Tối đa 100 loại xe')
  .superRefine((rows, ctx) => rejectDuplicateNames(rows, 'Tên loại xe', ctx));

export const regionsSchema = z
  .array(regionRow)
  .max(200, 'Tối đa 200 tỉnh/thành')
  .superRefine((rows, ctx) => rejectDuplicateNames(rows, 'Tên tỉnh/thành', ctx));
