# Website xe Ford + công cụ báo giá: Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây trang web giới thiệu xe Ford cho khách và khu quản trị, nơi tư vấn viên tạo báo giá theo mẫu "THƯ BÁO GIÁ" rồi xuất ra PNG, PDF và Excel.

**Architecture:**
- Next.js (App Router) chạy trên Netlify, Supabase lo Postgres, Auth và Storage.
- **Phép tính báo giá** là một module TypeScript thuần, dùng chung cho màn hình tạo báo giá, máy chủ và mọi bản xuất.
- **Phân quyền** bằng Row Level Security trong Postgres. Khách chỉ đọc qua các view công khai và chỉ gửi được thông tin qua hàm `submit_lead`.
- **Xuất file** làm hoàn toàn trên trình duyệt.

**Tech Stack:**
- Next.js 16, React 19, TypeScript (strict), Tailwind CSS 4.
- `@supabase/supabase-js` 2, `@supabase/ssr` 0.12, zod 4.
- `html-to-image`, `jspdf`, `exceljs`, `@dnd-kit/sortable`, `@fontsource/be-vietnam-pro`.
- Kiểm thử: Vitest, `pg` (cho test CSDL), `@playwright/test` **1.63.0** (khớp bản Chromium cài sẵn).
- Triển khai: Netlify (`@netlify/plugin-nextjs`).

**Spec:** `docs/superpowers/specs/2026-12-21-ford-website-design.md`

## Global Constraints

- **Ngôn ngữ:** toàn bộ chữ trên giao diện là tiếng Việt. `<html lang="vi">`.
- **Font:** Be Vietnam Pro, nạp từ gói `@fontsource/be-vietnam-pro` (không gọi Google Fonts lúc build).
- **Tiền:**
  - Là số nguyên VND, hiển thị bằng `formatVnd` (dấu chấm ngăn nghìn, ví dụ `1.699.000.000`).
  - Kiểu `bigint` trong Postgres, `number` trong TypeScript.
- **Tỷ lệ phần trăm:** lưu dạng số thập phân (12% → `0.12`). Mọi phép nhân tỷ lệ đi qua basis point nguyên (`Math.round(rate * 10000)`).
- **Thời gian:**
  - Năm của số báo giá và mọi ngày hiển thị tính theo múi giờ `Asia/Ho_Chi_Minh`.
  - Ngày hiển thị dạng `dd/mm/yyyy`.
- **Màn hình:** mọi trang dùng tốt ở chiều rộng 375px. Khu quản trị cũng ưu tiên điện thoại.
- **Nút bấm:** chiều cao tối thiểu 44px.
- **Giao diện:** component tự viết bằng Tailwind trong `src/components/ui`, không dùng shadcn CLI. Màu nhấn xanh Ford `#003478`.
- **Bảo mật:**
  - Khóa `SUPABASE_SERVICE_ROLE_KEY` chỉ được dùng trong file có `import 'server-only'`.
  - Mọi bảng trong `public` phải bật RLS.
