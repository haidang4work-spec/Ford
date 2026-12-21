import { Client, type QueryResultRow } from 'pg';

export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://ford:ford@localhost:5432/ford_test';

export type Role = 'admin' | 'sales';

/** Mở một kết nối mới (tự commit từng câu). Nhớ gọi `end()`. */
export async function connect(): Promise<Client> {
  const c = new Client({ connectionString: DATABASE_URL });
  await c.connect();
  return c;
}

/** Chạy `fn` trong một giao dịch rồi luôn rollback, nên test không để lại dữ liệu. */
export async function withClient<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = await connect();
  try {
    await c.query('begin');
    return await fn(c);
  } finally {
    try {
      await c.query('rollback');
    } finally {
      await c.end();
    }
  }
}

async function setClaims(c: Client, claims: Record<string, string> | null): Promise<void> {
  await c.query("select set_config('request.jwt.claims', $1, true)", [claims ? JSON.stringify(claims) : '']);
}

/** Đóng vai khách chưa đăng nhập (trong giao dịch hiện tại). */
export async function asAnon(c: Client): Promise<void> {
  await c.query('set local role anon');
  await setClaims(c, { role: 'anon' });
}

/** Đóng vai người dùng đã đăng nhập `userId` (trong giao dịch hiện tại). */
export async function asUser(c: Client, userId: string): Promise<void> {
  await c.query('set local role authenticated');
  await setClaims(c, { sub: userId, role: 'authenticated' });
}

/** Đóng vai khóa service_role của máy chủ: bỏ qua RLS, không có auth.uid(). */
export async function asService(c: Client): Promise<void> {
  await c.query('set local role service_role');
  await setClaims(c, { role: 'service_role' });
}

/** Quay về chủ sở hữu CSDL (superuser, không có JWT). */
export async function asOwner(c: Client): Promise<void> {
  await c.query('set local role none');
  await setClaims(c, null);
}

/** Tạo auth.users + profiles đang hoạt động. Gọi khi đang là chủ sở hữu. Trả về id. */
export async function createStaff(c: Client, role: Role): Promise<string> {
  const user = await c.query<{ id: string; email: string }>(
    "insert into auth.users (email) values ('staff-' || gen_random_uuid() || '@test.local') returning id, email",
  );
  const { id, email } = user.rows[0];
  await c.query('insert into public.profiles (id, email, full_name, role) values ($1, $2, $3, $4)', [
    id,
    email,
    role === 'admin' ? 'Quản trị test' : 'Tư vấn test',
    role,
  ]);
  return id;
}

/** Giá trị cột đầu của hàng đầu. */
export async function q<T = unknown>(c: Client, sql: string, params: unknown[] = []): Promise<T> {
  const [first] = (await c.query(sql, params)).rows;
  if (!first) throw new Error(`Truy vấn không trả về hàng nào: ${sql}`);
  return Object.values(first)[0] as T;
}

export async function rows<T extends QueryResultRow = Record<string, unknown>>(
  c: Client,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await c.query<T>(sql, params)).rows;
}

/**
 * Chạy câu lệnh mong đợi lỗi bên trong một savepoint, trả về thông báo lỗi.
 * Giao dịch vẫn dùng tiếp được sau đó. Câu lệnh chạy thành công thì ném lỗi.
 */
export async function errorOf(c: Client, sql: string, params: unknown[] = []): Promise<string> {
  await c.query('savepoint expect_error');
  try {
    await c.query(sql, params);
  } catch (e) {
    await c.query('rollback to savepoint expect_error');
    return (e as Error).message;
  }
  await c.query('rollback to savepoint expect_error');
  throw new Error(`Mong đợi lỗi nhưng câu lệnh chạy được: ${sql}`);
}

/** Chờ tới khi kết nối có pid `pid` đang đứng đợi khóa (xem từ kết nối `observer`). */
export async function waitUntilBlocked(observer: Client, pid: number, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const waiting = await q<string | null>(observer, 'select wait_event_type from pg_stat_activity where pid = $1', [pid]);
    if (waiting === 'Lock') return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Kết nối ${pid} không đứng đợi khóa sau ${timeoutMs}ms`);
}

// Dữ liệu mẫu dùng chung (gọi khi đang là chủ sở hữu, trừ khi test muốn thử quyền của vai khác).

export interface SavedQuote {
  id: string;
  number: string;
  year: number;
  seq: number;
  snapshot: { number: string | null };
}

export async function insertQuote(
  c: Client,
  createdBy: string,
  opts: { leadId?: string; createdAt?: string } = {},
): Promise<SavedQuote> {
  const [saved] = await rows<SavedQuote>(
    c,
    `insert into quotes (created_by, lead_id, customer_name, model_name, variant_name,
                         total_on_road, deposit, remaining, snapshot, created_at)
     values ($1, $2, 'Anh Minh', 'Mustang Mach-E', 'Premium', 1721180700, 50000000, 1671180700,
             '{"version": 1, "number": null}', coalesce($3::timestamptz, now()))
     returning id, number, year, seq, snapshot`,
    [createdBy, opts.leadId ?? null, opts.createdAt ?? null],
  );
  return saved;
}

export async function insertLead(c: Client, status = 'new'): Promise<string> {
  return q<string>(c, "insert into leads (full_name, phone, status) values ('Chị Lan', '0912345678', $1) returning id", [
    status,
  ]);
}

export async function insertCategory(c: Client): Promise<string> {
  return q<string>(
    c,
    `insert into vehicle_categories (name, lptb_mode, plate_class, civil_insurance_fee, inspection_fee, road_fee_year)
     values ('Xe bán tải', 'province', 'car', 530700, 90000, 1560000) returning id`,
  );
}

export async function insertModel(
  c: Client,
  categoryId: string,
  opts: { slug?: string; published?: boolean } = {},
): Promise<string> {
  return q<string>(
    c,
    `insert into models (slug, name, body_type, fuel, category_id, published)
     values ($2, 'Xe test', 'suv', 'gasoline', $1, $3) returning id`,
    [categoryId, opts.slug ?? 'xe-test', opts.published ?? false],
  );
}
