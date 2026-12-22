import { createServerSupabase } from '@/lib/supabase/server';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import { FEE_KEYS, type CategoryFees, type FeeLabels, type RegionFees } from '@/lib/quote/types';
import { toModelForm, type ModelReview } from '@/lib/model-form';
import type { BodyType, ModelForm } from '@/lib/model-schema';
import type { GiftForm } from '@/lib/gift-schema';
import { quoteSnapshotSchema } from '@/lib/quote/schema';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';
import type { EditorCatalog } from '@/components/quote/editor-state';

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

export interface AdminModelItem {
  id: string;
  name: string;
  slug: string;
  bodyType: BodyType;
  published: boolean;
  /** Dòng xe hoặc một phiên bản còn cờ "Cần kiểm tra". */
  needsReview: boolean;
  variantCount: number;
}

/** Danh sách dòng xe cho trang quản trị, theo thứ tự hiển thị. */
export async function listModelsAdmin(): Promise<AdminModelItem[]> {
  const supabase = await createServerSupabase();
  const [models, variants] = await Promise.all([
    supabase.from('models').select('id, name, slug, body_type, published, needs_review').order('sort_order').order('name'),
    supabase.from('variants').select('model_id, needs_review'),
  ]);
  if (models.error) throw new Error(`Không đọc được danh sách xe: ${models.error.message}`);
  if (variants.error) throw new Error(`Không đọc được phiên bản: ${variants.error.message}`);
  const stats = new Map<string, { count: number; review: boolean }>();
  for (const v of variants.data ?? []) {
    const s = stats.get(String(v.model_id)) ?? { count: 0, review: false };
    s.count += 1;
    s.review ||= Boolean(v.needs_review);
    stats.set(String(v.model_id), s);
  }
  return (models.data ?? []).map((m) => {
    const s = stats.get(String(m.id));
    return {
      id: String(m.id),
      name: String(m.name),
      slug: String(m.slug),
      bodyType: m.body_type as BodyType,
      published: Boolean(m.published),
      needsReview: Boolean(m.needs_review) || Boolean(s?.review),
      variantCount: s?.count ?? 0,
    };
  });
}

