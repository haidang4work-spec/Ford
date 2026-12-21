import { readFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import { expect, test, type Page } from '@playwright/test';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

async function download(page: Page, button: string): Promise<{ name: string; bytes: Buffer }> {
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 15_000 }),
    page.getByRole('button', { name: button, exact: true }).click(),
  ]);
  const path = await file.path();
  return { name: file.suggestedFilename(), bytes: await readFile(path) };
}

/** Ảnh webp (như ảnh tải lên đã nén) làm ảnh xe, phục vụ thay cho link hỏng của mẫu dài. */
async function webpImage(page: Page, width: number, height: number): Promise<Buffer> {
  const b64 = await page.evaluate(
    ([w, h]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#003478';
      ctx.fillRect(0, 0, w, h);
      return c.toDataURL('image/webp').split(',')[1];
    },
    [width, height],
  );
  return Buffer.from(b64, 'base64');
}

const corsImage = (body: Buffer) => ({
  body,
  contentType: 'image/webp',
  headers: { 'access-control-allow-origin': '*' },
});

function pageCount(pdf: Buffer): number {
  return pdf.toString('latin1').match(/\/Type \/Page(?!s)/g)?.length ?? 0;
}

for (const { url, fileStem } of [
  { url: '/dev/bao-gia-mau', fileStem: 'BaoGia_BG-2026-0123_Mustang-Mach-E_Anh-Minh' },
  { url: '/dev/bao-gia-mau?mau=dai', fileStem: 'BaoGia_BG-2026-0124_Ranger-Raptor_' },
]) {
  test.describe(url, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(url);
      await expect(page.getByRole('button', { name: 'Tải ảnh', exact: true })).toBeEnabled();
    });

    test('Tải ảnh: PNG rộng 1600px', async ({ page }) => {
      const { name, bytes } = await download(page, 'Tải ảnh');
      expect(name.startsWith(fileStem) && name.endsWith('.png')).toBe(true);
      expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
      expect(bytes.readUInt32BE(16)).toBe(1600);
      expect(bytes.readUInt32BE(20)).toBeGreaterThan(1000);
    });

    test('Tải PDF: đúng 1 trang', async ({ page }) => {
      const { name, bytes } = await download(page, 'Tải PDF');
      expect(name.endsWith('.pdf')).toBe(true);
      expect(bytes.subarray(0, 4).toString('latin1')).toBe('%PDF');
      expect(pageCount(bytes)).toBe(1);
    });

    test('Tải Excel: công thức có sẵn kết quả', async ({ page }) => {
      const { name, bytes } = await download(page, 'Tải Excel');
      expect(name.endsWith('.xlsx')).toBe(true);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(new Uint8Array(bytes).buffer);
      const ws = wb.getWorksheet('Báo giá')!;
      expect(ws.getCell('C18').value).toMatchObject({ formula: 'C6+C16', result: 1721180700 });
    });
  });
}

test('PNG báo giá dài cao hơn báo giá mẫu', async ({ page }) => {
  const heights: number[] = [];
  for (const url of ['/dev/bao-gia-mau', '/dev/bao-gia-mau?mau=dai']) {
    await page.goto(url);
    const doc = page.getByTestId('quote-document');
    const box = (await doc.boundingBox())!;
    const { bytes } = await download(page, 'Tải ảnh');
    const h = bytes.readUInt32BE(20);
    expect(Math.abs(h - box.height * 2)).toBeLessThanOrEqual(2);
    heights.push(h);
  }
  expect(heights[1]).toBeGreaterThan(heights[0]);
});

test('Gửi khi không chia sẻ được: tải ảnh về và báo', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined });
  });
  await page.goto('/dev/bao-gia-mau');
  const { name, bytes } = await download(page, 'Gửi');
  expect(name.endsWith('.png')).toBe(true);
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  await expect(page.getByRole('status')).toHaveText('Đã tải ảnh về máy');
});

test('đang tạo file thì khóa mọi nút', async ({ page }) => {
  await page.goto('/dev/bao-gia-mau?mau=dai');
  // Làm chậm việc tải ảnh xe (link hỏng) của bản Excel để kịp thấy trạng thái chờ.
  await page.route('https://invalid.example/**', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.abort();
  });
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải Excel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đang tạo…' })).toBeDisabled();
  for (const name of ['Gửi', 'Tải ảnh', 'Tải PDF']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
  }
  await pending;
  await expect(page.getByRole('button', { name: 'Tải Excel', exact: true })).toBeEnabled();
});

test('375px: 4 nút xếp lưới 2×2, cao ít nhất 44px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/dev/bao-gia-mau');
  const boxes = await Promise.all(
    ['Gửi', 'Tải ảnh', 'Tải PDF', 'Tải Excel'].map(async (name) =>
      (await page.getByRole('button', { name, exact: true }).boundingBox())!,
    ),
  );
  for (const b of boxes) expect(b.height).toBeGreaterThanOrEqual(44);
  expect(boxes[0].y).toBe(boxes[1].y);
  expect(boxes[2].y).toBe(boxes[3].y);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
  expect(boxes[0].x).toBe(boxes[2].x);
  expect(boxes[1].x + boxes[1].width).toBeLessThanOrEqual(375);
});

