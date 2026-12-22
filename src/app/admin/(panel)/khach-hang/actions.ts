'use server';

import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { updateLeadSchema } from '@/lib/lead-filters';
import type { LeadStatus } from '@/lib/lead-labels';
import type { ActionResult } from '@/lib/action-result';

/** Đổi trạng thái và/hoặc ghi chú nội bộ của một khách. */
export async function updateLead(id: string, patch: { status?: LeadStatus; internalNote?: string }): Promise<ActionResult> {
  await requireStaff();
  const parsed = updateLeadSchema.safeParse({ id, patch });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
  const { status, internalNote } = parsed.data.patch;
  const fields: { status?: LeadStatus; internal_note?: string | null } = {};
  if (status !== undefined) fields.status = status;
  if (internalNote !== undefined) fields.internal_note = internalNote;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('leads').update(fields).eq('id', parsed.data.id).select('id');
  if (error) {
    console.error('Không cập nhật được khách', error);
    return { ok: false, error: 'Không lưu được. Vui lòng thử lại.' };
  }
  if (!data || data.length === 0) return { ok: false, error: 'Không tìm thấy khách hoặc bạn không có quyền sửa' };

  revalidatePath('/admin/khach-hang');
  revalidatePath('/admin', 'layout');
  return { ok: true, data: null };
}