export interface ModelEditData {
  form: ModelForm;
  review: ModelReview;
  /** `models.updated_at`: đổi sau mỗi lần lưu, dùng làm `key` để form nạp lại từ máy chủ. */
  version: string;
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Một dòng xe đầy đủ để sửa. id sai dạng hoặc không có → null. */
export async function getModelForEdit(id: string): Promise<ModelEditData | null> {
  if (!GUID.test(id)) return null;
  const supabase = await createServerSupabase();
  const model = await supabase.from('models').select('*').eq('id', id).maybeSingle();
  if (model.error) throw new Error(`Không đọc được dòng xe: ${model.error.message}`);
  if (!model.data) return null;

  const [variants, colors, images, gifts] = await Promise.all([
    supabase.from('variants').select('*').eq('model_id', id).order('sort_order'),
    supabase.from('colors').select('*').eq('model_id', id).order('sort_order'),
    supabase.from('model_images').select('*').eq('model_id', id).order('sort_order'),
    supabase.from('gift_item_models').select('gift_item_id').eq('model_id', id),
  ]);
  for (const [res, what] of [[variants, 'phiên bản'], [colors, 'màu xe'], [images, 'ảnh xe'], [gifts, 'quà tặng']] as const) {
    if (res.error) throw new Error(`Không đọc được ${what}: ${res.error.message}`);
  }
  const { form, review } = toModelForm({
    model: model.data,
    variants: variants.data ?? [],
    colors: colors.data ?? [],
    images: images.data ?? [],
    giftIds: (gifts.data ?? []).map((g) => String(g.gift_item_id)),
  });
  return { form, review, version: String(model.data.updated_at) };
}

export interface ModelFormOptions {
  categories: { id: string; name: string }[];
  gifts: { id: string; name: string; kind: 'accessory' | 'valued'; active: boolean }[];
}

/** Nhóm phí và quà tặng để chọn trong form xe. */
export async function getModelFormOptions(): Promise<ModelFormOptions> {
  const supabase = await createServerSupabase();
  const [categories, gifts] = await Promise.all([
    fetchCategories(supabase),
    supabase.from('gift_items').select('id, name, kind, active').order('sort_order').order('name'),
  ]);
  if (gifts.error) throw new Error(`Không đọc được quà tặng: ${gifts.error.message}`);
  return {
    categories: categories.map((c) => ({ id: String(c.id), name: c.name })),
    gifts: (gifts.data ?? []).map((g) => ({
      id: String(g.id),
      name: String(g.name),
      kind: g.kind === 'valued' ? 'valued' : 'accessory',
      active: Boolean(g.active),
    })),
  };
}

/** Danh sách quà tặng kèm các dòng xe áp dụng, theo thứ tự hiển thị. */
export async function listGiftsAdmin(): Promise<GiftForm[]> {
  const supabase = await createServerSupabase();
  const [gifts, links] = await Promise.all([
    supabase.from('gift_items').select('id, name, kind, default_value, active').order('sort_order').order('name'),
    supabase.from('gift_item_models').select('gift_item_id, model_id'),
  ]);
  if (gifts.error) throw new Error(`Không đọc được danh sách quà tặng: ${gifts.error.message}`);
  if (links.error) throw new Error(`Không đọc được quà tặng theo xe: ${links.error.message}`);
  const byGift = new Map<string, string[]>();
  for (const l of links.data ?? []) {
    const key = String(l.gift_item_id);
    byGift.set(key, [...(byGift.get(key) ?? []), String(l.model_id)]);
  }
  return (gifts.data ?? []).map((g) => ({
    id: String(g.id),
    name: String(g.name),
    kind: g.kind as GiftForm['kind'],
    defaultValue: g.default_value === null ? null : Number(g.default_value),
    active: Boolean(g.active),
    modelIds: byGift.get(String(g.id)) ?? [],
  }));
}

/**
 * Danh mục cho màn hình tạo báo giá: dòng xe đang hiển thị kèm phiên bản đang bán (dòng xe chưa có
 * phiên bản nào thì bỏ), quà tặng và nơi đăng ký đang dùng, cùng các mục Cài đặt của báo giá.
 */
export async function getEditorCatalog(): Promise<EditorCatalog> {
  const supabase = await createServerSupabase();
  const [models, variants, colors, links, gifts, categories, regions, settings] = await Promise.all([
    supabase.from('models').select('id, name, category_id, hero_image_url').eq('published', true).order('sort_order').order('name'),
    supabase
      .from('variants')
      .select('id, model_id, name, list_price, lptb_base_price, default_discount')
      .eq('published', true)
      .order('sort_order')
      .order('name'),
    supabase.from('colors').select('id, model_id, name, image_url').order('sort_order'),
    supabase.from('gift_item_models').select('gift_item_id, model_id'),
    supabase.from('gift_items').select('id, name, kind, default_value').eq('active', true).order('sort_order').order('name'),
    fetchCategories(supabase),
    fetchRegions(supabase),
    getSettings(),
  ]);
  for (const [res, what] of [
    [models, 'danh sách xe'],
    [variants, 'phiên bản'],
    [colors, 'màu xe'],
    [links, 'quà tặng theo xe'],
    [gifts, 'quà tặng'],
  ] as const) {
    if (res.error) throw new Error(`Không đọc được ${what}: ${res.error.message}`);
  }

  const group = <T>(rows: T[], key: (r: T) => string) => {
    const map = new Map<string, T[]>();
    for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
    return map;
  };
  const variantsByModel = group(variants.data ?? [], (v) => String(v.model_id));
  const colorsByModel = group(colors.data ?? [], (c) => String(c.model_id));
  const activeGiftIds = new Set((gifts.data ?? []).map((g) => String(g.id)));
  const giftsByModel = group(
    (links.data ?? []).filter((l) => activeGiftIds.has(String(l.gift_item_id))),
    (l) => String(l.model_id),
  );

  return {
    models: (models.data ?? [])
      .map((m) => ({
        id: String(m.id),
        name: String(m.name),
        categoryId: String(m.category_id),
        heroImageUrl: typeof m.hero_image_url === 'string' && m.hero_image_url ? m.hero_image_url : null,
        defaultGiftIds: (giftsByModel.get(String(m.id)) ?? []).map((l) => String(l.gift_item_id)),
        variants: (variantsByModel.get(String(m.id)) ?? []).map((v) => ({
          id: String(v.id),
          name: String(v.name),
          listPrice: Number(v.list_price),
          lptbBasePrice: Number(v.lptb_base_price),
          defaultDiscount: Number(v.default_discount),
        })),
        colors: (colorsByModel.get(String(m.id)) ?? []).map((c) => ({
          id: String(c.id),
          name: String(c.name),
          imageUrl: typeof c.image_url === 'string' && c.image_url ? c.image_url : null,
        })),
      }))
      .filter((m) => m.variants.length > 0),
    categories: Object.fromEntries(
      categories.map((c): [string, CategoryFees] => [
        String(c.id),
        {
          lptbMode: c.lptbMode,
          lptbMultiplier: c.lptbMultiplier,
          lptbFixedRate: c.lptbFixedRate,
          lptbZeroNote: c.lptbZeroNote,
          plateClass: c.plateClass,
          civilInsuranceFee: c.civilInsuranceFee,
          inspectionFee: c.inspectionFee,
          roadFeeYear: c.roadFeeYear,
        },
      ]),
    ),
    regions: regions
      .filter((r) => r.active)
      .map((r) => ({
        id: String(r.id),
        name: r.name,
        lptbRate: r.lptbRate,
        plateFeeCar: r.plateFeeCar,
        plateFeeOther: r.plateFeeOther,
      })),
    gifts: (gifts.data ?? []).map((g) => ({
      id: String(g.id),
      name: String(g.name),
      kind: g.kind === 'valued' ? 'valued' : 'accessory',
      defaultValue: g.default_value === null ? null : Number(g.default_value),
    })),
    settings: {
      labels: settings.feeLabels,
      registrationServiceFee: settings.registrationServiceFee,
      physicalInsuranceRate: settings.physicalInsuranceRate,
      validityDays: settings.quoteValidityDays,
      defaultGreeting: settings.quoteGreeting,
      title: settings.quoteTitle,
      footerNote: settings.quoteFooterNote,
      dealer: { name: settings.dealerName, address: settings.address, hotline: settings.hotline, logoUrl: settings.logoUrl },
    },
  };
}

export interface LeadOption {
  id: string;
  fullName: string;
  phone: string;
  modelId: string | null;
  variantId: string | null;
  regionId: string | null;
}

const LEAD_OPTION_COLUMNS = 'id, full_name, phone, model_id, variant_id, region_id';

function toLeadOption(r: Record<string, unknown>): LeadOption {
  const id = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return {
    id: String(r.id),
    fullName: String(r.full_name),
    phone: String(r.phone),
    modelId: id(r.model_id),
    variantId: id(r.variant_id),
    regionId: id(r.region_id),
  };
}

/** 200 khách gần nhất chưa chốt (chưa ở trạng thái won/lost), để chọn khi tạo báo giá. */
export async function listLeadOptions(): Promise<LeadOption[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('leads')
    .select(LEAD_OPTION_COLUMNS)
    .in('status', ['new', 'contacted', 'quoted'])
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(`Không đọc được danh sách khách: ${error.message}`);
  return (data ?? []).map(toLeadOption);
}

/** Một khách theo id (mọi trạng thái), cho `?lead=<id>`. id sai dạng hoặc không có → null. */
export async function getLeadOption(id: string): Promise<LeadOption | null> {
  if (!GUID.test(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('leads').select(LEAD_OPTION_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new Error(`Không đọc được khách: ${error.message}`);
  return data ? toLeadOption(data) : null;
}

export interface StoredQuote {
  id: string;
  leadId: string | null;
  createdBy: string;
  snapshot: QuoteSnapshot;
}

/** Một báo giá đã lưu. id sai dạng, không có, hoặc bản chụp không đọc được (ghi log) → null. */
export async function getQuote(id: string): Promise<StoredQuote | null> {
  if (!GUID.test(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('quotes').select('id, lead_id, created_by, snapshot').eq('id', id).maybeSingle();
  if (error) throw new Error(`Không đọc được báo giá: ${error.message}`);
  if (!data) return null;
  const snapshot = quoteSnapshotSchema.safeParse(data.snapshot);
  if (!snapshot.success) {
    console.error(`Bản chụp của báo giá ${id} không hợp lệ`, snapshot.error.issues);
    return null;
  }
  return {
    id: String(data.id),
    leadId: typeof data.lead_id === 'string' ? data.lead_id : null,
    createdBy: String(data.created_by),
    snapshot: snapshot.data,
  };
}
