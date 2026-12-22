import { describe, expect, it } from 'vitest';
import { addDaysIso, formatDateVi, vnYear } from '@/lib/dates';

describe('dates (Asia/Ho_Chi_Minh)', () => {
  it('formatDateVi tính theo giờ Việt Nam', () => {
    expect(formatDateVi('2026-12-31T17:30:00Z')).toBe('01/01/2027');
  });
  it('vnYear', () => {
    expect(vnYear('2026-12-31T16:30:00Z')).toBe(2026);
  });
  it('addDaysIso', () => {
    expect(addDaysIso('2026-12-21T03:00:00.000Z', 7)).toBe('2026-12-28T03:00:00.000Z');
  });
});
