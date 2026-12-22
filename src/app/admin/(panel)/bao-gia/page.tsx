import Link from 'next/link';
import { Button, buttonClass, LinkButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { requireStaff } from '@/lib/auth';
import { listQuotes, listStaffOptions } from '@/lib/data/quotes';
import { formatDateVi } from '@/lib/dates';
import { formatVnd } from '@/lib/money';
import { PAGE_SIZE, parseQuoteFilters, type QuoteFilters } from '@/lib/quote-filters';
import { QuoteCard } from './_components/QuoteCard';

export const metadata = { title: 'Báo giá' };

/** Khóa trên URL (tiếng Việt) ↔ bộ lọc: chỉ ghi ở đây và trong parseQuoteFilters. */
function pageHref(f: QuoteFilters, page: number): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.createdBy) p.set('nguoi-tao', f.createdBy);
  if (f.month) p.set('thang', f.month);
  if (page > 1) p.set('trang', String(page));
  const s = p.toString();
  return s ? `/admin/bao-gia?${s}` : '/admin/bao-gia';
}

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const filters = parseQuoteFilters(await searchParams);
  const [{ rows, total }, staff] = await Promise.all([listQuotes(filters), listStaffOptions()]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(filters.q.trim() || filters.createdBy || filters.month);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Báo giá</h1>
        <LinkButton href="/admin/bao-gia/moi">Tạo báo giá</LinkButton>
      </div>

      <form method="get" action="/admin/bao-gia" className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <Input label="Tìm kiếm" name="q" type="search" defaultValue={filters.q} placeholder="Tìm số báo giá, khách, SĐT, xe" />
        <Select label="Người tạo" name="nguoi-tao" defaultValue={filters.createdBy ?? ''}>
          <option value="">Tất cả</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName}
            </option>
          ))}
        </Select>
        <Input label="Tháng" name="thang" type="month" defaultValue={filters.month ?? ''} />
        <Button type="submit">Lọc</Button>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-gray-600">
          {filtered ? 'Không tìm thấy báo giá phù hợp' : 'Chưa có báo giá nào'}
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <QuoteCard quote={r} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border border-gray-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3">Số</th>
                  <th className="px-4 py-3">Ngày</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Xe</th>
                  <th className="px-4 py-3 text-right">Lăn bánh</th>
                  <th className="px-4 py-3">Người tạo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/admin/bao-gia/${r.id}`} className="text-ford underline-offset-2 hover:underline">
                        {r.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{formatDateVi(r.createdAt)}</td>
                    <td className="px-4 py-3">{r.customerName ?? 'Quý khách hàng'}</td>
                    <td className="px-4 py-3">
                      {r.modelName} · {r.variantName}
                    </td>
                    <td className="px-4 py-3 text-right">{formatVnd(r.totalOnRoad)} đ</td>
                    <td className="px-4 py-3">{r.createdByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {total > PAGE_SIZE && (
        <nav className="flex items-center justify-between gap-2" aria-label="Phân trang">
          {filters.page > 1 ? (
            <Link href={pageHref(filters, filters.page - 1)} className={buttonClass('secondary')}>
              Trang trước
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-gray-700">
            Trang {Math.min(filters.page, pages)}/{pages}
          </span>
          {filters.page < pages ? (
            <Link href={pageHref(filters, filters.page + 1)} className={buttonClass('secondary')}>
              Trang sau
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
