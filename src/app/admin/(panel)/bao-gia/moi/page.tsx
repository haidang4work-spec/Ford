import { QuoteEditor } from '@/components/quote/QuoteEditor';
import type { EditorInit } from '@/components/quote/editor-state';
import { requireStaff } from '@/lib/auth';
import { getEditorCatalog, getLeadOption, getQuote, listLeadOptions } from '@/lib/data/admin';

export const metadata = { title: 'Tạo báo giá' };

const param = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : null);

/** Tạo báo giá. `?lead=<id>`: điền sẵn từ khách. `?from=<quoteId>`: nhân bản báo giá đó. Id không có thì bỏ qua. */
export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireStaff();
  const query = await searchParams;
  const leadId = param(query.lead);
  const fromId = param(query.from);

  const [catalog, leads, lead, source] = await Promise.all([
    getEditorCatalog(),
    listLeadOptions(),
    leadId ? getLeadOption(leadId) : null,
    fromId ? getQuote(fromId) : null,
  ]);

  const initial: EditorInit = {
    defaultRegionId: staff.lastRegionId,
    prefill: lead
      ? {
          leadId: lead.id,
          name: lead.fullName,
          phone: lead.phone,
          modelId: lead.modelId,
          variantId: lead.variantId,
          regionId: lead.regionId,
        }
      : undefined,
    from: source ? { snapshot: source.snapshot, mode: 'duplicate', leadId: null } : undefined,
  };

  return (
    <QuoteEditor
      catalog={catalog}
      consultant={{ name: staff.fullName, phone: staff.phone, zalo: staff.zalo, title: staff.title }}
      leads={lead && !leads.some((l) => l.id === lead.id) ? [lead, ...leads] : leads}
      initial={initial}
      quoteId={null}
    />
  );
}
