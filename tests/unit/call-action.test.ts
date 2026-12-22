import { redirect } from 'next/navigation';
import { describe, expect, it } from 'vitest';
import { callAction, NETWORK_ERROR } from '@/lib/call-action';

describe('callAction', () => {
  it('trả nguyên kết quả của action', async () => {
    expect(await callAction(async () => ({ ok: true, data: 1 }))).toEqual({ ok: true, data: 1 });
    expect(await callAction(async () => ({ ok: false, error: 'Lỗi' }))).toEqual({ ok: false, error: 'Lỗi' });
  });

  it('lỗi mạng/máy chủ thành thông báo tiếng Việt', async () => {
    expect(await callAction(() => Promise.reject(new TypeError('Failed to fetch')))).toEqual({ ok: false, error: NETWORK_ERROR });
  });

  it('vẫn ném tiếp lỗi điều hướng của Next (redirect)', async () => {
    await expect(callAction(async () => redirect('/admin/xe'))).rejects.toMatchObject({ digest: expect.stringContaining('NEXT_REDIRECT') });
  });
});