test('ảnh xe webp: có trong PNG, được đổi sang PNG khi nhúng vào Excel', async ({ page }) => {
  const webp = await webpImage(page, 400, 200);
  await page.route('https://invalid.example/**', (route) => route.fulfill(corsImage(webp)));
  await page.goto('/dev/bao-gia-mau?mau=dai');
  await expect(page.getByTestId('quote-document').locator('img')).toHaveJSProperty('naturalWidth', 400);

  const png = await download(page, 'Tải ảnh');
  expect(png.bytes.readUInt32BE(16)).toBe(1600);

  const { bytes } = await download(page, 'Tải Excel');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(new Uint8Array(bytes).buffer);
  const ws = wb.getWorksheet('Báo giá')!;
  const images = ws.getImages();
  expect(images).toHaveLength(1);
  expect(images[0].range.tl.nativeRow).toBe(3);
  const media = wb.getImage(Number(images[0].imageId));
  expect(media.extension).toBe('png');
  expect([...new Uint8Array(media.buffer!).subarray(0, 8)]).toEqual(PNG_SIGNATURE);
});

test('ảnh hỏng đúng lúc chụp: vẫn ra PNG và PDF', async ({ page }) => {
  const webp = await webpImage(page, 40, 20);
  let served = 0;
  await page.route('https://invalid.example/**', (route) =>
    // Lần đầu cho trang hiện ảnh, các lần sau (lúc xuất file) thì hỏng.
    served++ === 0 ? route.fulfill(corsImage(webp)) : route.abort(),
  );
  await page.goto('/dev/bao-gia-mau?mau=dai');
  await expect(page.getByTestId('quote-document').locator('img')).toHaveJSProperty('naturalWidth', 40);

  const png = await download(page, 'Tải ảnh');
  expect([...png.bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  expect(png.bytes.readUInt32BE(16)).toBe(1600);
  const pdf = await download(page, 'Tải PDF');
  expect(pageCount(pdf.bytes)).toBe(1);
  expect(served).toBeGreaterThan(1);
});

for (const outcome of ['chia sẻ xong', 'người dùng hủy'] as const) {
  test(`Gửi khi chia sẻ được (${outcome}): không tải về`, async ({ page }) => {
    await page.addInitScript((cancel) => {
      const w = window as unknown as { shared: { name: string; type: string; title?: string }[] };
      w.shared = [];
      Object.defineProperty(Navigator.prototype, 'canShare', {
        value: (data: ShareData) => Boolean(data.files?.length),
      });
      Object.defineProperty(Navigator.prototype, 'share', {
        value: async (data: ShareData) => {
          const f = data.files![0];
          w.shared.push({ name: f.name, type: f.type, title: data.title });
          if (cancel) throw new DOMException('Đã hủy', 'AbortError');
        },
      });
    }, outcome === 'người dùng hủy');
    let downloads = 0;
    page.on('download', () => downloads++);
    await page.goto('/dev/bao-gia-mau');
    await page.getByRole('button', { name: 'Gửi', exact: true }).click();
    const name = 'BaoGia_BG-2026-0123_Mustang-Mach-E_Anh-Minh.png';
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { shared: unknown[] }).shared))
      .toEqual([{ name, type: 'image/png', title: name }]);
    await expect(page.getByRole('button', { name: 'Gửi', exact: true })).toBeEnabled();
    expect(downloads).toBe(0);
    await expect(page.getByText('Đã tải ảnh về máy')).toHaveCount(0);
    await expect(page.getByText('Không tạo được file')).toHaveCount(0);
  });
}

test('lỗi khi tạo file: báo lỗi rõ ràng, mở khóa nút', async ({ page }) => {
  await page.addInitScript(() => {
    URL.createObjectURL = () => {
      throw new Error('hỏng');
    };
  });
  await page.goto('/dev/bao-gia-mau');
  // Lỗi cố ý: không cho next dev in nó ra terminal.
  await page.evaluate(() => {
    console.error = () => {};
  });
  await page.getByRole('button', { name: 'Tải Excel', exact: true }).click();
  await expect(page.getByText('Không tạo được file. Vui lòng thử lại.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tải Excel', exact: true })).toBeEnabled();
});

test.describe('màn hình mật độ điểm ảnh 3', () => {
  test.use({ deviceScaleFactor: 3 });
  test('PNG vẫn rộng đúng 1600px', async ({ page }) => {
    await page.goto('/dev/bao-gia-mau');
    expect(await page.evaluate(() => devicePixelRatio)).toBe(3);
    const { bytes } = await download(page, 'Tải ảnh');
    expect(bytes.readUInt32BE(16)).toBe(1600);
  });
});
