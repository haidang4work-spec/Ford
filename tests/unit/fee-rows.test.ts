import { describe, expect, it } from 'vitest';
import { toPayload, withKeys } from '@/lib/fee-rows';

describe('fee-rows', () => {
  it('toPayload bỏ key, gán sortOrder theo vị trí, giữ id null', () => {
    const rows = [
      { id: 'a', name: 'A', sortOrder: 5, key: 'a' },
      { id: null, name: 'B', sortOrder: 0, key: 'new-0' },
    ];
    expect(toPayload(rows)).toEqual([
      { id: 'a', name: 'A', sortOrder: 0 },
      { id: null, name: 'B', sortOrder: 1 },
    ]);
  });
  it('withKeys dùng id thật, hàng mới nhận khóa theo tiền tố; sau lưu không còn id null', () => {
    const keyed = withKeys([{ id: 'x' }, { id: null }], 'new');
    expect(keyed.map((r) => r.key)).toEqual(['x', 'new-1']);
    // mô phỏng kết quả máy chủ trả về: toàn bộ hàng có id thật
    const saved = withKeys([{ id: 'x' }, { id: 'y' }], 'saved-0');
    expect(toPayload(saved).every((r) => r.id !== null)).toBe(true);
  });
});
