import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { describe, expect, test } from 'vitest';
import {
  asAnon,
  asOwner,
  asUser,
  createStaff,
  errorOf,
  insertCategory,
  insertLead,
  insertModel,
  insertQuote,
  q,
  rows,
  withClient,
} from './helpers';

const RLS_VIOLATION = /violates row-level security policy/;
const PERMISSION_DENIED = /permission denied/;

// Danh mục xe, phí, cài đặt: nhân viên chỉ đọc, quản trị toàn quyền.
const CATALOG_TABLES = [
  'settings',
  'vehicle_categories',
  'regions',
  'models',
  'colors',
  'model_images',
  'variants',
  'gift_items',
  'gift_item_models',
];
const STAFF_TABLES = [...CATALOG_TABLES, 'leads', 'quotes', 'profiles'];
const PUBLIC_VIEWS = [
  'public_settings',
  'public_models',
  'public_variants',
  'public_colors',
  'public_model_images',
  'public_regions',
];

// Báo giá tối giản, dùng khi chờ câu lệnh bị từ chối.
const INSERT_QUOTE = `insert into quotes (created_by, model_name, variant_name, total_on_road, deposit, remaining, snapshot)
                      values ($1, 'Ranger', 'XLS', 1000, 0, 1000, '{}')`;

/** Số hàng câu lệnh đã thêm/sửa/xóa. */
async function affected(c: Client, sql: string, params: unknown[] = []): Promise<number | null> {
  return (await c.query(sql, params)).rowCount;
}

async function ids(c: Client, sql: string, params: unknown[] = []): Promise<string[]> {
  return (await rows<{ id: string }>(c, sql, params)).map((r) => r.id);
}

/** Một xe đang bật ('xe-hien') và một xe ẩn ('xe-an'), mỗi xe có phiên bản, màu, ảnh. Gọi khi là chủ sở hữu. */
async function seedCatalog(c: Client) {
  await c.query(
    `insert into settings (id, dealer_name, hotline, notify_emails) values (1, 'Ford Test', '0900000000', '{sep@test.local}')
     on conflict (id) do update
     set dealer_name = excluded.dealer_name, hotline = excluded.hotline, notify_emails = excluded.notify_emails`,
  );
  const category = await insertCategory(c);
  const shownModel = await insertModel(c, category, { slug: 'xe-hien', published: true });
  const hiddenModel = await insertModel(c, category, { slug: 'xe-an', published: false });
  const variant = (model: string, name: string, published: boolean) =>
    q<string>(
      c,
      `insert into variants (model_id, name, list_price, lptb_base_price, default_discount, published)
       values ($1, $2, 1000000000, 1000000000, 10000000, $3) returning id`,
      [model, name, published],
    );
  const color = (model: string) =>
    q<string>(c, "insert into colors (model_id, name) values ($1, 'Trắng') returning id", [model]);
  const image = (model: string, colorId: string) =>
    q<string>(c, "insert into model_images (model_id, url, color_id) values ($1, 'a.webp', $2) returning id", [
      model,
      colorId,
    ]);
  const region = (name: string, active: boolean) =>
    q<string>(c, 'insert into regions (name, lptb_rate, active) values ($1, 0.1, $2) returning id', [name, active]);

  const shownColor = await color(shownModel);
  const hiddenColor = await color(hiddenModel);
  const gift = await q<string>(c, "insert into gift_items (name, kind) values ('Bao da tay lái', 'accessory') returning id");
  await c.query('insert into gift_item_models (gift_item_id, model_id) values ($1, $2)', [gift, shownModel]);
  return {
    models: [shownModel, hiddenModel],
    shownModel,
    shownVariant: await variant(shownModel, 'Đang bán', true),
    hiddenVariant: await variant(shownModel, 'Ngừng bán', false),
    variantOfHiddenModel: await variant(hiddenModel, 'Của xe ẩn', true),
    shownColor,
    hiddenColor,
    shownImage: await image(shownModel, shownColor),
    hiddenImage: await image(hiddenModel, hiddenColor),
    activeRegion: await region('Vùng test đang dùng', true),
    inactiveRegion: await region('Vùng test tắt', false),
  };
}

