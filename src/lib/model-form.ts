import type { ColorForm, ImageForm, ModelForm, VariantForm } from './model-schema';

/** Cờ "Cần kiểm tra" đọc từ CSDL (ruling R8: lưu = quản trị xác nhận đã kiểm tra giá). */
export interface ModelReview {
  model: boolean;
  variantIds: string[];
}

type DbRow = Record<string, unknown>;

export interface ModelDbRows {
  model: DbRow;
  variants: DbRow[];
  colors: DbRow[];
  images: DbRow[];
  giftIds: string[];
}

/** Tham số `p` của admin_save_model. */
export interface ModelSavePayload {
  id: string | null;
  slug: string;
  name: string;
  tagline: string | null;
  body_type: ModelForm['bodyType'];
  fuel: ModelForm['fuel'];
  seats: number | null;
  category_id: string;
  description: string | null;
  highlights: ModelForm['highlights'];
  specs: ModelForm['specs'];
  public_promotions: string[];
  hero_image_url: string | null;
  published: boolean;
  variants: { id: string | null; temp_id: string; name: string; list_price: number; lptb_base_price: number; default_discount: number; published: boolean }[];
  colors: { id: string | null; temp_id: string; name: string; hex: string | null; image_url: string | null }[];
  images: { id: string | null; url: string; color_ref: string | null }[];
  gift_ids: string[];
}

export function blankVariant(): VariantForm {
  return { id: null, tempId: crypto.randomUUID(), name: '', listPrice: 0, lptbBasePrice: 0, defaultDiscount: 0, published: true };
}

export function blankColor(): ColorForm {
  return { id: null, tempId: crypto.randomUUID(), name: '', hex: null, imageUrl: null };
}

/** Form xe mới: chưa chọn nhóm phí, ẩn khỏi trang web, có sẵn 1 phiên bản trống. */
export function blankModelForm(): ModelForm {
  return {
    id: null,
    slug: '',
    name: '',
    tagline: null,
    bodyType: 'suv',
    fuel: 'gasoline',
    seats: null,
    categoryId: '',
    description: null,
    highlights: [],
    specs: [],
    publicPromotions: [],
    heroImageUrl: null,
    published: false,
    variants: [blankVariant()],
    colors: [],
    images: [],
    giftIds: [],
  };
}

/** Ảnh gắn với màu không còn trong danh sách thì thành "không gắn màu". */
export function dropMissingColorRefs(images: ImageForm[], colors: ColorForm[]): ImageForm[] {
  const refs = new Set(colors.flatMap((c) => (c.id ? [c.tempId, c.id] : [c.tempId])));
  return images.map((img) => (img.colorRef !== null && !refs.has(img.colorRef) ? { ...img, colorRef: null } : img));
}

/**
 * ModelForm (đã kiểm tra) → tham số của admin_save_model.
 * Không gửi `sort_order` (hàm giữ thứ tự cũ, xe mới xếp cuối) và `needs_review` (lưu = đã kiểm tra).
 * Bỏ giá trị thông số của phiên bản không còn trong form.
 */
export function toSavePayload(f: ModelForm): ModelSavePayload {
  const variantKeys = new Set(f.variants.flatMap((v) => (v.id ? [v.tempId, v.id] : [v.tempId])));
  return {
    id: f.id,
    slug: f.slug,
    name: f.name,
    tagline: f.tagline,
    body_type: f.bodyType,
    fuel: f.fuel,
    seats: f.seats,
    category_id: f.categoryId,
    description: f.description,
    highlights: f.highlights.map((h) => ({ title: h.title, text: h.text })),
    specs: f.specs.map((s) => ({
      group: s.group,
      label: s.label,
      values: Object.fromEntries(Object.entries(s.values).filter(([key]) => variantKeys.has(key))),
    })),
    public_promotions: [...f.publicPromotions],
    hero_image_url: f.heroImageUrl,
    published: f.published,
    variants: f.variants.map((v) => ({
      id: v.id,
      temp_id: v.tempId,
      name: v.name,
      list_price: v.listPrice,
      lptb_base_price: v.lptbBasePrice,
      default_discount: v.defaultDiscount,
      published: v.published,
    })),
    colors: f.colors.map((c) => ({ id: c.id, temp_id: c.tempId, name: c.name, hex: c.hex, image_url: c.imageUrl })),
    images: f.images.map((i) => ({ id: i.id, url: i.url, color_ref: i.colorRef })),
    gift_ids: [...f.giftIds],
  };
}

