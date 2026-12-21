import { createServerSupabase } from '@/lib/supabase/server';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import { FEE_KEYS, type FeeLabels } from '@/lib/quote/types';

/** Số khách mới (leads.status = 'new'). RLS cho nhân viên đọc leads. */
export async function countNewLeads(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new');
  return count ?? 0;
}

export interface AdminSettings {
  dealerName: string;
  hotline: string | null;
  zalo: string | null;
  address: string | null;
  logoUrl: string | null;
  bannerImageUrl: string | null;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
  notifyEmails: string[];
  quoteTitle: string;
  quoteGreeting: string;
  quoteValidityDays: number;
  quoteFooterNote: string | null;
  registrationServiceFee: number;
  physicalInsuranceRate: number;
  feeLabels: FeeLabels;
}

/** Cài đặt đầy đủ cho trang quản trị (RLS: chỉ nhân viên đọc được). Nhãn thiếu lấy mặc định. */
export async function getSettings(): Promise<AdminSettings> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw new Error(`Không đọc được cài đặt: ${error.message}`);
  const s = (data ?? {}) as Record<string, unknown>;
  const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
  const stored = (s.fee_labels && typeof s.fee_labels === 'object' ? s.fee_labels : {}) as Partial<FeeLabels>;
  const feeLabels = {} as FeeLabels;
  for (const key of FEE_KEYS) {
    feeLabels[key] = {
      label: stored[key]?.label ?? DEFAULT_FEE_LABELS[key].label,
      document: stored[key]?.document ?? DEFAULT_FEE_LABELS[key].document,
    };
  }
  return {
    dealerName: text(s.dealer_name) ?? 'Đại lý Ford',
    hotline: text(s.hotline),
    zalo: text(s.zalo),
    address: text(s.address),
    logoUrl: text(s.logo_url),
    bannerImageUrl: text(s.banner_image_url),
    bannerTitle: text(s.banner_title),
    bannerSubtitle: text(s.banner_subtitle),
    notifyEmails: Array.isArray(s.notify_emails) ? s.notify_emails.filter((e): e is string => typeof e === 'string') : [],
    quoteTitle: text(s.quote_title) ?? 'THƯ BÁO GIÁ',
    quoteGreeting: text(s.quote_greeting) ?? 'QUÝ KHÁCH HÀNG',
    quoteValidityDays: Number(s.quote_validity_days ?? 7),
    quoteFooterNote: text(s.quote_footer_note),
    registrationServiceFee: Number(s.registration_service_fee ?? 6_000_000),
    physicalInsuranceRate: Number(s.physical_insurance_rate ?? 0.014),
    feeLabels,
  };
}
