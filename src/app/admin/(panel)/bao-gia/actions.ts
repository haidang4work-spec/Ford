'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import { requireStaff } from '@/lib/auth';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { checkQuoteSave, QUOTE_NOT_FOUND, quoteSaveErrorMessage, toQuoteRow } from '@/lib/quote-save';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * Lưu báo giá (tạo mới khi id = null). Máy chủ tính lại mọi dòng phí và tổng từ bản chụp.
 * Số, năm, ngày tạo, người tạo do trigger của CSDL gán (tạo mới) và giữ nguyên (sửa).
 */
export async function saveQuote(p: {
  id: string | null;
  leadId: string | null;
  regionId: string;
  snapshot: QuoteSnapshot;
}): Promise<ActionResult<{ id: string; number: string }>> {
  const staff = await requireStaff();
  const checked = checkQuoteSave(p);
  if (!checked.ok) return checked;
  const { id, leadId, snapshot } = checked.data;
  const row = toQuoteRow(snapshot, leadId);

  const supabase = await createServerSupabase();
  let saved: { id: string; number: string };
  if (id === null) {
    const { data, error } = await supabase.from('quotes').insert(row).select('id, number').single();
    if (error || !data) return { ok: false, error: quoteSaveErrorMessage(error ?? {}) };
    saved = { id: String(data.id), number: String(data.number) };
  } else {
    const { data, error } = await supabase.from('quotes').update(row).eq('id', id).select('id, number');
    if (error) return { ok: false, error: quoteSaveErrorMessage(error) };
    if (!data || data.length === 0) return { ok: false, error: QUOTE_NOT_FOUND };
    saved = { id: String(data[0].id), number: String(data[0].number) };
  }

  // Nhớ nơi đăng ký cho lần tạo báo giá sau. Không ghi được thì vẫn coi như đã lưu báo giá.
  if (staff.lastRegionId !== snapshot.region.id) {
    const { error } = await supabase.from('profiles').update({ last_region_id: snapshot.region.id }).eq('id', staff.id);
    if (error) console.error('Không lưu được nơi đăng ký gần nhất', error);
  }

  revalidatePath('/admin/bao-gia');
  revalidatePath('/admin');
  return { ok: true, data: saved };
}
