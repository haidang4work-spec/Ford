import Link from 'next/link';
import { Button, buttonClass } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { requireStaff } from '@/lib/auth';
import { countNewLeads } from '@/lib/data/admin';
import { listLeads } from '@/lib/data/leads';
import { parseLeadFilters, type LeadFilters } from '@/lib/lead-filters';
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from '@/lib/lead-labels';
import { lastPage, PAGE_SIZE } from '@/lib/quote-filters';
import { LeadCard } from './LeadCard';

export const metadata = { title: 'Khách hàng' };

/** Khóa trên URL (tiếng Việt) ↔ bộ lọc: chỉ ghi ở đây và trong parseLeadFilters. */
function href(f: { status: LeadStatus | null; q: string }, page = 1): string {
  const p = new URLSearchParams();
  if (f.status) p.set('trang-thai', f.status);
  if (f.q) p.set('q', f.q);
  if (page > 1) p.set('trang', String(page));
  const s = p.toString();
  return s ? `/admin/khach-hang?${s}` : '/admin/khach-hang';
}

const chip = (active: boolean) =>
  `inline-flex min-h-11 items-center gap-1 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ford ${
    active ? 'border-ford bg-ford text-white' : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
  }`;

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const filters: LeadFilters = parseLeadFilters(await searchParams);
  const [{ rows, total, page }, newCount] = await Promise.all([listLeads(filters), countNewLeads()]);
  const pages = lastPage(total);
  const filtered = Boolean(filters.status || filters.q);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-gray-900">Khách hàng</h1>

      <nav aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        <Link href={href({ status: null, q: filters.q })} className={chip(filters.status === null)} aria-current={filters.status === null ? 'page' : undefined}>
          Tất cả
        </Link>
        {LEAD_STATUSES.map((s) => (
          <Link
            key={s}
            href={href({ status: s, q: filters.q })}
            className={chip(filters.status === s)}
            aria-current={filters.status === s ? 'page' : undefined}
          >
            {LEAD_STATUS_LABELS[s]}
            {s === 'new' && newCount > 0 && <span> ({newCount})</span>}
          </Link>
        ))}
      </nav>

      <form method="get" action="/admin/khach-hang" className="grid gap-3 md:grid-cols-[2fr_auto] md:items-end">
        {filters.status && <input type="hidden" name="trang-thai" value={filters.status} />}
        <Input label="Tìm tên hoặc SĐT" name="q" type="search" defaultValue={filters.q} />
        <Button type="submit">Tìm</Button>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-gray-600">
          {filtered ? 'Không tìm thấy khách phù hợp' : 'Chưa có khách nào'}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <LeadCard lead={r} />
            </li>
          ))}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <nav className="flex items-center justify-between gap-2" aria-label="Phân trang">
          {page > 1 ? (
            <Link href={href(filters, page - 1)} className={buttonClass('secondary')}>
              Trang trước
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-gray-700">
            Trang {page}/{pages}
          </span>
          {page < pages ? (
            <Link href={href(filters, page + 1)} className={buttonClass('secondary')}>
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
