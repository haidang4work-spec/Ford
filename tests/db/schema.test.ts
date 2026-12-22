import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { describe, expect, test } from 'vitest';
import { DEFAULT_FEE_LABELS } from '@/lib/quote/labels';
import {
  asAnon,
  asOwner,
  asService,
  asUser,
  connect,
  createStaff,
  errorOf,
  insertCategory,
  insertLead,
  insertModel,
  insertQuote,
  q,
  rows,
  waitUntilBlocked,
  withClient,
} from './helpers';

const LAST_ADMIN = 'Phải còn ít nhất một quản trị đang hoạt động';
const ADMIN_ONLY = 'Chỉ quản trị mới được đổi vai trò hoặc trạng thái tài khoản';

/**
 * RLS (0002_rls.sql) đã chặn sửa hàng của người khác trước khi trigger chạy. Tắt RLS trong giao dịch
 * sẽ rollback để test riêng trigger, phòng khi policy sau này nới ra.
 */
async function withoutRls(c: Client, table: string): Promise<void> {
  await c.query(`alter table ${table} disable row level security`);
}

describe('cấu trúc', () => {
  test('đủ bảng và bảng nào trong public cũng bật RLS', () =>
    withClient(async (c) => {
      const tables = await rows<{ relname: string; relrowsecurity: boolean }>(
        c,
        "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
      );
      expect(tables.map((t) => t.relname)).toEqual(
        expect.arrayContaining([
          'settings',
          'profiles',
          'vehicle_categories',
          'regions',
          'models',
          'colors',
          'model_images',
          'variants',
          'gift_items',
          'gift_item_models',
          'leads',
          'quotes',
          'quote_counters',
        ]),
      );
      expect(tables.filter((t) => !t.relrowsecurity)).toEqual([]);
    }));

  test('hàm security definer luôn cố định search_path', () =>
    withClient(async (c) => {
      const fns = await rows<{ proname: string; prosecdef: boolean; config: string }>(
        c,
        `select proname, prosecdef, coalesce(array_to_string(proconfig, ','), '') as config
         from pg_proc where pronamespace = 'public'::regnamespace`,
      );
      const byName = new Map(fns.map((f) => [f.proname, f]));
      for (const name of ['is_staff', 'is_admin', 'submit_lead']) expect(byName.get(name)?.prosecdef).toBe(true);
      for (const name of ['admin_save_model', 'reorder_models']) expect(byName.get(name)?.prosecdef).toBe(false);
      // pg_temp đứng cuối để bảng tạm của người gọi không che được bảng thật.
      expect(fns.filter((f) => f.prosecdef && !f.config.includes('search_path=public, pg_temp'))).toEqual([]);
    }));

  test('settings mặc định khớp mẫu báo giá, chỉ có 1 hàng', () =>
    withClient(async (c) => {
      await c.query('delete from settings'); // seed.sql đã tạo sẵn dòng settings
      const [s] = await rows(c, 'insert into settings default values returning *');
      expect(s).toMatchObject({
        id: 1,
        quote_title: 'THƯ BÁO GIÁ',
        quote_greeting: 'QUÝ KHÁCH HÀNG',
        quote_validity_days: 7,
        registration_service_fee: '6000000',
        physical_insurance_rate: '0.0140',
        notify_emails: [],
      });
      expect(s.fee_labels).toEqual(DEFAULT_FEE_LABELS);
      expect(await errorOf(c, 'insert into settings (id) values (2)')).toMatch(/check constraint/);
    }));

  test('updated_at tự cập nhật khi sửa settings, models, leads, quotes', () =>
    withClient(async (c) => {
      const staff = await createStaff(c, 'sales');
      await c.query('delete from settings'); // seed.sql đã tạo sẵn dòng settings
      await c.query('insert into settings default values');
      const model = await insertModel(c, await insertCategory(c));
      const lead = await insertLead(c);
      const quote = (await insertQuote(c, staff)).id;
      const targets: [string, string | number][] = [
        ['settings', 1],
        ['models', model],
        ['leads', lead],
        ['quotes', quote],
      ];
      for (const [table, id] of targets) {
        await c.query(`update ${table} set updated_at = '2000-01-01' where id = $1`, [id]);
        expect(await q(c, `select updated_at = now() from ${table} where id = $1`, [id])).toBe(true);
      }
    }));
});

