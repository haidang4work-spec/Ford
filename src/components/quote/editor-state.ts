import { buildSnapshot, type QuoteSnapshot } from '@/lib/quote/snapshot';
import type {
  CategoryFees,
  FeeContext,
  FeeKey,
  FeeLabels,
  GiftLine,
  QuoteInput,
  RegionFees,
} from '@/lib/quote/types';

/*
 * Trạng thái của màn hình tạo/sửa báo giá: reducer thuần, không đụng tới React hay máy chủ.
 * State luôn bất biến (mỗi action trả object mới), nên bản chụp dựng từ state không bị đổi theo.
 */

export interface EditorCatalogModel {
  id: string;
  name: string;
  categoryId: string;
  heroImageUrl: string | null;
  defaultGiftIds: string[];
  variants: { id: string; name: string; listPrice: number; lptbBasePrice: number; defaultDiscount: number }[];
  colors: { id: string; name: string; imageUrl: string | null }[];
}

export interface EditorCatalog {
  models: EditorCatalogModel[];
  categories: Record<string, CategoryFees>;
  regions: ({ id: string; name: string } & RegionFees)[];
  gifts: { id: string; name: string; kind: 'accessory' | 'valued'; defaultValue: number | null }[];
  settings: {
    labels: FeeLabels;
    registrationServiceFee: number;
    physicalInsuranceRate: number;
    validityDays: number;
    defaultGreeting: string;
    title: string;
    footerNote: string | null;
    dealer: QuoteSnapshot['dealer'];
  };
}

export interface EditorGift extends GiftLine {
  key: string;
  giftId: string | null;
  checked: boolean;
}

export interface EditorState {
  customer: { leadId: string | null; name: string; phone: string };
  car: QuoteSnapshot['car'] | null;
  region: { id: string; name: string } | null;
  listPrice: number;
  discount: number;
  deposit: number;
  fees: FeeContext | null;
  overrides: Partial<Record<FeeKey, number>>;
  gifts: EditorGift[];
  dirty: boolean;
  /** "Lấy giá hiện tại" không làm được vì xe của báo giá không còn trong danh mục. */
  refreshUnavailable: boolean;
}

export type EditorAction =
  | { type: 'setCustomer'; leadId: string | null; name: string; phone: string }
  | { type: 'selectModel'; modelId: string }
  | { type: 'selectVariant'; variantId: string }
  | { type: 'selectColor'; colorId: string | null }
  | { type: 'selectRegion'; regionId: string }
  | { type: 'setMoney'; field: 'listPrice' | 'discount' | 'deposit'; value: number }
  | { type: 'overrideFee'; key: FeeKey; value: number }
  | { type: 'resetFee'; key: FeeKey }
  | { type: 'setPhysicalInsurance'; enabled: boolean; rate?: number }
  | { type: 'toggleGift'; key: string }
  | { type: 'setGiftValue'; key: string; value: number | null }
  | { type: 'addCustomGift'; name: string; kind: 'accessory' | 'valued'; value: number | null }
  | { type: 'removeGift'; key: string }
  | { type: 'refreshPrices' }
  | { type: 'markSaved' };

export interface EditorInit {
  prefill?: {
    leadId: string;
    name: string;
    phone: string;
    modelId: string | null;
    variantId: string | null;
    regionId: string | null;
  };
  defaultRegionId?: string | null;
  from?: { snapshot: QuoteSnapshot; mode: 'edit' | 'duplicate'; leadId: string | null };
}

type Model = EditorCatalogModel;
type Variant = Model['variants'][number];

const catalogGiftKey = (id: string) => `gift-${id}`;

/** Dòng xe và phiên bản của xe đang chọn, nếu cả hai còn trong danh mục. */
export function findCatalogCar(
  catalog: EditorCatalog,
  car: QuoteSnapshot['car'] | null,
): { model: Model; variant: Variant } | null {
  const model = car && catalog.models.find((m) => m.id === car.modelId);
  const variant = model && model.variants.find((v) => v.id === car.variantId);
  return model && variant ? { model, variant } : null;
}

function regionFees(r: EditorCatalog['regions'][number]): RegionFees {
  return { lptbRate: r.lptbRate, plateFeeCar: r.plateFeeCar, plateFeeOther: r.plateFeeOther };
}

function carOf(model: Model, variant: Variant, colorId: string | null): QuoteSnapshot['car'] {
  const color = colorId ? model.colors.find((c) => c.id === colorId) : undefined;
  return {
    modelId: model.id,
    modelName: model.name,
    variantId: variant.id,
    variantName: variant.name,
    colorId: color?.id ?? null,
    colorName: color?.name ?? null,
    imageUrl: color?.imageUrl ?? model.heroImageUrl,
  };
}

