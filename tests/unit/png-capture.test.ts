import { afterEach, expect, test, vi } from 'vitest';

const toBlob = vi.hoisted(() => vi.fn());
vi.mock('html-to-image', () => ({ toBlob }));

const { renderQuotePng } = await import('@/lib/export/png');

afterEach(() => {
  vi.unstubAllGlobals();
  toBlob.mockReset();
});

const node = { offsetWidth: 800, offsetHeight: 1131 } as HTMLElement;

test('chụp có giới hạn 10 giây (ảnh treo không làm nút Tải ảnh/PDF chờ 30 giây)', async () => {
  vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
  const png = new Blob(['png'], { type: 'image/png' });
  toBlob.mockResolvedValueOnce(png);
  expect(await renderQuotePng(node)).toBe(png);
  expect(toBlob).toHaveBeenCalledWith(node, expect.objectContaining({ timeout: 10_000, pixelRatio: 2, width: 800, height: 1131 }));
});

test('lần chụp đầu lỗi (ví dụ hết giờ vì ảnh treo): chụp lại bỏ ảnh, cũng giới hạn 10 giây', async () => {
  vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
  const png = new Blob(['png'], { type: 'image/png' });
  toBlob.mockRejectedValueOnce(new Error('Capture timed out')).mockResolvedValueOnce(png);
  expect(await renderQuotePng(node)).toBe(png);
  expect(toBlob).toHaveBeenCalledTimes(2);
  const retry = toBlob.mock.calls[1][1] as { timeout: number; filter: (n: { tagName: string }) => boolean };
  expect(retry.timeout).toBe(10_000);
  expect(retry.filter({ tagName: 'IMG' })).toBe(false);
  expect(retry.filter({ tagName: 'DIV' })).toBe(true);
});