describe('cấu trúc', () => {
  test('view công khai chỉ có cột công khai', () =>
    withClient(async (c) => {
      const columnsOf = (view: string) =>
        q<string[]>(
          c,
          `select array_agg(column_name::text order by ordinal_position) from information_schema.columns
           where table_schema = 'public' and table_name = $1`,
          [view],
        );
      expect(await columnsOf('public_settings')).toEqual([
        'dealer_name',
        'hotline',
        'zalo',
        'address',
        'logo_url',
        'banner_image_url',
        'banner_title',
        'banner_subtitle',
      ]);
      expect(await columnsOf('public_models')).toEqual([
        'id',
        'slug',
        'name',
        'tagline',
        'body_type',
        'fuel',
        'seats',
        'description',
        'highlights',
        'specs',
        'public_promotions',
        'hero_image_url',
        'published',
        'sort_order',
      ]);
      expect(await columnsOf('public_variants')).toEqual(['id', 'model_id', 'name', 'list_price', 'sort_order']);
      expect(await columnsOf('public_colors')).toEqual(['id', 'model_id', 'name', 'hex', 'image_url', 'sort_order']);
      expect(await columnsOf('public_model_images')).toEqual(['id', 'model_id', 'url', 'color_id', 'sort_order']);
      expect(await columnsOf('public_regions')).toEqual(['id', 'name', 'sort_order']);
    }));

  test('policy chỉ cấp cho người đã đăng nhập; bảng nào (trừ quote_counters) cũng có policy', () =>
    withClient(async (c) => {
      const policies = await rows<{ tablename: string; policyname: string; roles: string[] }>(
        c,
        "select tablename, policyname, roles::text[] as roles from pg_policies where schemaname in ('public', 'storage')",
      );
      expect(policies.length).toBeGreaterThan(0);
      expect(policies.filter((p) => p.roles.join() !== 'authenticated')).toEqual([]);
      expect(
        await rows(
          c,
          `select relname from pg_class t
           where relnamespace = 'public'::regnamespace and relkind = 'r'
             and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.relname)`,
        ),
      ).toEqual([{ relname: 'quote_counters' }]);
    }));
});