- **Nền tảng:** mã nguồn không dùng tính năng riêng của Vercel hay Netlify, ngoài `netlify.toml`.
- **Bản quyền thương hiệu:** không commit logo hay ảnh xe của Ford. Logo và ảnh do quản trị tải lên.
- **Đầu trang và chân trang** của trang công khai ghi tên đại lý. Chân trang có dòng: "Website của tư vấn bán hàng / đại lý Ford, không phải website chính thức của Ford Việt Nam."
- **Biến môi trường:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`. Không bắt buộc: `RESEND_API_KEY`, `RESEND_FROM`.

## Review Focus

1. **Hai người lưu báo giá cùng lúc, hoặc lưu sát giao thừa.**
   - Hai báo giá không bao giờ trùng số.
   - Báo giá lưu lúc 31/12 23:30 giờ Việt Nam vẫn mang năm cũ. Báo giá lưu lúc 01/01 00:30 bắt đầu lại từ `0001` của năm mới.
   - Test ở Task 4.
2. **Số tiền vô lý:** giảm giá lớn hơn giá xe, số âm, cọc lớn hơn giá lăn bánh, số lẻ.
   - Không lưu được, báo lỗi tiếng Việt rõ ràng, không bao giờ xuất ra file.
   - Test ở Task 2 và Task 16.
3. **Báo giá dài:** tên khách dài, tên phiên bản dài, 10 món quà.
   - PNG dài ra theo nội dung, không bị cắt chữ.
   - PDF vẫn đúng 1 trang A4 (thu nhỏ cho vừa).
   - Test ở Task 15.
4. **Ảnh xe hoặc logo lỗi** (link hỏng, không có ảnh).
   - Vẫn xuất được PNG, PDF và Excel, chỉ thiếu ảnh. Không treo, không báo lỗi chung chung.
   - Test ở Task 15.
5. **Quản trị tự khóa mình**, hoặc tư vấn viên tự nâng quyền.
   - Luôn còn ít nhất một quản trị đang hoạt động.
   - Tư vấn viên không tự đổi được `role` hay `active` của mình.
   - Test ở Task 4.

---

## Cấu trúc file

```
netlify.toml · next.config.ts · vitest.config.ts · playwright.config.ts · .env.example
.github/workflows/keep-alive.yml
supabase/migrations/0001_schema.sql      bảng, hàm, trigger
supabase/migrations/0002_rls.sql         RLS, view công khai, quyền
supabase/migrations/0003_storage.sql     bucket "media" + quyền
supabase/seed.sql                        dữ liệu mẫu
supabase/setup.sql                       (sinh tự động) gộp migrations + seed để dán vào SQL Editor
supabase/tests/bootstrap.sql             giả lập auth/storage/role của Supabase trên Postgres thường
scripts/bundle-sql.mjs · scripts/db-test-reset.sh
src/proxy.ts                             làm mới phiên đăng nhập cho /admin
src/lib/{money,phone,text,dates,action-result,auth}.ts
src/lib/quote/{types,labels,calc,fixtures,snapshot,schema,filename}.ts
src/lib/supabase/{server,browser,public,service}.ts
src/lib/data/{public,admin}.ts           truy vấn đọc
src/lib/export/{png,pdf,xlsx,share}.ts
src/lib/image/compress.ts · src/lib/notify/email.ts
src/components/ui/*                      Button, Input, MoneyInput, Select, Combobox, Dialog, Badge, SortableList, ImageUploader
src/components/quote/{theme.ts,QuoteDocument.tsx,QuotePreview.tsx,ExportBar.tsx,editor-state.ts,QuoteEditor.tsx}
src/app/(site)/{layout,page}.tsx · src/app/(site)/xe/[slug]/page.tsx · src/app/(site)/_components/*
src/app/sitemap.ts · src/app/robots.ts · src/app/api/health/route.ts · src/app/actions/lead.ts
src/app/admin/(auth)/{dang-nhap,thiet-lap}/page.tsx
src/app/admin/(panel)/layout.tsx + page.tsx (tổng quan)
src/app/admin/(panel)/{bao-gia,khach-hang,xe,qua-tang,phi,cai-dat,tai-khoan,ho-so}/…  mỗi mục có actions.ts riêng
src/app/dev/bao-gia-mau/page.tsx         trang mẫu báo giá (chỉ khi NODE_ENV !== 'production')
tests/unit/* · tests/db/* · e2e/*
```

Ghi chú:
- **Không có Docker**, nên không chạy được Supabase đầy đủ ở máy này.
  - CSDL được kiểm thử bằng Postgres 16 có sẵn, cộng phần giả lập ở `supabase/tests/bootstrap.sql`.
  - Phần giao diện được kiểm tra bằng typecheck, lint, build và test Playwright trên trang mẫu báo giá.
  - Bộ e2e đầy đủ (`e2e/full/*`) chỉ chạy khi có biến `E2E_FULL=1` trỏ tới một dự án Supabase thật (Task 20).
- **Mọi server action:**
  - Trả về `ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }`.
  - Gọi `requireStaff()` hoặc `requireAdmin()` trước, rồi kiểm tra đầu vào bằng zod.
  - Sau khi ghi thành công gọi `revalidatePath`: khi dữ liệu công khai đổi thì `revalidatePath('/', 'layout')`, còn lại là đường dẫn của khu quản trị đó.

---

### Task 1: Khung dự án + tiện ích tiền, SĐT, chữ, ngày

**Files:**
- Create: dự án Next.js (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `src/app/layout.tsx`, `src/app/globals.css`), `netlify.toml`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `.gitignore`
- Create: `src/lib/money.ts`, `src/lib/phone.ts`, `src/lib/text.ts`, `src/lib/dates.ts`, `src/lib/action-result.ts`
- Test: `tests/unit/money.test.ts`, `tests/unit/phone.test.ts`, `tests/unit/text.test.ts`, `tests/unit/dates.test.ts`

**Interfaces:**
- Produces:
  - `formatVnd(n: number): string`
  - `parseMoneyInput(raw: string): number | null`
  - `parsePercentInput(raw: string): number | null` (trả về tỷ lệ, ví dụ 0.12)
  - `formatPercent(rate: number): string`
  - `normalizeVnPhone(raw: string): string | null`
  - `zaloLink(phone: string): string`, `telLink(phone: string): string`
  - `slugify(s: string): string`, `stripDiacritics(s: string): string`, `toUpperVi(s: string): string`
  - `formatDateVi(iso: string): string`, `addDaysIso(iso: string, days: number): string`, `vnYear(iso: string): number`
  - `type ActionResult<T = null>`
  - Script npm: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (Vitest project `unit`), `test:db`, `test:e2e` (`playwright test --trace off`), `db:bundle`.

- [ ] **Step 1: Dựng khung dự án**

  Dùng `create-next-app@16` (TypeScript, Tailwind, App Router, `src/`, ESLint, alias `@/*`, npm). Thư mục không trống nên dựng ở thư mục nháp rồi chuyển vào, giữ nguyên `README.md` và `docs/`.

  Cài thêm:
  - `@supabase/supabase-js @supabase/ssr zod html-to-image jspdf exceljs @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities @fontsource/be-vietnam-pro server-only`
  - Dev: `vitest pg @types/pg tsx @playwright/test@1.63.0`

  Cấu hình:
  - `vitest.config.ts` có 2 project: `unit` (`tests/unit/**`, môi trường node) và `db` (`tests/db/**`, `fileParallelism: false`).
  - `playwright.config.ts`: thư mục `e2e`, `webServer` chạy `npm run dev`, cổng 3000.
  - `netlify.toml`: `[build] command = "npm run build"`, `publish = ".next"`, `[[plugins]] package = "@netlify/plugin-nextjs"`, `NODE_VERSION = "22"`.
  - `layout.tsx`: import các weight 400/500/600/700/800 của Be Vietnam Pro, `lang="vi"`.

- [ ] **Step 2: Viết test (phải fail)**

```ts
// tests/unit/money.test.ts
expect(formatVnd(1699000000)).toBe('1.699.000.000'); expect(formatVnd(530700)).toBe('530.700'); expect(formatVnd(0)).toBe('0');
expect(parseMoneyInput('1.699.000.000')).toBe(1699000000);
expect(parseMoneyInput('2.599.000.000 đ')).toBe(2599000000); expect(parseMoneyInput('2.599.000.000 VNĐ')).toBe(2599000000);
expect(parseMoneyInput('900tr')).toBe(900000000); expect(parseMoneyInput('900 triệu')).toBe(900000000);
expect(parseMoneyInput('1,5ty')).toBe(1500000000); expect(parseMoneyInput('1.5 tỷ')).toBe(1500000000);
expect(parseMoneyInput('500k')).toBe(500000); expect(parseMoneyInput('530.700')).toBe(530700); expect(parseMoneyInput('0')).toBe(0);
expect(parseMoneyInput('')).toBeNull(); expect(parseMoneyInput('abc')).toBeNull(); expect(parseMoneyInput('-5')).toBeNull();
expect(parsePercentInput('12')).toBe(0.12); expect(parsePercentInput('1,4')).toBe(0.014); expect(parsePercentInput('0')).toBe(0);
expect(parsePercentInput('101')).toBeNull(); expect(parsePercentInput('')).toBeNull();
expect(formatPercent(0.12)).toBe('12'); expect(formatPercent(0.014)).toBe('1,4');
// tests/unit/phone.test.ts
expect(normalizeVnPhone('0912 345 678')).toBe('0912345678'); expect(normalizeVnPhone('+84 912 345 678')).toBe('0912345678');
expect(normalizeVnPhone('84912345678')).toBe('0912345678'); expect(normalizeVnPhone('02838123456')).toBe('02838123456');
expect(normalizeVnPhone('091234567')).toBeNull(); expect(normalizeVnPhone('0123456789')).toBeNull();
expect(zaloLink('0912345678')).toBe('https://zalo.me/0912345678'); expect(telLink('0912345678')).toBe('tel:0912345678');
// tests/unit/text.test.ts
expect(slugify('Mustang Mach-E')).toBe('mustang-mach-e'); expect(slugify('  Đường phố  Ranger! ')).toBe('duong-pho-ranger');
expect(stripDiacritics('Nguyễn Văn Đức')).toBe('Nguyen Van Duc'); expect(toUpperVi('anh minh')).toBe('ANH MINH');
// tests/unit/dates.test.ts
expect(formatDateVi('2026-12-31T17:30:00Z')).toBe('01/01/2027'); expect(vnYear('2026-12-31T16:30:00Z')).toBe(2026);
expect(addDaysIso('2026-12-21T03:00:00.000Z', 7)).toBe('2026-12-28T03:00:00.000Z');
```

- [ ] **Step 3: Chạy `npm test`.** Kết quả mong đợi: FAIL (chưa có module).

- [ ] **Step 4: Viết các hàm**

  **`parseMoneyInput`**
  - Bỏ hậu tố `đ`, `vnđ`, `vnd` (không phân biệt hoa thường).
  - Nếu có hậu tố số lượng:
    - `k`/`nghìn`/`ngàn` = ×1.000
    - `tr`/`triệu` = ×1.000.000
    - `ty`/`tỷ`/`tỉ` = ×1.000.000.000
    - Phần số được có đúng một dấu `,` hoặc `.` làm dấu thập phân.
  - Nếu không có hậu tố: bỏ mọi `.`, `,` và khoảng trắng rồi phải còn toàn chữ số.
  - Kết quả làm tròn về số nguyên.

  **`normalizeVnPhone`**
  - Bỏ khoảng trắng, `.` và `-`. Đổi `+84` hoặc `84` ở đầu thành `0`.
  - Hợp lệ khi:
    - di động 10 số khớp `^0[35789]\d{8}$`,
    - hoặc cố định 11 số khớp `^02\d{9}$`.

- [ ] **Step 5: Chạy `npm test && npm run typecheck && npm run lint && npm run build`.** Kết quả mong đợi: tất cả PASS.

- [ ] **Step 6: Commit** `git add -A && git commit -m "Scaffold Next.js app with money, phone, text and date helpers"`

---

### Task 2: Bộ tính báo giá

**Files:**
- Create: `src/lib/quote/types.ts`, `src/lib/quote/labels.ts`, `src/lib/quote/calc.ts`, `src/lib/quote/fixtures.ts`
- Test: `tests/unit/calc.test.ts`

**Interfaces:**
- Produces:
```ts
export const FEE_KEYS = ['registration_tax','plate','civil_insurance','inspection','physical_insurance','road','service'] as const;
export type FeeKey = typeof FEE_KEYS[number];
export type FeeLabels = Record<FeeKey, { label: string; document: string }>;
export interface CategoryFees { lptbMode: 'province' | 'fixed'; lptbMultiplier: number; lptbFixedRate: number; lptbZeroNote: string | null;
  plateClass: 'car' | 'other'; civilInsuranceFee: number; inspectionFee: number; roadFeeYear: number }
export interface RegionFees { lptbRate: number; plateFeeCar: number; plateFeeOther: number }
export interface FeeContext { category: CategoryFees; region: RegionFees; lptbBasePrice: number; registrationServiceFee: number;
  physicalInsurance: { enabled: boolean; rate: number } }
export interface QuoteInput { listPrice: number; discount: number; deposit: number; fees: FeeContext; overrides: Partial<Record<FeeKey, number>> }
export interface FeeLine { key: FeeKey; label: string; document: string; amount: number | null; autoAmount: number | null; overridden: boolean }
export interface QuoteTotals { listPrice: number; discount: number; specialPrice: number; feesTotal: number; onRoad: number; deposit: number; remaining: number }
export interface QuoteComputation { lines: FeeLine[]; totals: QuoteTotals }
export interface GiftLine { name: string; kind: 'accessory' | 'valued'; value: number | null }
// labels.ts
export const DEFAULT_FEE_LABELS: FeeLabels;
// calc.ts
export function registrationTaxBasisPoints(ctx: FeeContext): number;
export function autoFeeAmounts(ctx: FeeContext, specialPrice: number): Record<FeeKey, number | null>;
export function computeQuote(input: QuoteInput, labels: FeeLabels): QuoteComputation;
export function validateQuoteInput(input: QuoteInput): string[];
// fixtures.ts
export const SAMPLE_MACH_E_INPUT: QuoteInput;   // đúng mẫu chủ dự án gửi
```

- [ ] **Step 1: Viết test (phải fail)**

```ts
// SAMPLE_MACH_E_INPUT: listPrice 2_599_000_000, discount 900_000_000, deposit 50_000_000, lptbBasePrice 2_599_000_000,
//   category { lptbMode:'fixed', lptbFixedRate:0, lptbMultiplier:1, lptbZeroNote:'Thuế trước bạ xe điện 0%', plateClass:'car',
//              civilInsuranceFee:530_700, inspectionFee:90_000, roadFeeYear:1_560_000 },
//   region { lptbRate:0.10, plateFeeCar:14_000_000, plateFeeOther:500_000 }, registrationServiceFee:6_000_000,
//   physicalInsurance { enabled:false, rate:0.014 }, overrides {}
test('mẫu Mach-E khớp từng đồng', () => {
  const { lines, totals } = computeQuote(SAMPLE_MACH_E_INPUT, DEFAULT_FEE_LABELS);
  expect(totals).toEqual({ listPrice: 2599000000, discount: 900000000, specialPrice: 1699000000,
    feesTotal: 22180700, onRoad: 1721180700, deposit: 50000000, remaining: 1671180700 });
  expect(lines.map(l => l.key)).toEqual([...FEE_KEYS]);
  expect(lines.map(l => l.amount)).toEqual([0, 14000000, 530700, 90000, null, 1560000, 6000000]);
  expect(lines[0].document).toBe('Thuế trước bạ xe điện 0%');
});
test('xe xăng Hà Nội 12%', () => { /* category province ×1, region 0.12, lptbBasePrice 1_545_000_000 → registration_tax 185_400_000 */ });
test('bán tải: 60% mức tỉnh', () => { /* region 0.12, multiplier 0.6, base 1_000_000_000 → 72_000_000; registrationTaxBasisPoints = 720 */ });
test('xe 16 chỗ: cố định 2%, biển số loại "other"', () => { /* base 1_000_000_000 → 20_000_000; plate = plateFeeOther */ });
test('sửa tay một dòng', () => { /* overrides.plate = 1_000_000 → line.amount 1_000_000, autoAmount 14_000_000, overridden true; feesTotal 9_180_700 */ });
test('BH vật chất bật: Giá ưu đãi × tỷ lệ', () => { /* enabled, rate 0.014 → round(1_699_000_000*0.014) = 23_786_000 */ });
test('BH vật chất tắt thì bỏ qua số sửa tay', () => { /* overrides.physical_insurance=5_000_000, enabled false → amount null */ });
test('cọc 0 → còn lại = lăn bánh', () => { /* deposit 0 → remaining === onRoad */ });
test('validateQuoteInput', () => {
  expect(validateQuoteInput(SAMPLE_MACH_E_INPUT)).toEqual([]);
  expect(validateQuoteInput({ ...SAMPLE_MACH_E_INPUT, discount: 3_000_000_000 })).toContain('Giảm giá không được lớn hơn giá xe');
  expect(validateQuoteInput({ ...SAMPLE_MACH_E_INPUT, listPrice: 0 })).toContain('Giá xe phải lớn hơn 0');
  expect(validateQuoteInput({ ...SAMPLE_MACH_E_INPUT, discount: -1 })).toContain('Giảm giá không được âm');
  expect(validateQuoteInput({ ...SAMPLE_MACH_E_INPUT, deposit: 2_000_000_000 })).toContain('Tiền cọc không được lớn hơn giá lăn bánh');
  expect(validateQuoteInput({ ...SAMPLE_MACH_E_INPUT, overrides: { plate: -5 } })).toContain('Chi phí không được âm');
  expect(validateQuoteInput({ ...SAMPLE_MACH_E_INPUT, deposit: 1.5 })).toContain('Số tiền phải là số nguyên');
});
```

- [ ] **Step 2: Chạy `npx vitest run tests/unit/calc.test.ts`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `types.ts`, `labels.ts`, `calc.ts`, `fixtures.ts`**

  **`DEFAULT_FEE_LABELS`** (chép đúng chữ trong mẫu):

  | Khóa | Nhãn | Chứng từ |
  |---|---|---|
  | `registration_tax` | Thuế trước bạ | Biên lai lệ phí trước bạ |
  | `plate` | Phí đăng ký biển số | Cấp biển số |
  | `civil_insurance` | Bảo hiểm dân sự | Hóa đơn bản chính |
  | `inspection` | Phí đăng kiểm | Hóa đơn bản chính |
  | `physical_insurance` | Bảo hiểm vật chất xe | (trống) |
  | `road` | Phí sử dụng đường bộ 1 năm | Biên lai lệ phí bản chính |
  | `service` | DV đăng ký | Đăng ký xe |

  **Lệ phí trước bạ:**
  - Basis point = `mode==='province'` ? `Math.round(region.lptbRate*10000*multiplier)` : `Math.round(lptbFixedRate*10000)`.
  - Số tiền = `Math.round(base*bp/10000)`.
  - Khi số tiền bằng 0 và có `lptbZeroNote` thì cột chứng từ dùng ghi chú đó.

- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.

- [ ] **Step 5: Commit** `git commit -m "Add quote calculation engine with sample-quote tests"`

---

### Task 3: Bản chụp báo giá, schema, tên file

**Files:**
- Create: `src/lib/quote/snapshot.ts`, `src/lib/quote/schema.ts`, `src/lib/quote/filename.ts`. Bổ sung `SAMPLE_SNAPSHOT` và `LONG_SNAPSHOT` vào `fixtures.ts`.
- Test: `tests/unit/snapshot.test.ts`

**Interfaces:**
- Consumes: Task 1 (`toUpperVi`, `addDaysIso`, `stripDiacritics`) và Task 2 (mọi kiểu dữ liệu, `computeQuote`).
- Produces:
```ts
export interface QuoteSnapshot {
  version: 1; number: string | null; createdAt: string; validUntil: string; title: string; greeting: string;
  customer: { name: string | null; phone: string | null };
  car: { modelId: string; modelName: string; variantId: string; variantName: string; colorId: string | null; colorName: string | null; imageUrl: string | null };
  region: { id: string; name: string };
  input: QuoteInput; labels: FeeLabels; lines: FeeLine[]; totals: QuoteTotals; gifts: GiftLine[];
  consultant: { name: string; phone: string | null; zalo: string | null; title: string | null };
  dealer: { name: string; address: string | null; hotline: string | null; logoUrl: string | null };
  footerNote: string | null;
}
export interface BuildSnapshotArgs extends Pick<QuoteSnapshot,'title'|'customer'|'car'|'region'|'input'|'labels'|'gifts'|'consultant'|'dealer'|'footerNote'> {
  now: Date; validityDays: number; defaultGreeting: string; number?: string | null; createdAt?: string }
