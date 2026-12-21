import { z } from 'zod';
import { LEAD_NEEDS } from '@/lib/lead-labels';
import { normalizeVnPhone } from '@/lib/phone';

const optionalId = z.guid().nullable();

export const leadFormSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100, 'Họ tên tối đa 100 ký tự'),
  phone: z.string().transform((v, ctx) => {
    const phone = normalizeVnPhone(v);
    if (!phone) {
      ctx.addIssue({ code: 'custom', message: 'Số điện thoại không hợp lệ' });
      return z.NEVER;
    }
    return phone;
  }),
  modelId: optionalId,
  variantId: optionalId,
  regionId: optionalId,
  need: z.enum(LEAD_NEEDS, { error: 'Vui lòng chọn nhu cầu' }),
  note: z.string().trim().max(1000, 'Ghi chú tối đa 1000 ký tự').nullable(),
  // Ô bẫy cho bot: người thật không thấy nên luôn để trống.
  website: z.string().max(0, 'Không hợp lệ'),
});

export type LeadFormInput = z.input<typeof leadFormSchema>;