describe('số báo giá', () => {
  test('số báo giá tăng dần, mỗi năm (giờ VN) bắt đầu lại', () =>
    withClient(async (c) => {
      expect(await q(c, "select next_quote_number('2026-03-01T00:00:00Z')")).toBe('BG-2026-0001');
      expect(await q(c, "select next_quote_number('2026-12-31T16:30:00Z')")).toBe('BG-2026-0002'); // 23:30 giờ VN
      expect(await q(c, "select next_quote_number('2026-12-31T17:30:00Z')")).toBe('BG-2027-0001'); // 00:30 giờ VN
    }));

  test('quá 9999 thì số dài thêm, không bị cắt', () =>
    withClient(async (c) => {
      await c.query('insert into quote_counters (year, last_seq) values (2030, 9998)');
      expect(await q(c, "select next_quote_number('2030-06-01T00:00:00Z')")).toBe('BG-2030-9999');
      expect(await q(c, "select next_quote_number('2030-06-01T00:00:00Z')")).toBe('BG-2030-10000');
    }));

  test('khách và tư vấn viên không gọi thẳng next_quote_number được', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      await asAnon(c);
      expect(await errorOf(c, 'select next_quote_number()')).toMatch(/permission denied/);
      await asUser(c, sales);
      expect(await errorOf(c, 'select next_quote_number()')).toMatch(/permission denied/);
    }));

  test('insert quote: gán số và ghi vào snapshot', () =>
    withClient(async (c) => {
      const staff = await createStaff(c, 'sales');
      const first = await insertQuote(c, staff, { createdAt: '2026-05-01T00:00:00Z' });
      expect(first).toMatchObject({ number: 'BG-2026-0001', year: 2026, seq: 1 });
      expect(first.snapshot.number).toBe('BG-2026-0001');

      // Số do client tự đặt bị ghi đè.
      const forged = await rows<{ number: string; seq: number; snapshot: { number: string } }>(
        c,
        `insert into quotes (number, year, seq, created_by, model_name, variant_name,
                             total_on_road, deposit, remaining, snapshot, created_at)
         values ('BG-2026-9999', 2026, 9999, $1, 'Ranger', 'XLS', 1000, 0, 1000,
                 '{"number": "BG-2026-9999"}', '2026-05-02T00:00:00Z')
         returning number, seq, snapshot`,
        [staff],
      );
      expect(forged).toEqual([{ number: 'BG-2026-0002', seq: 2, snapshot: { number: 'BG-2026-0002' } }]);
    }));

  test('tư vấn viên lưu được báo giá dù không có quyền trên quote_counters; ngày tạo do máy chủ đặt', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      await asUser(c, sales);
      const year = await q<number>(c, "select extract(year from now() at time zone 'Asia/Ho_Chi_Minh')::int");
      // Ngày tạo client gửi lên bị bỏ qua, nên không giả được năm trong số báo giá.
      const saved = await insertQuote(c, sales, { createdAt: '2020-06-01T00:00:00Z' });
      expect(saved).toMatchObject({ number: `BG-${year}-0001`, year });
      expect(await q(c, 'select created_at = now() from quotes where id = $1', [saved.id])).toBe(true);
    }));

  test('sửa báo giá không đổi được số, năm, ngày tạo, người tạo', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const other = await createStaff(c, 'sales');
      const { id } = await insertQuote(c, sales, { createdAt: '2026-05-01T00:00:00Z' });
      const kept = { number: 'BG-2026-0001', year: 2026, seq: 1, created_by: sales, same_created_at: true };
      const returning = `returning number, year, seq, created_by, created_at = '2026-05-01T00:00:00Z' as same_created_at,
                                   customer_name, snapshot`;

      await asUser(c, sales);
      expect(
        await rows(
          c,
          `update quotes set number = 'BG-2020-0099', year = 2020, seq = 99, created_at = '2020-01-01', created_by = $2,
                             customer_name = 'Chị Hoa', snapshot = '{"version": 2, "number": "BG-2020-0099"}'
           where id = $1 ${returning}`,
          [id, other],
        ),
      ).toEqual([{ ...kept, customer_name: 'Chị Hoa', snapshot: { version: 2, number: 'BG-2026-0001' } }]);
      // Snapshot gửi lên không có số thì số được ghi lại.
      expect(await rows(c, `update quotes set snapshot = '{"version": 3}' where id = $1 ${returning}`, [id])).toEqual([
        { ...kept, customer_name: 'Chị Hoa', snapshot: { version: 3, number: 'BG-2026-0001' } },
      ]);

      // Khóa service_role của máy chủ cũng không đổi được.
      await asService(c);
      expect(await rows(c, `update quotes set number = 'BG-2020-0099', seq = 99 where id = $1 ${returning}`, [id])).toEqual([
        { ...kept, customer_name: 'Chị Hoa', snapshot: { version: 3, number: 'BG-2026-0001' } },
      ]);
    }));

  test('số tiền vô lý không lưu được', () =>
    withClient(async (c) => {
      const staff = await createStaff(c, 'sales');
      const insert = (onRoad: number, deposit: number, remaining: number) =>
        errorOf(
          c,
          `insert into quotes (created_by, model_name, variant_name, total_on_road, deposit, remaining, snapshot)
           values ($1, 'Ranger', 'XLS', $2, $3, $4, '{}')`,
          [staff, onRoad, deposit, remaining],
        );
      expect(await insert(1000, 2000, -1000)).toMatch(/check constraint/); // cọc lớn hơn giá lăn bánh
      expect(await insert(1000, 0, 999)).toMatch(/check constraint/); // còn lại tính sai
      expect(await insert(-1000, 0, -1000)).toMatch(/check constraint/); // số âm
    }));

  test('2 kết nối cùng lưu báo giá thì không trùng số', async () => {
    const [setup, a, b] = await Promise.all([connect(), connect(), connect()]);
    let staff: string | null = null;
    try {
      const staffId = await createStaff(setup, 'sales');
      staff = staffId;
      // Mỗi kết nối lưu 20 báo giá trong một giao dịch; 2 kết nối chạy song song.
      const saveTwenty = async (c: Client) => {
        const numbers: string[] = [];
        await c.query('begin');
        for (let i = 0; i < 20; i++) {
          numbers.push((await insertQuote(c, staffId, { createdAt: '2099-06-01T00:00:00Z' })).number);
        }
        await c.query('commit');
        return numbers;
      };
      const numbers = (await Promise.all([saveTwenty(a), saveTwenty(b)])).flat();
      expect(await q(setup, 'select count(distinct number)::int from quotes where year = 2099')).toBe(40);
      expect(numbers.sort()).toEqual(Array.from({ length: 40 }, (_, i) => `BG-2099-${String(i + 1).padStart(4, '0')}`));
    } finally {
      try {
        await setup.query('delete from quotes where year = 2099');
        await setup.query('delete from quote_counters where year = 2099');
        if (staff) await setup.query('delete from auth.users where id = $1', [staff]);
      } finally {
        await Promise.all([setup.end(), a.end(), b.end()]);
      }
    }
  });
});