export function buildSnapshot(a: BuildSnapshotArgs): QuoteSnapshot;
export function recomputeSnapshot(s: QuoteSnapshot): QuoteSnapshot;   // tính lại lines/totals từ s.input + s.labels
export const quoteSnapshotSchema: z.ZodType<QuoteSnapshot>;
export function quoteFileName(s: QuoteSnapshot, ext: 'png' | 'pdf' | 'xlsx'): string;
// fixtures.ts
export const SAMPLE_SNAPSHOT: QuoteSnapshot;  // Mach-E, number 'BG-2026-0123', 3 quà TẶNG + 3 quà có trị giá đúng như mẫu
export const LONG_SNAPSHOT: QuoteSnapshot;    // tên khách 60 ký tự, phiên bản 'Ranger Raptor 2.0L Bi-Turbo 4x4 AT', 10 quà, imageUrl hỏng
```

- [ ] **Step 1: Viết test (phải fail)**

```ts
test('buildSnapshot', () => {
  const s = buildSnapshot({ ...args, now: new Date('2026-12-21T03:00:00Z'), validityDays: 7, customer: { name: 'anh Minh', phone: null } });
  expect(s.greeting).toBe('ANH MINH'); expect(s.validUntil).toBe('2026-12-28T03:00:00.000Z'); expect(s.totals.onRoad).toBe(1721180700);
  expect(buildSnapshot({ ...args, customer: { name: null, phone: null } }).greeting).toBe('QUÝ KHÁCH HÀNG');
  expect(buildSnapshot({ ...args, createdAt: '2026-12-01T00:00:00.000Z' }).validUntil).toBe('2026-12-08T00:00:00.000Z');
});
test('recomputeSnapshot sửa lại tổng do client gửi sai', () => {
  const tampered = { ...SAMPLE_SNAPSHOT, totals: { ...SAMPLE_SNAPSHOT.totals, onRoad: 1 } };
  expect(recomputeSnapshot(tampered).totals.onRoad).toBe(1721180700);
});
test('schema', () => {
  expect(quoteSnapshotSchema.safeParse(SAMPLE_SNAPSHOT).success).toBe(true);
  expect(quoteSnapshotSchema.safeParse({ ...SAMPLE_SNAPSHOT, version: 2 }).success).toBe(false);
});
test('quoteFileName', () => {
  expect(quoteFileName(SAMPLE_SNAPSHOT, 'png')).toBe('BaoGia_BG-2026-0123_Mustang-Mach-E_Anh-Minh.png');
  expect(quoteFileName({ ...SAMPLE_SNAPSHOT, number: null, customer: { name: null, phone: null } }, 'pdf')).toBe('BaoGia_Mustang-Mach-E.pdf');
});
```

- [ ] **Step 2: Chạy test.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code.** `quoteFileName`: dùng tên dòng xe (không kèm phiên bản), bỏ dấu, khoảng trắng thành `-`, chỉ giữ `[A-Za-z0-9-]`.
- [ ] **Step 4: Chạy test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add quote snapshot, schema and file naming"`

---

### Task 4: CSDL: bảng, hàm, trigger + bộ test CSDL

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `supabase/tests/bootstrap.sql`, `scripts/bundle-sql.mjs`, `scripts/db-test-reset.sh`
- Test: `tests/db/helpers.ts`, `tests/db/schema.test.ts`

**Interfaces:**
- Produces (các task sau dựa vào đúng những tên bảng và cột này):
```
settings(id int pk =1, dealer_name, hotline, zalo, address, logo_url, banner_image_url, banner_title, banner_subtitle,
         notify_emails text[] default '{}', quote_title default 'THƯ BÁO GIÁ', quote_greeting default 'QUÝ KHÁCH HÀNG',
         quote_validity_days int default 7, quote_footer_note, registration_service_fee bigint default 6000000,
         physical_insurance_rate numeric(6,4) default 0.014, fee_labels jsonb (= DEFAULT_FEE_LABELS), updated_at)
profiles(id uuid pk → auth.users on delete cascade, email, full_name, phone, zalo, title default 'Tư vấn bán hàng',
         role text check ('admin','sales') default 'sales', active bool default true, last_region_id → regions on delete set null, created_at)
vehicle_categories(id uuid, name, lptb_mode check ('province','fixed'), lptb_multiplier numeric(4,2) default 1, lptb_fixed_rate numeric(6,4) default 0,
         lptb_zero_note, plate_class check ('car','other'), civil_insurance_fee bigint, inspection_fee bigint, road_fee_year bigint,
         sort_order int, needs_review bool default true)
regions(id uuid, name unique, lptb_rate numeric(6,4), plate_fee_car bigint, plate_fee_other bigint, sort_order, active bool default true, needs_review bool default true)
models(id uuid, slug unique, name, tagline, body_type check ('suv','pickup','commercial'), fuel check ('gasoline','diesel','electric','hybrid'),
       seats int, category_id → vehicle_categories, description, highlights jsonb default '[]' ([{title,text}]),
       specs jsonb default '[]' ([{group,label,values:{<variantId>:text}}]), public_promotions text[] default '{}',
       hero_image_url, published bool default false, sort_order, needs_review bool default true, created_at, updated_at)
colors(id, model_id → models cascade, name, hex, image_url, sort_order)
model_images(id, model_id → models cascade, url, color_id → colors set null, sort_order)
variants(id, model_id → models cascade, name, list_price bigint, lptb_base_price bigint, default_discount bigint default 0,
         published bool default true, sort_order, needs_review bool default true)
gift_items(id, name, kind check ('accessory','valued'), default_value bigint null, active bool default true, sort_order)
gift_item_models(gift_item_id → gift_items cascade, model_id → models cascade, pk(gift_item_id, model_id))
leads(id, full_name, phone not null, model_id → models set null, variant_id → variants set null, region_id → regions set null,
      need check ('quote','test_drive','installment','consult') default 'quote', note, status check ('new','contacted','quoted','won','lost') default 'new',
      internal_note, created_at, updated_at)
quotes(id uuid, number text unique, year int, seq int, created_by → profiles, lead_id → leads set null, customer_name, customer_phone,
       model_name, variant_name, total_on_road bigint, deposit bigint, remaining bigint, snapshot jsonb not null, created_at, updated_at)
quote_counters(year int pk, last_seq int)
fn is_staff() / is_admin() → boolean       security definer, stable (chỉ tính profile đang active)
fn next_quote_number(p_at timestamptz default now()) → text   'BG-<năm VN>-<4 số>'
fn submit_lead(p_full_name, p_phone, p_model_id, p_variant_id, p_region_id, p_need, p_note) → text  'ok' | 'duplicate'   security definer
fn admin_save_model(p jsonb) → uuid        security invoker; ghi model + variants + colors + images + gift links trong 1 giao dịch
fn reorder_models(p_ids uuid[]) → void     security invoker
trigger quotes BEFORE INSERT: gán number/year/seq bằng next_quote_number(new.created_at), ghi số vào snapshot->'number'
trigger quotes AFTER INSERT: lead_id có giá trị và leads.status ∈ ('new','contacted') → 'quoted'
trigger profiles: người không phải admin không đổi được role/active; sau mỗi update/delete phải còn ≥1 admin đang active
trigger updated_at cho settings, models, leads, quotes
```
- Test helper `tests/db/helpers.ts`:
  - `withClient(fn)`: mở một giao dịch, cuối cùng rollback.
  - `asAnon(c)`, `asUser(c, userId)`: `set local role` + `set local request.jwt.claims`.
  - `createStaff(c, role): Promise<string>`.

