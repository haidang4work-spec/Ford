import type { SupabaseClient } from '@supabase/supabase-js';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** 503 `{ ok: false }`. Không bao giờ đưa chi tiết lỗi vào nội dung trả về. */
export function unhealthy(): Response {
  return Response.json({ ok: false }, { status: 503, headers: NO_STORE });
}

/**
 * Đọc một dòng `public_settings` để chắc Supabase còn trả lời (và để dự án miễn phí
 * không bị tạm dừng vì không có hoạt động). 200 `{ ok: true }` hoặc 503 `{ ok: false }`.
 */
export async function healthCheck(client: SupabaseClient): Promise<Response> {
  try {
    const { error } = await client.from('public_settings').select('dealer_name').limit(1);
    if (error) {
      console.error('Health check: truy vấn public_settings lỗi', error);
      return unhealthy();
    }
    return Response.json({ ok: true }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error('Health check: lỗi khi gọi Supabase', err);
    return unhealthy();
  }
}
