'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { requireStaff } from '@/lib/auth';
import { normalizeVnPhone } from '@/lib/phone';
import { createServerSupabase } from '@/lib/supabase/server';

const profileSchema = z.object({
  fullName: z.string().trim().min(1, 'Nhập họ tên').max(100, 'Họ tên quá dài'),
  phone: z.string().trim(),
  zalo: z.string().trim(),
  title: z.string().trim().max(100, 'Chức danh quá dài'),
});

export async function updateProfileAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = profileSchema.safeParse({
    fullName: formData.get('fullName') ?? '',
    phone: formData.get('phone') ?? '',
    zalo: formData.get('zalo') ?? '',
    title: formData.get('title') ?? '',
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const phone = parsed.data.phone ? normalizeVnPhone(parsed.data.phone) : null;
  if (parsed.data.phone && !phone) return { ok: false, error: 'Số điện thoại không hợp lệ' };
  const zalo = parsed.data.zalo ? normalizeVnPhone(parsed.data.zalo) : null;
  if (parsed.data.zalo && !zalo) return { ok: false, error: 'Số Zalo không hợp lệ' };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      phone,
      zalo,
      title: parsed.data.title || null,
    })
    .eq('id', staff.id)
    .select('id');
  if (error) return { ok: false, error: 'Không lưu được hồ sơ. Thử lại sau.' };
  // RLS không cho sửa (ví dụ tài khoản vừa bị khóa) thì không báo lỗi mà chỉ không sửa hàng nào.
  if (!data || data.length === 0) {
    return { ok: false, error: 'Không lưu được hồ sơ: không tìm thấy hồ sơ hoặc tài khoản đã bị khóa.' };
  }

  revalidatePath('/admin/ho-so');
  return { ok: true, data: null };
}

const passwordSchema = z
  .object({
    password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Mật khẩu nhập lại không khớp', path: ['confirm'] });

export async function changePasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireStaff();
  const parsed = passwordSchema.safeParse({
    password: formData.get('password') ?? '',
    confirm: formData.get('confirm') ?? '',
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: 'Không đổi được mật khẩu. Thử lại sau.' };
  return { ok: true, data: null };
}
