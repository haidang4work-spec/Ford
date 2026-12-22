'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { getCurrentStaff } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';

const loginSchema = z.object({
  email: z.string().trim().min(1).pipe(z.email()),
  password: z.string().min(1),
});

const LOGIN_ERROR = 'Email hoặc mật khẩu không đúng';
const LOCKED_ERROR = 'Tài khoản đã bị khóa hoặc chưa được cấp quyền.';

export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { ok: false, error: LOGIN_ERROR };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: LOGIN_ERROR };

  if (!(await getCurrentStaff())) {
    await supabase.auth.signOut();
    return { ok: false, error: LOCKED_ERROR };
  }
  redirect('/admin');
}