describe('khách chưa đăng nhập', () => {
  test('anon chỉ thấy xe đã bật, không thấy giảm giá', () =>
    withClient(async (c) => {
      const cat = await seedCatalog(c);
      const sales = await createStaff(c, 'sales');
      await asAnon(c);
      expect(await rows(c, 'select * from variants')).toHaveLength(0);
      expect(Object.keys((await rows(c, 'select * from public_variants'))[0])).not.toContain('default_discount');
      expect(await ids(c, 'select id from public_variants where model_id = any($1)', [cat.models])).toEqual([
        cat.shownVariant,
      ]);
      expect(await rows(c, "select * from public_models where slug = 'xe-an'")).toHaveLength(0);
      expect(await ids(c, 'select id from public_models where id = any($1)', [cat.models])).toEqual([cat.shownModel]);
      expect(await ids(c, 'select id from public_colors where model_id = any($1)', [cat.models])).toEqual([cat.shownColor]);
      expect(await ids(c, 'select id from public_model_images where model_id = any($1)', [cat.models])).toEqual([
        cat.shownImage,
      ]);
      expect(
        await ids(c, 'select id from public_regions where id = any($1)', [[cat.activeRegion, cat.inactiveRegion]]),
      ).toEqual([cat.activeRegion]);
      expect(await rows(c, 'select dealer_name, hotline from public_settings')).toEqual([
        { dealer_name: 'Ford Test', hotline: '0900000000' },
      ]);
      expect(await errorOf(c, 'select notify_emails from public_settings')).toMatch(/column "notify_emails" does not exist/);

      // Nhân viên đọc view công khai cũng được (trang công khai khi đang đăng nhập).
      await asUser(c, sales);
      expect(await ids(c, 'select id from public_models where id = any($1)', [cat.models])).toEqual([cat.shownModel]);
    }));

  test('anon không đọc được khách, báo giá, profiles; vẫn gọi được submit_lead', () =>
    withClient(async (c) => {
      await seedCatalog(c);
      const sales = await createStaff(c, 'sales');
      await insertQuote(c, sales, { leadId: await insertLead(c) });
      const newUser = await q<string>(c, "insert into auth.users (email) values ('moi@test.local') returning id");

      await asAnon(c);
      for (const table of STAFF_TABLES) expect(await rows(c, `select * from ${table}`), table).toHaveLength(0);

      // Khách chỉ gửi thông tin qua submit_lead: không ghi thẳng, không đọc lại.
      expect(await q(c, 'select submit_lead($1, $2)', ['Anh Minh', '0987654321'])).toBe('ok');
      expect(await rows(c, 'select * from leads')).toHaveLength(0);
      expect(await errorOf(c, "insert into leads (full_name, phone) values ('Anh Minh', '0987654322')")).toMatch(
        RLS_VIOLATION,
      );
      expect(await affected(c, "update leads set status = 'won'")).toBe(0);
      expect(await affected(c, 'delete from leads')).toBe(0);

      expect(
        await errorOf(c, "insert into profiles (id, email, full_name, role) values ($1, 'moi@test.local', 'Mới', 'admin')", [
          newUser,
        ]),
      ).toMatch(RLS_VIOLATION);
      expect(await affected(c, "update profiles set full_name = 'Bị sửa'")).toBe(0);
      expect(await affected(c, 'delete from profiles')).toBe(0);
      expect(await affected(c, 'delete from quotes')).toBe(0);

      expect(await errorOf(c, 'select admin_save_model($1)', ['{}'])).toMatch(PERMISSION_DENIED);
      expect(await errorOf(c, 'select reorder_models($1)', [[]])).toMatch(PERMISSION_DENIED);

      await asOwner(c);
      expect(await q(c, 'select count(*)::int from leads')).toBe(2);
      expect(await q(c, 'select count(*)::int from profiles where id = any($1)', [[sales, newUser]])).toBe(1);
    }));

  test('không ai ghi được qua view công khai', () =>
    withClient(async (c) => {
      await seedCatalog(c);
      const admin = await createStaff(c, 'admin');
      // View chạy với quyền chủ sở hữu (bỏ qua RLS), nên chỉ được cấp quyền đọc, kể cả cho quản trị.
      for (const login of [() => asAnon(c), () => asUser(c, admin)]) {
        await login();
        for (const view of PUBLIC_VIEWS) expect(await errorOf(c, `delete from ${view}`), view).toMatch(PERMISSION_DENIED);
        expect(await errorOf(c, "update public_models set name = 'Bị sửa'")).toMatch(PERMISSION_DENIED);
        expect(await errorOf(c, "update public_settings set dealer_name = 'Bị sửa'")).toMatch(PERMISSION_DENIED);
        expect(await errorOf(c, "insert into public_regions (name) values ('Vùng lạ')")).toMatch(PERMISSION_DENIED);
      }
    }));
});