const GENERIC_SAVE_ERROR = 'Không lưu được xe. Vui lòng thử lại.';

/** Lỗi Postgres/PostgREST khi lưu xe → câu tiếng Việt. */
export function saveErrorMessage(error: { code?: string; message?: string; details?: string }): string {
  const text = `${error.message ?? ''} ${error.details ?? ''}`;
  switch (error.code) {
    case '23505':
      return text.includes('slug') ? 'Đường dẫn này đã được dùng cho xe khác' : GENERIC_SAVE_ERROR;
    case 'P0001':
      return error.message?.trim() || GENERIC_SAVE_ERROR;
    case '23514':
      return 'Dữ liệu không hợp lệ';
    default:
      return GENERIC_SAVE_ERROR;
  }
}

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

function parseHighlights(raw: unknown): ModelForm['highlights'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h): h is Record<string, unknown> => !!h && typeof h === 'object')
    .map((h) => ({ title: String(h.title ?? ''), text: String(h.text ?? '') }))
    .filter((h) => h.title || h.text);
}

function parseSpecs(raw: unknown): ModelForm['specs'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s) => {
      const values: Record<string, string> = {};
      if (s.values && typeof s.values === 'object') {
        for (const [k, v] of Object.entries(s.values)) if (typeof v === 'string' || typeof v === 'number') values[k] = String(v);
      }
      return { group: String(s.group ?? ''), label: String(s.label ?? ''), values };
    });
}

/** Hàng CSDL (snake_case) → ModelForm. Hàng đã có dùng id làm tempId. */
export function toModelForm(rows: ModelDbRows): { form: ModelForm; review: ModelReview } {
  const m = rows.model;
  const form: ModelForm = {
    id: String(m.id),
    slug: String(m.slug ?? ''),
    name: String(m.name ?? ''),
    tagline: text(m.tagline),
    bodyType: m.body_type as ModelForm['bodyType'],
    fuel: m.fuel as ModelForm['fuel'],
    seats: m.seats === null || m.seats === undefined ? null : Number(m.seats),
    categoryId: String(m.category_id ?? ''),
    description: text(m.description),
    highlights: parseHighlights(m.highlights),
    specs: parseSpecs(m.specs),
    publicPromotions: Array.isArray(m.public_promotions) ? m.public_promotions.filter((p): p is string => typeof p === 'string') : [],
    heroImageUrl: text(m.hero_image_url),
    published: Boolean(m.published),
    variants: rows.variants.map((v) => ({
      id: String(v.id),
      tempId: String(v.id),
      name: String(v.name ?? ''),
      listPrice: Number(v.list_price),
      lptbBasePrice: Number(v.lptb_base_price),
      defaultDiscount: Number(v.default_discount ?? 0),
      published: Boolean(v.published),
    })),
    colors: rows.colors.map((c) => ({
      id: String(c.id),
      tempId: String(c.id),
      name: String(c.name ?? ''),
      hex: text(c.hex),
      imageUrl: text(c.image_url),
    })),
    images: rows.images.map((i) => ({ id: String(i.id), url: String(i.url ?? ''), colorRef: text(i.color_id) })),
    giftIds: [...rows.giftIds],
  };
  return {
    form,
    review: {
      model: Boolean(m.needs_review),
      variantIds: rows.variants.filter((v) => Boolean(v.needs_review)).map((v) => String(v.id)),
    },
  };
}
