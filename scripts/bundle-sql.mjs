// Gộp supabase/migrations/*.sql (theo thứ tự tên) và supabase/seed.sql thành supabase/setup.sql,
// để dán một lần vào Supabase → SQL Editor.
//   node scripts/bundle-sql.mjs          ghi lại setup.sql
//   node scripts/bundle-sql.mjs --check  thoát mã 1 nếu setup.sql đang có đã cũ
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const supabaseDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase');
const outFile = join(supabaseDir, 'setup.sql');

const parts = [
  ...readdirSync(join(supabaseDir, 'migrations'))
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => `migrations/${f}`),
  'seed.sql',
];

const header = [
  '-- supabase/setup.sql: FILE SINH TỰ ĐỘNG bằng `npm run db:bundle`. Đừng sửa tay.',
  '-- Cách dùng: mở dự án Supabase mới → SQL Editor → dán toàn bộ file này → Run.',
  `-- Gồm: ${parts.join(', ')}`,
  '',
].join('\n');

const body = parts
  .map((p) => `-- ===== ${p} =====\n\n${readFileSync(join(supabaseDir, p), 'utf8').trim()}\n`)
  .join('\n');

const content = `${header}\n${body}`;

if (process.argv.includes('--check')) {
  const current = existsSync(outFile) ? readFileSync(outFile, 'utf8') : null;
  if (current !== content) {
    console.error('supabase/setup.sql đã cũ so với migrations/seed. Chạy: npm run db:bundle');
    process.exit(1);
  }
  console.log('supabase/setup.sql đã khớp với migrations/seed.');
} else {
  writeFileSync(outFile, content);
  console.log(`Đã ghi supabase/setup.sql từ ${parts.length} file.`);
}
