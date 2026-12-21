import { z } from 'zod';

export interface GiftForm {
  id: string | null;
  name: string;
  kind: 'accessory' | 'valued';
  defaultValue: number | null;
  active: boolean;
  modelIds: string[];
}

export const giftFormSchema = z
  .object({
    id: z.guid('Mã quà tặng không hợp lệ').nullable(),
    name: z.string().trim().min(1, 'Tên quà tặng không được để trống').max(200, 'Tên quà tặng tối đa 200 ký tự'),
    kind: z.enum(['accessory', 'valued'], 'Loại quà tặng không hợp lệ'),
    defaultValue: z
      .number('Giá trị không hợp lệ')
      .int('Giá trị phải là số nguyên')
      .max(1_000_000_000_000, 'Giá trị quá lớn')
      .nullable(),
    active: z.boolean(),
    modelIds: z
      .array(z.guid('Mã dòng xe không hợp lệ'))
      .max(500, 'Chọn quá nhiều dòng xe')
      .transform((ids) => [...new Set(ids)]),
  })
  .superRefine((g, ctx) => {
    if (g.kind === 'valued') {
      if (g.defaultValue === null || g.defaultValue <= 0) {
        ctx.addIssue({ code: 'custom', path: ['defaultValue'], message: 'Ưu đãi có giá trị phải có giá trị lớn hơn 0' });
      }
    } else if (g.defaultValue !== null) {
      ctx.addIssue({ code: 'custom', path: ['defaultValue'], message: 'Quà tặng kèm không ghi giá' });
    }
  });
