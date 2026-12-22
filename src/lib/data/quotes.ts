import { createServerSupabase } from '@/lib/supabase/server';
import { countNewLeads } from '@/lib/data/admin';
import { monthRange, PAGE_SIZE, searchOrClause, toQuoteListRow, type QuoteFilters, type QuoteListRow } from '@/lib/quote-filters';

const LIST_COLUMNS = 'id, number, created_at, customer_name, model_name, variant_name, total_on_road, profiles!quotes_created_by_fkey(full_name)';

/** Một trang báo giá (20 dòng), mới nhất trước. RLS: nhân viên đọc hết. */
export async function listQuotes(f: QuoteFilters): Promise<{ rows: QuoteListRow[]; total: number }> {
  const supabase = await createServerSupabase();
  let query = supabase.from('quotes').select(LIST_COLUMNS, { count: 'exact' });
  const or = searchOrClause(f.q);
  if (or) query = query.or(or);
  if (f.createdBy) query = query.eq('created_by', f.createdBy);
  if (f.month) {
    const { from, to } = monthRange(f.month);
    query = query.gte('created_at', from).lt('created_at', to);
  }
  const start = (f.page - 1) * PAGE_SIZE;
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(start, start + PAGE_SIZE - 1);
  if (error) throw new Error(`Không đọc được danh sách báo giá: ${error.message}`);
  return { rows: (data ?? []).map(toQuoteListRow), total: count ?? 0 };
}

export async function getDashboard(): Promise<{ newLeads: number; recentQuotes: QuoteListRow[] }> {
  const supabase = await createServerSupabase();
  const [newLeads, recent] = await Promise.all([
    countNewLeads(),
    supabase.from('quotes').select(LIST_COLUMNS).order('created_at', { ascending: false }).limit(5),
  ]);
  if (recent.error) throw new Error(`Không đọc được báo giá gần nhất: ${recent.error.message}`);
  return { newLeads, recentQuotes: (recent.data ?? []).map(toQuoteListRow) };
}

/** Nhân viên đang hoạt động, cho bộ lọc "Người tạo". */
export async function listStaffOptions(): Promise<{ id: string; fullName: string }[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('profiles').select('id, full_name').eq('active', true).order('full_name');
  if (error) throw new Error(`Không đọc được danh sách nhân viên: ${error.message}`);
  return (data ?? []).map((p) => ({ id: String(p.id), fullName: String(p.full_name) }));
}
