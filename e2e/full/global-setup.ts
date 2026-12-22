import { loadEnvConfig } from '@next/env';
import { createClient } from '@supabase/supabase-js';

/**
 * Chỉ chạy cho bộ e2e đầy đủ (E2E_FULL): XÓA toàn bộ báo giá, khách, bộ đếm số báo giá và mọi tài khoản
 * (profiles xóa theo auth.users) để auth.spec.ts tạo lại quản trị đầu tiên, quote-flow.spec.ts được
 * BG-<năm>-0001. Không đụng tới xe, phiên bản, phí, quà tặng, cài đặt.
 * Dùng với một dự án Supabase riêng để thử, KHÔNG BAO GIỜ với dự án thật.
 */
export default async function globalSetup(): Promise<void> {
  // Chốt an toàn đọc trước khi nạp .env*: phải gõ hai biến này ngay trên dòng lệnh.
  if (process.env.E2E_FULL !== '1' || process.env.E2E_ALLOW_WIPE !== '1') {
    throw new Error(
      'Từ chối chạy: bộ e2e đầy đủ sẽ XÓA mọi tài khoản, báo giá và khách trong dự án Supabase. ' +
        'Chỉ dùng với dự án Supabase riêng để thử và chạy: E2E_FULL=1 E2E_ALLOW_WIPE=1 npm run test:e2e',
    );
  }

  // Nạp .env.local giống `next dev`.
  loadEnvConfig(process.cwd(), true);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY (đặt trong .env.local)');
  }
  console.log(`e2e đầy đủ: dọn dữ liệu thử trên ${url}`);

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  // Báo giá trước: quotes.created_by tham chiếu profiles, phải xóa trước tài khoản.
  const quotes = await db.from('quotes').delete().not('id', 'is', null);
  if (quotes.error) fail('quotes', quotes.error);
  const leads = await db.from('leads').delete().not('id', 'is', null);
  if (leads.error) fail('leads', leads.error);
  const counters = await db.from('quote_counters').delete().not('year', 'is', null);
  if (counters.error) fail('quote_counters', counters.error);

  // Gom đủ id qua các trang rồi mới xóa (xóa trong lúc lật trang sẽ làm lệch trang).
  const perPage = 1000;
  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage });
    if (error) fail('listUsers', error);
    ids.push(...data.users.map((u) => u.id));
    if (data.users.length < perPage) break;
  }
  for (const id of ids) {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) fail(`deleteUser ${id}`, error);
  }
}

function fail(step: string, error: { message: string }): never {
  throw new Error(`Dọn dữ liệu e2e thất bại (${step}): ${error.message}`);
}
