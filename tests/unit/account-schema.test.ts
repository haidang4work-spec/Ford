import { describe, expect, it } from 'vitest';
import {
  accountActiveSchema,
  accountRoleSchema,
  createAccountSchema,
  mapAccountDbError,
  planActiveChange,
  resetPasswordSchema,
} from '@/lib/account-schema';

const ID = '00000000-0000-0000-0000-00000000000a';
const base = {
  email: 'Sales@Example.com ',
  password: 'matkhau-manh-1',
  fullName: 'Nguyễn Văn A',
  phone: null,
  zalo: null,
  role: 'sales',
};
const msg = (o: object) => {
  const r = createAccountSchema.safeParse({ ...base, ...o });
  return r.success ? null : r.error.issues[0].message;
};

describe('createAccountSchema', () => {
  it('chấp nhận dữ liệu hợp lệ, email được cắt khoảng trắng và viết thường', () => {
    const r = createAccountSchema.safeParse(base);
    expect(r.success && r.data.email).toBe('sales@example.com');
  });
  it('mật khẩu dưới 8 ký tự', () => expect(msg({ password: '1234567' })).toBe('Mật khẩu tối thiểu 8 ký tự'));
  it('mật khẩu đúng 8 ký tự', () => expect(msg({ password: '12345678' })).toBeNull());
  it('email không hợp lệ', () => expect(msg({ email: 'khong-phai-email' })).toBe('Email không hợp lệ'));
  it('thiếu email', () => expect(msg({ email: '  ' })).toBe('Nhập email'));
  it('thiếu họ tên', () => expect(msg({ fullName: '   ' })).toBe('Nhập họ tên'));
  it('vai trò lạ', () => expect(msg({ role: 'boss' })).not.toBeNull());
  it('chuẩn hóa số điện thoại và Zalo', () => {
    const r = createAccountSchema.safeParse({ ...base, phone: '+84 912 345 678', zalo: '0912.345.679' });
    expect(r.success && [r.data.phone, r.data.zalo]).toEqual(['0912345678', '0912345679']);
  });
  it('số điện thoại rỗng thành null', () => {
    const r = createAccountSchema.safeParse({ ...base, phone: '  ', zalo: '' });
    expect(r.success && [r.data.phone, r.data.zalo]).toEqual([null, null]);
  });
  it('số điện thoại sai', () => expect(msg({ phone: '123' })).toBe('Số điện thoại không hợp lệ'));
  it('Zalo sai', () => expect(msg({ zalo: '123' })).toBe('Số Zalo không hợp lệ'));
});

describe('resetPasswordSchema', () => {
  it('hợp lệ', () => expect(resetPasswordSchema.safeParse({ id: ID, password: '12345678' }).success).toBe(true));
  it('mật khẩu ngắn', () => {
    const r = resetPasswordSchema.safeParse({ id: ID, password: '1234567' });
    expect(!r.success && r.error.issues[0].message).toBe('Mật khẩu tối thiểu 8 ký tự');
  });
  it('mã tài khoản sai', () => expect(resetPasswordSchema.safeParse({ id: 'x', password: '12345678' }).success).toBe(false));
});

describe('role / active', () => {
  it('vai trò', () => {
    expect(accountRoleSchema.safeParse({ id: ID, role: 'admin' }).success).toBe(true);
    expect(accountRoleSchema.safeParse({ id: ID, role: 'x' }).success).toBe(false);
  });
  it('trạng thái', () => {
    expect(accountActiveSchema.safeParse({ id: ID, active: false }).success).toBe(true);
    expect(accountActiveSchema.safeParse({ id: ID, active: 'no' }).success).toBe(false);
  });
});

describe('mapAccountDbError', () => {
  it('giữ nguyên câu báo của trigger keep_admin (P0001)', () =>
    expect(mapAccountDbError({ code: 'P0001', message: 'Phải còn ít nhất một quản trị đang hoạt động' })).toBe(
      'Phải còn ít nhất một quản trị đang hoạt động',
    ));
  it('giữ nguyên câu báo của trigger protect (42501)', () =>
    expect(mapAccountDbError({ code: '42501', message: 'Chỉ quản trị mới được đổi vai trò hoặc trạng thái tài khoản' })).toBe(
      'Chỉ quản trị mới được đổi vai trò hoặc trạng thái tài khoản',
    ));
  it('lỗi khác thành câu chung', () =>
    expect(mapAccountDbError({ code: '23505', message: 'duplicate key ...' })).toBe('Không lưu được. Thử lại sau.'));
  it('không có mã', () => expect(mapAccountDbError({ message: 'boom' })).toBe('Không lưu được. Thử lại sau.'));
});

describe('planActiveChange', () => {
  it('khóa tài khoản đang hoạt động: ghi, hoàn về true', () =>
    expect(planActiveChange(true, false)).toEqual({ writeProfile: true, revertTo: true }));
  it('mở khóa tài khoản đã khóa: ghi, hoàn về false', () =>
    expect(planActiveChange(false, true)).toEqual({ writeProfile: true, revertTo: false }));
  it('khóa tài khoản đã khóa: không ghi, không hoàn tác', () =>
    expect(planActiveChange(false, false)).toEqual({ writeProfile: false, revertTo: null }));
  it('mở khóa tài khoản đang mở: không ghi, không hoàn tác', () =>
    expect(planActiveChange(true, true)).toEqual({ writeProfile: false, revertTo: null }));
});
