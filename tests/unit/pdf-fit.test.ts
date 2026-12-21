import { expect, test } from 'vitest';
import { fitOnA4 } from '@/lib/export/pdf';
import { pngSize } from '@/lib/export/png';

test('fitOnA4', () => {
  expect(fitOnA4(1600, 2262)).toEqual({ x: 10, y: 10, w: 190, h: expect.closeTo(268.6, 1) });
  const tall = fitOnA4(1600, 6000); expect(tall.h).toBeCloseTo(277, 1); expect(tall.x).toBeGreaterThan(10);
});

test('fitOnA4: ảnh cao được căn giữa ngang, giữ tỷ lệ', () => {
  const tall = fitOnA4(1600, 6000);
  expect(tall.y).toBe(10);
  expect(tall.x + tall.w / 2).toBeCloseTo(105, 6);
  expect(tall.w / tall.h).toBeCloseTo(1600 / 6000, 6);
});

test('pngSize đọc rộng/cao từ IHDR', () => {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, 1600);
  view.setUint32(20, 2262);
  expect(pngSize(bytes)).toEqual({ width: 1600, height: 2262 });
});

test('pngSize từ chối dữ liệu không phải PNG', () => {
  expect(() => pngSize(new Uint8Array(33))).toThrow();
});
