import { describe, expect, test } from 'vitest';
import type { StaffProfile } from '@/lib/auth';
import { formatDateVi } from '@/lib/dates';
import {
  finishQuoteSnapshot,
  INVALID_QUOTE,
  parseQuoteSave,
  pinConsultant,
  pinStoredIdentity,
  QUOTE_NOT_FOUND,
  quoteSaveErrorMessage,
  restampNew,
  toQuoteRow,
} from '@/lib/quote-save';
import { SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import { quoteValidUntil, type QuoteSnapshot } from '@/lib/quote/snapshot';

const ID = '00000000-0000-4000-8000-000000000201';
const LEAD = '00000000-0000-4000-8000-000000000202';
const regionId = SAMPLE_SNAPSHOT.region.id;

function withInput(patch: Partial<QuoteSnapshot['input']>): QuoteSnapshot {
  const s = structuredClone(SAMPLE_SNAPSHOT);
  return { ...s, input: { ...s.input, ...patch } };
}

describe('quote-save', () => {
  test('parseQuoteSave: đúng dạng thì trả id, khách và bản chụp', () => {
    expect(parseQuoteSave({ id: null, leadId: LEAD, regionId, snapshot: SAMPLE_SNAPSHOT })).toEqual({
      ok: true,
      data: { id: null, leadId: LEAD, snapshot: SAMPLE_SNAPSHOT },
    });
    const edit = parseQuoteSave({ id: ID, leadId: null, regionId, snapshot: SAMPLE_SNAPSHOT });
    expect(edit).toMatchObject({ ok: true, data: { id: ID, leadId: null } });
  });

  test('parseQuoteSave: id, khách, nơi đăng ký hoặc bản chụp sai dạng → "Dữ liệu báo giá không hợp lệ"', () => {
    const invalid = { ok: false, error: INVALID_QUOTE };
    expect(INVALID_QUOTE).toBe('Dữ liệu báo giá không hợp lệ');
    for (const p of [
      null,
      'x',
      { id: 'abc', leadId: null, regionId, snapshot: SAMPLE_SNAPSHOT },
      { id: null, leadId: 'abc', regionId, snapshot: SAMPLE_SNAPSHOT },
      { id: null, leadId: null, regionId: 'khác', snapshot: SAMPLE_SNAPSHOT },
      { id: null, leadId: null, regionId, snapshot: { ...SAMPLE_SNAPSHOT, version: 2 } },
      { id: null, leadId: null, regionId, snapshot: withInput({ discount: -1 }) },
      { id: null, leadId: null, regionId, snapshot: withInput({ deposit: 1.5 }) },
      { id: null, leadId: null, regionId, snapshot: withInput({ overrides: { plate: -5 } }) },
    ]) {
      expect(parseQuoteSave(p)).toEqual(invalid);
    }
  });

  test('finishQuoteSnapshot: tính lại tổng do client gửi, không tin số của client', () => {
    const tampered = structuredClone(SAMPLE_SNAPSHOT);
    tampered.totals.onRoad = 1;
    tampered.lines[1].amount = 1;
    const res = finishQuoteSnapshot(tampered);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.totals.onRoad).toBe(1_721_180_700);
    expect(res.data.lines[1].amount).toBe(14_000_000);
    expect(tampered.totals.onRoad).toBe(1);
  });

  test('finishQuoteSnapshot: số tiền vô lý → lỗi đầu tiên của validateQuoteInput', () => {
    expect(finishQuoteSnapshot(withInput({ discount: 3_000_000_000 }))).toEqual({
      ok: false,
      error: 'Giảm giá không được lớn hơn giá xe',
    });
    expect(finishQuoteSnapshot(withInput({ deposit: 2_000_000_000 }))).toEqual({
      ok: false,
      error: 'Tiền cọc không được lớn hơn giá lăn bánh',
    });
    expect(finishQuoteSnapshot(withInput({ listPrice: 0, discount: 0 }))).toEqual({
      ok: false,
      error: 'Giá xe phải lớn hơn 0',
    });
  });

  test('finishQuoteSnapshot: quà có trị giá mà để trống trị giá → lỗi, không lưu', () => {
    const s = structuredClone(SAMPLE_SNAPSHOT);
    s.gifts[3] = { ...s.gifts[3], value: null };
    expect(finishQuoteSnapshot(s)).toEqual({ ok: false, error: 'Nhập trị giá cho quà Miễn phí 5 năm sạc pin' });
  });

  test('restampNew: ngày lập và hạn hiệu lực theo giờ máy chủ, không theo đồng hồ điện thoại', () => {
    // Điện thoại chạy nhanh: đã sang 01/01/2027 (giờ VN), máy chủ còn 31/12/2026 23:59 (giờ VN).
    const client: QuoteSnapshot = {
      ...structuredClone(SAMPLE_SNAPSHOT),
      number: null,
      createdAt: '2026-12-31T17:10:00.000Z',
      validUntil: '2027-01-07T17:10:00.000Z',
    };
    const before = structuredClone(client);
    expect(formatDateVi(client.createdAt)).toBe('01/01/2027');

    const now = new Date('2026-12-31T16:59:00Z');
    const stamped = restampNew(client, now, 7);
    expect(stamped.createdAt).toBe('2026-12-31T16:59:00.000Z');
    expect(formatDateVi(stamped.createdAt)).toBe('31/12/2026');
    expect(stamped.validUntil).toBe(quoteValidUntil('2026-12-31T16:59:00.000Z', 7));
    expect(stamped.validUntil).toBe('2027-01-07T16:59:00.000Z');
    expect(formatDateVi(stamped.validUntil)).toBe('07/01/2027');
    // Hiệu lực theo số ngày của Cài đặt, không theo khoảng client gửi.
    expect(restampNew(client, now, 3).validUntil).toBe('2027-01-03T16:59:00.000Z');
    // Chỉ đổi hai trường ngày; không sửa object đầu vào.
    expect({ ...stamped, createdAt: client.createdAt, validUntil: client.validUntil }).toEqual(client);
    expect(stamped).not.toBe(client);
    expect(client).toEqual(before);
  });

  test('pinConsultant: tạo mới thì tư vấn viên là hồ sơ của người đang lưu, không tin client', () => {
    const client: QuoteSnapshot = {
      ...structuredClone(SAMPLE_SNAPSHOT),
      consultant: { name: 'Người khác', phone: '0999999999', zalo: '0999999999', title: 'Giả mạo' },
    };
    const before = structuredClone(client);
    const staff: StaffProfile = {
      id: ID,
      email: 'b@example.com',
      fullName: 'Trần Thị B',
      phone: '0912000111',
      zalo: null,
      title: null,
      role: 'sales',
      active: true,
      lastRegionId: null,
    };
    const pinned = pinConsultant(client, staff);
    expect(pinned.consultant).toEqual({ name: 'Trần Thị B', phone: '0912000111', zalo: null, title: null });
    expect({ ...pinned, consultant: client.consultant }).toEqual(client);
    expect(pinned).not.toBe(client);
    expect(client).toEqual(before);
  });

  test('pinStoredIdentity: sửa báo giá giữ tư vấn viên, số, ngày lập và hạn hiệu lực đã lưu', () => {
    const stored = structuredClone(SAMPLE_SNAPSHOT);
    // Người sửa là tư vấn viên khác, máy chạy sai giờ và tự đặt số khác.
    const client: QuoteSnapshot = {
      ...structuredClone(SAMPLE_SNAPSHOT),
      number: 'BG-2026-9999',
      createdAt: '2027-03-01T00:00:00.000Z',
      validUntil: '2027-03-08T00:00:00.000Z',
      consultant: { name: 'Lê Văn C', phone: '0933000222', zalo: '0933000222', title: 'Trưởng nhóm' },
      input: { ...SAMPLE_SNAPSHOT.input, deposit: 60_000_000 },
    };
    const before = structuredClone(client);
    const storedBefore = structuredClone(stored);
    const pinned = pinStoredIdentity(client, stored);
    expect(pinned).toMatchObject({
      number: 'BG-2026-0123',
      createdAt: stored.createdAt,
      validUntil: stored.validUntil,
      consultant: { name: 'Nguyễn Văn A', phone: '0900000000', zalo: '0900000000', title: 'Tư vấn bán hàng' },
    });
    // Phần còn lại (giá, cọc, khách…) theo bản sửa.
    expect(pinned.input.deposit).toBe(60_000_000);
    const { number, createdAt, validUntil, consultant } = client;
    expect({ ...pinned, number, createdAt, validUntil, consultant }).toEqual(client);
    // Không sửa đầu vào, không dùng chung object tư vấn viên với bản đã lưu.
    expect(pinned).not.toBe(client);
    expect(pinned.consultant).not.toBe(stored.consultant);
    expect(client).toEqual(before);
    expect(stored).toEqual(storedBefore);
  });

  test('toQuoteRow: chỉ các cột được ghi, không có số/năm/người tạo/ngày tạo', () => {
    const snapshot = { ...SAMPLE_SNAPSHOT, customer: { name: '  Anh Minh ', phone: '' } };
    const row = toQuoteRow(snapshot, LEAD);
    expect(row).toEqual({
      lead_id: LEAD,
      customer_name: 'Anh Minh',
      customer_phone: null,
      model_name: 'Mustang Mach-E',
      variant_name: 'Premium',
      total_on_road: 1_721_180_700,
      deposit: 50_000_000,
      remaining: 1_671_180_700,
      snapshot,
    });
    expect(Object.keys(row).sort()).toEqual(
      ['customer_name', 'customer_phone', 'deposit', 'lead_id', 'model_name', 'remaining', 'snapshot', 'total_on_road', 'variant_name'],
    );
    expect(toQuoteRow({ ...SAMPLE_SNAPSHOT, customer: { name: null, phone: '0912345678' } }, null)).toMatchObject({
      lead_id: null,
      customer_name: null,
      customer_phone: '0912345678',
    });
  });

  test('quoteSaveErrorMessage', () => {
    expect(quoteSaveErrorMessage({ code: '23514', message: 'quotes_check' })).toBe('Dữ liệu không hợp lệ');
    expect(quoteSaveErrorMessage({ code: '23503', message: 'quotes_lead_id_fkey' })).toBe(
      'Khách hàng đã chọn không còn trong danh sách. Vui lòng chọn lại khách.',
    );
    expect(quoteSaveErrorMessage({ code: '42501', message: 'new row violates row-level security policy' })).toBe(
      'Không lưu được báo giá. Vui lòng thử lại.',
    );
    expect(quoteSaveErrorMessage({})).toBe('Không lưu được báo giá. Vui lòng thử lại.');
    expect(QUOTE_NOT_FOUND).toBe('Không tìm thấy báo giá hoặc bạn không có quyền sửa');
  });
});