describe('nhân viên', () => {
  test('sales chỉ đọc được giá xe; admin sửa được', () =>
    withClient(async (c) => {
      const cat = await seedCatalog(c);
      const sales = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');

      await asUser(c, sales);
      for (const table of CATALOG_TABLES) {
        expect(await q<number>(c, `select count(*)::int from ${table}`), table).toBeGreaterThan(0);
        expect(await affected(c, `delete from ${table}`), table).toBe(0);
      }
      expect(await q(c, 'select default_discount from variants where id = $1', [cat.shownVariant])).toBe('10000000');
      expect(await affected(c, 'update variants set list_price = 2000000000 where id = $1', [cat.shownVariant])).toBe(0);
      expect(await affected(c, "update settings set dealer_name = 'Bị sửa'")).toBe(0);
      expect(await errorOf(c, "insert into gift_items (name, kind) values ('Quà lạ', 'accessory')")).toMatch(RLS_VIOLATION);
      expect(await errorOf(c, 'select admin_save_model($1)', [JSON.stringify({ id: cat.shownModel, name: 'Bị sửa' })])).toBe(
        'Không tìm thấy dòng xe',
      );

      await asUser(c, admin);
      expect(await affected(c, 'update variants set list_price = 2000000000 where id = $1', [cat.shownVariant])).toBe(1);
      expect(await affected(c, "update settings set dealer_name = 'Ford Mới'")).toBe(1);
      expect(await q(c, "insert into gift_items (name, kind) values ('Quà mới', 'accessory') returning name")).toBe('Quà mới');
      expect(await affected(c, 'delete from regions where id = $1', [cat.inactiveRegion])).toBe(1);
      expect(await q(c, 'select admin_save_model($1)', [JSON.stringify({ id: cat.shownModel, name: 'Tên mới' })])).toBe(
        cat.shownModel,
      );
    }));

  test('khách để lại thông tin: nhân viên đọc, thêm, sửa; chỉ quản trị xóa', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      const lead = await insertLead(c);

      await asUser(c, sales);
      expect(await ids(c, 'select id from leads')).toEqual([lead]);
      expect(await q(c, 'select submit_lead($1, $2)', ['Anh Minh', '0987654321'])).toBe('ok');
      expect(await q(c, "insert into leads (full_name, phone) values ('Chị Hoa', '0911222333') returning full_name")).toBe(
        'Chị Hoa',
      );
      expect(await affected(c, "update leads set status = 'contacted' where id = $1", [lead])).toBe(1);
      expect(await affected(c, 'delete from leads where id = $1', [lead])).toBe(0);

      await asUser(c, admin);
      expect(await affected(c, 'delete from leads where id = $1', [lead])).toBe(1);
    }));

  test('sales xóa được báo giá của mình, không xóa được của người khác', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const other = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      const own = (await insertQuote(c, sales)).id;
      const others = (await insertQuote(c, other)).id;

      await asUser(c, sales);
      expect(await affected(c, 'delete from quotes where id = $1', [others])).toBe(0);
      expect(await affected(c, 'delete from quotes where id = $1', [own])).toBe(1);
      expect(await affected(c, "update quotes set customer_name = 'Chị Hoa' where id = $1", [others])).toBe(1);
      // Chỉ lưu được báo giá đứng tên mình.
      expect(await errorOf(c, INSERT_QUOTE, [other])).toMatch(RLS_VIOLATION);
      expect((await insertQuote(c, sales)).number).toMatch(/^BG-/);

      await asUser(c, admin);
      expect(await errorOf(c, INSERT_QUOTE, [sales])).toMatch(RLS_VIOLATION);
      expect(await affected(c, 'delete from quotes where id = $1', [others])).toBe(1);
    }));

  test('hồ sơ: tư vấn viên đọc hết, chỉ sửa hàng của mình; chỉ quản trị thêm và xóa', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const other = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      const newUser = await q<string>(c, "insert into auth.users (email) values ('moi@test.local') returning id");
      const INSERT_PROFILE = "insert into profiles (id, email, full_name) values ($1, 'moi@test.local', 'Mới')";

      await asUser(c, sales);
      expect(await ids(c, 'select id from profiles where id = any($1) order by id', [[sales, other, admin]])).toEqual(
        [sales, other, admin].sort(),
      );
      expect(await affected(c, "update profiles set full_name = 'Tên mới' where id = $1", [sales])).toBe(1);
      expect(await affected(c, "update profiles set full_name = 'Bị sửa' where id = $1", [other])).toBe(0);
      expect(await errorOf(c, 'update profiles set id = $2 where id = $1', [sales, newUser])).toMatch(RLS_VIOLATION);
      expect(await errorOf(c, INSERT_PROFILE, [newUser])).toMatch(RLS_VIOLATION);
      expect(await affected(c, 'delete from profiles where id = any($1)', [[sales, other]])).toBe(0);

      await asUser(c, admin);
      expect(await affected(c, "update profiles set full_name = 'Tên mới' where id = $1", [other])).toBe(1);
      expect(await affected(c, INSERT_PROFILE, [newUser])).toBe(1);
      expect(await affected(c, 'delete from profiles where id = $1', [other])).toBe(1);
    }));

  test('quote_counters: anon và nhân viên không có quyền gì', () =>
    withClient(async (c) => {
      const sales = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      for (const login of [() => asAnon(c), () => asUser(c, sales), () => asUser(c, admin)]) {
        await login();
        expect(await errorOf(c, 'select * from quote_counters')).toMatch(PERMISSION_DENIED);
        expect(await errorOf(c, 'insert into quote_counters (year) values (2030)')).toMatch(PERMISSION_DENIED);
        expect(await errorOf(c, 'update quote_counters set last_seq = 0')).toMatch(PERMISSION_DENIED);
        expect(await errorOf(c, 'delete from quote_counters')).toMatch(PERMISSION_DENIED);
      }
    }));

  test('tài khoản bị khóa không đọc được gì', () =>
    withClient(async (c) => {
      await seedCatalog(c);
      const sales = await createStaff(c, 'sales');
      await createStaff(c, 'admin'); // còn một quản trị đang hoạt động thì mới khóa được quản trị kia
      const lockedSales = await createStaff(c, 'sales');
      const lockedAdmin = await createStaff(c, 'admin');
      await insertQuote(c, sales, { leadId: await insertLead(c) });
      await insertQuote(c, lockedSales);
      await insertQuote(c, lockedAdmin);
      await c.query('update profiles set active = false where id = any($1)', [[lockedSales, lockedAdmin]]);
      const noProfile = randomUUID(); // đăng nhập được nhưng không có hồ sơ nhân viên

      for (const user of [lockedSales, lockedAdmin, noProfile]) {
        await asUser(c, user);
        for (const table of STAFF_TABLES) {
          expect(await rows(c, `select * from ${table}`), table).toHaveLength(0);
          // Không có WHERE thì Postgres không áp policy đọc, chỉ còn policy sửa/xóa chặn.
          expect(await affected(c, `delete from ${table}`), table).toBe(0);
        }
        expect(await affected(c, "update profiles set full_name = 'Tên mới'")).toBe(0);
        expect(await affected(c, "update quotes set customer_name = 'Bị sửa'")).toBe(0);
        expect(await affected(c, "update leads set status = 'won'")).toBe(0);
        expect(await affected(c, "update settings set dealer_name = 'Bị sửa'")).toBe(0);
        expect(await errorOf(c, INSERT_QUOTE, [user])).toMatch(RLS_VIOLATION);
        expect(await errorOf(c, "insert into leads (full_name, phone) values ('Chị Hoa', '0911222333')")).toMatch(
          RLS_VIOLATION,
        );
      }
    }));
});

