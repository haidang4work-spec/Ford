'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import {
  GENERIC_DB_ERROR,
  accountActiveSchema,
  accountRoleSchema,
  createAccountSchema,
  mapAccountDbError,
  planActiveChange,
  resetPasswordSchema,
  type AccountRole,
  type CreateAccountInput,
} from '@/lib/account-schema';
import { requireAdmin } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { createServiceSupabase } from '@/lib/supabase/service';

const NOT_FOUND = 'Không tìm thấy tài khoản';
const BAN_FOREVER = '876000h';

const firstIssue = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? 'Dữ liệu không hợp lệ';

function isEmailTaken(err: { code?: string; status?: number; message: string }): boolean {
  return err.code === 'email_exists' || (err.status === 422 && /already/i.test(err.message));
}

function revalidateAccounts(): void {
  revalidatePath('/admin/tai-khoan');
  revalidatePath('/admin', 'layout'); // thanh điều hướng phụ thuộc vai trò
}

export async function createAccount(input: CreateAccountInput): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  const parsed = createAccountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { email, password, fullName, phone, zalo, role } = parsed.data;

  const service = createServiceSupabase();
  const { data: created, error: createError } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    if (createError && isEmailTaken(createError)) return { ok: false, error: 'Email này đã có tài khoản' };
    console.error('createUser failed', createError);
    return { ok: false, error: 'Không tạo được tài khoản. Thử lại sau.' };
  }

  const id = created.user.id;
  const { error: profileError } = await service
    .from('profiles')
    .insert({ id, email, full_name: fullName, phone, zalo, role, active: true });
  if (profileError) {
    console.error('profile insert failed', profileError);
    const { error: rollbackError } = await service.auth.admin.deleteUser(id);
    if (rollbackError) console.error('rollback deleteUser failed', rollbackError);
    return { ok: false, error: 'Không tạo được hồ sơ tài khoản. Thử lại sau.' };
  }

  revalidatePath('/admin/tai-khoan');
  return { ok: true, data: { id } };
}

export async function resetPassword(id: string, password: string): Promise<ActionResult> {
  await requireAdmin();
  const parsed = resetPasswordSchema.safeParse({ id, password });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const service = createServiceSupabase();
  const { error } = await service.auth.admin.updateUserById(parsed.data.id, { password: parsed.data.password });
  if (error) {
    console.error('updateUserById (password) failed', error);
    return { ok: false, error: error.status === 404 ? NOT_FOUND : 'Không đổi được mật khẩu. Thử lại sau.' };
  }
  return { ok: true, data: null };
}

export async function setAccountRole(id: string, role: AccountRole): Promise<ActionResult> {
  await requireAdmin();
  const parsed = accountRoleSchema.safeParse({ id, role });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .update({ role: parsed.data.role })
    .eq('id', parsed.data.id)
    .select('id');
  if (error) return { ok: false, error: mapAccountDbError(error) };
  if (!data || data.length === 0) return { ok: false, error: NOT_FOUND };

  revalidateAccounts();
  return { ok: true, data: null };
}

/**
 * Khóa/mở khóa. Ghi profiles trước (bằng phiên của quản trị) để trigger keep_admin có thể từ chối
 * trước khi đụng tới auth; rồi mới cấm/bỏ cấm đăng nhập. Cấm lỗi thì hoàn lại profiles.
 */
export async function setAccountActive(id: string, active: boolean): Promise<ActionResult> {
  await requireAdmin();
  const parsed = accountActiveSchema.safeParse({ id, active });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createServerSupabase();
  const { data: current, error: readError } = await supabase
    .from('profiles')
    .select('active')
    .eq('id', parsed.data.id)
    .maybeSingle();
  if (readError) return { ok: false, error: mapAccountDbError(readError) };
  if (!current) return { ok: false, error: NOT_FOUND };

  const plan = planActiveChange(Boolean(current.active), parsed.data.active);
  if (plan.writeProfile) {
    const { data, error } = await supabase
      .from('profiles')
      .update({ active: parsed.data.active })
      .eq('id', parsed.data.id)
      .select('id');
    if (error) return { ok: false, error: mapAccountDbError(error) };
    if (!data || data.length === 0) return { ok: false, error: NOT_FOUND };
  }

  const service = createServiceSupabase();
  const { error: banError } = await service.auth.admin.updateUserById(parsed.data.id, {
    ban_duration: parsed.data.active ? 'none' : BAN_FOREVER,
  });
  if (banError) {
    console.error('updateUserById (ban) failed', banError);
    if (plan.revertTo !== null) {
      // Hoàn lại bằng service_role: nếu vừa tự khóa mình thì phiên admin đã mất quyền ghi.
      const { error: revertError } = await service
        .from('profiles')
        .update({ active: plan.revertTo })
        .eq('id', parsed.data.id);
      if (revertError) console.error('revert profiles.active failed', revertError);
    }
    revalidateAccounts();
    return { ok: false, error: GENERIC_DB_ERROR };
  }

  revalidateAccounts();
  return { ok: true, data: null };
}
