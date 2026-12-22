'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import type { AccountRole } from '@/lib/account-schema';
import { callAction } from '@/lib/call-action';
import type { AccountRow } from '@/lib/data/accounts';
import { createAccount, resetPassword, setAccountActive, setAccountRole } from './actions';

const ROLE_LABEL: Record<AccountRole, string> = { admin: 'Quản trị', sales: 'Tư vấn viên' };

const blankForm = { fullName: '', email: '', password: '', phone: '', zalo: '', role: 'sales' as AccountRole };

function CreateAccountForm() {
  const router = useRouter();
  const [form, setForm] = useState(blankForm);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const patch = (p: Partial<typeof blankForm>) => {
    setForm((f) => ({ ...f, ...p }));
    setMessage(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    startTransition(async () => {
      const res = await callAction(() =>
        createAccount({
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          phone: form.phone.trim() || null,
          zalo: form.zalo.trim() || null,
          role: form.role,
        }),
      );
      if (!res.ok) return setMessage({ ok: false, text: res.error });
      setForm(blankForm);
      setShowPassword(false);
      setMessage({ ok: true, text: 'Đã tạo tài khoản' });
      router.refresh();
    });
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-lg font-bold text-gray-900">Thêm tài khoản</h2>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <Input id="acc-name" label="Họ tên" autoComplete="off" value={form.fullName} onChange={(e) => patch({ fullName: e.target.value })} />
        <Input id="acc-email" label="Email" type="email" autoComplete="off" value={form.email} onChange={(e) => patch({ email: e.target.value })} />
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              id="acc-password"
              label="Mật khẩu"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              hint="Tối thiểu 8 ký tự"
              value={form.password}
              onChange={(e) => patch({ password: e.target.value })}
            />
          </div>
          <Button variant="secondary" onClick={() => setShowPassword((s) => !s)} aria-pressed={showPassword} className="mb-0">
            {showPassword ? 'Ẩn' : 'Hiện'}
          </Button>
        </div>
        <Input id="acc-phone" label="Số điện thoại" type="tel" inputMode="tel" value={form.phone} onChange={(e) => patch({ phone: e.target.value })} />
        <Input id="acc-zalo" label="Zalo" type="tel" inputMode="tel" value={form.zalo} onChange={(e) => patch({ zalo: e.target.value })} />
        <Select id="acc-role" label="Vai trò" value={form.role} onChange={(e) => patch({ role: e.target.value as AccountRole })}>
          <option value="sales">Tư vấn viên</option>
          <option value="admin">Quản trị</option>
        </Select>
        {message && (
          <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
            {message.text}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? 'Đang tạo…' : 'Tạo tài khoản'}
        </Button>
      </form>
    </section>
  );
}

function ResetPasswordDialog({ account, open, onClose }: { account: AccountRow; open: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const close = () => {
    setPassword('');
    setMessage(null);
    onClose();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    startTransition(async () => {
      const res = await callAction(() => resetPassword(account.id, password));
      if (!res.ok) return setMessage({ ok: false, text: res.error });
      setPassword('');
      setMessage({ ok: true, text: 'Đã đổi mật khẩu' });
    });
  };

  return (
    <Dialog open={open} onClose={close} title="Đặt lại mật khẩu">
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <p className="text-sm text-gray-600">{account.fullName} ({account.email})</p>
        <Input
          id={`pw-${account.id}`}
          label="Mật khẩu mới"
          type="password"
          autoComplete="new-password"
          hint="Tối thiểu 8 ký tự"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setMessage(null);
          }}
        />
        {message && (
          <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`}>
            {message.text}
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={close} className="flex-1">
            Đóng
          </Button>
          <Button type="submit" disabled={pending} className="flex-1">
            {pending ? 'Đang lưu…' : 'Đổi mật khẩu'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AccountCard({ account, isSelf }: { account: AccountRow; isSelf: boolean }) {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>(account.role);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmLock, setConfirmLock] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  // Props mới từ máy chủ (sau router.refresh) là sự thật; đồng bộ lại ô chọn.
  const [seenRole, setSeenRole] = useState(account.role);
  if (seenRole !== account.role) {
    setSeenRole(account.role);
    setRole(account.role);
  }

  /** Tự đổi chính mình thành công → quyền đã đổi: làm mới để requireAdmin/requireStaff chuyển trang. */
  const afterSuccess = () => router.refresh();

  const changeRole = (next: AccountRole) => {
    if (pending) return;
    const prev = role;
    setRole(next);
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => setAccountRole(account.id, next));
      if (!res.ok) {
        setRole(prev);
        return setError(res.error);
      }
      afterSuccess();
    });
  };

  const changeActive = (active: boolean) => {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => setAccountActive(account.id, active));
      setConfirmLock(false);
      if (!res.ok) return setError(res.error);
      afterSuccess();
    });
  };

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-bold text-gray-900">{account.fullName}</span>
          {isSelf && <span className="text-sm text-gray-500">(Bạn)</span>}
        </div>
        <p className="break-all text-sm text-gray-700">{account.email}</p>
        {account.phone && <p className="text-sm text-gray-700">{account.phone}</p>}
        <div className="mt-1 flex flex-wrap gap-2">
          <Badge tone={account.role === 'admin' ? 'blue' : 'neutral'}>{ROLE_LABEL[account.role]}</Badge>
          <Badge tone={account.active ? 'green' : 'red'}>{account.active ? 'Đang hoạt động' : 'Đã khóa'}</Badge>
        </div>
      </div>

      <Select
        id={`role-${account.id}`}
        label="Vai trò"
        value={role}
        disabled={pending}
        onChange={(e) => changeRole(e.target.value as AccountRole)}
      >
        <option value="sales">Tư vấn viên</option>
        <option value="admin">Quản trị</option>
      </Select>

      <div className="flex flex-wrap gap-2">
        {account.active ? (
          <Button variant="secondary" disabled={pending} onClick={() => setConfirmLock(true)}>
            Khóa
          </Button>
        ) : (
          <Button variant="secondary" disabled={pending} onClick={() => changeActive(true)}>
            Mở khóa
          </Button>
        )}
        <Button variant="secondary" onClick={() => setResetOpen(true)}>
          Đặt lại mật khẩu
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {confirmLock && (
      <Dialog open onClose={() => setConfirmLock(false)} title="Khóa tài khoản này?">
        <p className="mb-4 text-base text-gray-700">Người này sẽ không đăng nhập được nữa. Báo giá đã tạo vẫn giữ nguyên.</p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setConfirmLock(false)} className="flex-1">
            Hủy
          </Button>
          <Button variant="danger" disabled={pending} onClick={() => changeActive(false)} className="flex-1">
            Khóa
          </Button>
        </div>
      </Dialog>
      )}
      {resetOpen && <ResetPasswordDialog account={account} open onClose={() => setResetOpen(false)} />}
    </li>
  );
}

export function AccountManager({ accounts, currentId }: { accounts: AccountRow[]; currentId: string }) {
  return (
    <div className="flex flex-col gap-6">
      <CreateAccountForm />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-gray-900">Danh sách tài khoản</h2>
        <p className="text-sm text-gray-600">Khóa tài khoản thay vì xóa để giữ lịch sử báo giá.</p>
        <ul className="flex flex-col gap-3">
          {accounts.map((a) => (
            <AccountCard key={a.id} account={a} isSelf={a.id === currentId} />
          ))}
        </ul>
      </section>
    </div>
  );
}
