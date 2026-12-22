import { loadEnvConfig } from '@next/env';
import { Client } from 'pg';
import { checkWipeTarget, runWipe } from './wipe';

/**
 * Chỉ chạy cho bộ e2e đầy đủ (E2E_FULL): XÓA toàn bộ báo giá, khách, bộ đếm số báo giá và mọi tài khoản
 * (xem E2E_WIPE_SQL) để auth.spec.ts tạo lại quản trị đầu tiên, quote-flow.spec.ts được BG-<năm>-0001.
 * Kết nối thẳng Postgres qua E2E_DATABASE_URL. Dùng với một dự án Supabase riêng để thử,
 * KHÔNG BAO GIỜ với dự án thật.
 */
export default async function globalSetup(): Promise<void> {
  // Chốt an toàn lấy trước khi nạp .env*: phải gõ hai biến này ngay trên dòng lệnh.
  const latch = { E2E_FULL: process.env.E2E_FULL, E2E_ALLOW_WIPE: process.env.E2E_ALLOW_WIPE };

  // Nạp .env.local giống `next dev`.
  loadEnvConfig(process.cwd(), true);
  const problem = checkWipeTarget({ ...process.env, ...latch });
  if (problem) throw new Error(problem);
  console.log(`e2e đầy đủ: dọn dữ liệu thử của ${process.env.NEXT_PUBLIC_SUPABASE_URL}`);

  const client = new Client({ connectionString: process.env.E2E_DATABASE_URL });
  await client.connect();
  try {
    await runWipe(client);
  } catch (err) {
    throw new Error(`Dọn dữ liệu e2e thất bại (giao dịch đã rollback): ${(err as Error).message}`, { cause: err });
  } finally {
    await client.end();
  }
}
