'use server';

import { redirect, RedirectType } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { revalidatePublic } from '@/lib/revalidate';
import { modelFormSchema, type ModelForm } from '@/lib/model-schema';
import { saveErrorMessage, toSavePayload } from '@/lib/model-form';
import type { ActionResult } from '@/lib/action-result';

const modelId = z.guid('Mã xe không hợp lệ');
const NOT_FOUND = 'Không tìm thấy xe. Vui lòng tải lại trang.';

/** Lưu trọn một dòng xe qua admin_save_model (một giao dịch). */
export async function saveModel(f: ModelForm): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  const parsed = modelFormSchema.safeParse(f);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('admin_save_model', { p: toSavePayload(parsed.data) });
  if (error) return { ok: false, error: saveErrorMessage(error) };
  if (typeof data !== 'string') return { ok: false, error: saveErrorMessage({}) };

  revalidatePublic();
  return { ok: true, data: { id: data } };
}

/**
 * Xóa dòng xe (màu, ảnh, phiên bản đi theo). Báo giá cũ giữ bản chụp nên không ảnh hưởng.
 * Thành công thì chuyển về danh sách ngay trên máy chủ: nếu trả về rồi để client tự chuyển,
 * phản hồi của action sẽ vẽ lại trang sửa của xe vừa xóa (→ 404) trước khi kịp chuyển.
 */
export async function deleteModel(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!modelId.safeParse(id).success) return { ok: false, error: NOT_FOUND };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('models').delete().eq('id', id).select('id');
  if (error) return { ok: false, error: 'Không xóa được xe. Vui lòng thử lại.' };
  if (!data || data.length === 0) return { ok: false, error: NOT_FOUND };

  revalidatePublic();
  redirect('/admin/xe', RedirectType.replace);
}

/** Đặt thứ tự hiển thị theo vị trí trong mảng. */
export async function reorderModels(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  const parsed = z
    .array(modelId)
    .max(500)
    .refine((list) => new Set(list).size === list.length)
    .safeParse(ids);
  if (!parsed.success) return { ok: false, error: 'Thứ tự không hợp lệ. Vui lòng tải lại trang.' };

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('reorder_models', { p_ids: parsed.data });
  if (error) return { ok: false, error: 'Không lưu được thứ tự. Vui lòng thử lại.' };

  revalidatePublic();
  return { ok: true, data: null };
}

/** Bật/tắt hiển thị dòng xe trên trang web. */
export async function setModelPublished(id: string, published: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!modelId.safeParse(id).success) return { ok: false, error: NOT_FOUND };
  if (typeof published !== 'boolean') return { ok: false, error: 'Dữ liệu không hợp lệ' };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('models').update({ published }).eq('id', id).select('id');
  if (error) return { ok: false, error: 'Không đổi được trạng thái hiển thị. Vui lòng thử lại.' };
  if (!data || data.length === 0) return { ok: false, error: NOT_FOUND };

  revalidatePublic();
  return { ok: true, data: null };
}