- [ ] **Step 1: Viết `bootstrap.sql` (bản giả lập Supabase cho test)**
  - Tạo role `anon`, `authenticated` (nologin) và `service_role` (nologin bypassrls).
  - Schema `auth`:
    - `auth.users(id uuid pk, email text)`.
    - `auth.uid()` đọc `current_setting('request.jwt.claims', true)::jsonb->>'sub'`.
  - Schema `storage`:
    - `storage.buckets(id, name, public)`.
    - `storage.objects(id, bucket_id, name, owner)` có bật RLS.
    - `storage.foldername(text)`.
  - Đặt `alter default privileges in schema public grant all on tables/functions/sequences to anon, authenticated, service_role`, giống Supabase thật: anon có quyền trên bảng, chỉ RLS đứng chặn.

  `scripts/db-test-reset.sh`:
  - Tạo lại CSDL `ford_test`.
  - Nạp `bootstrap.sql`, rồi `supabase/setup.sql`.
  - Kết nối qua `DATABASE_URL`, mặc định `postgresql://ford:ford@localhost:5432/ford_test`. Script tự tạo role `ford` superuser bằng `su postgres -c psql` nếu chưa có.

  `scripts/bundle-sql.mjs`:
  - Nối `migrations/*.sql` (theo thứ tự tên) với `seed.sql` thành `supabase/setup.sql`.
  - Có cờ `--check`: thoát với mã 1 nếu file đang commit đã cũ.

- [ ] **Step 2: Viết test (phải fail)**

```ts
test('số báo giá tăng dần, mỗi năm (giờ VN) bắt đầu lại', async () => withClient(async c => {
  expect(await q(c, "select next_quote_number('2026-03-01T00:00:00Z')")).toBe('BG-2026-0001');
  expect(await q(c, "select next_quote_number('2026-12-31T16:30:00Z')")).toBe('BG-2026-0002'); // 23:30 giờ VN
  expect(await q(c, "select next_quote_number('2026-12-31T17:30:00Z')")).toBe('BG-2027-0001'); // 00:30 giờ VN
}));
test('2 kết nối cùng lưu báo giá thì không trùng số', async () => { /* 2 client pg riêng, mỗi bên insert 20 quotes song song
   (Promise.all), commit; select count(distinct number) = 40. Dọn dữ liệu sau test. */ });
test('insert quote: gán số và ghi vào snapshot', ...);           // snapshot->>'number' = number
test('báo giá gắn khách: khách mới chuyển sang quoted, khách won giữ nguyên', ...);
test('submit_lead: ok rồi duplicate trong 10 phút; SĐT sai thì raise', ...); // p_phone '123' → lỗi; tên > 100 ký tự → lỗi
test('tư vấn viên không tự nâng quyền', ...);   // asUser(sales): update profiles set role='admin' where id=self → lỗi
test('không khóa được quản trị cuối cùng', ...); // asUser(admin duy nhất): update set active=false where id=self → lỗi 'Phải còn ít nhất một quản trị đang hoạt động'
test('admin_save_model ghi trọn gói và xóa phần đã bỏ', ...); // tạo model 2 variants → lưu lại với 1 variant → còn 1; payload lỗi → không thay đổi gì
```

- [ ] **Step 3: Chạy `npm run db:bundle && npm run test:db`.** Kết quả mong đợi: FAIL.

- [ ] **Step 4: Viết `0001_schema.sql`**
  - `next_quote_number` dùng `insert … on conflict (year) do update set last_seq = quote_counters.last_seq + 1 returning last_seq`, nên an toàn khi chạy song song. Năm lấy theo `extract(year from p_at at time zone 'Asia/Ho_Chi_Minh')`.
  - `submit_lead` kiểm tra `p_phone ~ '^0\d{9,10}$'`, tên 1–100 ký tự, ghi chú tối đa 1000 ký tự. Cùng SĐT đã có trong 10 phút thì trả `'duplicate'`.
  - Định dạng payload của `admin_save_model`:
    - Gồm các trường của `models`, cộng `variants[]`, `colors[]`, `images[]`, `gift_ids[]`.
    - Mỗi phần tử có `id` (có thể null).
    - `images[].color_ref` trỏ tới `id` hoặc `temp_id` của màu.

- [ ] **Step 5: Chạy `npm run db:bundle && npm run test:db`.** Kết quả mong đợi: PASS.
- [ ] **Step 6: Commit** `git commit -m "Add database schema, functions and DB test harness"`

---

### Task 5: Phân quyền (RLS), view công khai, kho ảnh

**Files:**
- Create: `supabase/migrations/0002_rls.sql`, `supabase/migrations/0003_storage.sql`
- Test: `tests/db/rls.test.ts`

**Interfaces:**
- Produces các view công khai (anon và authenticated được `select`):
  - `public_settings`: chỉ có dealer_name, hotline, zalo, address, logo_url, banner_*.
  - `public_models`: published.
  - `public_variants`: published và thuộc dòng xe published. Cột: id, model_id, name, list_price, sort_order.
  - `public_colors`, `public_model_images`: thuộc dòng xe published.
  - `public_regions`: id, name, sort_order; chỉ nơi đang active.
  - Bucket `media`: public.
- Ma trận quyền:

| Bảng | anon | sales | admin |
|---|---|---|---|
| settings, vehicle_categories, regions, models, colors, model_images, variants, gift_items, gift_item_models | — | đọc | toàn quyền |
| leads | — (chỉ qua `submit_lead`) | đọc/thêm/sửa | toàn quyền |
| quotes | — | đọc/thêm/sửa; xóa báo giá của mình | toàn quyền |
| profiles | — | đọc; sửa hàng của mình | toàn quyền |
| quote_counters | — | — | — |
| storage.objects (`media`) | đọc | đọc | thêm/sửa/xóa |

- [ ] **Step 1: Viết test (phải fail)**

```ts
test('anon chỉ thấy xe đã bật, không thấy giảm giá', async () => withClient(async c => {
  await asAnon(c);
  expect(await rows(c, 'select * from variants')).toHaveLength(0);
  expect(Object.keys((await rows(c, 'select * from public_variants'))[0])).not.toContain('default_discount');
  expect(await rows(c, "select * from public_models where slug = 'xe-an'")).toHaveLength(0);
  await expect(c.query('select notify_emails from public_settings')).rejects.toThrow();
}));
test('anon không đọc được khách, báo giá, profiles; vẫn gọi được submit_lead', ...);   // select → 0 hàng; submit_lead → 'ok'
test('sales chỉ đọc được giá xe; admin sửa được', ...);   // asUser(sales): update variants → 0 hàng bị đổi; asUser(admin): update → 1 hàng
test('sales xóa được báo giá của mình, không xóa được của người khác', ...);
test('tài khoản bị khóa không đọc được gì', ...);      // profiles.active=false → select quotes trả 0 hàng
test('storage: anon không tải ảnh lên media được, admin thì được', ...);
```

- [ ] **Step 2: Chạy `npm run db:bundle && npm run test:db`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết `0002_rls.sql` và `0003_storage.sql` theo đúng ma trận.** View chạy với quyền của chủ sở hữu (mặc định), tự lọc `published`. Thu hồi quyền trên `quote_counters` của anon và authenticated.
- [ ] **Step 4: Chạy `npm run db:bundle && npm run test:db`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add row level security, public views and media bucket"`

---

### Task 6: Dữ liệu mẫu ban đầu

**Files:**
- Create: `supabase/seed.sql`. Tạo lại `supabase/setup.sql`.
- Test: `tests/db/seed.test.ts`

**Interfaces:**
- Consumes: bảng của Task 4.
- Produces dữ liệu ban đầu: 1 dòng `settings`, các nhóm phí, 34 nơi đăng ký, dòng xe + phiên bản, quà tặng.

- [ ] **Step 1: Viết test (phải fail)**

```ts
expect(count('regions')).toBe(34); expect(count("regions where needs_review")).toBe(34);
expect(one("select lptb_rate from regions where name='Hà Nội'")).toBe('0.1200');
expect(one("select lptb_rate from regions where name='TP. Hồ Chí Minh'")).toBe('0.1000');
expect(one("select lptb_fixed_rate from vehicle_categories where name='Xe điện chạy pin'")).toBe('0.0000');
expect(one("select list_price from variants v join models m on m.id=v.model_id where m.slug='mustang-mach-e'")).toBe('2599000000');
expect(count('gift_items')).toBe(6);
expect(one('select fee_labels->>\'plate\' from settings')).toContain('Phí đăng ký biển số');
```

- [ ] **Step 2: Chạy `npm run db:bundle && npm run test:db`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `seed.sql`**

  **Nơi đăng ký:** 34 tỉnh/thành sau sáp nhập 2025, theo thứ tự:

  > Hà Nội, TP. Hồ Chí Minh, Hải Phòng, Đà Nẵng, Cần Thơ, Huế, An Giang, Bắc Ninh, Cà Mau, Cao Bằng, Đắk Lắk, Điện Biên, Đồng Nai, Đồng Tháp, Gia Lai, Hà Tĩnh, Hưng Yên, Khánh Hòa, Lai Châu, Lâm Đồng, Lạng Sơn, Lào Cai, Nghệ An, Ninh Bình, Phú Thọ, Quảng Ngãi, Quảng Ninh, Quảng Trị, Sơn La, Tây Ninh, Thái Nguyên, Thanh Hóa, Tuyên Quang, Vĩnh Long

  Giá trị khởi đầu (`needs_review = true` hết):
  - **LPTB:**
    - 12%: Hà Nội, Hải Phòng, Quảng Ninh, Lạng Sơn, Cao Bằng, Sơn La, Lào Cai, Cần Thơ.
    - 11%: Hà Tĩnh.
    - 10%: các nơi còn lại.
  - **Phí biển số:**
    - Hà Nội và TP.HCM: xe con 20.000.000, xe khác 500.000.
    - Nơi khác: xe con 1.000.000, xe khác 200.000.
  - Trước khi nhập, tra lại quy định hiện hành (WebSearch). Ghi nguồn và ngày tra vào comment SQL. Nếu nguồn chính thức khác các số trên thì dùng số theo nguồn.

  **Nhóm phí** (cột: cách tính, loại biển số, BH TNDS, đăng kiểm, phí đường bộ/năm):

  | Nhóm | LPTB | Biển số | TNDS | Đăng kiểm | Đường bộ/năm |
  |---|---|---|---|---|---|
  | Xe con dưới 6 chỗ (xăng/dầu) | theo tỉnh ×1 | car | 530.700 | 90.000 | 1.560.000 |
  | Xe con 6–9 chỗ (xăng/dầu) | theo tỉnh ×1 | car | tra cứu | 90.000 | 1.560.000 |
  | Xe bán tải | theo tỉnh ×0,6 | car | tra cứu | 90.000 | tra cứu |
  | Xe điện chạy pin | cố định 0%, ghi chú "Thuế trước bạ xe điện 0%" | car | 530.700 | 90.000 | 1.560.000 |
  | Xe chở người 10–16 chỗ | cố định 2% | other | tra cứu | tra cứu | tra cứu |

  Ô "tra cứu" thì tìm số hiện hành và ghi nguồn. Nếu không xác minh được thì dùng số của dòng đầu, `needs_review = true`.

  **Dòng xe:**
  - Các dòng Ford đang bán tại Việt Nam, giá niêm yết công khai mới nhất, tra bằng WebSearch. Ghi nguồn và ngày vào comment SQL.
  - Mustang Mach-E: một phiên bản 2.599.000.000 (lấy từ mẫu của chủ dự án), `published = true`.
  - Giá nào không xác minh được bằng nguồn năm 2026 thì vẫn nhập dòng xe nhưng `published = false`.
  - Mọi dòng: `needs_review = true`, `hero_image_url = null`, có `highlights` và `specs` cơ bản.

  **Quà tặng:**
  - Loại TẶNG: "Bao da tay lái chính hãng", "Bao da hồ sơ", "Thẻ cứu hộ miễn phí 24/7".
  - Loại có trị giá:
    - "Miễn phí 5 năm sạc pin": 50.000.000.
    - "Bộ sạc 3,5 kWh + bộ sạc 7 kWh": 12.000.000.
    - "Rèm che kính xe + Dán film 3M": 16.000.000.
  - Hai món đầu của loại có trị giá chỉ gắn mặc định cho Mach-E. Các món còn lại gắn cho mọi dòng xe.

