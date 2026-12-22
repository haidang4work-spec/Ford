import type { ClientBase } from 'pg';

/**
 * Dọn dữ liệu trước bộ e2e đầy đủ, trong MỘT giao dịch: xóa báo giá, khách, bộ đếm số báo giá và mọi
 * tài khoản (profiles xóa theo auth.users). Tạm tắt trigger profiles_keep_admin để xóa được cả quản trị
 * cuối cùng. DDL trong Postgres nằm trong giao dịch, nên lỗi ở bất kỳ câu nào thì rollback hết, kể cả
 * trạng thái trigger. Không đụng tới xe, phiên bản, phí, quà tặng, cài đặt.
 */
export const E2E_WIPE_SQL = `begin;
alter table public.profiles disable trigger profiles_keep_admin;
delete from public.quotes;
delete from public.leads;
delete from public.quote_counters;
delete from auth.users;
alter table public.profiles enable trigger profiles_keep_admin;
commit;`;

/**
 * Chạy E2E_WIPE_SQL. Lỗi thì rollback rồi ném lại lỗi gốc (kể cả khi rollback cũng lỗi, ví dụ mất
 * kết nối: Postgres tự hủy giao dịch dở khi kết nối đóng).
 */
export async function runWipe(client: Pick<ClientBase, 'query'>): Promise<void> {
  try {
    await client.query(E2E_WIPE_SQL);
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  }
}

export interface WipeEnv {
  E2E_FULL?: string;
  E2E_ALLOW_WIPE?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  E2E_DATABASE_URL?: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/**
 * Kiểm tra trước khi kết nối hay xóa gì: chốt an toàn, đủ biến, và E2E_DATABASE_URL thuộc đúng dự án
 * Supabase mà trang web đang test dùng (NEXT_PUBLIC_SUPABASE_URL = https://<ref>.supabase.co; chuỗi kết nối
 * có user `postgres.<ref>` (pooler) hoặc host `db.<ref>.supabase.co`). Supabase chạy ở máy (localhost)
 * thì bỏ qua so mã dự án, nhưng CSDL cũng phải ở máy. Trả về thông báo lỗi, hoặc null nếu được chạy.
 */
export function checkWipeTarget(env: WipeEnv): string | null {
  if (env.E2E_FULL !== '1' || env.E2E_ALLOW_WIPE !== '1') {
    return (
      'Từ chối chạy: bộ e2e đầy đủ sẽ XÓA mọi tài khoản, báo giá và khách trong dự án Supabase. ' +
      'Chỉ dùng với dự án Supabase riêng để thử và chạy: E2E_FULL=1 E2E_ALLOW_WIPE=1 npm run test:e2e'
    );
  }
  if (!env.NEXT_PUBLIC_SUPABASE_URL) return 'Thiếu NEXT_PUBLIC_SUPABASE_URL (đặt trong .env.local)';
  if (!env.E2E_DATABASE_URL) {
    return 'Thiếu E2E_DATABASE_URL: chuỗi kết nối Postgres của dự án Supabase thử (Supabase → Connect), đặt trong .env.local';
  }

  const app = parseUrl(env.NEXT_PUBLIC_SUPABASE_URL);
  if (!app || !app.hostname) return 'NEXT_PUBLIC_SUPABASE_URL không hợp lệ';
  const db = parseUrl(env.E2E_DATABASE_URL);
  if (!db || !db.hostname || !/^postgres(ql)?:$/.test(db.protocol)) {
    return 'E2E_DATABASE_URL không hợp lệ: cần chuỗi dạng postgresql://user:mật-khẩu@host:cổng/postgres';
  }

  if (LOCAL_HOSTS.has(app.hostname)) {
    return LOCAL_HOSTS.has(db.hostname)
      ? null
      : 'E2E_DATABASE_URL phải trỏ tới CSDL ở máy (localhost) vì NEXT_PUBLIC_SUPABASE_URL là Supabase chạy ở máy';
  }

  const ref = app.hostname.split('.')[0];
  if (db.username === `postgres.${ref}` || db.hostname === `db.${ref}.supabase.co`) return null;
  return (
    `E2E_DATABASE_URL không thuộc dự án Supabase "${ref}" mà trang web đang dùng (NEXT_PUBLIC_SUPABASE_URL). ` +
    `Chuỗi kết nối phải có user postgres.${ref} hoặc host db.${ref}.supabase.co`
  );
}
