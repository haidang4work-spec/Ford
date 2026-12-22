import { expect, test } from '@playwright/test';
import { LONG_SNAPSHOT } from '../src/lib/quote/fixtures';

test('báo giá mẫu hiện đủ nội dung', async ({ page }) => {
  await page.goto('/dev/bao-gia-mau');
  const doc = page.getByTestId('quote-document');
  for (const t of [
    'THƯ BÁO GIÁ',
    'Kính gửi: ANH MINH',
    '1.699.000.000',
    '22.180.700',
    '1.721.180.700',
    '1.671.180.700',
    'TẶNG',
    '50.000.000',
    'Thuế trước bạ xe điện 0%',
  ]) {
    await expect(doc.getByText(t, { exact: false }).first()).toBeVisible();
  }
  const taxRow = doc.locator('[data-fee="registration_tax"]');
  await expect(taxRow).toContainText('-');
  await expect(taxRow).toContainText('Thuế trước bạ xe điện 0%');
});

test('báo giá dài không bị cắt chữ', async ({ page }) => {
  await page.goto('/dev/bao-gia-mau?mau=dai');
  const doc = page.getByTestId('quote-document');
  for (const g of LONG_SNAPSHOT.gifts) {
    await expect(doc.getByText(g.name, { exact: true })).toBeVisible();
  }
  const box = await doc.boundingBox();
  expect(box!.height).toBeGreaterThan(1131);
});
