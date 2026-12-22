import { expect, test } from '@playwright/test';
import { ADMIN, loginAsAdmin } from './admin';

// Chạy với một dự án Supabase thật, đã có quản trị ADMIN (auth.spec.ts tạo) (Task 20).
test.skip(!process.env.E2E_FULL, 'Cần E2E_FULL=1 và một dự án Supabase đã thiết lập');
test.describe.configure({ mode: 'serial' });

const SALES = { name: 'Tư Vấn Thử', email: `sales-${Date.now()}@example.com`, password: 'matkhau-sales-1' };

test('quản trị tạo tư vấn viên; tư vấn viên không thấy mục dành cho quản trị', async ({ page, browser }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/tai-khoan');
  await page.getByLabel('Họ tên').fill(SALES.name);
  await page.getByLabel('Email').fill(SALES.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(SALES.password);
  await page.locator('#acc-role').selectOption('sales');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByText('Đã tạo tài khoản')).toBeVisible();
  await expect(page.getByText(SALES.email, { exact: true })).toBeVisible();

  // Phiên mới, đăng nhập bằng tài khoản vừa tạo.
  const context = await browser.newContext();
  const salesPage = await context.newPage();
  await salesPage.goto('/admin/dang-nhap');
  await salesPage.getByLabel('Email').fill(SALES.email);
  await salesPage.getByLabel('Mật khẩu').fill(SALES.password);
  await salesPage.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(salesPage).toHaveURL(/\/admin$/);

  const nav = salesPage.getByRole('navigation');
  await expect(nav.getByRole('link', { name: 'Xe', exact: true })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Phí lăn bánh' })).toHaveCount(0);

  await salesPage.goto('/admin/xe');
  await expect(salesPage).toHaveURL(/\/admin$/);
  await context.close();
});

test('quản trị duy nhất tự khóa mình bị từ chối', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/tai-khoan');
  const me = page.getByRole('listitem').filter({ hasText: '(Bạn)' });
  await expect(me.getByText(ADMIN.email, { exact: true })).toBeVisible();
  await me.getByRole('button', { name: 'Khóa', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Khóa', exact: true }).click();
  await expect(me.getByText('Phải còn ít nhất một quản trị đang hoạt động')).toBeVisible();
});
