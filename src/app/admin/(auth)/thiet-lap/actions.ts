'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { normalizeVnPhone } from '@/lib/phone';
import { createServerSupabase } from '@/lib/supabase/server';
import { createServiceSupabase } from '@/lib/supabase/service';

const setupSchema = z.object({
  fullName: z.string().trim().min(1, 'Nhập họ tên'),
  email: z.string().trim().min(1, 'Nhập email').pipe(z.email('Email không hợp lệ')),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
  phone: z.string().trim().optional(),
});

export async function setupAdminAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = setupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    phone: formData.get('phone') || undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { fullName, email, password, phone } = parsed.data;

  let phoneNormalized: string | null = null;
  if (phone) {
    phoneNormalized = normalizeVnPhone(phone);
    if (!phoneNormalized) return { ok: false, error: 'Số điện thoại không hợp lệ' };
  }

  const service = createServiceSupabase();
  const { count, error: countError } = await service
    .from('profiles')
    .select('id', { count: 'exact', head: true });
  if (countError) return { ok: false, error: 'Không kiểm tra được trạng thái hệ thống. Thử lại sau.' };
  if (count !== 0) return { ok: false, error: 'Đã thiết lập' };

  const { data: created, error: createError } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    return { ok: false, error: 'Không tạo được tài khoản. Email có thể đã được dùng.' };
  }

  const { error: profileError } = await service.from('profiles').insert({
    id: created.user.id,
    email,
    full_name: fullName,
    phone: phoneNormalized,
    role: 'admin',
    active: true,
  });
  if (profileError) {
    await service.auth.admin.deleteUser(created.user.id);
    return { ok: false, error: 'Không tạo được hồ sơ quản trị. Thử lại sau.' };
  }

  const supabase = await createServerSupabase();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) redirect('/admin/dang-nhap');
  redirect('/admin');
}
