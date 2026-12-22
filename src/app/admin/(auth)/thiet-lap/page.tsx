import { LinkButton } from '@/components/ui/Button';
import { createServiceSupabase } from '@/lib/supabase/service';
import { SetupForm } from './SetupForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Thiết lập lần đầu' };

export default async function SetupPage() {
  const { count } = await createServiceSupabase()
    .from('profiles')
    .select('id', { count: 'exact', head: true });
  const done = count !== 0;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-8">
      {done ? (
        <>
          <h1 className="text-2xl font-bold text-ford">Đã thiết lập</h1>
          <p className="text-gray-600">Hệ thống đã có tài khoản quản trị. Hãy đăng nhập để tiếp tục.</p>
          <LinkButton href="/admin/dang-nhap">Đến trang đăng nhập</LinkButton>
        </>
      ) : (
        <>
          <div>
            <h1 className="text-2xl font-bold text-ford">Thiết lập lần đầu</h1>
            <p className="mt-1 text-gray-600">Tạo tài khoản quản trị đầu tiên cho hệ thống.</p>
          </div>
          <SetupForm />
        </>
      )}
    </main>
  );
}