type FeeChoices = Pick<FeeContext, 'registrationServiceFee' | 'physicalInsurance'>;

/** DV đăng ký và BH vật chất (bật/tắt, tỷ lệ) của bộ phí đang có; chưa có thì theo Cài đặt. */
function feeChoices(catalog: EditorCatalog, fees: FeeContext | null): FeeChoices {
  return {
    registrationServiceFee: fees?.registrationServiceFee ?? catalog.settings.registrationServiceFee,
    physicalInsurance: fees?.physicalInsurance ?? { enabled: false, rate: catalog.settings.physicalInsuranceRate },
  };
}

/** Bộ phí của xe trong danh mục. Chưa có nơi đăng ký (hoặc thiếu nhóm phí) → null. */
function catalogFees(
  catalog: EditorCatalog,
  model: Model,
  variant: Variant,
  region: RegionFees | null,
  choices: FeeChoices,
): FeeContext | null {
  const category = catalog.categories[model.categoryId];
  if (!category || !region) return null;
  return { category: { ...category }, region, lptbBasePrice: variant.lptbBasePrice, ...choices };
}

function currentRegionFees(catalog: EditorCatalog, s: EditorState): RegionFees | null {
  const r = s.region && catalog.regions.find((x) => x.id === s.region!.id);
  return r ? regionFees(r) : (s.fees?.region ?? null);
}

function nextCustomKey(gifts: EditorGift[]): string {
  let n = 1;
  while (gifts.some((g) => g.key === `custom-${n}`)) n += 1;
  return `custom-${n}`;
}

function catalogGifts(catalog: EditorCatalog, checkedIds: readonly string[]): EditorGift[] {
  return catalog.gifts.map((g) => ({
    key: catalogGiftKey(g.id),
    giftId: g.id,
    name: g.name,
    kind: g.kind,
    value: g.kind === 'valued' ? g.defaultValue : null,
    checked: checkedIds.includes(g.id),
  }));
}

/** Đổi phiên bản (trong dòng xe đang chọn): giá, giảm giá mặc định và bộ phí theo phiên bản mới. */
function withVariant(catalog: EditorCatalog, s: EditorState, model: Model, variant: Variant): EditorState {
  return {
    ...s,
    car: carOf(model, variant, s.car?.modelId === model.id ? s.car.colorId : null),
    listPrice: variant.listPrice,
    discount: variant.defaultDiscount,
    fees: catalogFees(catalog, model, variant, currentRegionFees(catalog, s), feeChoices(catalog, s.fees)),
  };
}

