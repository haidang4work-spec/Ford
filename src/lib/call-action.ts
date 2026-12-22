import { unstable_rethrow } from 'next/navigation';
import type { ActionResult } from './action-result';

export const NETWORK_ERROR = 'Lỗi kết nối máy chủ. Vui lòng thử lại.';

/**
 * Gọi server action từ client. Mất mạng hoặc máy chủ lỗi → `{ ok: false }` thay vì promise bị từ chối
 * (để giao diện lạc quan hoàn tác được). Lỗi điều hướng của Next (redirect, notFound) vẫn ném tiếp
 * để router xử lý, ví dụ `requireAdmin()` chuyển về trang đăng nhập.
 */
export async function callAction<T>(run: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await run();
  } catch (e) {
    unstable_rethrow(e);
    return { ok: false, error: NETWORK_ERROR };
  }
}
