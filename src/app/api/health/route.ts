import { healthCheck, unhealthy } from '@/lib/health';
import { createPublicSupabase } from '@/lib/supabase/public';

// Đọc Supabase mỗi lần gọi (keep-alive gọi hằng ngày), không bao giờ dựng sẵn lúc build.
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    // Thiếu biến môi trường thì createPublicSupabase ném lỗi: trả 503, không sập.
    return await healthCheck(createPublicSupabase());
  } catch (err) {
    console.error('Health check: không tạo được Supabase client', err);
    return unhealthy();
  }
}
