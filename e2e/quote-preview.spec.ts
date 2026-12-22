import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

// Bản xem trước của màn hình báo giá: bản thu nhỏ vừa màn hình điện thoại, còn file xuất
// chụp từ bản đầy đủ 800px nằm ngoài màn hình (quote-capture).
test.use({ viewport: { width: 375, height: 812 } });

for (const url of ['/dev/bao-gia-mau?xem-truoc=1', '/dev/bao-gia-mau?xem-truoc=1&mau=dai']) {
  test.describe(url, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(url);
      await expect(page.getByRole('button', { name: 'Tải ảnh', exact: true })).toBeEnabled();
    });

    test('375px: bản xem trước vừa chiều rộng, không cuộn ngang', async ({ page }) => {
      await expect(page.getByTestId('quote-document')).toHaveCount(1);
      await expect(page.getByTestId('quote-capture')).toHaveCount(1);
      const doc = page.getByTestId('quote-document');
      await expect(doc).toBeVisible();
      await expect(doc).toContainText('THƯ BÁO GIÁ');
      const box = (await doc.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });

    test('Tải ảnh: PNG chụp từ bản đầy đủ ngoài màn hình (1600px, cao gấp đôi)', async ({ page }) => {
      const capture = page.getByTestId('quote-capture');
      const height = await capture.evaluate((el) => (el as HTMLElement).offsetHeight);
      expect(await capture.evaluate((el) => (el as HTMLElement).offsetWidth)).toBe(800);
      expect(height).toBeGreaterThan(500);

      const [file] = await Promise.all([
        page.waitForEvent('download', { timeout: 15_000 }),
        page.getByRole('button', { name: 'Tải ảnh', exact: true }).click(),
      ]);
      expect(file.suggestedFilename().endsWith('.png')).toBe(true);
      const bytes = await readFile(await file.path());
      expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
      expect(bytes.readUInt32BE(16)).toBe(1600);
      expect(Math.abs(bytes.readUInt32BE(20) - height * 2)).toBeLessThanOrEqual(2);
    });
  });
}