- [ ] **Step 4: Chạy `npm run db:bundle && npm run test:db`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add seed data for fees, regions, models and gifts"`

---

### Task 7: Kết nối Supabase, đăng nhập, thiết lập lần đầu, khung quản trị, hồ sơ

**Files:**
- Create: `src/lib/supabase/{server,browser,public,service}.ts`, `src/proxy.ts`, `src/lib/auth.ts`
- Create: `src/app/admin/(auth)/dang-nhap/page.tsx`, `src/app/admin/(auth)/thiet-lap/{page.tsx,actions.ts}`
- Create: `src/app/admin/(panel)/layout.tsx`, `src/app/admin/(panel)/ho-so/{page.tsx,actions.ts}`
- Create: `src/components/ui/{Button,Input,Select,Dialog,Badge}.tsx`
- Test: `e2e/full/auth.spec.ts` (chạy ở Task 20)

**Interfaces:**
- Produces:
```ts
createServerSupabase(): Promise<SupabaseClient>   // có cookie (dùng cho /admin, server actions)
createBrowserSupabase(): SupabaseClient
createPublicSupabase(): SupabaseClient            // anon, không cookie → trang công khai cache được
createServiceSupabase(): SupabaseClient           // 'server-only'
interface StaffProfile { id: string; email: string; fullName: string; phone: string | null; zalo: string | null; title: string | null;
  role: 'admin' | 'sales'; active: boolean; lastRegionId: string | null }
getCurrentStaff(): Promise<StaffProfile | null>
requireStaff(): Promise<StaffProfile>             // không có → redirect('/admin/dang-nhap')
requireAdmin(): Promise<StaffProfile>             // không phải admin → redirect('/admin')
```

- [ ] **Step 1: Viết test e2e `e2e/full/auth.spec.ts`**
  - Bỏ qua khi `!process.env.E2E_FULL`.
  - Ca 1: chưa có profile → vào `/admin` bị chuyển tới `/admin/thiet-lap` → tạo quản trị → vào được tổng quan. Vào lại `/admin/thiet-lap` thì báo "Đã thiết lập".
  - Ca 2: sai mật khẩu → "Email hoặc mật khẩu không đúng".

- [ ] **Step 2: Viết code**
  - **`src/proxy.ts`** (matcher `/admin/:path*`): làm mới phiên. Chưa đăng nhập và không ở `/admin/dang-nhap` hay `/admin/thiet-lap` → chuyển tới `/admin/dang-nhap`.
  - **Trang `thiet-lap`:** chỉ hoạt động khi bảng `profiles` đang trống. Dùng `createServiceSupabase()` để gọi `auth.admin.createUser({ email_confirm: true })` rồi thêm profile `role='admin'`.
  - **Layout `(panel)`:**
    - Thanh điều hướng dưới đáy trên điện thoại: Tổng quan, Báo giá, Khách, Thêm.
    - "Thêm" mở danh sách: Xe, Quà tặng, Phí lăn bánh, Cài đặt, Tài khoản, Hồ sơ, Đăng xuất. Mục chỉ dành cho quản trị thì ẩn với tư vấn viên.
    - Trên máy tính: thanh bên trái.
    - Badge số khách mới.
  - **Trang `ho-so`:** sửa họ tên, SĐT, Zalo, chức danh; đổi mật khẩu bằng `auth.updateUser`.

- [ ] **Step 3: Chạy `npm run typecheck && npm run lint && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 4: Commit** `git commit -m "Add Supabase clients, login, first-run setup and admin shell"`

---

### Task 8: Trang công khai

**Files:**
- Create: `src/lib/data/public.ts`
- Create: `src/app/(site)/layout.tsx`, `src/app/(site)/page.tsx`, `src/app/(site)/xe/[slug]/page.tsx`
- Create: `src/app/(site)/_components/{SiteHeader,SiteFooter,FloatingContact,ModelCard,ModelFilterChips,Gallery,VariantTable,SpecTable,Highlights,Promotions}.tsx`
- Create: `src/app/sitemap.ts`, `src/app/robots.ts`
- Test: `tests/unit/public-filter.test.ts`, `e2e/full/site.spec.ts`

**Interfaces:**
- Consumes: `createPublicSupabase` (Task 7), các view công khai (Task 5), `formatVnd`, `zaloLink`, `telLink`.
- Produces:
```ts
type BodyFilter = 'tat-ca' | 'suv' | 'ban-tai' | 'dien' | 'thuong-mai';
interface PublicModelCard { id: string; slug: string; name: string; tagline: string | null; bodyType: 'suv'|'pickup'|'commercial';
  fuel: 'gasoline'|'diesel'|'electric'|'hybrid'; heroImageUrl: string | null; minPrice: number | null; promotions: string[] }
interface PublicModelDetail extends PublicModelCard { description: string | null; seats: number | null;
  variants: { id: string; name: string; listPrice: number }[]; colors: { id: string; name: string; hex: string | null; imageUrl: string | null }[];
  images: { url: string; colorId: string | null }[]; highlights: { title: string; text: string }[];
  specs: { group: string; label: string; values: Record<string, string> }[] }
interface PublicSettings { dealerName: string; hotline: string | null; zalo: string | null; address: string | null; logoUrl: string | null;
  bannerImageUrl: string | null; bannerTitle: string | null; bannerSubtitle: string | null }
filterModels(models: PublicModelCard[], f: BodyFilter): PublicModelCard[]
getPublishedModels(): Promise<PublicModelCard[]>; getPublicModel(slug: string): Promise<PublicModelDetail | null>
getPublicSettings(): Promise<PublicSettings>; getPublicRegions(): Promise<{ id: string; name: string }[]>
```

- [ ] **Step 1: Viết test (phải fail)**
  - `filterModels`: `'dien'` giữ xe `fuel==='electric'`, nên Mach-E có mặt ở cả `'suv'` và `'dien'`. `'ban-tai'` lấy `bodyType==='pickup'`. `'tat-ca'` giữ nguyên danh sách.
  - E2E (`E2E_FULL`):
    - Trang chủ liệt kê Mach-E với "Giá niêm yết từ 2.599.000.000 đ".
    - Bấm chip "Xe điện" → URL có `?loai=dien`.
    - Trang `/xe/mustang-mach-e` có bảng phiên bản, nút Gọi/Zalo.
    - Không có chữ "lăn bánh" nào trên trang.

- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết code**
  - Trang công khai đặt `export const revalidate = 300`.
  - `generateMetadata` có OG image là `heroImageUrl`.
  - Dòng xe chưa có ảnh thì hiện khung xám có tên xe.
  - `next.config.ts` cho phép ảnh từ host Supabase lấy theo `NEXT_PUBLIC_SUPABASE_URL`.
  - `sitemap.ts` liệt kê `/` và từng `/xe/[slug]`. `robots.ts` chặn `/admin` và `/dev`.

- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add public home and model pages"`

---

### Task 9: Form "Nhận báo giá" + email báo khách mới

**Files:**
- Create: `src/app/actions/lead.ts`, `src/lib/notify/email.ts`, `src/app/(site)/_components/LeadForm.tsx`
- Modify: `src/app/(site)/xe/[slug]/page.tsx` (gắn form). `FloatingContact` mở form trong Dialog.
- Test: `tests/unit/email.test.ts`, `tests/unit/lead-schema.test.ts`, bổ sung vào `e2e/full/site.spec.ts`

**Interfaces:**
- Produces:
```ts
const leadFormSchema: z.ZodType<LeadFormInput>   // fullName 1–100, phone qua normalizeVnPhone, modelId/variantId/regionId uuid|null, need enum, note ≤1000, website (bẫy) phải rỗng
submitLead(input: LeadFormInput): Promise<ActionResult>   // 'duplicate' coi như thành công nhưng không gửi email
notifyNewLead(lead: { fullName: string; phone: string; modelName: string | null; regionName: string | null; need: string; note: string | null },
  recipients: string[], env: { apiKey?: string; from?: string }, fetchImpl?: typeof fetch): Promise<'sent' | 'skipped' | 'failed'>
```

- [ ] **Step 1: Viết test (phải fail)**
  - `notifyNewLead`:
    - Trả `'skipped'` khi thiếu `apiKey` hoặc không có người nhận.
    - Gửi `POST https://api.resend.com/emails` với `to = recipients`, tiêu đề chứa SĐT.
    - Trả `'failed'` khi nhận mã 500, và không ném lỗi.
  - `leadFormSchema`:
    - Từ chối SĐT `'123'`.
    - Chuẩn hóa `'+84 912 345 678'` thành `'0912345678'`.
    - Từ chối khi ô `website` có chữ.

- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết code**
  - **`submitLead`:**
    - Ô bẫy có chữ → trả `ok` nhưng không làm gì.
    - Gọi RPC `submit_lead` bằng `createPublicSupabase()`.
    - Khi kết quả là `'ok'` → đọc `settings.notify_emails` bằng `createServiceSupabase()`, rồi gọi `notifyNewLead`.
  - **Màn hình sau khi gửi:** "Cảm ơn anh/chị! Tư vấn viên sẽ gọi lại trong ít phút." kèm nút Zalo.

- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add lead form with duplicate guard and email notification"`

---

### Task 10: Tải ảnh lên + trang Cài đặt

**Files:**
- Create: `src/lib/image/compress.ts`, `src/components/ui/ImageUploader.tsx`, `src/components/ui/MoneyInput.tsx`, `src/lib/data/admin.ts` (hàm `getSettings`)
- Create: `src/app/admin/(panel)/cai-dat/{page.tsx,actions.ts}`
- Test: `tests/unit/compress.test.ts`

