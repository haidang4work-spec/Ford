import Link from 'next/link';
import { formatDateVi } from '@/lib/dates';
import { formatVnd } from '@/lib/money';
import type { QuoteListRow } from '@/lib/quote-filters';

/** Một báo giá dạng thẻ (điện thoại, tổng quan). */
export function QuoteCard({ quote }: { quote: QuoteListRow }) {
  return (
    <Link
      href={`/admin/bao-gia/${quote.id}`}
      className="flex min-h-11 flex-col gap-1 rounded-xl border border-gray-200 bg-white p-4 hover:border-ford focus-visible:outline-2 focus-visible:outline-ford"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold text-ford">{quote.number}</span>
        <span className="text-sm text-gray-500">{formatDateVi(quote.createdAt)}</span>
      </div>
      <div className="font-medium text-gray-900">{quote.customerName ?? 'Quý khách hàng'}</div>
      <div className="text-sm text-gray-700">
        {quote.modelName} · {quote.variantName}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-gray-900">{formatVnd(quote.totalOnRoad)} đ</span>
        <span className="text-sm text-gray-500">{quote.createdByName}</span>
      </div>
    </Link>
  );
}
