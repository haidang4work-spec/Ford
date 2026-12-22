'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ActionResult } from '@/lib/action-result';
import { changePasswordAction, updateProfileAction } from './actions';

function Status({ state, okText }: { state: ActionResult | null; okText: string }) {
  if (!state) return null;
  return state.ok ? (
    <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
      {okText}
    </p>
  ) : (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {state.error}
    </p>
  );
}

interface Initial {
  email: string;
  fullName: string;
  phone: string;
  zalo: string;
  title: string;
}

export function ProfileForm({ initial }: { initial: Initial }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateProfileAction, null);
  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">Thông tin cá nhân</h2>
      <Input label="Email" value={initial.email} readOnly disabled />
      <Input label="Họ tên" name="fullName" defaultValue={initial.fullName} required />
      <Input label="Số điện thoại" name="phone" type="tel" defaultValue={initial.phone} />
      <Input label="Zalo" name="zalo" type="tel" defaultValue={initial.zalo} />
      <Input label="Chức danh" name="title" defaultValue={initial.title} />
      <Status state={state} okText="Đã lưu hồ sơ." />
      <Button type="submit" disabled={pending}>
        {pending ? 'Đang lưu…' : 'Lưu hồ sơ'}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(changePasswordAction, null);
  return (
    <form
      action={action}
      key={state?.ok ? 'done' : 'form'}
      className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-sm"
    >
      <h2 className="text-lg font-bold">Đổi mật khẩu</h2>
      <Input label="Mật khẩu mới" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <Input label="Nhập lại mật khẩu mới" name="confirm" type="password" autoComplete="new-password" required />
      <Status state={state} okText="Đã đổi mật khẩu." />
      <Button type="submit" disabled={pending}>
        {pending ? 'Đang đổi…' : 'Đổi mật khẩu'}
      </Button>
    </form>
  );
}
