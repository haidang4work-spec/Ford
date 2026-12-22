import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressedFileType, compressImage, fitWithin } from '@/lib/image/compress';

describe('fitWithin', () => {
  it('thu nhỏ ảnh ngang về cạnh dài tối đa', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });
  it('giữ nguyên ảnh nhỏ hơn giới hạn', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
  it('thu nhỏ ảnh dọc', () => {
    expect(fitWithin(1000, 3000, 1600)).toEqual({ width: 533, height: 1600 });
  });
});

describe('compressedFileType', () => {
  it('đuôi file và Content-Type theo loại ảnh đã nén', () => {
    expect(compressedFileType('image/webp')).toEqual({ ext: 'webp', contentType: 'image/webp' });
    expect(compressedFileType('image/jpeg')).toEqual({ ext: 'jpg', contentType: 'image/jpeg' });
  });
  it('loại khác thì null', () => {
    for (const t of ['image/png', '', 'image/gif', 'application/octet-stream']) expect(compressedFileType(t)).toBeNull();
  });
});

/**
 * Giả lập canvas của trình duyệt trong môi trường node. `webp: false` như Safari/iOS: canvas không
 * xuất được WebP nên trả về PNG.
 */
function fakeBrowser({ webp, jpeg = true }: { webp: boolean; jpeg?: boolean }) {
  const calls: { type: string; quality: number | undefined }[] = [];
  const bitmap = { width: 4000, height: 3000, close: vi.fn() };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: vi.fn() }),
    toBlob(cb: (b: Blob | null) => void, type: string, quality?: number) {
      calls.push({ type, quality });
      const supported = (type === 'image/webp' && webp) || (type === 'image/jpeg' && jpeg);
      cb(new Blob(['x'], { type: supported ? type : 'image/png' }));
    },
  };
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
  vi.stubGlobal('document', { createElement: () => canvas });
  return { calls, bitmap, canvas };
}

const photo = () => new File(['x'], 'anh.heic', { type: 'image/heic' });

describe('compressImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('trình duyệt xuất được WebP: trả WebP, thu nhỏ về 1600px', async () => {
    const { calls, bitmap, canvas } = fakeBrowser({ webp: true });
    const blob = await compressImage(photo());
    expect(blob.type).toBe('image/webp');
    expect(calls).toEqual([{ type: 'image/webp', quality: 0.8 }]);
    expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('Safari/iOS (WebP ra PNG): xuất lại JPEG cùng chất lượng, đường tải lên thành .jpg', async () => {
    const { calls, bitmap } = fakeBrowser({ webp: false });
    const blob = await compressImage(photo(), 1600, 0.7);
    expect(blob.type).toBe('image/jpeg');
    expect(calls).toEqual([
      { type: 'image/webp', quality: 0.7 },
      { type: 'image/jpeg', quality: 0.7 },
    ]);
    expect(compressedFileType(blob.type)).toEqual({ ext: 'jpg', contentType: 'image/jpeg' });
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('không xuất được cả WebP lẫn JPEG: báo lỗi', async () => {
    const { bitmap } = fakeBrowser({ webp: false, jpeg: false });
    await expect(compressImage(photo())).rejects.toThrow('Không nén được ảnh');
    expect(bitmap.close).toHaveBeenCalled();
  });
});
