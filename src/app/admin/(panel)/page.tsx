import { LinkButton } from '@/components/ui/Button';

export const metadata = { title: 'Tổng quan' };

// Giữ chỗ: Task 17 thay bằng trang tổng quan đầy đủ.
export default function AdminHomePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Tổng quan</h1>
      <LinkButton href="/admin/bao-gia/moi" className="min-h-16 text-xl">
        Tạo báo giá
      </LinkButton>
    </div>
  );
}
