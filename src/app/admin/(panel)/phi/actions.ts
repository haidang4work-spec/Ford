'use server';

import { requireAdmin } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { revalidatePublic } from '@/lib/revalidate';
import { categoriesSchema, regionsSchema } from '@/lib/fee-schema';
import type { ActionResult } from '@/lib/action-result';
import { fetchCategories, fetchRegions, type CategoryRow, type RegionRow } from '@/lib/data/admin';

type Db = Awaited<ReturnType<typeof createServerSupabase>>;
type Table = 'vehicle_categories' | 'regions';
type DbRow = Record<string, unknown>;

const GENERIC_ERROR = 'Không lưu được. Vui lòng thử lại.';

/**
 * Xóa hàng bị bỏ, rồi thêm hàng mới (không gửi khóa `id`) và upsert hàng cũ.
 * Thứ tự sắp xếp = vị trí trong danh sách.
 */
async function syncTable(
  supabase: Db,
  table: Table,
  rows: { id: string | null }[],
  toDb: (row: never, index: number) => DbRow,
  fkMessage: string,
): Promise<ActionResult> {
  const { data: existing, error: readError } = await supabase.from(table).select('id');
  if (readError) return { ok: false, error: GENERIC_ERROR };

  const keep = new Set(rows.map((r) => r.id).filter((id): id is string => id !== null));
  const removed = (existing ?? []).map((r) => String(r.id)).filter((id) => !keep.has(id));
  if (removed.length > 0) {
    const { data, error } = await supabase.from(table).delete().in('id', removed).select('id');
    if (error) return { ok: false, error: error.code === '23503' ? fkMessage : GENERIC_ERROR };
    if ((data?.length ?? 0) < removed.length) return { ok: false, error: GENERIC_ERROR };
  }

  const inserts: DbRow[] = [];
  const updates: DbRow[] = [];
  rows.forEach((row, i) => {
    const values = toDb(row as never, i);
    if (row.id === null) inserts.push(values);
    else updates.push({ ...values, id: row.id });
  });

  if (inserts.length > 0) {
    const { data, error } = await supabase.from(table).insert(inserts).select('id');
    if (error) return { ok: false, error: dbError(error.code) };
    if ((data?.length ?? 0) < inserts.length) return { ok: false, error: GENERIC_ERROR };
  }
  if (updates.length > 0) {
    const { data, error } = await supabase.from(table).upsert(updates, { onConflict: 'id' }).select('id');
    if (error) return { ok: false, error: dbError(error.code) };
    if ((data?.length ?? 0) < updates.length) return { ok: false, error: GENERIC_ERROR };
  }

  revalidatePublic();
  return { ok: true, data: null };
}

/** Đọc lại bảng sau khi lưu để client có id thật của hàng mới. */
async function reread<T>(read: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await read() };
  } catch {
    return { ok: false, error: 'Đã lưu nhưng không tải lại được. Vui lòng tải lại trang.' };
  }
}

function dbError(code: string | undefined): string {
  return code === '23505' ? 'Tên bị trùng với một mục khác' : GENERIC_ERROR;
}

export async function saveCategories(input: CategoryRow[]): Promise<ActionResult<{ categories: CategoryRow[] }>> {
  await requireAdmin();
  const parsed = categoriesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };

  const supabase = await createServerSupabase();
  const res = await syncTable(
    supabase,
    'vehicle_categories',
    parsed.data,
    (r: CategoryRow, i) => ({
      name: r.name,
      lptb_mode: r.lptbMode,
      lptb_multiplier: r.lptbMultiplier,
      lptb_fixed_rate: r.lptbFixedRate,
      lptb_zero_note: r.lptbZeroNote,
      plate_class: r.plateClass,
      civil_insurance_fee: r.civilInsuranceFee,
      inspection_fee: r.inspectionFee,
      road_fee_year: r.roadFeeYear,
      sort_order: i,
      needs_review: r.needsReview,
    }),
    'Không xóa được loại xe đang được mẫu xe sử dụng',
  );
  if (!res.ok) return res;
  return reread(async () => ({ categories: await fetchCategories(supabase) }));
}

export async function saveRegions(input: RegionRow[]): Promise<ActionResult<{ regions: RegionRow[] }>> {
  await requireAdmin();
  const parsed = regionsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };

  const supabase = await createServerSupabase();
  const res = await syncTable(
    supabase,
    'regions',
    parsed.data,
    (r: RegionRow, i) => ({
      name: r.name,
      lptb_rate: r.lptbRate,
      plate_fee_car: r.plateFeeCar,
      plate_fee_other: r.plateFeeOther,
      sort_order: i,
      active: r.active,
      needs_review: r.needsReview,
    }),
    GENERIC_ERROR,
  );
  if (!res.ok) return res;
  return reread(async () => ({ regions: await fetchRegions(supabase) }));
}
