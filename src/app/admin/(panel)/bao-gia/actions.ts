'use server';

import { revalidatePath } from 'next/cache';
import { RedirectType, redirect } from 'next/navigation';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { requireStaff } from '@/lib/auth';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import { getQuote, getSettings, type StoredQuote } from '@/lib/data/admin';
import {
  finishQuoteSnapshot,
  GENERIC_SAVE_ERROR,
  parseQuoteSave,
  pinConsultant,
  pinStoredIdentity,
  QUOTE_NOT_FOUND,
  quoteSaveErrorMessage,
  restampNew,
  toQuoteRow,
} from '@/lib/quote-save';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * Lưu báo giá (tạo mới khi id = null). Máy chủ tính lại mọi dòng phí và tổng từ bản chụp; báo giá
 * mới lấy ngày lập theo giờ máy chủ và tư vấn viên là người đang lưu. Sửa báo giá giữ tư vấn viên,
 * số, ngày lập, hạn hiệu lực của bản đã lưu. Số, năm, ngày tạo, người tạo (các cột) do trigger của
 * CSDL gán (tạo mới) và giữ nguyên (sửa).
 */
export async function saveQuote(p: {
  id: string | null;
  leadId: string | null;
  regionId: string;
  snapshot: QuoteSnapshot;
}): Promise<ActionResult<{ id: string; number: string }>> {
  const staff = await requireStaff();
  const parsed = parseQuoteSave(p);
  if (!parsed.ok) return parsed;
  const { id, leadId } = parsed.data;

  // Báo giá mới: ngày lập và hạn hiệu lực theo giờ máy chủ, như số báo giá (trigger không cho
  // người đăng nhập tự đặt created_at). Sửa báo giá: lấy lại từ bản đã lưu, không theo client.
  let stamped = parsed.data.snapshot;
  if (id === null) {
    let validityDays: number;
    try {
      validityDays = (await getSettings()).quoteValidityDays;
    } catch (e) {
      console.error(e);
      return { ok: false, error: GENERIC_SAVE_ERROR };
    }
    stamped = pinConsultant(restampNew(stamped, new Date(), validityDays), staff);
  } else {
    let stored: StoredQuote | null;
    try {
      stored = await getQuote(id);
    } catch (e) {
      console.error(e);
      return { ok: false, error: GENERIC_SAVE_ERROR };
    }
    if (!stored) return { ok: false, error: QUOTE_NOT_FOUND };
    stamped = pinStoredIdentity(stamped, stored.snapshot);
  }
  const finished = finishQuoteSnapshot(stamped);
  if (!finished.ok) return finished;
  const snapshot = finished.data;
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

const DELETE_FAILED = 'Không xóa được báo giá này (không có quyền hoặc đã bị xóa)';

/**
 * Xóa báo giá (người tạo hoặc quản trị; RLS quyết định). Số báo giá không bao giờ được dùng lại.
 * Thành công thì chuyển về danh sách ngay trên máy chủ, như deleteModel: để client tự chuyển thì
 * phản hồi của action sẽ vẽ lại trang báo giá vừa xóa (→ 404) trước khi kịp chuyển.
 */
export async function deleteQuote(id: string): Promise<ActionResult> {
  await requireStaff();
  if (!z.guid().safeParse(id).success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('quotes').delete().eq('id', id).select('id');
  if (error) {
    console.error('Không xóa được báo giá', error);
    return { ok: false, error: 'Không xóa được báo giá. Vui lòng thử lại.' };
  }
  if (!data || data.length === 0) return { ok: false, error: DELETE_FAILED };

  revalidatePath('/admin/bao-gia');
  revalidatePath('/admin');
  redirect('/admin/bao-gia', RedirectType.replace);
}
