import { afterEach, describe, expect, it, vi } from 'vitest';
import { healthCheck } from '@/lib/health';

type Result = { data: unknown; error: unknown };

/** Supabase giả: from(table).select(cols).limit(n) trả về `run()`. */
function fakeClient(run: () => Promise<Result>) {
  const calls: { table?: string; columns?: string; limit?: number } = {};
  const client = {
    from(table: string) {
      calls.table = table;
      return {
        select(columns: string) {
          calls.columns = columns;
          return {
            limit(n: number) {
              calls.limit = n;
              return run();
            },
          };
        },
      };
    },
  };
  return { client: client as never, calls };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('healthCheck', () => {
  it('truy vấn được public_settings: 200 { ok: true }, không cache', async () => {
    const { client, calls } = fakeClient(async () => ({ data: [{ dealer_name: 'Ford Thử' }], error: null }));
    const res = await healthCheck(client);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(calls).toEqual({ table: 'public_settings', columns: 'dealer_name', limit: 1 });
  });

  it('truy vấn trả lỗi: 503 { ok: false }, không lộ chi tiết lỗi', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = fakeClient(async () => ({ data: null, error: { message: 'bí mật: relation does not exist' } }));
    const res = await healthCheck(client);
    expect(res.status).toBe(503);
    expect(await res.text()).toBe(JSON.stringify({ ok: false }));
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(log).toHaveBeenCalled();
  });

  it('client ném lỗi (đồng bộ hoặc promise bị từ chối): 503 { ok: false }', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rejected = fakeClient(() => Promise.reject(new Error('fetch failed')));
    const thrown = {
      client: {
        from() {
          throw new Error('boom');
        },
      } as never,
    };
    for (const { client } of [rejected, thrown]) {
      const res = await healthCheck(client);
      expect(res.status).toBe(503);
      expect(await res.text()).toBe(JSON.stringify({ ok: false }));
      expect(res.headers.get('Cache-Control')).toBe('no-store');
    }
    expect(log).toHaveBeenCalledTimes(2);
  });
});
