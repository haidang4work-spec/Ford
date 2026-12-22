import { notFound } from 'next/navigation';
import { QuoteEditor } from '@/components/quote/QuoteEditor';
import { requireStaff } from '@/lib/auth';
import { getEditorCatalog, getQuote, listLeadOptions } from '@/lib/data/admin';

export const metadata = { title: 'Sửa báo giá' };

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  const [quote, catalog, leads] = await Promise.all([getQuote(id), getEditorCatalog(), listLeadOptions()]);
  if (!quote) notFound();

  return (
    <QuoteEditor
      catalog={catalog}
      // Sửa báo giá giữ tư vấn viên đã lưu, không đổi sang người đang sửa.
      consultant={quote.snapshot.consultant}
      leads={leads}
      initial={{
        defaultRegionId: staff.lastRegionId,
        from: { snapshot: quote.snapshot, mode: 'edit', leadId: quote.leadId },
      }}
      quoteId={quote.id}
    />
  );
}
