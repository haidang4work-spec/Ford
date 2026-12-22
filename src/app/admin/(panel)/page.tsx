import Link from 'next/link';
import { LinkButton } from '@/components/ui/Button';
import { requireStaff } from '@/lib/auth';
import { getDashboard } from '@/lib/data/quotes';
import { QuoteCard } from './bao-gia/_components/QuoteCard';

export const metadata = { title: 'Tổng quan' };

export default async function AdminHomePage() {
  await requireStaff();
  const { newLeads, recentQuotes } = await getDashboard();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Tổng quan</h1>
      <LinkButton href="/admin/bao-gia/moi" className="min-h-16 text-xl">
        Tạo báo giá
      </LinkButton>

      <Link
        href="/admin/khach-hang?trang-thai=new"
        className="flex min-h-11 items-center justify-between rounded-xl border border-gray-200 bg-white p-4 hover:border-ford"
      >
        <span className="font-semibold text-gray-900">Khách mới</span>
        <span className="text-3xl font-bold text-ford">{newLeads}</span>
      </Link>

      <section className="flex flex-col gap-3" aria-labelledby="recent-quotes">
        <div className="flex items-center justify-between gap-2">
          <h2 id="recent-quotes" className="text-lg font-bold text-gray-900">
            Báo giá gần nhất
          </h2>
          <Link href="/admin/bao-gia" className="inline-flex min-h-11 items-center font-semibold text-ford">
            Xem tất cả
          </Link>
        </div>
        {recentQuotes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-gray-600">Chưa có báo giá nào</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {recentQuotes.map((q) => (
              <li key={q.id}>
                <QuoteCard quote={q} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