**Interfaces:**
- Produces:
```ts
fitWithin(w: number, h: number, max: number): { width: number; height: number }
compressImage(file: File, max = 1600, quality = 0.8): Promise<Blob>        // canvas → image/webp
<ImageUploader folder="models/<id>" | "settings" multiple? onUploaded={(urls: string[]) => void} />   // tải lên bucket 'media', tên file <uuid>.webp
<MoneyInput value={number | null} onChange={(v: number | null) => void} label="…" />   // hiện formatVnd, nhận gõ tắt qua parseMoneyInput, chuẩn hóa khi rời ô
<PercentInput value={number} onChange={(rate: number) => void} />                       // hiện formatPercent, nhận qua parsePercentInput
interface AdminSettings { dealerName; hotline; zalo; address; logoUrl; bannerImageUrl; bannerTitle; bannerSubtitle; notifyEmails: string[];
  quoteTitle; quoteGreeting; quoteValidityDays: number; quoteFooterNote: string | null; registrationServiceFee: number;
  physicalInsuranceRate: number; feeLabels: FeeLabels }
getSettings(): Promise<AdminSettings>
saveSettings(input: AdminSettings): Promise<ActionResult>   // admin; revalidatePath('/', 'layout')
```

- [ ] **Step 1: Viết test (phải fail).** `fitWithin(4000,3000,1600)` → `{width:1600,height:1200}`. `fitWithin(800,600,1600)` giữ nguyên. `fitWithin(1000,3000,1600)` → `{width:533,height:1600}`.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code**
  - Trang Cài đặt chia các khối: Đại lý, Banner trang chủ, Thông báo, Mẫu báo giá, Nhãn & chứng từ từng dòng phí.
  - Ô tiền dùng `MoneyInput`, ô phần trăm dùng `PercentInput` (đặt trong `MoneyInput.tsx`). Task 11, 12, 16 dùng lại hai component này.
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add image upload and settings page"`

---

### Task 11: Trang Phí lăn bánh

**Files:**
- Create: `src/app/admin/(panel)/phi/{page.tsx,actions.ts}`
- Modify: `src/lib/data/admin.ts` (thêm `getFeeTables`)
- Test: `tests/unit/fee-schema.test.ts`

**Interfaces:**
- Produces:
```ts
interface CategoryRow extends CategoryFees { id: string | null; name: string; sortOrder: number; needsReview: boolean }
interface RegionRow extends RegionFees { id: string | null; name: string; sortOrder: number; active: boolean; needsReview: boolean }
getFeeTables(): Promise<{ categories: CategoryRow[]; regions: RegionRow[] }>
saveCategories(rows: CategoryRow[]): Promise<ActionResult>; saveRegions(rows: RegionRow[]): Promise<ActionResult>   // admin; upsert + xóa hàng bị bỏ
```

- [ ] **Step 1: Viết test (phải fail).** Schema từ chối:
  - `lptbRate` > 0.5.
  - Phí âm.
  - Tên trùng trong cùng danh sách.
  - `lptbMode='province'` mà `lptbMultiplier` ≤ 0.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code**
  - Hai bảng sửa trực tiếp, mỗi hàng có nút "Đã kiểm tra", bấm vào thì đặt `needsReview=false`.
  - Trên điện thoại, mỗi hàng hiện thành một thẻ.
  - Hàng `needsReview` có badge vàng "Cần kiểm tra".
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add fee tables admin page"`

---

### Task 12: Quản lý xe

**Files:**
- Create: `src/app/admin/(panel)/xe/{page.tsx,actions.ts}`, `src/app/admin/(panel)/xe/[id]/page.tsx`, `src/app/admin/(panel)/xe/_components/{ModelForm,VariantsEditor,ColorsEditor,ImagesEditor,HighlightsEditor,SpecsEditor,PromotionsEditor}.tsx`
- Create: `src/components/ui/SortableList.tsx`
- Modify: `src/lib/data/admin.ts` (thêm `listModelsAdmin`, `getModelForEdit`)
- Test: `tests/unit/model-schema.test.ts`

**Interfaces:**
- Consumes: `admin_save_model`, `reorder_models` (Task 4), `ImageUploader` (Task 10), `slugify`.
- Produces:
```ts
interface ModelForm { id: string | null; slug: string; name: string; tagline: string | null; bodyType; fuel; seats: number | null; categoryId: string;
  description: string | null; highlights: { title: string; text: string }[]; specs: { group: string; label: string; values: Record<string, string> }[];
  publicPromotions: string[]; heroImageUrl: string | null; published: boolean;
  variants: { id: string | null; tempId: string; name: string; listPrice: number; lptbBasePrice: number; defaultDiscount: number; published: boolean }[];
  colors: { id: string | null; tempId: string; name: string; hex: string | null; imageUrl: string | null }[];
  images: { id: string | null; url: string; colorRef: string | null }[]; giftIds: string[] }
modelFormSchema: z.ZodType<ModelForm>
saveModel(f: ModelForm): Promise<ActionResult<{ id: string }>>; deleteModel(id: string): Promise<ActionResult>
reorderModels(ids: string[]): Promise<ActionResult>; setModelPublished(id: string, published: boolean): Promise<ActionResult>
```

- [ ] **Step 1: Viết test (phải fail).** `modelFormSchema`:
  - Bắt buộc ít nhất 1 phiên bản.
  - `listPrice > 0`.
  - `defaultDiscount ≤ listPrice`.
  - slug khớp `^[a-z0-9-]+$`.
  - Tên phiên bản không trùng nhau.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code**
  - **Danh sách xe:** sắp xếp kéo thả (dnd-kit, có hỗ trợ cảm ứng), có công tắc hiển thị.
  - **Form xe:**
    - Một trang, các khối có thể thu gọn.
    - Slug tự sinh từ tên cho tới khi người dùng sửa tay.
    - `lptbBasePrice` mặc định bằng `listPrice` cho tới khi sửa tay.
    - Bảng thông số: mỗi hàng là một thông số, mỗi cột là một phiên bản.
    - Khối "Quà tặng mặc định" là danh sách ô tick.
  - **Xóa xe:** hỏi xác nhận "Báo giá cũ vẫn giữ nguyên".
  - Mọi thao tác ghi đều `revalidatePath('/', 'layout')`.
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add vehicle catalog admin"`

---

### Task 13: Quản lý quà tặng

**Files:**
- Create: `src/app/admin/(panel)/qua-tang/{page.tsx,actions.ts}`
- Modify: `src/lib/data/admin.ts` (thêm `listGiftsAdmin`)
- Test: `tests/unit/gift-schema.test.ts`

**Interfaces:**
- Produces:
```ts
interface GiftForm { id: string | null; name: string; kind: 'accessory' | 'valued'; defaultValue: number | null; active: boolean; modelIds: string[] }
giftFormSchema; saveGift(f: GiftForm): Promise<ActionResult<{ id: string }>>; deleteGift(id: string): Promise<ActionResult>
```

- [ ] **Step 1: Viết test (phải fail).** Loại `valued` bắt buộc có `defaultValue > 0`. Loại `accessory` thì `defaultValue` là `null`.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code.** Mỗi món quà có ô tick dòng xe áp dụng, cộng nút "Tất cả các xe".
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add gift items admin"`

---

### Task 14: Mẫu báo giá (QuoteDocument) + trang mẫu

**Files:**
- Create: `src/components/quote/theme.ts`, `src/components/quote/QuoteDocument.tsx`, `src/components/quote/QuotePreview.tsx`, `src/app/dev/bao-gia-mau/page.tsx`
- Test: `tests/unit/quote-layout.test.ts`, `e2e/quote-document.spec.ts`

**Interfaces:**
- Consumes: `QuoteSnapshot`, `SAMPLE_SNAPSHOT`, `LONG_SNAPSHOT` (Task 3), `formatVnd`, `formatDateVi`.
- Produces:
```ts
export const QUOTE_COLORS = { title: '#FFF200', price: '#F8B133', special: '#E8B9B9', red: '#E21B1B', zeroTax: '#92D050', border: '#000000' };
export function quoteVisibility(s: QuoteSnapshot): { discountRows: boolean; depositRows: boolean; gifts: boolean };
export function splitGifts(gifts: GiftLine[]): { accessories: GiftLine[]; valued: GiftLine[] };
<QuoteDocument snapshot={s} />            // rộng cố định 800px, data-testid="quote-document"
<QuotePreview snapshot={s} captureRef={ref} />   // bản thu nhỏ vừa màn hình + bản đầy đủ đặt ngoài màn hình để chụp
```

- [ ] **Step 1: Viết test (phải fail)**
  - `quoteVisibility`:
    - Với `SAMPLE_SNAPSHOT` → cả ba đều `true`.
    - Giảm giá 0 → `discountRows=false`.
    - Cọc 0 → `depositRows=false`.
    - Không có quà → `gifts=false`.
  - `splitGifts` tách đúng 3 món TẶNG và 3 món có trị giá.
  - E2E `/dev/bao-gia-mau`, trang này **không cần Supabase**:
    - Hiện "THƯ BÁO GIÁ", "Kính gửi: ANH MINH", "1.699.000.000", "22.180.700", "1.721.180.700", "1.671.180.700", "TẶNG", "50.000.000".
    - Dòng thuế trước bạ hiện "-" và "Thuế trước bạ xe điện 0%".
    - Với `?mau=dai`: mọi tên quà đều hiện. Chiều cao phần tử > 1131px (tỷ lệ A4).

- [ ] **Step 2: Chạy `npm test && npx playwright test e2e/quote-document.spec.ts`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết code**
  - Bố cục và màu theo §6.5 của spec. Số báo giá và ngày lập nằm ở đầu trang.
  - Cuối trang: tư vấn viên (họ tên, SĐT, Zalo), đại lý (tên, địa chỉ), "Báo giá có hiệu lực đến dd/mm/yyyy", ghi chú.
  - Ảnh hỏng thì dùng `onError` để ẩn ảnh.
  - Trang `/dev/bao-gia-mau` gọi `notFound()` khi `NODE_ENV==='production'`.
  - Tham số `?mau=dai` thì dùng `LONG_SNAPSHOT`.

- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add quote document template and dev preview page"`

---

### Task 15: Xuất PNG, PDF, Excel + nút Gửi

**Files:**
- Create: `src/lib/export/{png,pdf,xlsx,share}.ts`, `src/components/quote/ExportBar.tsx`
- Modify: `src/app/dev/bao-gia-mau/page.tsx` (gắn ExportBar)
- Test: `tests/unit/xlsx.test.ts`, `tests/unit/pdf-fit.test.ts`, `e2e/quote-export.spec.ts`

