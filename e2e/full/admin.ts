import { expect, type Page } from '@playwright/test';

/** Tài khoản quản trị đầu tiên, do auth.spec.ts tạo trên dự án Supabase trống. */
export const ADMIN = { name: 'Quản Trị Thử', email: 'admin@example.com', password: 'matkhau-manh-1' };

export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/admin/dang-nhap');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Mật khẩu').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}
