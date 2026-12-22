import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { StaffProfile } from '@/lib/auth';
import { SAMPLE_SNAPSHOT } from '@/lib/quote/fixtures';
import type { QuoteSnapshot } from '@/lib/quote/snapshot';

/*
 * Server action với Supabase giả: chỉ kiểm tra action ghi gì xuống CSDL và trả gì về.
 * Truy vấn thật (RLS, trigger) có test riêng trong tests/db.
 */

const STAFF: StaffProfile = {
  id: '00000000-0000-4000-8000-000000000301',
  email: 'b@example.com',
  fullName: 'Trần Thị B',
  phone: '0912000111',
  zalo: '0912000111',
  title: 'Tư vấn bán hàng',
  role: 'sales',
  active: true,
  lastRegionId: SAMPLE_SNAPSHOT.region.id,
};
const QUOTE_ID = '00000000-0000-4000-8000-000000000302';

type Call = { table: string; op: 'insert' | 'update'; values: Record<string, unknown>; eq?: [string, unknown] };

const db = vi.hoisted(() => ({
  calls: [] as Call[],
  /** Số hàng trả về cho lệnh update (0 = không có hàng nào được sửa). */
  updatedRows: 1,
}));

function fakeSupabase() {
  return {
    from(table: string) {
      return {
        insert(values: Record<string, unknown>) {
          db.calls.push({ table, op: 'insert', values });
          return { select: () => ({ single: async () => ({ data: { id: QUOTE_ID, number: 'BG-2026-0007' }, error: null }) }) };
        },
        update(values: Record<string, unknown>) {
          const call: Call = { table, op: 'update', values };
          db.calls.push(call);
          return {
            eq(column: string, value: unknown) {
              call.eq = [column, value];
              const rows = Array.from({ length: db.updatedRows }, () => ({ id: value, number: 'BG-2026-0123' }));
              const result = { data: rows, error: null };
              return { select: async () => result, then: (ok: (r: typeof result) => void) => ok(result) };
            },
          };
        },
      };
    },
  };
}

const stored = vi.hoisted(() => ({ quote: null as { id: string; leadId: null; createdBy: string; snapshot: QuoteSnapshot } | null }));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn(), RedirectType: { replace: 'replace' } }));
vi.mock('@/lib/auth', () => ({ requireStaff: vi.fn(async () => STAFF) }));
vi.mock('@/lib/supabase/server', () => ({ createServerSupabase: vi.fn(async () => fakeSupabase()) }));
vi.mock('@/lib/data/admin', () => ({
  getSettings: vi.fn(async () => ({ quoteValidityDays: 7 })),
  getQuote: vi.fn(async () => stored.quote),
}));

const { saveQuote } = await import('@/app/admin/(panel)/bao-gia/actions');
const { updateProfileAction } = await import('@/app/admin/(panel)/ho-so/actions');

const quoteWrite = () => db.calls.find((c) => c.table === 'quotes')!;
const written = () => quoteWrite().values.snapshot as QuoteSnapshot;

/** Bản chụp client gửi lên: tư vấn viên, số và ngày khác bản đã lưu. */
function fromClient(): QuoteSnapshot {
  return {
    ...structuredClone(SAMPLE_SNAPSHOT),
    number: 'BG-2026-9999',
    createdAt: '2027-03-01T00:00:00.000Z',
    validUntil: '2027-03-08T00:00:00.000Z',
    consultant: { name: 'Lê Văn C', phone: '0933000222', zalo: null, title: null },
  };
}

beforeEach(() => {
  db.calls = [];
  db.updatedRows = 1;
  stored.quote = null;
});

describe('saveQuote', () => {
  test('tạo mới: tư vấn viên là hồ sơ của người đang lưu, không theo client', async () => {
    const res = await saveQuote({ id: null, leadId: null, regionId: SAMPLE_SNAPSHOT.region.id, snapshot: fromClient() });
    expect(res).toEqual({ ok: true, data: { id: QUOTE_ID, number: 'BG-2026-0007' } });
    expect(quoteWrite().op).toBe('insert');
    expect(written().consultant).toEqual({ name: 'Trần Thị B', phone: '0912000111', zalo: '0912000111', title: 'Tư vấn bán hàng' });
  });

  test('sửa: giữ tư vấn viên, số, ngày lập, hạn hiệu lực của bản đã lưu; tiền theo bản sửa', async () => {
    stored.quote = { id: QUOTE_ID, leadId: null, createdBy: STAFF.id, snapshot: structuredClone(SAMPLE_SNAPSHOT) };
    const edited = { ...fromClient(), input: { ...SAMPLE_SNAPSHOT.input, deposit: 60_000_000 } };
    const res = await saveQuote({ id: QUOTE_ID, leadId: null, regionId: SAMPLE_SNAPSHOT.region.id, snapshot: edited });
    expect(res).toEqual({ ok: true, data: { id: QUOTE_ID, number: 'BG-2026-0123' } });
    expect(quoteWrite()).toMatchObject({ op: 'update', eq: ['id', QUOTE_ID] });
    expect(written()).toMatchObject({
      number: SAMPLE_SNAPSHOT.number,
      createdAt: SAMPLE_SNAPSHOT.createdAt,
      validUntil: SAMPLE_SNAPSHOT.validUntil,
      consultant: SAMPLE_SNAPSHOT.consultant,
    });
    expect(written().totals.deposit).toBe(60_000_000);
    expect(quoteWrite().values.deposit).toBe(60_000_000);
  });

  test('sửa báo giá không còn (hoặc không đọc được): báo không tìm thấy, không ghi gì', async () => {
    const res = await saveQuote({ id: QUOTE_ID, leadId: null, regionId: SAMPLE_SNAPSHOT.region.id, snapshot: fromClient() });
    expect(res).toEqual({ ok: false, error: 'Không tìm thấy báo giá hoặc bạn không có quyền sửa' });
    expect(db.calls).toEqual([]);
  });
});

describe('updateProfileAction', () => {
  const form = () => {
    const f = new FormData();
    f.set('fullName', 'Trần Thị B');
    f.set('phone', '0912000111');
    f.set('zalo', '');
    f.set('title', '');
    return f;
  };

  test('lưu hồ sơ của chính mình', async () => {
    expect(await updateProfileAction(null, form())).toEqual({ ok: true, data: null });
    expect(db.calls).toEqual([
      {
        table: 'profiles',
        op: 'update',
        values: { full_name: 'Trần Thị B', phone: '0912000111', zalo: null, title: null },
        eq: ['id', STAFF.id],
      },
    ]);
  });

  test('không có hàng nào được sửa: báo lỗi, không báo đã lưu', async () => {
    db.updatedRows = 0;
    expect(await updateProfileAction(null, form())).toEqual({
      ok: false,
      error: 'Không lưu được hồ sơ: không tìm thấy hồ sơ hoặc tài khoản đã bị khóa.',
    });
  });
});
