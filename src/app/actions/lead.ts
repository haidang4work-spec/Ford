'use server';

import { getPublishedModels, getPublicRegions } from '@/lib/data/public';
import { leadFormSchema, type LeadFormInput } from '@/lib/lead-schema';
import type { ActionResult } from '@/lib/action-result';
import { notifyNewLead } from '@/lib/notify/email';
import { createPublicSupabase } from '@/lib/supabase/public';
import { createServiceSupabase } from '@/lib/supabase/service';

const GENERIC_ERROR = 'Không gửi được thông tin, vui lòng thử lại hoặc gọi trực tiếp.';

export async function submitLead(input: LeadFormInput): Promise<ActionResult> {
  // Bot điền ô bẫy: coi như thành công nhưng không ghi gì.
  const raw = input as { website?: unknown } | null;
  if (typeof raw?.website === 'string' && raw.website.length > 0) return { ok: true, data: null };

  const parsed = leadFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? GENERIC_ERROR };
  const v = parsed.data;

  const { data, error } = await createPublicSupabase().rpc('submit_lead', {
    p_full_name: v.fullName,
    p_phone: v.phone,
    p_model_id: v.modelId,
    p_variant_id: v.variantId,
    p_region_id: v.regionId,
    p_need: v.need,
    p_note: v.note || null,
  });
  if (error) return { ok: false, error: GENERIC_ERROR };

  if (data === 'ok') {
    try {
      const [models, regions, settings] = await Promise.all([
        getPublishedModels(),
        getPublicRegions(),
        createServiceSupabase().from('settings').select('notify_emails').limit(1).maybeSingle(),
      ]);
      await notifyNewLead(
        {
          fullName: v.fullName,
          phone: v.phone,
          modelName: models.find((m) => m.id === v.modelId)?.name ?? null,
          regionName: regions.find((r) => r.id === v.regionId)?.name ?? null,
          need: v.need,
          note: v.note || null,
        },
        (settings.data?.notify_emails as string[] | null) ?? [],
        { apiKey: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM },
      );
    } catch {
      // Khách đã được ghi nhận; lỗi gửi email không được làm hỏng kết quả.
    }
  }
  return { ok: true, data: null };
}
