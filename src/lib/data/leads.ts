import { createServerSupabase } from '@/lib/supabase/server';
import { leadSearchOrClause, toLeadRow, type LeadFilters, type LeadRow } from '@/lib/lead-filters';
import { clampPage, PAGE_SIZE } from '@/lib/quote-filters';

const LIST_COLUMNS = 'id, full_name, phone, need, note, status, internal_note, created_at, models(name), regions(name)';

/** Một trang khách (20 dòng), mới nhất trước. `page` trả về là trang thực sự phục vụ (kẹp vào trang cuối). */
export async function listLeads(f: LeadFilters): Promise<{ rows: LeadRow[]; total: number; page: number }> {
  const supabase = await createServerSupabase();
  const build = (head: boolean) => {
    let query = supabase.from('leads').select(LIST_COLUMNS, { count: 'exact', head });
    if (f.status) query = query.eq('status', f.status);
    const or = leadSearchOrClause(f.q);
    if (or) query = query.or(or);
    return query;
  };
  const fetchPage = (page: number) => {
    const start = (page - 1) * PAGE_SIZE;
    return build(false).order('created_at', { ascending: false }).range(start, start + PAGE_SIZE - 1);
  };

  let page = f.page;
  let res = await fetchPage(page);
  // Trang vượt quá trang cuối: PostgREST trả 416 (PGRST103) hoặc trang rỗng.
  const outOfRange = res.error?.code === 'PGRST103' || (!res.error && (res.data ?? []).length === 0 && page > 1);
  if (outOfRange) {
    const counted = await build(true);
    if (counted.error) {
      console.error('Không đếm được khách', counted.error);
      throw new Error(`Không đọc được danh sách khách: ${counted.error.message}`);
    }
    const total = counted.count ?? 0;
    page = clampPage(page, total);
    if (total === 0) return { rows: [], total: 0, page: 1 };
    res = await fetchPage(page);
  }
  if (res.error) {
    console.error('Không đọc được danh sách khách', res.error);
    throw new Error(`Không đọc được danh sách khách: ${res.error.message}`);
  }
  return { rows: (res.data ?? []).map(toLeadRow), total: res.count ?? 0, page };
}
