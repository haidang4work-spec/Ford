import { describe, expect, test } from 'vitest';
import { runWipe } from '../../e2e/full/wipe';
import { connect, createStaff, errorOf, insertLead, insertQuote, q, withClient } from './helpers';

// e2e/full/global-setup.ts: dọn dữ liệu trước bộ e2e đầy đủ. E2E_WIPE_SQL tự begin/commit nên test này
// dùng kết nối riêng (không bọc withClient) và COMMIT thật trên ford_test. Các file test CSDL chạy tuần tự
// (fileParallelism: false) và seed không có dòng nào ở các bảng bị xóa, nên không ảnh hưởng test khác.

const LAST_ADMIN = 'Phải còn ít nhất một quản trị đang hoạt động';
const count = async (c: Parameters<typeof q>[0], table: string) => Number(await q<string>(c, `select count(*) from ${table}`));
const triggerState = (c: Parameters<typeof q>[0]) =>
  q<string>(c, "select tgenabled from pg_trigger where tgname = 'profiles_keep_admin'");

describe('E2E_WIPE_SQL', () => {
  test('xóa được cả quản trị cuối cùng, cùng báo giá, khách, bộ đếm; trigger bật lại sau đó', async () => {
    const c = await connect();
    try {
      const admin = await createStaff(c, 'admin');
      const lead = await insertLead(c);
      await insertQuote(c, admin, { leadId: lead });
      expect(await count(c, 'public.quote_counters')).toBeGreaterThan(0);
      expect(await count(c, "public.profiles where role = 'admin' and active")).toBe(1);

      await runWipe(c);

      for (const table of ['public.quotes', 'public.leads', 'public.quote_counters', 'auth.users', 'public.profiles']) {
        expect(await count(c, table), table).toBe(0);
      }
      expect(await count(c, 'public.models')).toBeGreaterThan(0); // dữ liệu mẫu còn nguyên
      expect(await triggerState(c)).toBe('O');
    } finally {
      await c.end();
    }

    // Trigger vẫn chặn xóa quản trị duy nhất.
    await withClient(async (t) => {
      const soleAdmin = await createStaff(t, 'admin');
      expect(await errorOf(t, 'delete from auth.users where id = $1', [soleAdmin])).toBe(LAST_ADMIN);
    });
  });

  test('lỗi giữa chừng: rollback hết (cả trạng thái trigger), ném lỗi, kết nối dùng tiếp được', async () => {
    const c = await connect();
    try {
      const admin = await createStaff(c, 'admin');
      const quote = await insertQuote(c, admin);
      // Một khóa ngoại RESTRICT ngoài schema public làm `delete from public.quotes` thất bại.
      await c.query('create schema e2e_wipe_block');
      await c.query('create table e2e_wipe_block.ref (quote_id uuid references public.quotes (id))');
      await c.query('insert into e2e_wipe_block.ref values ($1)', [quote.id]);

      await expect(runWipe(c)).rejects.toMatchObject({ code: '23503' });

      expect(await triggerState(c)).toBe('O');
      expect(await q(c, 'select count(*)::int from public.quotes where id = $1', [quote.id])).toBe(1);
      expect(await q(c, 'select count(*)::int from auth.users where id = $1', [admin])).toBe(1);
    } finally {
      try {
        await c.query('drop schema if exists e2e_wipe_block cascade');
        await runWipe(c);
      } finally {
        await c.end();
      }
    }
  });
});
