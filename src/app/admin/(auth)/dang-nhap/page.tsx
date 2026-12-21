import { redirect } from 'next/navigation';
import { getCurrentStaff } from '@/lib/auth';
import { createServiceSupabase } from '@/lib/supabase/service';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Đăng nhập quản trị' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ loi?: string }>;
}) {
  const { loi } = await searchParams;

  // Chưa có tài khoản nào → thiết lập lần đầu.
  const { count } = await createServiceSupabase()
    .from('profiles')
    .select('id', { count: 'exact', head: true });
  if (count === 0) redirect('/admin/thiet-lap');

  if (await getCurrentStaff()) redirect('/admin');

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold text-ford">Đăng nhập quản trị</h1>
        <p className="mt-1 text-gray-600">Dành cho tư vấn viên và quản trị viên.</p>
      </div>
      {loi === 'khoa' && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Tài khoản đã bị khóa hoặc chưa được cấp quyền.
        </p>
      )}
      <LoginForm />
    </main>
  );
}
