import { describe, expect, it, vi } from 'vitest';
import { notifyNewLead } from '@/lib/notify/email';

const lead = { fullName: 'Nguyễn An', phone: '0912345678', modelName: 'Ranger', regionName: 'Hà Nội', need: 'quote', note: null };

describe('notifyNewLead', () => {
  it('bỏ qua khi thiếu apiKey hoặc người nhận', async () => {
    const f = vi.fn();
    expect(await notifyNewLead(lead, ['a@x.vn'], {}, f as never)).toBe('skipped');
    expect(await notifyNewLead(lead, [], { apiKey: 'k' }, f as never)).toBe('skipped');
    expect(f).not.toHaveBeenCalled();
  });

  it('gửi POST tới Resend với tiêu đề chứa SĐT', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    expect(await notifyNewLead(lead, ['a@x.vn', 'b@x.vn'], { apiKey: 'k', from: 'f@x.vn' }, f as never)).toBe('sent');
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer k');
    const body = JSON.parse(init.body);
    expect(body.to).toEqual(['a@x.vn', 'b@x.vn']);
    expect(body.from).toBe('f@x.vn');
    expect(body.subject).toContain('0912345678');
  });

  it('trả failed khi mã 500 hoặc lỗi mạng, không ném lỗi', async () => {
    const e500 = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    expect(await notifyNewLead(lead, ['a@x.vn'], { apiKey: 'k' }, e500 as never)).toBe('failed');
    const boom = vi.fn().mockRejectedValue(new Error('net'));
    expect(await notifyNewLead(lead, ['a@x.vn'], { apiKey: 'k' }, boom as never)).toBe('failed');
  });
});
