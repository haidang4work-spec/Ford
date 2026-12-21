'use server';

import { requireAdmin } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { revalidatePublic } from '@/lib/revalidate';
import { settingsSchema } from '@/lib/settings-schema';
import type { ActionResult } from '@/lib/action-result';
import type { AdminSettings } from '@/lib/data/admin';

export async function saveSettings(input: AdminSettings): Promise<ActionResult> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' };
  const v = parsed.data;

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from('settings')
    .update({
      dealer_name: v.dealerName,
      hotline: v.hotline,
      zalo: v.zalo,
      address: v.address,
      logo_url: v.logoUrl,
      banner_image_url: v.bannerImageUrl,
      banner_title: v.bannerTitle,
      banner_subtitle: v.bannerSubtitle,
      notify_emails: v.notifyEmails,
      quote_title: v.quoteTitle,
      quote_greeting: v.quoteGreeting,
      quote_validity_days: v.quoteValidityDays,
      quote_footer_note: v.quoteFooterNote,
      registration_service_fee: v.registrationServiceFee,
      physical_insurance_rate: v.physicalInsuranceRate,
      fee_labels: v.feeLabels,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  if (error) return { ok: false, error: 'Không lưu được cài đặt. Vui lòng thử lại.' };

  revalidatePublic();
  return { ok: true, data: null };
}
