import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseEnv } from '@/lib/supabase/env';

const OPEN_PATHS = ['/admin/dang-nhap', '/admin/thiet-lap'];

/** Làm mới phiên đăng nhập cho /admin; chưa đăng nhập thì chuyển tới trang đăng nhập. */
export async function proxy(request: NextRequest) {
  const { url, anonKey } = supabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isOpen = OPEN_PATHS.some((p) => path === p || path.startsWith(p + '/'));

  if (!data.user && !isOpen) {
    const redirect = NextResponse.redirect(new URL('/admin/dang-nhap', request.url));
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: '/admin/:path*',
};