function apply(catalog: EditorCatalog, s: EditorState, a: EditorAction): EditorState {
  const touch = (patch: Partial<EditorState>): EditorState => ({ ...s, ...patch, dirty: true });

  switch (a.type) {
    case 'setCustomer':
      return touch({ customer: { leadId: a.leadId, name: a.name, phone: a.phone } });

    case 'selectModel': {
      const model = catalog.models.find((m) => m.id === a.modelId);
      const variant = model?.variants[0];
      if (!model || !variant) return s;
      const gifts = s.gifts.map((g) => (g.giftId === null ? g : { ...g, checked: model.defaultGiftIds.includes(g.giftId) }));
      return { ...withVariant(catalog, { ...s, gifts }, model, variant), dirty: true, refreshUnavailable: false };
    }

    case 'selectVariant': {
      const model = s.car && catalog.models.find((m) => m.id === s.car!.modelId);
      const variant = model?.variants.find((v) => v.id === a.variantId);
      if (!model || !variant) return s;
      return { ...withVariant(catalog, s, model, variant), dirty: true };
    }

    case 'selectColor': {
      const found = findCatalogCar(catalog, s.car);
      if (!found) return s;
      return touch({ car: carOf(found.model, found.variant, a.colorId) });
    }

    case 'selectRegion': {
      const region = catalog.regions.find((r) => r.id === a.regionId);
      if (!region) return s;
      const found = findCatalogCar(catalog, s.car);
      const fees = s.fees
        ? { ...s.fees, region: regionFees(region) }
        : found
          ? catalogFees(catalog, found.model, found.variant, regionFees(region), feeChoices(catalog, null))
          : null;
      return touch({ region: { id: region.id, name: region.name }, fees });
    }

    case 'setMoney':
      return touch({ [a.field]: a.value });

    case 'overrideFee':
      return touch({ overrides: { ...s.overrides, [a.key]: a.value } });

    case 'resetFee': {
      const overrides = { ...s.overrides };
      delete overrides[a.key];
      return touch({ overrides });
    }

    case 'setPhysicalInsurance': {
      if (!s.fees) return s;
      const rate = a.rate ?? s.fees.physicalInsurance.rate;
      return touch({ fees: { ...s.fees, physicalInsurance: { enabled: a.enabled, rate } } });
    }

    case 'toggleGift':
      return touch({ gifts: s.gifts.map((g) => (g.key === a.key ? { ...g, checked: !g.checked } : g)) });

    case 'setGiftValue':
      return touch({ gifts: s.gifts.map((g) => (g.key === a.key ? { ...g, value: a.value } : g)) });

    case 'addCustomGift': {
      const gift: EditorGift = {
        key: nextCustomKey(s.gifts),
        giftId: null,
        name: a.name,
        kind: a.kind,
        value: a.kind === 'valued' ? a.value : null,
        checked: true,
      };
      return touch({ gifts: [...s.gifts, gift] });
    }

    case 'removeGift':
      return touch({ gifts: s.gifts.filter((g) => g.key !== a.key) });

    case 'refreshPrices': {
      const found = findCatalogCar(catalog, s.car);
      // Xe đã bị xóa/ẩn khỏi danh mục: giữ nguyên báo giá, chỉ báo cho người dùng biết.
      if (!found) return { ...s, refreshUnavailable: true };
      const fees = catalogFees(catalog, found.model, found.variant, currentRegionFees(catalog, s), {
        registrationServiceFee: catalog.settings.registrationServiceFee,
        physicalInsurance: feeChoices(catalog, s.fees).physicalInsurance,
      });
      return touch({ listPrice: found.variant.listPrice, fees: fees ?? s.fees, refreshUnavailable: false });
    }

    case 'markSaved':
      return { ...s, dirty: false };
  }
}

export function createEditorReducer(catalog: EditorCatalog): (s: EditorState, a: EditorAction) => EditorState {
  return (s, a) => apply(catalog, s, a);
}

function blankState(catalog: EditorCatalog): EditorState {
  return {
    customer: { leadId: null, name: '', phone: '' },
    car: null,
    region: null,
    listPrice: 0,
    discount: 0,
    deposit: 0,
    fees: null,
    overrides: {},
    gifts: catalogGifts(catalog, []),
    dirty: false,
    refreshUnavailable: false,
  };
}

/** Quà của bản chụp giữ thứ tự; món trùng tên + loại với danh mục thì gắn với món đó. Quà danh mục còn lại: chưa tick. */
function giftsFromSnapshot(catalog: EditorCatalog, gifts: GiftLine[]): EditorGift[] {
  const used = new Set<string>();
  const result: EditorGift[] = [];
  for (const g of gifts) {
    const match = catalog.gifts.find((c) => !used.has(c.id) && c.name === g.name && c.kind === g.kind);
    if (match) used.add(match.id);
    result.push({
      key: match ? catalogGiftKey(match.id) : nextCustomKey(result),
      giftId: match?.id ?? null,
      name: g.name,
      kind: g.kind,
      value: g.value,
      checked: true,
    });
  }
  return [...result, ...catalogGifts(catalog, []).filter((g) => !used.has(g.giftId!))];
}

function fromSnapshot(catalog: EditorCatalog, from: NonNullable<EditorInit['from']>): EditorState {
  const snap = structuredClone(from.snapshot);
  const customer =
    from.mode === 'edit'
      ? { leadId: from.leadId, name: snap.customer.name ?? '', phone: snap.customer.phone ?? '' }
      : { leadId: null, name: '', phone: '' };
  return {
    customer,
    car: snap.car,
    region: snap.region,
    listPrice: snap.input.listPrice,
    discount: snap.input.discount,
    deposit: snap.input.deposit,
    fees: snap.input.fees,
    overrides: snap.input.overrides,
    gifts: giftsFromSnapshot(catalog, snap.gifts),
    dirty: false,
    refreshUnavailable: false,
  };
}

