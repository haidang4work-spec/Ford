import { describe, expect, test } from 'vitest';
import {
  checkQuoteSave,
  INVALID_QUOTE,
  QUOTE_NOT_FOUND,
  quoteSaveErrorMessage,
  toQuoteRow,
} from '@/lib/quote-save';
import { SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';

const ID = '00000000-0000-4000-8000-000000000201';
const LEAD = '00000000-0000-4000-8000-000000000202';
const regionId = SAMPLE_SNAPSHOT.region.id;

function withInput(patch: Partial<QuoteSnapshot['input']>): QuoteSnapshot {
  const s = structuredClone(SAMPLE_SNAPSHOT);
  return { ...s, input: { ...s.input, ...patch } };
}

describe('quote-save', () => {
  test('checkQuoteSave: hợp lệ thì trả bản chụp đã tính lại tổng', () => {
    const tampered = structuredClone(SAMPLE_SNAPSHOT);
    tampered.totals.onRoad = 1;
    tampered.lines[1].amount = 1;
    const res = checkQuoteSave({ id: null, leadId: LEAD, regionId, snapshot: tampered });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.id).toBeNull();
    expect(res.data.leadId).toBe(LEAD);
    expect(res.data.snapshot.totals.onRoad).toBe(1_721_180_700);
    expect(res.data.snapshot.lines[1].amount).toBe(14_000_000);

    const edit = checkQuoteSave({ id: ID, leadId: null, regionId, snapshot: SAMPLE_SNAPSHOT });
    expect(edit).toMatchObject({ ok: true, data: { id: ID, leadId: null } });
  });

  test('checkQuoteSave: id, khách, nơi đăng ký hoặc bản chụp sai dạng → "Dữ liệu báo giá không hợp lệ"', () => {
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
      expect(checkQuoteSave(p)).toEqual(invalid);
    }
  });

  test('checkQuoteSave: số tiền vô lý → lỗi đầu tiên của validateQuoteInput', () => {
    expect(
      checkQuoteSave({ id: null, leadId: null, regionId, snapshot: withInput({ discount: 3_000_000_000 }) }),
    ).toEqual({ ok: false, error: 'Giảm giá không được lớn hơn giá xe' });
    expect(
      checkQuoteSave({ id: null, leadId: null, regionId, snapshot: withInput({ deposit: 2_000_000_000 }) }),
    ).toEqual({ ok: false, error: 'Tiền cọc không được lớn hơn giá lăn bánh' });
    expect(checkQuoteSave({ id: null, leadId: null, regionId, snapshot: withInput({ listPrice: 0, discount: 0 }) })).toEqual({
      ok: false,
      error: 'Giá xe phải lớn hơn 0',
    });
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