describe('khách để lại thông tin', () => {
  test('báo giá gắn khách: khách mới chuyển sang quoted, khách won giữ nguyên', () =>
    withClient(async (c) => {
      const staff = await createStaff(c, 'sales');
      const cases: [string, string][] = [
        ['new', 'quoted'],
        ['contacted', 'quoted'],
        ['quoted', 'quoted'],
        ['won', 'won'],
        ['lost', 'lost'],
      ];
      for (const [before, after] of cases) {
        const lead = await insertLead(c, before);
        await insertQuote(c, staff, { leadId: lead });
        expect(await q(c, 'select status from leads where id = $1', [lead])).toBe(after);
      }
      const untouched = await insertLead(c, 'new');
      await insertQuote(c, staff);
      expect(await q(c, 'select status from leads where id = $1', [untouched])).toBe('new');
    }));

  test('sửa báo giá để gắn khách: khách mới chuyển sang quoted như lúc tạo; giữ khách cũ thì không đổi', () =>
    withClient(async (c) => {
      const staff = await createStaff(c, 'sales');
      const status = (lead: string) => q<string>(c, 'select status from leads where id = $1', [lead]);
      const attach = async (quote: string, lead: string | null) => {
        // Qua phiên đăng nhập của tư vấn viên như action saveQuote (RLS áp dụng).
        await asUser(c, staff);
        await c.query('update quotes set lead_id = $2 where id = $1', [quote, lead]);
        await asOwner(c);
      };

      for (const [before, after] of [
        ['new', 'quoted'],
        ['contacted', 'quoted'],
        ['quoted', 'quoted'],
        ['won', 'won'],
        ['lost', 'lost'],
      ]) {
        const quote = (await insertQuote(c, staff)).id;
        const lead = await insertLead(c, before);
        await attach(quote, lead);
        expect(await status(lead), before).toBe(after);
      }

      // Sửa lại báo giá vẫn gắn khách đó (lead_id có trong câu update nhưng không đổi): không đổi trạng thái
      // khách đã được xử lý tay sau lần báo giá đầu.
      const lead = await insertLead(c, 'new');
      const quote = (await insertQuote(c, staff, { leadId: lead })).id;
      expect(await status(lead)).toBe('quoted');
      await c.query("update leads set status = 'contacted' where id = $1", [lead]);
      await attach(quote, lead);
      expect(await status(lead)).toBe('contacted');

      // Bỏ gắn khách, hoặc sửa cột khác: không đụng tới khách nào.
      const other = await insertLead(c, 'new');
      await attach(quote, null);
      expect(await status(lead)).toBe('contacted');
      await c.query("update quotes set customer_name = 'Chị Lan' where id = $1", [quote]);
      expect(await status(other)).toBe('new');
    }));

  test('submit_lead: ok rồi duplicate trong 10 phút; SĐT sai thì raise', () =>
    withClient(async (c) => {
      const submit = 'select submit_lead($1, $2, $3, $4, $5, $6, $7)';
      await asAnon(c);
      expect(await q(c, submit, ['  Anh Minh  ', '0912345678', randomUUID(), null, null, 'test_drive', ' Gọi sau 5h '])).toBe(
        'ok',
      );
      expect(await q(c, submit, ['Anh Minh', '0912345678', null, null, null, 'quote', null])).toBe('duplicate');

      expect(await errorOf(c, submit, ['Anh Minh', '123', null, null, null, 'quote', null])).toBe(
        'Số điện thoại không hợp lệ',
      );
      expect(await errorOf(c, submit, ['A'.repeat(101), '0987654321', null, null, null, 'quote', null])).toBe(
        'Họ tên phải từ 1 đến 100 ký tự',
      );
      expect(await errorOf(c, submit, ['   ', '0987654321', null, null, null, 'quote', null])).toBe(
        'Họ tên phải từ 1 đến 100 ký tự',
      );
      expect(await errorOf(c, submit, ['Anh Minh', '0987654321', null, null, null, 'quote', 'x'.repeat(1001)])).toBe(
        'Ghi chú tối đa 1000 ký tự',
      );
      expect(await errorOf(c, submit, ['Anh Minh', '0987654321', null, null, null, 'spam', null])).toBe(
        'Nhu cầu không hợp lệ',
      );

      await asOwner(c);
      expect(await rows(c, 'select full_name, phone, model_id, need, note, status from leads')).toEqual([
        // model_id không tồn tại thì bỏ trống thay vì làm hỏng yêu cầu của khách
        { full_name: 'Anh Minh', phone: '0912345678', model_id: null, need: 'test_drive', note: 'Gọi sau 5h', status: 'new' },
      ]);

      await c.query("update leads set created_at = now() - interval '11 minutes'");
      await asAnon(c);
      expect(await q(c, 'select submit_lead($1, $2)', ['Anh Minh', '0912345678'])).toBe('ok');
    }));

  test('submit_lead: 2 lần gửi cùng lúc chỉ ghi 1 khách', async () => {
    const [observer, a, b] = await Promise.all([connect(), connect(), connect()]);
    const phone = '0999000111';
    let pending: Promise<unknown> | null = null;
    try {
      const bPid = await q<number>(b, 'select pg_backend_pid()');
      await a.query('begin');
      expect(await q(a, 'select submit_lead($1, $2)', ['Khách A', phone])).toBe('ok');
      pending = q(b, 'select submit_lead($1, $2)', ['Khách B', phone]);
      await waitUntilBlocked(observer, bPid);
      await a.query('commit');
      expect(await pending).toBe('duplicate');
      expect(await q(observer, 'select count(*)::int from leads where phone = $1', [phone])).toBe(1);
    } finally {
      try {
        await a.query('rollback');
        await pending?.catch(() => undefined);
        await observer.query('delete from leads where phone = $1', [phone]);
      } finally {
        await Promise.all([observer.end(), a.end(), b.end()]);
      }
    }
  });
});

