import { z } from 'zod';
import { normalizeVnPhone } from '@/lib/phone';

export const ACCOUNT_ROLES = ['admin', 'sales'] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const GENERIC_DB_ERROR = 'Không lưu được. Thử lại sau.';

const optionalPhone = (message: string) =>
  z
    .string()
    .trim()
    .nullable()
    .transform((v, ctx) => {
      if (!v) return null;
      const phone = normalizeVnPhone(v);
      if (!phone) ctx.addIssue({ code: 'custom', message });
      return phone;
    });

const password = z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự');
const accountId = z.guid('Mã tài khoản không hợp lệ');
const role = z.enum(ACCOUNT_ROLES, 'Vai trò không hợp lệ');

export const createAccountSchema = z.object({
  fullName: z.string().trim().min(1, 'Nhập họ tên'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Nhập email')
    .pipe(z.email('Email không hợp lệ')),
  password,
  phone: optionalPhone('Số điện thoại không hợp lệ'),
  zalo: optionalPhone('Số Zalo không hợp lệ'),
  role,
});
export type CreateAccountInput = z.input<typeof createAccountSchema>;

export const resetPasswordSchema = z.object({ id: accountId, password });
export const accountRoleSchema = z.object({ id: accountId, role });
export const accountActiveSchema = z.object({ id: accountId, active: z.boolean() });

/**
 * Lỗi từ CSDL → câu hiển thị. Hai trigger của profiles (P0001 keep_admin, 42501 protect_columns)
 * đã có câu tiếng Việt nên giữ nguyên văn; lỗi khác chỉ báo chung.
 */
export function mapAccountDbError(err: { code?: string; message: string }): string {
  console.error('account db error', err);
  if (err.code === 'P0001' || err.code === '42501') return err.message;
  return GENERIC_DB_ERROR;
}

/**
 * Quyết định khi đổi trạng thái khóa. Đã đúng giá trị thì không ghi profiles (chỉ đồng bộ lại auth)
 * và không bao giờ hoàn tác; ngược lại nếu cấm auth lỗi thì hoàn về giá trị cũ đã đọc.
 */
export function planActiveChange(
  current: boolean,
  requested: boolean,
): { writeProfile: boolean; revertTo: boolean | null } {
  if (current === requested) return { writeProfile: false, revertTo: null };
  return { writeProfile: true, revertTo: current };
}
