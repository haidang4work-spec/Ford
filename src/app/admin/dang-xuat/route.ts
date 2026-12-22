import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

// Xóa phiên của tài khoản bị khóa rồi về trang đăng nhập (requireStaff chuyển tới đây).
export async function GET(request: NextRequest) {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL('/admin/dang-nhap?loi=khoa', request.url));
}