export function initialEditorState(catalog: EditorCatalog, opts: EditorInit): EditorState {
  const reduce = createEditorReducer(catalog);
  const { prefill, from } = opts;
  let s: EditorState;
  if (from) {
    s = fromSnapshot(catalog, from);
  } else {
    s = blankState(catalog);
    if (prefill?.modelId) s = reduce(s, { type: 'selectModel', modelId: prefill.modelId });
    if (prefill?.variantId) s = reduce(s, { type: 'selectVariant', variantId: prefill.variantId });
    for (const regionId of [prefill?.regionId, opts.defaultRegionId]) {
      if (regionId && catalog.regions.some((r) => r.id === regionId)) {
        s = reduce(s, { type: 'selectRegion', regionId });
        break;
      }
    }
  }
  if (prefill && from?.mode !== 'edit') {
    s = { ...s, customer: { leadId: prefill.leadId, name: prefill.name, phone: prefill.phone } };
  }
  return { ...s, dirty: false };
}

/**
 * Đầu vào phép tính; null khi chưa đủ xe + nơi đăng ký. Trả object mới (không dùng chung với state).
 * Bỏ các override undefined, và override BH vật chất khi BH vật chất đang tắt.
 */
export function toQuoteInput(s: EditorState): QuoteInput | null {
  if (!s.car || !s.region || !s.fees) return null;
  const fees = structuredClone(s.fees);
  const overrides: Partial<Record<FeeKey, number>> = {};
  for (const [key, value] of Object.entries(s.overrides) as [FeeKey, number | undefined][]) {
    if (value === undefined) continue;
    if (key === 'physical_insurance' && !fees.physicalInsurance.enabled) continue;
    overrides[key] = value;
  }
  return { listPrice: s.listPrice, discount: s.discount, deposit: s.deposit, fees, overrides };
}

export interface DocumentFields {
  title: string;
  labels: FeeLabels;
  dealer: QuoteSnapshot['dealer'];
  footerNote: string | null;
  /** Lời chào khi không có tên khách. */
  defaultGreeting: string;
}

/**
 * Phần "giấy" của bản báo giá (ngoài giá, phí, khách, xe, quà). Tạo mới và nhân bản: theo Cài đặt hiện
 * tại. Sửa (`stored` = bản đã lưu): giữ như bản đã lưu; lời chào mặc định chỉ biết được khi bản đã lưu
 * không có tên khách, còn không thì theo Cài đặt.
 */
export function documentFields(catalog: EditorCatalog, stored?: QuoteSnapshot): DocumentFields {
  const { settings } = catalog;
  if (!stored) {
    return {
      title: settings.title,
      labels: settings.labels,
      dealer: settings.dealer,
      footerNote: settings.footerNote,
      defaultGreeting: settings.defaultGreeting,
    };
  }
  return {
    title: stored.title,
    labels: stored.labels,
    dealer: stored.dealer,
    footerNote: stored.footerNote,
    defaultGreeting: stored.customer.name?.trim() ? settings.defaultGreeting : stored.greeting,
  };
}

/** Quà đã tick, theo thứ tự, như sẽ in trên báo giá. */
export function toGiftLines(s: EditorState): GiftLine[] {
  return s.gifts
    .filter((g) => g.checked)
    .map((g) => ({ name: g.name, kind: g.kind, value: g.kind === 'valued' ? g.value : null }));
}

/**
 * Bản chụp để xem trước và lưu. Tạo mới/nhân bản: số do CSDL cấp, tư vấn viên là `consultant`, phần
 * còn lại theo Cài đặt. Sửa (`stored` = bản đã lưu): giữ số, ngày lập, hạn hiệu lực, tư vấn viên và
 * phần "giấy" của bản đã lưu; chỉ giá, phí, khách, xe, quà theo state.
 */
export function toSnapshot(
  s: EditorState,
  catalog: EditorCatalog,
  consultant: QuoteSnapshot['consultant'],
  now: Date,
  stored?: QuoteSnapshot,
): QuoteSnapshot | null {
  const input = toQuoteInput(s);
  if (!input || !s.car || !s.region) return null;
  const doc = documentFields(catalog, stored);
  const snapshot = buildSnapshot({
    title: doc.title,
    customer: { name: s.customer.name.trim() || null, phone: s.customer.phone.trim() || null },
    car: { ...s.car },
    region: { ...s.region },
    input,
    labels: structuredClone(doc.labels),
    gifts: toGiftLines(s),
    consultant: { ...(stored?.consultant ?? consultant) },
    dealer: { ...doc.dealer },
    footerNote: doc.footerNote,
    now,
    validityDays: catalog.settings.validityDays,
    defaultGreeting: doc.defaultGreeting,
    number: stored?.number ?? null,
    createdAt: stored?.createdAt,
  });
  return stored ? { ...snapshot, validUntil: stored.validUntil } : snapshot;
}
