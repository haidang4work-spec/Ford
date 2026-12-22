import { describe, expect, it } from 'vitest';
import { LEAD_NEEDS, LEAD_NEED_LABELS, LEAD_STATUSES, LEAD_STATUS_LABELS } from '@/lib/lead-labels';
import { leadSearchOrClause, parseLeadFilters, timeAgoVi, toLeadRow, updateLeadSchema } from '@/lib/lead-filters';

const ID = '0b7c3f0e-1c1e-4c1b-9a53-5d1d2f3a4b5c';

describe('nhãn', () => {
  it('mỗi trạng thái và nhu cầu đều có nhãn', () => {
    for (const s of LEAD_STATUSES) expect(LEAD_STATUS_LABELS[s]).toBeTruthy();
    for (const n of LEAD_NEEDS) expect(LEAD_NEED_LABELS[n]).toBeTruthy();
    expect(LEAD_STATUS_LABELS.lost).toBe('Không mua');
  });
});

describe('updateLeadSchema', () => {
  it('nhận trạng thái hợp lệ', () => {
    expect(updateLeadSchema.safeParse({ id: ID, patch: { status: 'won' } }).success).toBe(true);
  });
  it('từ chối trạng thái lạ', () => {
    expect(updateLeadSchema.safeParse({ id: ID, patch: { status: 'zzz' } }).success).toBe(false);
  });
  it('từ chối id sai', () => {
    expect(updateLeadSchema.safeParse({ id: 'x', patch: { status: 'new' } }).success).toBe(false);
  });
  it('từ chối ghi chú quá 2000 ký tự', () => {
    const r = updateLeadSchema.safeParse({ id: ID, patch: { internalNote: 'a'.repeat(2001) } });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('Ghi chú tối đa 2000 ký tự');
  });
  it('ghi chú rỗng → null, có cắt khoảng trắng', () => {
    const a = updateLeadSchema.parse({ id: ID, patch: { internalNote: '   ' } });
    expect(a.patch.internalNote).toBeNull();
    const b = updateLeadSchema.parse({ id: ID, patch: { internalNote: '  gọi lại  ' } });
    expect(b.patch.internalNote).toBe('gọi lại');
  });
  it('phải có ít nhất một trường', () => {
    expect(updateLeadSchema.safeParse({ id: ID, patch: {} }).success).toBe(false);
  });
});

describe('parseLeadFilters', () => {
  it('mặc định', () => {
    expect(parseLeadFilters({})).toEqual({ status: null, q: '', page: 1 });
  });
  it('đọc trang-thai, q, trang', () => {
    expect(parseLeadFilters({ 'trang-thai': 'new', q: ' An ', trang: '3' })).toEqual({ status: 'new', q: 'An', page: 3 });
  });
  it('giá trị sai → mặc định', () => {
    expect(parseLeadFilters({ 'trang-thai': 'bậy', trang: '-2' })).toMatchObject({ status: null, page: 1 });
    expect(parseLeadFilters({ trang: '1.5' }).page).toBe(1);
  });
  it('làm sạch q', () => {
    expect(parseLeadFilters({ q: 'a,b(c)%' }).q).toBe('abc');
  });
});

describe('leadSearchOrClause', () => {
  it('rỗng → null', () => expect(leadSearchOrClause('')).toBeNull());
  it('tìm tên và SĐT', () => {
    expect(leadSearchOrClause('An')).toBe('full_name.ilike.%An%,phone.ilike.%An%');
  });
  it('có số: thêm SĐT đã bỏ dấu cách và chấm', () => {
    expect(leadSearchOrClause('0912 345.678')).toBe(
      'full_name.ilike.%0912 345.678%,phone.ilike.%0912 345.678%,phone.ilike.%0912345678%',
    );
  });
});

describe('toLeadRow', () => {
  const raw = {
    id: ID, full_name: 'An', phone: '0912345678', need: 'test_drive', status: 'new', note: null,
    internal_note: 'x', created_at: '2026-12-21T00:00:00Z', models: { name: 'Ranger' }, regions: null,
  };
  it('ánh xạ, thiếu → null', () => {
    expect(toLeadRow(raw)).toEqual({
      id: ID, fullName: 'An', phone: '0912345678', modelName: 'Ranger', regionName: null, need: 'test_drive',
      status: 'new', note: null, internalNote: 'x', createdAt: '2026-12-21T00:00:00Z',
    });
  });
  it('nhận embed dạng mảng', () => {
    expect(toLeadRow({ ...raw, models: [{ name: 'Everest' }] }).modelName).toBe('Everest');
  });
});

describe('timeAgoVi', () => {
  const now = new Date('2026-12-21T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  it('ranh giới', () => {
    expect(timeAgoVi(ago(0), now)).toBe('vừa xong');
    expect(timeAgoVi(ago(59_999), now)).toBe('vừa xong');
    expect(timeAgoVi(ago(MIN), now)).toBe('1 phút trước');
    expect(timeAgoVi(ago(5 * MIN), now)).toBe('5 phút trước');
    expect(timeAgoVi(ago(59 * MIN + 59_000), now)).toBe('59 phút trước');
    expect(timeAgoVi(ago(HOUR), now)).toBe('1 giờ trước');
    expect(timeAgoVi(ago(24 * HOUR - 1), now)).toBe('23 giờ trước');
    expect(timeAgoVi(ago(DAY), now)).toBe('1 ngày trước');
    expect(timeAgoVi(ago(7 * DAY - 1), now)).toBe('6 ngày trước');
    expect(timeAgoVi(ago(7 * DAY), now)).toBe('14/12/2026');
  });
  it('thời điểm tương lai (lệch đồng hồ) → vừa xong', () => {
    expect(timeAgoVi(new Date(now.getTime() + 5 * MIN).toISOString(), now)).toBe('vừa xong');
  });
});
