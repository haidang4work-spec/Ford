import { createClient } from '@supabase/supabase-js';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { vnYear } from '../../src/lib/dates';
import { loginAsAdmin } from './admin';

// Chạy với dự án Supabase thật đã có dữ liệu mẫu (seed.sql), sau auth.spec.ts (tạo tài khoản
// quản trị), khi chưa có báo giá nào trong năm (Task 20).
test.skip(!process.env.E2E_FULL, 'Cần E2E_FULL=1 và một dự án Supabase có dữ liệu mẫu, chưa có báo giá');
test.describe.configure({ mode: 'serial' });

// Mẫu báo giá của chủ dự án: phí biển số 14.000.000 (dữ liệu mẫu chỉ có 20 triệu và 1 triệu).
const REGION = 'Nơi đăng ký thử (biển số 14 triệu)';

test.beforeAll(async () => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await db
    .from('regions')
    .upsert(
      { name: REGION, lptb_rate: 0.1, plate_fee_car: 14_000_000, plate_fee_other: 500_000, sort_order: 0, active: true },
      { onConflict: 'name' },
    );
  expect(error).toBeNull();
});

/** Gõ vào ô tiền rồi rời ô. Focus trước: ô tiền đổi sang số thô khi focus, fill sau đó mới thay hết chữ. */
async function typeMoney(field: Locator, text: string) {
  await field.focus();
  await field.fill(text);
  await field.blur();
}

async function machEQuote(page: Page) {
  await loginAsAdmin(page);
  await page.goto('/admin/bao-gia/moi');
  await page.getByLabel('Xe', { exact: true }).selectOption({ label: 'Mustang Mach-E' });
  await page.getByLabel('Nơi đăng ký').selectOption({ label: REGION });
  await page.getByLabel('Khách hàng').fill('Anh Minh');
  await typeMoney(page.getByLabel('Giảm giá'), '900tr');
  await typeMoney(page.getByLabel('Đã cọc'), '50tr');
}

test('Mach-E, biển số 14.000.000: thanh đáy hiện giá lăn bánh của mẫu', async ({ page }) => {
  await machEQuote(page);
  await expect(page.getByLabel('Giảm giá')).toHaveValue('900.000.000');
  await expect(page.getByText('Lăn bánh 1.721.180.700 · Còn lại 1.671.180.700')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu & xem trước' })).toBeEnabled();
});

test('Lưu: được số BG-<năm>-0001 và chuyển sang trang xem trước', async ({ page }) => {
  await machEQuote(page);
  const asked: string[] = [];
  page.on('dialog', (d) => {
    asked.push(d.message());
    void d.dismiss();
  });
  await page.getByRole('button', { name: 'Lưu & xem trước' }).click();
  await expect(page).toHaveURL(/\/admin\/bao-gia\/[0-9a-f-]{36}$/);
  const number = `BG-${vnYear(new Date().toISOString())}-0001`;
  await expect(page.getByText(number).first()).toBeVisible();
  // Lưu xong không bị hỏi "rời trang"; Quay lại một lần là về trang tạo báo giá.
  await page.goBack();
  await expect(page).toHaveURL(/\/admin\/bao-gia\/moi$/);
  expect(asked).toEqual([]);
});

test('giảm giá 3ty: khóa nút Lưu và báo lỗi', async ({ page }) => {
  await machEQuote(page);
  await typeMoney(page.getByLabel('Giảm giá'), '3ty');
  await expect(page.getByLabel('Giảm giá')).toHaveValue('3.000.000.000');
  await expect(page.getByText('Giảm giá không được lớn hơn giá xe')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu & xem trước' })).toBeDisabled();
});

test('danh sách: tìm "Minh" ra báo giá vừa tạo', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/bao-gia');
  await page.getByLabel('Tìm số báo giá, khách, SĐT, xe').fill('Minh');
  await page.getByRole('button', { name: 'Lọc' }).click();
  await expect(page).toHaveURL(/q=Minh/);
  const number = `BG-${vnYear(new Date().toISOString())}-0001`;
  await expect(page.getByText(number).first()).toBeVisible();
  await expect(page.getByText('Anh Minh').first()).toBeVisible();
});

test('Nhân bản: mở trang tạo với xe đã điền sẵn', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/bao-gia');
  await page.getByText('Anh Minh').first().click();
  await expect(page).toHaveURL(/\/admin\/bao-gia\/[0-9a-f-]{36}$/);
  await page.getByRole('link', { name: 'Nhân bản' }).click();
  await expect(page).toHaveURL(/\/admin\/bao-gia\/moi\?from=/);
  await expect(page.getByLabel('Xe', { exact: true })).toHaveValue(/.+/);
  await expect(page.getByLabel('Xe', { exact: true }).locator('option:checked')).toHaveText('Mustang Mach-E');
});

test('chưa lưu mà bấm link trong trang hoặc nút Quay lại: hỏi trước, chọn ở lại thì giữ nguyên báo giá', async ({ page }) => {
  await machEQuote(page);
  const WARNING = 'Báo giá chưa lưu. Rời trang?';
  const asked: string[] = [];
  let leave = false;
  page.on('dialog', (d) => {
    asked.push(d.message());
    void (leave ? d.accept() : d.dismiss());
  });
  const stillEditing = async () => {
    await expect(page).toHaveURL(/\/admin\/bao-gia\/moi$/);
    await expect(page.getByLabel('Giảm giá')).toHaveValue('900.000.000');
  };

  await page.getByRole('link', { name: 'Báo giá', exact: true }).click();
  await expect.poll(() => asked).toEqual([WARNING]);
  await stillEditing();

  await page.goBack();
  await expect.poll(() => asked).toEqual([WARNING, WARNING]);
  await stillEditing();

  leave = true;
  await page.getByRole('link', { name: 'Báo giá', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/bao-gia$/);
  expect(asked).toEqual([WARNING, WARNING, WARNING]);
});