**Interfaces:**
- Consumes: `QuoteDocument` và `QUOTE_COLORS` (Task 14), `quoteFileName` (Task 3).
- Produces:
```ts
renderQuotePng(node: HTMLElement): Promise<Blob>                       // html-to-image, pixelRatio 2; ảnh lỗi → bỏ ảnh, vẫn trả về blob
fitOnA4(imgW: number, imgH: number): { x: number; y: number; w: number; h: number }   // mm, lề 10mm, giữ tỷ lệ, căn giữa ngang
pngToA4Pdf(png: Blob): Promise<Blob>                                     // jsPDF, đúng 1 trang
buildQuoteWorkbook(s: QuoteSnapshot, images: { logo?: ArrayBuffer | null; car?: ArrayBuffer | null }): Promise<ExcelJS.Workbook>
quoteXlsxBlob(s: QuoteSnapshot): Promise<Blob>                           // tải ảnh (lỗi → null) rồi gọi buildQuoteWorkbook
shareOrDownload(blob: Blob, fileName: string, preferShare: boolean): Promise<'shared' | 'downloaded'>
<ExportBar snapshot={s} captureRef={ref} />   // các nút: Gửi · Tải ảnh · Tải PDF · Tải Excel; có trạng thái "Đang tạo…"
```
- Sơ đồ ô Excel (cố định, cột A–D). Những hàng không cần thì đặt `row.hidden = true` chứ không xóa, để công thức không lệch:

| Hàng | Nội dung |
|---|---|
| 1 | Tiêu đề (A1:D1 gộp) |
| 2 | Kính gửi |
| 3 | Tên xe |
| 4 | Logo (A:B) và ảnh xe (C:D) |
| 5 | `A5` GIÁ XE · `B5` giá · `C5` Giảm giá · `D5` số giảm |
| 6 | `A6:B6` Giá Xe Ưu Đãi Đặc Biệt · `C6` `=B5-D5` |
| 8 | Đầu bảng CHI PHÍ ĐĂNG KÝ XE · VND · Chứng từ |
| 9–15 | 7 dòng phí theo `FEE_KEYS`: nhãn A:B, số tiền C, chứng từ D |
| 16 | `C16` `=SUM(C9:C15)` |
| 18 | GIÁ LĂN BÁNH · `C18` `=C6+C16` · `D18` (Giá Xe + Phí Đăng Ký Xe) |
| 19 | Đã cọc · `C19` |
| 20 | Còn lại thanh toán · `C20` `=C18-C19` |
| 22 | Đầu khối quà |
| 23+ | Quà, rồi đến chân trang |

- [ ] **Step 1: Viết test (phải fail)**

```ts
test('Excel: số liệu và công thức', async () => {
  const ws = (await buildQuoteWorkbook(SAMPLE_SNAPSHOT, {})).worksheets[0];
  expect(ws.getCell('B5').value).toBe(2599000000); expect(ws.getCell('D5').value).toBe(900000000);
  expect(ws.getCell('C6').value).toMatchObject({ formula: 'B5-D5', result: 1699000000 });
  expect(ws.getCell('C10').value).toBe(14000000); expect(ws.getCell('C16').value).toMatchObject({ formula: 'SUM(C9:C15)', result: 22180700 });
  expect(ws.getCell('C18').value).toMatchObject({ result: 1721180700 }); expect(ws.getCell('C20').value).toMatchObject({ result: 1671180700 });
  expect(ws.getCell('A1').fill).toMatchObject({ fgColor: { argb: 'FFFFF200' } }); expect(ws.getCell('C16').numFmt).toBe('#,##0');
});
test('Excel: giảm giá 0 và cọc 0 thì ẩn hàng', ...);   // row 6, 19, 20 hidden
test('fitOnA4', () => {
  expect(fitOnA4(1600, 2262)).toEqual({ x: 10, y: 10, w: 190, h: expect.closeTo(268.6, 1) });
  const tall = fitOnA4(1600, 6000); expect(tall.h).toBeCloseTo(277, 1); expect(tall.x).toBeGreaterThan(10);
});
// e2e/quote-export.spec.ts (trang mẫu, không cần Supabase)
// Tải ảnh: file .png có chữ ký PNG, rộng 1600px.
// Tải PDF: bắt đầu bằng '%PDF', đếm '/Type /Page' (bỏ /Pages) = 1; cũng đúng với ?mau=dai.
// Tải Excel: mở bằng exceljs, C18 có result 1721180700.
// ?mau=dai (ảnh xe hỏng): cả 3 kiểu xuất đều ra file trong 15 giây.
```

- [ ] **Step 2: Chạy `npm test && npx playwright test e2e/quote-export.spec.ts`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết code**
  - Các thư viện xuất được nạp động bằng `await import(...)`, chỉ khi người dùng bấm nút.
  - **Nút Gửi:** dùng `navigator.canShare({ files })`. Nếu không được thì tải về và báo "Đã tải ảnh về máy".

- [ ] **Step 4: Chạy lại test.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add PNG, PDF and Excel quote export with share"`

---

### Task 16: Màn hình tạo/sửa báo giá

**Files:**
- Create: `src/components/quote/editor-state.ts`, `src/components/quote/QuoteEditor.tsx`, `src/components/ui/Combobox.tsx`
- Create: `src/app/admin/(panel)/bao-gia/moi/page.tsx`, `src/app/admin/(panel)/bao-gia/[id]/sua/page.tsx`, `src/app/admin/(panel)/bao-gia/actions.ts`
- Modify: `src/lib/data/admin.ts` (thêm `getEditorCatalog`, `getQuote`, `listLeadOptions`)
- Test: `tests/unit/editor-state.test.ts`, `e2e/full/quote-flow.spec.ts`

**Interfaces:**
- Consumes: `computeQuote` và `validateQuoteInput` (Task 2), `buildSnapshot`/`recomputeSnapshot`/`quoteSnapshotSchema` (Task 3), `MoneyInput` (Task 10), `QuotePreview` (Task 14), `ExportBar` (Task 15).
- Produces:
```ts
interface EditorCatalog {
  models: { id: string; name: string; categoryId: string; heroImageUrl: string | null; defaultGiftIds: string[];
    variants: { id: string; name: string; listPrice: number; lptbBasePrice: number; defaultDiscount: number }[];
    colors: { id: string; name: string; imageUrl: string | null }[] }[];
  categories: Record<string, CategoryFees>;
  regions: ({ id: string; name: string } & RegionFees)[];
  gifts: { id: string; name: string; kind: 'accessory' | 'valued'; defaultValue: number | null }[];
  settings: { labels: FeeLabels; registrationServiceFee: number; physicalInsuranceRate: number; validityDays: number;
    defaultGreeting: string; title: string; footerNote: string | null; dealer: QuoteSnapshot['dealer'] } }
interface EditorGift extends GiftLine { key: string; giftId: string | null; checked: boolean }
interface EditorState { customer: { leadId: string | null; name: string; phone: string }; car: QuoteSnapshot['car'] | null;
  region: { id: string; name: string } | null; listPrice: number; discount: number; deposit: number; fees: FeeContext | null;
  overrides: Partial<Record<FeeKey, number>>; gifts: EditorGift[]; dirty: boolean }
type EditorAction =
  | { type: 'setCustomer'; leadId: string | null; name: string; phone: string } | { type: 'selectModel'; modelId: string }
  | { type: 'selectVariant'; variantId: string } | { type: 'selectColor'; colorId: string | null } | { type: 'selectRegion'; regionId: string }
  | { type: 'setMoney'; field: 'listPrice' | 'discount' | 'deposit'; value: number } | { type: 'overrideFee'; key: FeeKey; value: number }
  | { type: 'resetFee'; key: FeeKey } | { type: 'setPhysicalInsurance'; enabled: boolean; rate?: number }
  | { type: 'toggleGift'; key: string } | { type: 'setGiftValue'; key: string; value: number | null }
  | { type: 'addCustomGift'; name: string; kind: 'accessory' | 'valued'; value: number | null } | { type: 'removeGift'; key: string }
  | { type: 'refreshPrices' } | { type: 'markSaved' };
createEditorReducer(catalog: EditorCatalog): (s: EditorState, a: EditorAction) => EditorState
initialEditorState(catalog: EditorCatalog, opts: { prefill?: { leadId: string; name: string; phone: string; modelId: string | null; variantId: string | null; regionId: string | null };
  defaultRegionId?: string | null; from?: { snapshot: QuoteSnapshot; mode: 'edit' | 'duplicate'; leadId: string | null } }): EditorState
interface LeadOption { id: string; fullName: string; phone: string; modelId: string | null; variantId: string | null; regionId: string | null }
listLeadOptions(): Promise<LeadOption[]>                  // 200 khách gần nhất chưa ở trạng thái won/lost
getQuote(id: string): Promise<{ id: string; leadId: string | null; createdBy: string; snapshot: QuoteSnapshot } | null>
interface QuoteEditorProps { catalog: EditorCatalog; consultant: QuoteSnapshot['consultant']; leads: LeadOption[];
  initial: Parameters<typeof initialEditorState>[1]; quoteId: string | null }
toQuoteInput(s: EditorState): QuoteInput | null           // null khi chưa đủ xe + nơi đăng ký
toSnapshot(s: EditorState, catalog: EditorCatalog, consultant: QuoteSnapshot['consultant'], now: Date,
  existing?: { number: string | null; createdAt: string }): QuoteSnapshot | null
saveQuote(p: { id: string | null; leadId: string | null; regionId: string; snapshot: QuoteSnapshot }): Promise<ActionResult<{ id: string; number: string }>>
```

- [ ] **Step 1: Viết test (phải fail)**

```ts
test('chọn phiên bản: điền giá, giảm giá, fees từ nhóm phí của dòng xe', ...);  // listPrice 2_599_000_000, discount = defaultDiscount
test('chọn dòng xe: tick sẵn quà mặc định của dòng đó', ...);
test('chọn màu có ảnh: car.imageUrl = ảnh màu; màu không ảnh: = heroImageUrl', ...);
test('đổi nơi đăng ký: dòng phí tự tính đổi theo, dòng sửa tay giữ nguyên', ...);
test('chưa chọn nơi đăng ký thì toQuoteInput trả về null', ...);
test('mở báo giá cũ: fees lấy từ bản chụp, refreshPrices mới lấy giá hiện tại và giữ giảm giá/cọc/sửa tay', ...);
test('nhân bản: xóa khách và số báo giá, giữ xe/giá/quà', ...);
test('toSnapshot khi sửa giữ number và createdAt cũ', ...);
test('mọi action trừ markSaved đặt dirty=true', ...);
```

  E2E (`E2E_FULL`):
  - Tạo báo giá Mach-E cho nơi đăng ký có phí biển số 14.000.000. Thanh đáy hiện "Lăn bánh 1.721.180.700".
  - Lưu → được số `BG-<năm>-0001` → chuyển sang trang xem trước.
  - Gõ giảm giá `3ty` → nút Lưu bị khóa và hiện "Giảm giá không được lớn hơn giá xe".

- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết `editor-state.ts`**, rồi `QuoteEditor.tsx` theo phác thảo ở §6.3 của spec:
  - Thanh tổng dính đáy màn hình.
  - Lỗi từ `validateQuoteInput` hiện ngay trên nút Lưu, và nút Lưu bị khóa khi còn lỗi.
  - Dòng phí đã sửa tay có dấu chấm cam và nút ↺.
  - Có `beforeunload` khi `dirty`.

  `saveQuote`:
  - `requireStaff`.
  - Parse bằng `quoteSnapshotSchema`, rồi `recomputeSnapshot`, rồi `validateQuoteInput`. Còn lỗi thì trả lỗi.
  - Ghi các cột tách riêng của `quotes`. Khi sửa: giữ `number` và `created_at`.
  - Cập nhật `profiles.last_region_id`.
  - `revalidatePath('/admin/bao-gia')`, `revalidatePath('/admin')`.

  Trang `moi` đọc tham số `?lead=<id>` (điền sẵn từ khách) và `?from=<quoteId>` (nhân bản).

- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add quote editor with live totals and save action"`

---

### Task 17: Danh sách báo giá, trang xem/xuất, tổng quan

**Files:**
- Create: `src/app/admin/(panel)/bao-gia/page.tsx`, `src/app/admin/(panel)/bao-gia/[id]/page.tsx`, `src/app/admin/(panel)/page.tsx`
- Modify: `src/app/admin/(panel)/bao-gia/actions.ts` (thêm `deleteQuote`). `src/lib/data/admin.ts` (thêm `listQuotes`, `getDashboard`).
- Test: `tests/unit/quote-filters.test.ts`, bổ sung vào `e2e/full/quote-flow.spec.ts`

**Interfaces:**
- Produces:
```ts
interface QuoteFilters { q: string; createdBy: string | null; month: string | null /* 'YYYY-MM' */; page: number }
interface QuoteListRow { id: string; number: string; createdAt: string; customerName: string | null; modelName: string; variantName: string;
  totalOnRoad: number; createdByName: string }
parseQuoteFilters(sp: Record<string, string | string[] | undefined>): QuoteFilters
monthRange(month: string): { from: string; to: string }   // ISO, ranh giới theo giờ VN
listQuotes(f: QuoteFilters): Promise<{ rows: QuoteListRow[]; total: number }>   // 20 dòng/trang; q tìm (ilike) theo number, customer_name, customer_phone, model_name
getDashboard(): Promise<{ newLeads: number; recentQuotes: QuoteListRow[] }>
deleteQuote(id: string): Promise<ActionResult>
```

- [ ] **Step 1: Viết test (phải fail)**
  - `monthRange('2026-12')` → `{ from: '2026-11-30T17:00:00.000Z', to: '2026-12-31T17:00:00.000Z' }`.
  - `parseQuoteFilters({ page: 'abc' }).page === 1`.
  - `parseQuoteFilters({ month: '2026-13' }).month === null`.
  - E2E (`E2E_FULL`): tìm "Minh" ra đúng báo giá vừa tạo. Bấm "Nhân bản" → mở trang tạo với xe đã điền sẵn.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code**
  - **Trang `[id]`:** `QuotePreview`, `ExportBar`, các nút Sửa · Nhân bản · Xóa (có hỏi xác nhận).
  - **Tổng quan:** nút lớn "Tạo báo giá", thẻ "Khách mới" (bấm vào đi tới `/admin/khach-hang?trang-thai=new`), 5 báo giá gần nhất.
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add quote list, quote view page and dashboard"`

---

### Task 18: Quản lý khách hàng

**Files:**
- Create: `src/app/admin/(panel)/khach-hang/{page.tsx,actions.ts}`
- Modify: `src/lib/data/admin.ts` (thêm `listLeads`, `countNewLeads`)
- Test: `tests/unit/lead-status.test.ts`

**Interfaces:**
- Produces:
```ts
type LeadStatus = 'new' | 'contacted' | 'quoted' | 'won' | 'lost'; type LeadNeed = 'quote' | 'test_drive' | 'installment' | 'consult';
interface LeadRow { id: string; fullName: string; phone: string; modelName: string | null; regionName: string | null; need: LeadNeed;
  status: LeadStatus; note: string | null; internalNote: string | null; createdAt: string }
const LEAD_STATUS_LABELS: Record<LeadStatus, string>  // Mới, Đã liên hệ, Đã báo giá, Đã chốt, Không mua
const LEAD_NEED_LABELS: Record<LeadNeed, string>      // Nhận báo giá, Lái thử, Tư vấn trả góp, Tư vấn
listLeads(f: { status: string | null; q: string; page: number }): Promise<{ rows: LeadRow[]; total: number }>
updateLead(id: string, patch: { status?: LeadStatus; internalNote?: string }): Promise<ActionResult>
```

- [ ] **Step 1: Viết test (phải fail).** Mỗi trạng thái có nhãn. Schema của `updateLead` từ chối trạng thái lạ và ghi chú dài quá 2000 ký tự.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code**
  - Mỗi khách hiện thành một thẻ: tên, SĐT, xe, nơi đăng ký, nhu cầu, thời gian ("5 phút trước").
  - Các nút trên thẻ: Gọi · Zalo · Tạo báo giá (`/admin/bao-gia/moi?lead=<id>`).
  - Đổi trạng thái tại chỗ. Ô ghi chú nội bộ tự lưu khi rời ô.
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add leads admin page"`

---

### Task 19: Quản lý tài khoản

**Files:**
- Create: `src/app/admin/(panel)/tai-khoan/{page.tsx,actions.ts}`
- Modify: `src/lib/data/admin.ts` (thêm `listAccounts`)
- Test: `tests/unit/account-schema.test.ts`, `e2e/full/accounts.spec.ts`

**Interfaces:**
- Consumes: `createServiceSupabase` (Task 7), trigger bảo vệ profiles (Task 4).
- Produces:
```ts
createAccount(i: { email: string; password: string; fullName: string; phone: string | null; zalo: string | null; role: 'admin' | 'sales' }): Promise<ActionResult<{ id: string }>>
resetPassword(id: string, password: string): Promise<ActionResult>
setAccountActive(id: string, active: boolean): Promise<ActionResult>   // khóa: profiles.active=false + auth ban_duration '876000h'; mở: 'none'
setAccountRole(id: string, role: 'admin' | 'sales'): Promise<ActionResult>
```

- [ ] **Step 1: Viết test (phải fail)**
  - Schema: mật khẩu tối thiểu 8 ký tự, email hợp lệ, họ tên bắt buộc.
  - E2E (`E2E_FULL`):
    - Tạo tài khoản tư vấn viên → đăng nhập bằng tài khoản đó → không thấy mục "Xe" và "Phí lăn bánh". Vào thẳng `/admin/xe` bị đẩy về `/admin`.
    - Quản trị duy nhất tự khóa mình → thấy "Phải còn ít nhất một quản trị đang hoạt động".
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.
- [ ] **Step 3: Viết code.** Mọi action gọi `requireAdmin()`. Khi trigger CSDL từ chối, hiện nguyên văn câu báo lỗi tiếng Việt của trigger.
- [ ] **Step 4: Chạy `npm test && npm run typecheck && npm run build`.** Kết quả mong đợi: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add account management"`

---

### Task 20: Giữ Supabase thức, hướng dẫn triển khai, chạy e2e toàn bộ

**Files:**
- Create: `src/lib/health.ts`, `src/app/api/health/route.ts`, `.github/workflows/keep-alive.yml`, `e2e/full/global-setup.ts`
- Modify: `README.md` (tiếng Việt)
- Test: `tests/unit/health.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/health` → `{ ok: true }` (mã 200) hoặc `{ ok: false }` (mã 503).
  - `healthCheck(client: SupabaseClient): Promise<Response>` trong `src/lib/health.ts`. Route gọi hàm này với `createPublicSupabase()`, đặt `dynamic = 'force-dynamic'` và đọc `public_settings` mỗi lần gọi.

- [ ] **Step 1: Viết test (phải fail).** Handler được truyền vào một Supabase giả: trả 503 khi truy vấn lỗi, trả 200 khi thành công.
- [ ] **Step 2: Chạy `npm test`.** Kết quả mong đợi: FAIL.

- [ ] **Step 3: Viết code**
  - **`keep-alive.yml`:**
    - `schedule: cron '17 2 * * *'` (9:17 sáng giờ Việt Nam) và `workflow_dispatch`.
    - `curl -fsS "$SITE_URL/api/health"`, lấy `SITE_URL` từ `vars.SITE_URL`.
    - Chưa đặt biến thì bỏ qua.
  - **README:** từng bước, có ảnh minh họa dạng chữ:
    1. Tạo dự án Supabase (vùng Singapore).
    2. Mở SQL Editor, dán `supabase/setup.sql`, bấm Run.
    3. Lấy URL, anon key, service role key.
    4. Netlify: Import từ GitHub → khai biến môi trường → Deploy.
    5. Mở `/admin/thiet-lap` để tạo quản trị.
    6. Vào trang Phí lăn bánh và trang Xe, kiểm tra các mục "Cần kiểm tra".
    7. Đặt `SITE_URL` trong GitHub → Settings → Variables.
    8. (Không bắt buộc) Resend: email báo khách, SMTP cho nút quên mật khẩu.
    9. Gắn tên miền.

- [ ] **Step 4: Chạy toàn bộ kiểm tra ở máy này**

  Run:
  ```bash
  npm test && npm run db:bundle -- --check && npm run test:db && npm run typecheck && npm run lint && npm run build && npm run test:e2e
  ```
  Kết quả mong đợi: tất cả PASS. Các test `e2e/full/*` báo skipped.

- [ ] **Step 5: Commit** `git commit -m "Add health check, keep-alive workflow and Vietnamese deploy guide"`

- [ ] **Step 6: Chạy e2e toàn bộ với Supabase thật** (cần chủ dự án tạo dự án Supabase và cung cấp khóa)
  - `E2E_FULL=1 npm run test:e2e` với dự án Supabase dành riêng để thử.
  - `global-setup.ts` dùng service role để dọn dữ liệu `leads`, `quotes`, `profiles` trước khi chạy.
  - Kết quả mong đợi: PASS.