describe('kho ảnh', () => {
  test('storage: anon không tải ảnh lên media được, admin thì được', () =>
    withClient(async (c) => {
      expect(await rows(c, "select public from storage.buckets where id = 'media'")).toEqual([{ public: true }]);
      const sales = await createStaff(c, 'sales');
      const admin = await createStaff(c, 'admin');
      await c.query("insert into storage.buckets (id, name) values ('khac', 'khac')");
      await c.query("insert into storage.objects (bucket_id, name) values ('media', 'settings/logo.webp')");
      const UPLOAD = 'insert into storage.objects (bucket_id, name) values ($1, $2)';

      // Khách và tư vấn viên xem ảnh qua link công khai của bucket, không cần đọc storage.objects.
      for (const login of [() => asAnon(c), () => asUser(c, sales)]) {
        await login();
        expect(await errorOf(c, UPLOAD, ['media', 'models/a.webp'])).toMatch(RLS_VIOLATION);
        expect(await rows(c, 'select name from storage.objects')).toEqual([]);
        expect(await affected(c, "update storage.objects set name = 'bi-sua.webp'")).toBe(0);
        expect(await affected(c, 'delete from storage.objects')).toBe(0);
      }

      await asUser(c, admin);
      expect(await errorOf(c, UPLOAD, ['khac', 'models/a.webp'])).toMatch(RLS_VIOLATION);
      expect(await affected(c, UPLOAD, ['media', 'models/a.webp'])).toBe(1);
      expect(await rows(c, 'select name from storage.objects order by name')).toEqual([
        { name: 'models/a.webp' },
        { name: 'settings/logo.webp' },
      ]);
      expect(await affected(c, "update storage.objects set name = 'models/b.webp' where name = 'models/a.webp'")).toBe(1);
      expect(await errorOf(c, "update storage.objects set bucket_id = 'khac'")).toMatch(RLS_VIOLATION);
      expect(await affected(c, "delete from storage.objects where bucket_id = 'media'")).toBe(2);
    }));

  test('storage: media không giới hạn loại ảnh, admin tải được cả .jpg (Safari/iOS không xuất được WebP)', () =>
    withClient(async (c) => {
      expect(await rows(c, "select allowed_mime_types from storage.buckets where id = 'media'")).toEqual([
        { allowed_mime_types: null },
      ]);
      const admin = await createStaff(c, 'admin');
      await asUser(c, admin);
      const UPLOAD = 'insert into storage.objects (bucket_id, name) values ($1, $2)';
      expect(await affected(c, UPLOAD, ['media', 'models/a.jpg'])).toBe(1);
      expect(await affected(c, UPLOAD, ['media', 'settings/logo.jpg'])).toBe(1);
    }));
});
