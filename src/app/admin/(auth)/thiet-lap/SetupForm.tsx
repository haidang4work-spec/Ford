'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ActionResult } from '@/lib/action-result';
import { setupAdminAction } from './actions';

export function SetupForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(
    setupAdminAction,
    null,
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <Input label="Họ tên" name="fullName" autoComplete="name" required />
      <Input label="Email" name="email" type="email" autoComplete="username" required />
      <Input
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        hint="Tối thiểu 8 ký tự"
        required
      />
      <Input label="Số điện thoại (không bắt buộc)" name="phone" type="tel" autoComplete="tel" />
      {state && !state.ok && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? 'Đang tạo…' : 'Tạo tài khoản quản trị'}
      </Button>
    </form>
  );
}
