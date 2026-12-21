import { describe, expect, it } from 'vitest';
import { setBusyKey } from '@/lib/busy-keys';

describe('setBusyKey', () => {
  it('nhiều ô tải ảnh cùng bận: chỉ hết bận khi mọi ô xong', () => {
    let busy: ReadonlySet<string> = new Set();
    busy = setBusyKey(busy, 'hero', true);
    busy = setBusyKey(busy, 'gallery', true);
    expect(busy.size).toBe(2);
    busy = setBusyKey(busy, 'hero', false);
    expect(busy.size).toBe(1);
    busy = setBusyKey(busy, 'gallery', false);
    expect(busy.size).toBe(0);
  });

  it('báo trùng không làm lệch số đếm (báo bận 2 lần, hết bận 1 lần)', () => {
    let busy: ReadonlySet<string> = new Set();
    busy = setBusyKey(busy, 'color:1', true);
    busy = setBusyKey(busy, 'color:1', true);
    busy = setBusyKey(busy, 'color:1', false);
    expect(busy.size).toBe(0);
  });

  it('hết bận cho ô chưa từng bận (ô bị gỡ) không làm âm', () => {
    expect(setBusyKey(new Set(), 'gallery', false).size).toBe(0);
  });

  it('không đổi gì thì trả lại đúng tập cũ (React bỏ qua lần vẽ lại)', () => {
    const busy: ReadonlySet<string> = new Set(['hero']);
    expect(setBusyKey(busy, 'hero', true)).toBe(busy);
    expect(setBusyKey(busy, 'gallery', false)).toBe(busy);
  });

  it('không sửa tập cũ', () => {
    const busy: ReadonlySet<string> = new Set();
    setBusyKey(busy, 'hero', true);
    expect(busy.size).toBe(0);
  });
});
