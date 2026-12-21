'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { giftFormSchema, type GiftForm } from '@/lib/gift-schema';
import { diffModelLinks } from '@/lib/gift-links';
import type { ActionResult } from '@/lib/action-result';

const GENERIC_ERROR = 'Không lưu được. Vui lòng thử lại.';
const dbError = (code: string | undefined) => (code === '23514' ? 'Dữ liệu không hợp lệ' : GENERIC_ERROR);

/**
 * Lưu quà tặng rồi đồng bộ các dòng xe áp dụng theo phần chênh lệch.
 * Các bước KHÔNG nằm trong một transaction: nếu lỗi giữa chừng, quà tặng đã lưu nhưng danh sách xe có thể chưa khớp.
 */
export async function saveGift(input: GiftForm): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  const parsed = giftFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
  const f = parsed.data;
  const supabase = await createServerSupabase();
  const fields = { name: f.name, kind: f.kind, default_value: f.defaultValue, active: f.active };

  let id: string;
  if (f.id === null) {
    const { data: last, error: maxError } = await supabase
      .from('gift_items')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1);
    if (maxError) return { ok: false, error: GENERIC_ERROR };
    const sortOrder = (last?.[0]?.sort_order ?? -1) + 1;
    const { data, error } = await supabase.from('gift_items').insert({ ...fields, sort_order: sortOrder }).select('id').single();
    if (error || !data) return { ok: false, error: dbError(error?.code) };
    id = String(data.id);
  } else {
    const { data, error } = await supabase.from('gift_items').update(fields).eq('id', f.id).select('id');
    if (error) return { ok: false, error: dbError(error.code) };
    if (!data || data.length === 0) return { ok: false, error: 'Không tìm thấy quà tặng. Có thể đã bị xóa.' };
    id = f.id;
  }

  const { data: existing, error: readError } = await supabase.from('gift_item_models').select('model_id').eq('gift_item_id', id);
  if (readError) return { ok: false, error: GENERIC_ERROR };
  const { remove, add } = diffModelLinks((existing ?? []).map((r) => String(r.model_id)), f.modelIds);

  if (remove.length > 0) {
    const { error } = await supabase.from('gift_item_models').delete().eq('gift_item_id', id).in('model_id', remove);
    if (error) return { ok: false, error: GENERIC_ERROR };
  }
  if (add.length > 0) {
    const { error } = await supabase
      .from('gift_item_models')
      .upsert(add.map((model_id) => ({ gift_item_id: id, model_id })), { onConflict: 'gift_item_id,model_id', ignoreDuplicates: true });
    if (error) return { ok: false, error: error.code === '23503' ? 'Có dòng xe không còn tồn tại' : GENERIC_ERROR };
  }

  revalidatePath('/admin/qua-tang');
  return { ok: true, data: { id } };
}

export async function deleteGift(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!giftFormSchema.shape.id.safeParse(id).success) return { ok: false, error: 'Mã quà tặng không hợp lệ' };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('gift_items').delete().eq('id', id).select('id');
  if (error) return { ok: false, error: 'Không xóa được. Vui lòng thử lại.' };
  if (!data || data.length === 0) return { ok: false, error: 'Không tìm thấy quà tặng. Có thể đã bị xóa.' };
  revalidatePath('/admin/qua-tang');
  return { ok: true, data: null };
}
