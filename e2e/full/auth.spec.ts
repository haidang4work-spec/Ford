import { expect, test } from '@playwright/test';

// Chạy với một dự án Supabase thật, chưa có profile nào (Task 20).
test.skip(!process.env.E2E_FULL, 'Cần E2E_FULL=1 và một dự án Supabase trống');
test.describe.configure({ mode: 'serial' });

const ADMIN = { name: 'Quản Trị Thử', email: 'admin@example.com', password: 'matkhau-manh-1' };

test('chưa có profile: /admin chuyển tới thiết lập, tạo quản trị, vào tổng quan', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/thiet-lap/);

  await page.getByLabel('Họ tên').fill(ADMIN.name);
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(ADMIN.password);
  await page.getByRole('button', { name: 'Tạo tài khoản quản trị' }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();

  await page.goto('/admin/thiet-lap');
  await expect(page.getByRole('heading', { name: 'Đã thiết lập' })).toBeVisible();
});

test('sai mật khẩu báo lỗi', async ({ page }) => {
  await page.goto('/admin/dang-nhap');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Mật khẩu').fill('sai-mat-khau');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByText('Email hoặc mật khẩu không đúng')).toBeVisible();
});