describe('tài khoản', () => {
  test('is_staff / is_admin chỉ tính tài khoản đang hoạt động', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      const locked = await createStaff(c, 'sales');
      await c.query('update profiles set active = false where id = $1', [locked]);
      const check = () => rows(c, 'select is_staff() as staff, is_admin() as admin');

      await asUser(c, sales);
      expect(await check()).toEqual([{ staff: true, admin: false }]);
      await asUser(c, admin);
      expect(await check()).toEqual([{ staff: true, admin: true }]);
      await asUser(c, locked);
      expect(await check()).toEqual([{ staff: false, admin: false }]);
      await asUser(c, randomUUID());
      expect(await check()).toEqual([{ staff: false, admin: false }]);
      await asAnon(c);
      expect(await check()).toEqual([{ staff: false, admin: false }]);
    }));

  test('tư vấn viên không tự nâng quyền', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      await withoutRls(c, 'profiles');

      await asUser(c, sales);
      expect(await errorOf(c, "update profiles set role = 'admin' where id = $1", [sales])).toBe(ADMIN_ONLY);
      expect(await errorOf(c, 'update profiles set active = false where id = $1', [sales])).toBe(ADMIN_ONLY);
      expect(await errorOf(c, "update profiles set role = 'sales' where id = $1", [admin])).toBe(ADMIN_ONLY);
      const own = await c.query("update profiles set full_name = 'Tên mới', zalo = '0912345678' where id = $1", [sales]);
      expect(own.rowCount).toBe(1);

      await asUser(c, admin);
      expect((await c.query("update profiles set role = 'admin' where id = $1", [sales])).rowCount).toBe(1);

      // Khóa service_role của máy chủ (auth.uid() rỗng) được đổi vai trò và trạng thái.
      await asService(c);
      expect((await c.query("update profiles set role = 'sales', active = false where id = $1", [sales])).rowCount).toBe(1);
    }));

  test('không khóa được quản trị cuối cùng', () =>
    withClient(async (c) => {
      // Khi chưa có quản trị nào: thêm/sửa/xóa tư vấn viên vẫn được, thêm quản trị đầu tiên được.
      const early = await createStaff(c, 'sales');
      expect((await c.query("update profiles set full_name = 'Tên mới' where id = $1", [early])).rowCount).toBe(1);
      expect((await c.query('delete from profiles where id = $1', [early])).rowCount).toBe(1);
      const admin = await createStaff(c, 'admin');
      const sales = await createStaff(c, 'sales');
      await withoutRls(c, 'profiles');

      await asUser(c, admin);
      expect(await errorOf(c, 'update profiles set active = false where id = $1', [admin])).toBe(LAST_ADMIN);
      expect(await errorOf(c, "update profiles set role = 'sales' where id = $1", [admin])).toBe(LAST_ADMIN);
      expect(await errorOf(c, 'delete from profiles where id = $1', [admin])).toBe(LAST_ADMIN);

      // Khóa service_role của máy chủ cũng không qua được.
      await asService(c);
      expect(await errorOf(c, 'update profiles set active = false where id = $1', [admin])).toBe(LAST_ADMIN);
      expect((await c.query('update profiles set active = false where id = $1', [sales])).rowCount).toBe(1);
      await asOwner(c);
      expect(await errorOf(c, 'delete from auth.users where id = $1', [admin])).toBe(LAST_ADMIN);

      // Có quản trị thứ hai thì quản trị đầu tự khóa mình được.
      await createStaff(c, 'admin');
      await asUser(c, admin);
      expect((await c.query('update profiles set active = false where id = $1', [admin])).rowCount).toBe(1);
    }));

  test('2 quản trị khóa lẫn nhau cùng lúc thì vẫn còn 1 quản trị', async () => {
    const [setup, a, b] = await Promise.all([connect(), connect(), connect()]);
    const ids: string[] = [];
    let pending: Promise<string> | null = null;
    try {
      ids.push(await createStaff(setup, 'admin'), await createStaff(setup, 'admin'));
      const [admin1, admin2] = ids;
      const bPid = await q<number>(b, 'select pg_backend_pid()');
      await a.query('begin');
      await a.query('update profiles set active = false where id = $1', [admin2]);
      pending = b.query('update profiles set active = false where id = $1', [admin1]).then(
        () => 'ok',
        (e: Error) => e.message,
      );
      await waitUntilBlocked(setup, bPid);
      await a.query('commit');
      expect(await pending).toBe(LAST_ADMIN);
      expect(await q(setup, "select count(*)::int from profiles where role = 'admin' and active")).toBe(1);
    } finally {
      try {
        await a.query('rollback');
        await pending;
        // Dọn dữ liệu đã commit: tạm tắt trigger để xóa được cả quản trị cuối.
        await setup.query('begin');
        await setup.query('set local session_replication_role = replica');
        await setup.query('delete from profiles where id = any($1)', [ids]);
        await setup.query('delete from auth.users where id = any($1)', [ids]);
        await setup.query('commit');
      } finally {
        await Promise.all([setup.end(), a.end(), b.end()]);
      }
    }
  });
});

