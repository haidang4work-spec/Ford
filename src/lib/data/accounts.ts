import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';
import type { AccountRole } from '@/lib/account-schema';

export interface AccountRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  zalo: string | null;
  role: AccountRole;
  active: boolean;
  createdAt: string;
}

/** Danh sách tài khoản (RLS: nhân viên đọc được). Đang hoạt động trước, rồi theo họ tên. */
export async function listAccounts(): Promise<AccountRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, zalo, role, active, created_at')
    .order('active', { ascending: false })
    .order('full_name', { ascending: true });
  if (error) throw new Error(`Không đọc được danh sách tài khoản: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    email: String(r.email),
    fullName: String(r.full_name),
    phone: (r.phone as string | null) ?? null,
    zalo: (r.zalo as string | null) ?? null,
    role: r.role as AccountRole,
    active: Boolean(r.active),
    createdAt: String(r.created_at),
  }));
}
