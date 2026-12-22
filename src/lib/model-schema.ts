import { z } from 'zod';

export const BODY_TYPES = ['suv', 'pickup', 'commercial'] as const;
export const FUELS = ['gasoline', 'diesel', 'electric', 'hybrid'] as const;
export type BodyType = (typeof BODY_TYPES)[number];
export type Fuel = (typeof FUELS)[number];

export const BODY_TYPE_LABELS: Record<BodyType, string> = { suv: 'SUV', pickup: 'Bán tải', commercial: 'Thương mại' };
export const FUEL_LABELS: Record<Fuel, string> = { gasoline: 'Xăng', diesel: 'Dầu', electric: 'Điện', hybrid: 'Hybrid' };

/**
 * Dữ liệu form sửa một dòng xe.
 * `tempId`: hàng đã có dùng chính id; hàng mới dùng `crypto.randomUUID()`.
 * Khóa của `specs[].values` là `tempId` của phiên bản.
 */
export interface ModelForm {
  id: string | null;
  slug: string;
  name: string;
  tagline: string | null;
  bodyType: BodyType;
  fuel: Fuel;
  seats: number | null;
  categoryId: string;
  description: string | null;
  highlights: { title: string; text: string }[];
  specs: { group: string; label: string; values: Record<string, string> }[];
  publicPromotions: string[];
  heroImageUrl: string | null;
  published: boolean;
  variants: { id: string | null; tempId: string; name: string; listPrice: number; lptbBasePrice: number; defaultDiscount: number; published: boolean }[];
  colors: { id: string | null; tempId: string; name: string; hex: string | null; imageUrl: string | null }[];
  images: { id: string | null; url: string; colorRef: string | null }[];
  giftIds: string[];
}

export type VariantForm = ModelForm['variants'][number];
export type ColorForm = ModelForm['colors'][number];
export type ImageForm = ModelForm['images'][number];

const MAX_MONEY = 1_000_000_000_000;

const money = (label: string) =>
  z
    .number(`${label} không hợp lệ`)
    .int(`${label} phải là số nguyên`)
    .min(0, `${label} không được âm`)
    .max(MAX_MONEY, `${label} quá lớn`);

const requiredText = (label: string, max: number) =>
  z.string(`${label} không hợp lệ`).trim().min(1, `${label} không được để trống`).max(max, `${label} tối đa ${max} ký tự`);

/** Chuỗi tùy chọn: cắt khoảng trắng, rỗng thành null. */
const optionalText = (label: string, max: number) =>
  z
    .string(`${label} không hợp lệ`)
    .trim()
    .max(max, `${label} tối đa ${max} ký tự`)
    .nullable()
    .transform((v) => (v ? v : null));

const id = z.guid('Mã không hợp lệ').nullable();
const tempId = z.string().min(1).max(100);

const variantSchema = z
  .object({
    id,
    tempId,
    name: requiredText('Tên phiên bản', 100),
    listPrice: z
      .number('Giá niêm yết không hợp lệ')
      .int('Giá niêm yết phải là số nguyên')
      .positive('Giá niêm yết phải lớn hơn 0')
      .max(MAX_MONEY, 'Giá niêm yết quá lớn'),
    lptbBasePrice: money('Giá tính lệ phí trước bạ'),
    defaultDiscount: money('Giảm giá mặc định'),
    published: z.boolean(),
  })
  .refine((v) => v.defaultDiscount <= v.listPrice, {
    path: ['defaultDiscount'],
    message: 'Giảm giá mặc định không được lớn hơn giá niêm yết',
  });

const colorSchema = z.object({
  id,
  tempId,
  name: requiredText('Tên màu', 100),
  hex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Mã màu phải có dạng #RRGGBB')
    .nullable(),
  imageUrl: optionalText('Ảnh màu', 2000),
});

const imageSchema = z.object({
  id,
  url: z.string().trim().min(1, 'Ảnh thiếu đường dẫn').max(2000, 'Đường dẫn ảnh quá dài'),
  colorRef: z.string().nullable(),
});

const highlightSchema = z.object({
  title: z.string().trim().max(100, 'Tiêu đề điểm nổi bật tối đa 100 ký tự'),
  text: z.string().trim().max(500, 'Nội dung điểm nổi bật tối đa 500 ký tự'),
});