describe('quản lý xe', () => {
  interface Child {
    id: string;
    name: string;
  }
  const variantsOf = (c: Client, model: string) =>
    rows<Child & { default_discount: string; sort_order: number; needs_review: boolean }>(
      c,
      'select id, name, default_discount, sort_order, needs_review from variants where model_id = $1 order by sort_order',
      [model],
    );
  const colorsOf = (c: Client, model: string) =>
    rows<Child>(c, 'select id, name from colors where model_id = $1 order by sort_order', [model]);
  const imagesOf = (c: Client, model: string) =>
    rows<{ id: string; url: string; color_id: string | null; sort_order: number }>(
      c,
      'select id, url, color_id, sort_order from model_images where model_id = $1 order by sort_order',
      [model],
    );
  const save = (c: Client, payload: object) => q<string>(c, 'select admin_save_model($1)', [JSON.stringify(payload)]);

  test('admin_save_model ghi trọn gói và xóa phần đã bỏ', () =>
    withClient(async (c) => {
      await c.query('delete from models'); // seed.sql đã có dòng xe slug 'ranger'
      const category = await insertCategory(c);
      const gift = await q<string>(c, "insert into gift_items (name, kind) values ('Bao da tay lái', 'accessory') returning id");
      const first = {
        id: null,
        slug: 'ranger',
        name: 'Ranger',
        tagline: 'Vua bán tải',
        body_type: 'pickup',
        fuel: 'diesel',
        seats: 5,
        category_id: category,
        description: 'Mô tả',
        highlights: [{ title: 'Mạnh mẽ', text: 'Động cơ Bi-Turbo' }],
        specs: [{ group: 'Động cơ', label: 'Công suất', values: { 'v-xls': '170 hp', 'v-wt': '210 hp' } }],
        public_promotions: ['Tặng phụ kiện'],
        hero_image_url: null,
        published: true,
        variants: [
          { id: null, temp_id: 'v-xls', name: 'XLS', list_price: 707000000, lptb_base_price: 707000000, default_discount: 10000000, published: true },
          { id: null, temp_id: 'v-wt', name: 'Wildtrak', list_price: 979000000, lptb_base_price: 979000000, default_discount: 0, published: true },
        ],
        colors: [
          { id: null, temp_id: 'c-white', name: 'Trắng', hex: '#ffffff', image_url: null },
          { id: null, temp_id: 'c-black', name: 'Đen', hex: '#000000', image_url: 'den.webp' },
        ],
        images: [
          { id: null, url: 'a.webp', color_ref: 'c-black' },
          { id: null, url: 'b.webp', color_ref: null },
        ],
        gift_ids: [gift],
      };
      const model = await save(c, first);

      const [xls, wildtrak] = await variantsOf(c, model);
      expect([xls.name, wildtrak.name]).toEqual(['XLS', 'Wildtrak']);
      expect(xls).toMatchObject({ default_discount: '10000000', needs_review: false });
      const [white, black] = await colorsOf(c, model);
      expect([white.name, black.name]).toEqual(['Trắng', 'Đen']);
      expect((await imagesOf(c, model)).map((i) => [i.url, i.color_id])).toEqual([
        ['a.webp', black.id],
        ['b.webp', null],
      ]);
      const [saved] = await rows(c, 'select name, specs, public_promotions, published, needs_review from models where id = $1', [
        model,
      ]);
      expect(saved).toMatchObject({ name: 'Ranger', public_promotions: ['Tặng phụ kiện'], published: true, needs_review: false });
      // Khóa temp_id của phiên bản mới trong bảng thông số được đổi sang id thật.
      expect(saved.specs).toEqual([
        { group: 'Động cơ', label: 'Công suất', values: { [xls.id]: '170 hp', [wildtrak.id]: '210 hp' } },
      ]);
      expect(await q(c, 'select count(*)::int from gift_item_models where model_id = $1', [model])).toBe(1);

      // Lưu lại: bỏ XLS, bỏ màu trắng, thêm màu xanh, ảnh a chuyển sang màu xanh, bỏ ảnh b và quà.
      const [imageA] = await imagesOf(c, model);
      const second = {
        ...first,
        id: model,
        name: 'Ranger 2026',
        specs: [{ group: 'Động cơ', label: 'Công suất', values: { [wildtrak.id]: '210 hp' } }],
        variants: [{ id: wildtrak.id, name: 'Wildtrak', list_price: 979000000, lptb_base_price: 979000000, default_discount: 5000000, published: true }],
        colors: [
          { id: black.id, name: 'Đen', hex: '#000000', image_url: 'den.webp' },
          { id: null, temp_id: 'c-blue', name: 'Xanh', hex: '#0000ff', image_url: null },
        ],
        images: [{ id: imageA.id, url: 'a.webp', color_ref: 'c-blue' }],
        gift_ids: [],
      };
      expect(await save(c, second)).toBe(model);
      const variants = await variantsOf(c, model);
      expect(variants.map((v) => [v.id, v.default_discount])).toEqual([[wildtrak.id, '5000000']]);
      const colors = await colorsOf(c, model);
      expect(colors.map((x) => x.name)).toEqual(['Đen', 'Xanh']);
      expect((await imagesOf(c, model)).map((i) => [i.id, i.color_id])).toEqual([[imageA.id, colors[1].id]]);
      expect(await q(c, 'select count(*)::int from gift_item_models where model_id = $1', [model])).toBe(0);

      // Payload lỗi: không thay đổi gì.
      const otherModel = await save(c, { ...first, slug: 'everest', variants: [first.variants[0]] });
      const [otherVariant] = await variantsOf(c, otherModel);
      const saveFails = (patch: object) =>
        errorOf(c, 'select admin_save_model($1)', [JSON.stringify({ ...second, name: 'Đổi tên', ...patch })]);
      expect(await saveFails({ variants: [{ id: null, name: 'Lỗi', list_price: -1 }] })).toMatch(/check constraint/);
      expect(await saveFails({ images: [{ id: null, url: 'c.webp', color_ref: 'khong-co' }] })).toBe(
        'Ảnh gắn với màu không có trong dòng xe',
      );
      expect(await saveFails({ variants: [{ ...second.variants[0], id: otherVariant.id }] })).toBe(
        'Phiên bản không thuộc dòng xe này',
      );
      expect(await saveFails({ gift_ids: [randomUUID()] })).toMatch(/foreign key/);
      expect(await saveFails({ id: randomUUID() })).toBe('Không tìm thấy dòng xe');
      expect(await q(c, 'select name from models where id = $1', [model])).toBe('Ranger 2026');
      expect((await variantsOf(c, model)).map((v) => v.name)).toEqual(['Wildtrak']);
      expect((await colorsOf(c, model)).map((x) => x.name)).toEqual(['Đen', 'Xanh']);
      expect(await imagesOf(c, model)).toHaveLength(1);
    }));

  test('admin_save_model: khóa nào không gửi thì giữ nguyên', () =>
    withClient(async (c) => {
      const model = await insertModel(c, await insertCategory(c));
      await c.query("insert into variants (model_id, name, list_price, lptb_base_price) values ($1, 'Base', 1000, 1000)", [model]);
      expect(await save(c, { id: model, name: 'Tên mới' })).toBe(model);
      expect(await rows(c, 'select slug, name, body_type from models where id = $1', [model])).toEqual([
        { slug: 'xe-test', name: 'Tên mới', body_type: 'suv' },
      ]);
      expect((await variantsOf(c, model)).map((v) => v.name)).toEqual(['Base']);
    }));

  test('dòng xe mới xếp cuối; reorder_models đặt thứ tự theo mảng', () =>
    withClient(async (c) => {
      await c.query('delete from models'); // bỏ dòng xe của seed.sql để đếm thứ tự từ đầu
      const category = await insertCategory(c);
      const base = { body_type: 'suv', fuel: 'gasoline', category_id: category };
      const m1 = await save(c, { ...base, slug: 'm1', name: 'M1' });
      const m2 = await save(c, { ...base, slug: 'm2', name: 'M2' });
      const m3 = await save(c, { ...base, slug: 'm3', name: 'M3' });
      expect(await q(c, 'select array_agg(slug order by sort_order) from models')).toEqual(['m1', 'm2', 'm3']);
      await c.query('select reorder_models($1)', [[m3, m1, m2]]);
      expect(await q(c, 'select array_agg(slug order by sort_order) from models')).toEqual(['m3', 'm1', 'm2']);
    }));
});
