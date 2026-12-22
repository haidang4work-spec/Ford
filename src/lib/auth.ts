import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';

export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  zalo: string | null;
  title: string | null;
  role: 'admin' | 'sales';
  active: boolean;
  lastRegionId: string | null;
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  zalo: string | null;
  title: string | null;
  role: 'admin' | 'sales';
  active: boolean;
  last_region_id: string | null;
}

/** Hồ sơ nhân viên đang đăng nhập. Chưa đăng nhập, bị khóa hoặc chưa có hồ sơ → null. */
export async function getCurrentStaff(): Promise<StaffProfile | null> {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  // RLS: tài khoản bị khóa không đọc được cả hồ sơ của chính mình → không có hàng.
  const { data } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, zalo, title, role, active, last_region_id')
    .eq('id', auth.user.id)
    .maybeSingle<ProfileRow>();
  if (!data || !data.active) return null;
  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name,
    phone: data.phone,
    zalo: data.zalo,
    title: data.title,
    role: data.role,
    active: data.active,
    lastRegionId: data.last_region_id,
  };
}

/**
 * Bắt buộc là nhân viên đang hoạt động.
 * Chưa đăng nhập → trang đăng nhập. Đã đăng nhập nhưng bị khóa/chưa cấp quyền → route
 * /admin/dang-xuat xóa phiên (Server Component không ghi được cookie) rồi về đăng nhập với ?loi=khoa.
 */
export async function requireStaff(): Promise<StaffProfile> {
  const staff = await getCurrentStaff();
  if (staff) return staff;
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect('/admin/dang-xuat?loi=khoa');
  redirect('/admin/dang-nhap');
}

export async function requireAdmin(): Promise<StaffProfile> {
  const staff = await requireStaff();
  if (staff.role !== 'admin') redirect('/admin');
  return staff;
}
