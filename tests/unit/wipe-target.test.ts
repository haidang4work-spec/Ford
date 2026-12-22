import { describe, expect, it } from 'vitest';
import { checkWipeTarget } from '../../e2e/full/wipe';

const REF = 'abcdefghijklmnopqrst';
const ok = {
  E2E_FULL: '1',
  E2E_ALLOW_WIPE: '1',
  NEXT_PUBLIC_SUPABASE_URL: `https://${REF}.supabase.co`,
  E2E_DATABASE_URL: `postgresql://postgres.${REF}:mat-khau@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`,
};

describe('checkWipeTarget', () => {
  it('đủ chốt an toàn, chuỗi pooler cùng dự án: cho chạy', () => {
    expect(checkWipeTarget(ok)).toBeNull();
  });

  it('chuỗi kết nối trực tiếp db.<ref>.supabase.co cùng dự án: cho chạy', () => {
    expect(
      checkWipeTarget({ ...ok, E2E_DATABASE_URL: `postgresql://postgres:mat-khau@db.${REF}.supabase.co:5432/postgres` }),
    ).toBeNull();
  });

  it('thiếu chốt an toàn (hoặc khác "1"): từ chối', () => {
    for (const latch of [
      { E2E_FULL: undefined },
      { E2E_ALLOW_WIPE: undefined },
      { E2E_FULL: 'true' },
      { E2E_ALLOW_WIPE: 'yes' },
    ]) {
      expect(checkWipeTarget({ ...ok, ...latch })).toMatch(/^Từ chối chạy: .*E2E_FULL=1 E2E_ALLOW_WIPE=1/);
    }
  });

  it('thiếu E2E_DATABASE_URL hoặc NEXT_PUBLIC_SUPABASE_URL: từ chối', () => {
    expect(checkWipeTarget({ ...ok, E2E_DATABASE_URL: undefined })).toMatch(/^Thiếu E2E_DATABASE_URL/);
    expect(checkWipeTarget({ ...ok, E2E_DATABASE_URL: '' })).toMatch(/^Thiếu E2E_DATABASE_URL/);
    expect(checkWipeTarget({ ...ok, NEXT_PUBLIC_SUPABASE_URL: undefined })).toMatch(/^Thiếu NEXT_PUBLIC_SUPABASE_URL/);
  });

  it('chuỗi kết nối không đọc được: từ chối', () => {
    expect(checkWipeTarget({ ...ok, E2E_DATABASE_URL: 'khong phai url' })).toMatch(/^E2E_DATABASE_URL không hợp lệ/);
    expect(checkWipeTarget({ ...ok, NEXT_PUBLIC_SUPABASE_URL: 'abc' })).toMatch(/^NEXT_PUBLIC_SUPABASE_URL không hợp lệ/);
  });

  it('chuỗi kết nối của dự án khác: từ chối, nêu mã dự án', () => {
    const other = 'zyxwvutsrqponmlkjihg';
    for (const url of [
      `postgresql://postgres.${other}:mat-khau@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`,
      `postgresql://postgres:mat-khau@db.${other}.supabase.co:5432/postgres`,
      // Mã dự án chỉ nằm trong mật khẩu hay tên CSDL thì không tính.
      `postgresql://postgres.${other}:${REF}@aws-0-ap-southeast-1.pooler.supabase.com:5432/${REF}`,
    ]) {
      const msg = checkWipeTarget({ ...ok, E2E_DATABASE_URL: url });
      expect(msg).toMatch(/^E2E_DATABASE_URL không thuộc dự án Supabase/);
      expect(msg).toContain(REF);
      expect(msg).not.toContain('mat-khau');
    }
  });

  it('Supabase chạy ở máy (localhost, 127.0.0.1): bỏ qua so mã dự án, nhưng CSDL cũng phải ở máy', () => {
    for (const app of ['http://127.0.0.1:54321', 'http://localhost:54321']) {
      for (const db of ['postgresql://postgres:postgres@127.0.0.1:54322/postgres', 'postgresql://postgres:postgres@localhost:54322/postgres']) {
        expect(checkWipeTarget({ ...ok, NEXT_PUBLIC_SUPABASE_URL: app, E2E_DATABASE_URL: db })).toBeNull();
      }
      expect(checkWipeTarget({ ...ok, NEXT_PUBLIC_SUPABASE_URL: app })).toMatch(/^E2E_DATABASE_URL phải trỏ tới CSDL ở máy/);
    }
  });
});
