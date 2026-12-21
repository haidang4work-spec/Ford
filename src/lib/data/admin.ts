import { createServerSupabase } from '@/lib/supabase/server';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import { FEE_KEYS, type CategoryFees, type FeeLabels, type RegionFees } from '@/lib/quote/types';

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

export interface CategoryRow extends CategoryFees {
  id: string | null;
  name: string;
  sortOrder: number;
  needsReview: boolean;
}

export interface RegionRow extends RegionFees {
  id: string | null;
  name: string;
  sortOrder: number;
  active: boolean;
  needsReview: boolean;
}

type Db = Awaited<ReturnType<typeof createServerSupabase>>;

/** Đọc loại xe, sắp theo sort_order rồi tên. */
export async function fetchCategories(supabase: Db): Promise<CategoryRow[]> {
  const { data, error } = await supabase.from('vehicle_categories').select('*').order('sort_order').order('name');
  if (error) throw new Error(`Không đọc được loại xe: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    sortOrder: Number(r.sort_order),
    needsReview: Boolean(r.needs_review),
    lptbMode: r.lptb_mode === 'fixed' ? 'fixed' : 'province',
    lptbMultiplier: Number(r.lptb_multiplier),
    lptbFixedRate: Number(r.lptb_fixed_rate),
    lptbZeroNote: typeof r.lptb_zero_note === 'string' && r.lptb_zero_note ? r.lptb_zero_note : null,
    plateClass: r.plate_class === 'other' ? 'other' : 'car',
    civilInsuranceFee: Number(r.civil_insurance_fee),
    inspectionFee: Number(r.inspection_fee),
    roadFeeYear: Number(r.road_fee_year),
  }));
}

/** Đọc tỉnh/thành, sắp theo sort_order rồi tên. */
export async function fetchRegions(supabase: Db): Promise<RegionRow[]> {
  const { data, error } = await supabase.from('regions').select('*').order('sort_order').order('name');
  if (error) throw new Error(`Không đọc được tỉnh/thành: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    sortOrder: Number(r.sort_order),
    active: Boolean(r.active),
    needsReview: Boolean(r.needs_review),
    lptbRate: Number(r.lptb_rate),
    plateFeeCar: Number(r.plate_fee_car),
    plateFeeOther: Number(r.plate_fee_other),
  }));
}

/** Bảng phí lăn bánh cho trang quản trị (RLS: nhân viên đọc được). */
export async function getFeeTables(): Promise<{ categories: CategoryRow[]; regions: RegionRow[] }> {
  const supabase = await createServerSupabase();
  const [categories, regions] = await Promise.all([fetchCategories(supabase), fetchRegions(supabase)]);
  return { categories, regions };
}
