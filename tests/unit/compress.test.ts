import { describe, expect, it } from 'vitest';
import { fitWithin } from '@/lib/image/compress';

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
