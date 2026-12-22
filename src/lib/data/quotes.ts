import { createServerSupabase } from '@/lib/supabase/server';
import { countNewLeads } from '@/lib/data/admin';
import { clampPage, monthRange, PAGE_SIZE, searchOrClause, toQuoteListRow, type QuoteFilters, type QuoteListRow } from '@/lib/quote-filters';

const LIST_COLUMNS = 'id, number, created_at, customer_name, model_name, variant_name, total_on_road, profiles!quotes_created_by_fkey(full_name)';

/** Một trang báo giá (20 dòng), mới nhất trước. `page` trả về là trang thực sự phục vụ (kẹp vào trang cuối). */
export async function listQuotes(f: QuoteFilters): Promise<{ rows: QuoteListRow[]; total: number; page: number }> {
  const supabase = await createServerSupabase();
  const build = (head: boolean) => {
    let query = supabase.from('quotes').select(LIST_COLUMNS, { count: 'exact', head });
    const or = searchOrClause(f.q);
    if (or) query = query.or(or);
    if (f.createdBy) query = query.eq('created_by', f.createdBy);
    if (f.month) {
      const { from, to } = monthRange(f.month);
      query = query.gte('created_at', from).lt('created_at', to);
    }
    return query;
  };
  const fetchPage = (page: number) => {
    const start = (page - 1) * PAGE_SIZE;
    return build(false).order('created_at', { ascending: false }).range(start, start + PAGE_SIZE - 1);
  };

  let page = f.page;
  let res = await fetchPage(page);
  // Trang vượt quá trang cuối (liên kết cũ sau khi xóa): PostgREST trả 416 (PGRST103) hoặc trang rỗng.
  const outOfRange = res.error?.code === 'PGRST103' || (!res.error && (res.data ?? []).length === 0 && page > 1);
  if (outOfRange) {
    const counted = await build(true);
    if (counted.error) {
      console.error('Không đếm được báo giá', counted.error);
      throw new Error(`Không đọc được danh sách báo giá: ${counted.error.message}`);
    }
    const total = counted.count ?? 0;
    page = clampPage(page, total);
    if (total === 0) return { rows: [], total: 0, page: 1 };
    res = await fetchPage(page);
  }
  if (res.error) {
    console.error('Không đọc được danh sách báo giá', res.error);
    throw new Error(`Không đọc được danh sách báo giá: ${res.error.message}`);
  }
  return { rows: (res.data ?? []).map(toQuoteListRow), total: res.count ?? 0, page };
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
