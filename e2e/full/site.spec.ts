import { expect, test } from '@playwright/test';

// Chạy với dự án Supabase thật đã có dữ liệu mẫu (seed.sql) (Task 20).
test.skip(!process.env.E2E_FULL, 'Cần E2E_FULL=1 và một dự án Supabase có dữ liệu mẫu');

test('trang chủ liệt kê Mach-E với giá niêm yết', async ({ page }) => {
  await page.goto('/');
  const card = page.getByRole('link', { name: /Mustang Mach-E/ });
  await expect(card).toBeVisible();
  await expect(card).toContainText('Giá niêm yết từ 2.599.000.000 đ');
});

test('bấm chip "Xe điện" lọc theo ?loai=dien', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Xe điện' }).click();
  await expect(page).toHaveURL(/\?loai=dien/);
  await expect(page.getByRole('link', { name: /Mustang Mach-E/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ranger/ })).toHaveCount(0);
});

test('trang chi tiết Mach-E có bảng phiên bản, nút Gọi/Zalo và không có giá lăn bánh', async ({ page }) => {
  await page.goto('/xe/mustang-mach-e');
  await expect(page.getByRole('heading', { name: 'Mustang Mach-E' })).toBeVisible();
  await expect(page.getByRole('table').first()).toContainText('2.599.000.000 đ');
  await expect(page.getByRole('link', { name: /^Gọi/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Zalo' }).first()).toBeVisible();
  expect((await page.content()).toLowerCase()).not.toContain('lăn bánh');
});

test('slug không tồn tại trả 404', async ({ page }) => {
  const res = await page.goto('/xe/khong-co-xe-nay');
  expect(res?.status()).toBe(404);
});
