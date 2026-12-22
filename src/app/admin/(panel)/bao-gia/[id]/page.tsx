import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { getQuote } from '@/lib/data/admin';
import { formatDateVi } from '@/lib/dates';
import { QuoteView } from './QuoteView';

export const metadata = { title: 'Báo giá' };

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  const quote = await getQuote(id);
  if (!quote) notFound();
  const { snapshot } = quote;
  const canDelete = staff.role === 'admin' || staff.id === quote.createdBy;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{snapshot.number ?? 'Báo giá'}</h1>
        <p className="text-sm text-gray-600">Ngày lập {formatDateVi(snapshot.createdAt)}</p>
      </div>
      <QuoteView id={quote.id} snapshot={snapshot} canDelete={canDelete} />
    </div>
  );
}