const specSchema = z.object({
  group: z.string().trim().max(100, 'Nhóm thông số tối đa 100 ký tự'),
  label: requiredText('Tên thông số', 100),
  values: z
    .record(z.string(), z.string().trim().max(200, 'Giá trị thông số tối đa 200 ký tự'))
    .transform((values) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''))),
});

/** Báo lỗi ở phần tử thứ hai trở đi có khóa đã gặp. */
function rejectDuplicates(keys: string[], ctx: z.RefinementCtx, path: (i: number) => (string | number)[], message: (i: number) => string) {
  const seen = new Set<string>();
  keys.forEach((key, i) => {
    if (!key) return;
    if (seen.has(key)) ctx.addIssue({ code: 'custom', path: path(i), message: message(i) });
    seen.add(key);
  });
}

export const modelFormSchema: z.ZodType<ModelForm> = z
  .object({
    id,
    slug: z
      .string('Đường dẫn không hợp lệ')
      .trim()
      .min(1, 'Đường dẫn không được để trống')
      .max(100, 'Đường dẫn tối đa 100 ký tự')
      .regex(/^[a-z0-9-]+$/, 'Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang'),
    name: requiredText('Tên xe', 100),
    tagline: optionalText('Khẩu hiệu', 200),
    bodyType: z.enum(BODY_TYPES, 'Kiểu xe không hợp lệ'),
    fuel: z.enum(FUELS, 'Nhiên liệu không hợp lệ'),
    seats: z
      .number('Số chỗ phải là số nguyên dương')
      .int('Số chỗ phải là số nguyên dương')
      .positive('Số chỗ phải là số nguyên dương')
      .max(100, 'Số chỗ tối đa 100')
      .nullable(),
    categoryId: z.guid('Vui lòng chọn nhóm phí'),
    description: optionalText('Mô tả', 5000),
    highlights: z
      .array(highlightSchema)
      .max(20, 'Tối đa 20 điểm nổi bật')
      .transform((rows) => rows.filter((h) => h.title || h.text)),
    specs: z.array(specSchema).max(200, 'Tối đa 200 dòng thông số'),
    publicPromotions: z
      .array(z.string().trim().max(300, 'Khuyến mãi tối đa 300 ký tự'))
      .max(20, 'Tối đa 20 khuyến mãi')
      .transform((rows) => rows.filter((p) => p !== '')),
    heroImageUrl: optionalText('Ảnh đại diện', 2000),
    published: z.boolean(),
    variants: z.array(variantSchema).min(1, 'Cần ít nhất 1 phiên bản').max(50, 'Tối đa 50 phiên bản'),
    colors: z.array(colorSchema).max(50, 'Tối đa 50 màu'),
    images: z.array(imageSchema).max(100, 'Tối đa 100 ảnh'),
    giftIds: z.array(z.guid('Quà tặng không hợp lệ')).max(100, 'Tối đa 100 quà tặng'),
  })
  .superRefine((f, ctx) => {
    const { variants, colors } = f;
    rejectDuplicates(
      variants.map((v) => v.name.trim().toLowerCase()),
      ctx,
      (i) => ['variants', i, 'name'],
      (i) => `Tên phiên bản bị trùng: ${variants[i].name.trim()}`,
    );
    rejectDuplicates(
      variants.map((v) => v.tempId),
      ctx,
      (i) => ['variants', i, 'tempId'],
      () => 'Dữ liệu phiên bản không hợp lệ',
    );
    rejectDuplicates(
      colors.map((c) => c.tempId),
      ctx,
      (i) => ['colors', i, 'tempId'],
      () => 'Dữ liệu màu không hợp lệ',
    );
    const colorRefs = new Set(colors.flatMap((c) => (c.id ? [c.tempId, c.id] : [c.tempId])));
    f.images.forEach((img, i) => {
      if (img.colorRef !== null && !colorRefs.has(img.colorRef)) {
        ctx.addIssue({ code: 'custom', path: ['images', i, 'colorRef'], message: 'Ảnh gắn với màu không có trong danh sách màu' });
      }
    });
  });
